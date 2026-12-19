package com.groupawards.service;

import com.groupawards.util.ApiException;
import com.groupawards.util.TelegramAuthValidator;
import com.nimbusds.jwt.SignedJWT;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * Validates id_token from the new Telegram Login library (OIDC).
 * Uses Spring's NimbusJwtDecoder, which correctly fetches and parses the
 * gzip-encoded JWKS from https://oauth.telegram.org/.well-known/jwks.json.
 */
@Service
@Slf4j
public class TelegramOidcService {

    private static final String ISSUER = "https://oauth.telegram.org";
    private static final String JWKS = "https://oauth.telegram.org/.well-known/jwks.json";
    private static final long CLOCK_SKEW_SECONDS = 300;

    private final String clientId;
    private final TelegramAuthValidator telegramAuthValidator;
    private final NimbusJwtDecoder jwtDecoder;

    public TelegramOidcService(
            @Value("${app.telegram.client-id:}") String clientId,
            TelegramAuthValidator telegramAuthValidator
    ) {
        this.clientId = clientId == null ? "" : clientId.trim();
        this.telegramAuthValidator = telegramAuthValidator;
        this.jwtDecoder = NimbusJwtDecoder.withJwkSetUri(JWKS).build();
    }

    public boolean isConfigured() {
        return !getAcceptedAudienceStrings().isEmpty();
    }

    public long getEffectiveClientId() {
        Set<String> audiences = getAcceptedAudienceStrings();
        for (String aud : audiences) {
            try {
                return Long.parseLong(aud);
            } catch (NumberFormatException ignored) {
                /* try next */
            }
        }
        return 0L;
    }

    private Set<String> getAcceptedAudienceStrings() {
        Set<String> accepted = new LinkedHashSet<>();
        if (!clientId.isBlank()) {
            accepted.add(clientId);
        }
        long botId = telegramAuthValidator.getBotId();
        if (botId > 0) {
            accepted.add(String.valueOf(botId));
        }
        return accepted;
    }

    public VerifiedTelegramUser verifyIdToken(String idToken) {
        if (idToken == null || idToken.isBlank()) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Missing id_token");
        }

        Set<String> acceptedAudiences = getAcceptedAudienceStrings();
        if (acceptedAudiences.isEmpty()) {
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "На сервере не задан TELEGRAM_CLIENT_ID (BotFather → Login Widget)"
            );
        }

        String headerAlg = peekAlgorithm(idToken);

        Jwt jwt;
        try {
            jwt = jwtDecoder.decode(idToken);
        } catch (JwtException e) {
            log.warn("Telegram id_token verify failed (alg={}): {}", headerAlg, e.getMessage());
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    userFacingVerifyError(headerAlg)
            );
        }

        if (!issuerMatches(jwt.getClaimAsString("iss"))) {
            log.warn("Telegram OIDC: bad iss={}, alg={}", jwt.getClaimAsString("iss"), headerAlg);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Неверный издатель токена (iss)");
        }

        if (!audienceMatches(jwt, acceptedAudiences)) {
            log.warn(
                    "Telegram OIDC: audience mismatch alg={}, tokenAud={}, expected={}",
                    headerAlg,
                    jwt.getAudience(),
                    acceptedAudiences
            );
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    "Audience не совпадает. TELEGRAM_CLIENT_ID должен быть "
                            + getEffectiveClientId()
                            + " (как в BotFather → Login Widget)"
            );
        }

        validateExpiry(jwt);

        Long telegramId = asLong(jwt.getClaim("id"));
        if (telegramId == null) {
            log.warn("Telegram OIDC: no id claim, alg={} — likely EdDSA/ES256K in BotFather", headerAlg);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "В токене нет id пользователя. В BotFather → Login Widget → Advanced выберите RS256 или ES256 (не EdDSA/ES256K)");
        }

        String given = stringClaim(jwt, "given_name");
        String family = stringClaim(jwt, "family_name");
        String name = stringClaim(jwt, "name");
        String username = stringClaim(jwt, "preferred_username");
        String picture = stringClaim(jwt, "picture");
        String firstName = given != null ? given : (name != null ? name : username);

        return new VerifiedTelegramUser(telegramId, firstName, family, username, picture);
    }

    private static String userFacingVerifyError(String alg) {
        if (alg != null && (alg.equalsIgnoreCase("ES256K") || alg.equalsIgnoreCase("EdDSA"))) {
            return "Алгоритм " + alg + " в BotFather: переключите на RS256 (Advanced в Login Widget)";
        }
        return "Токен Telegram отклонён (проверьте OIDC в BotFather, Allowed URLs и алгоритм RS256)";
    }

    private static String peekAlgorithm(String idToken) {
        try {
            return SignedJWT.parse(idToken).getHeader().getAlgorithm().getName();
        } catch (Exception e) {
            return null;
        }
    }

    private static boolean issuerMatches(String issuer) {
        if (issuer == null) {
            return false;
        }
        String normalized = issuer.trim();
        if (normalized.endsWith("/")) {
            normalized = normalized.substring(0, normalized.length() - 1);
        }
        return ISSUER.equals(normalized);
    }

    private static void validateExpiry(Jwt jwt) {
        Instant now = Instant.now();
        Object expClaim = jwt.getClaim("exp");
        if (expClaim instanceof Number expNum) {
            Instant exp = Instant.ofEpochSecond(expNum.longValue());
            if (now.isAfter(exp.plusSeconds(CLOCK_SKEW_SECONDS))) {
                throw new ApiException(HttpStatus.UNAUTHORIZED, "Срок действия Telegram-токена истёк");
            }
        }
        Object iatClaim = jwt.getClaim("iat");
        if (iatClaim instanceof Number iatNum) {
            Instant iat = Instant.ofEpochSecond(iatNum.longValue());
            if (iat.isAfter(now.plusSeconds(CLOCK_SKEW_SECONDS))) {
                throw new ApiException(HttpStatus.UNAUTHORIZED, "Некорректное время в Telegram-токена");
            }
        }
    }

    private static boolean audienceMatches(Jwt jwt, Set<String> accepted) {
        List<String> audiences = jwt.getAudience();
        if (audiences != null) {
            for (String aud : audiences) {
                if (aud != null && accepted.contains(aud.trim())) {
                    return true;
                }
            }
        }
        Object audClaim = jwt.getClaim("aud");
        if (audClaim != null) {
            String asString = String.valueOf(audClaim).trim();
            return accepted.contains(asString);
        }
        return false;
    }

    private static String stringClaim(Jwt jwt, String name) {
        Object value = jwt.getClaim(name);
        return value == null ? null : String.valueOf(value);
    }

    private static Long asLong(Object value) {
        if (value == null) {
            return null;
        }
        if (value instanceof Number n) {
            return n.longValue();
        }
        try {
            String s = String.valueOf(value).trim();
            if (s.isEmpty()) {
                return null;
            }
            if (s.startsWith("[")) {
                s = s.replaceAll("[^0-9]", " ").trim().split("\\s+")[0];
            }
            return Long.valueOf(s);
        } catch (Exception e) {
            return null;
        }
    }

    public record VerifiedTelegramUser(
            long telegramId,
            String firstName,
            String lastName,
            String username,
            String photoUrl
    ) {
    }
}
