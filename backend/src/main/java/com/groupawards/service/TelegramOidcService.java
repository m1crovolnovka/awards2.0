package com.groupawards.service;

import com.groupawards.util.ApiException;
import com.groupawards.util.TelegramAuthValidator;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.jwk.source.JWKSource;
import com.nimbusds.jose.proc.JWSVerificationKeySelector;
import com.nimbusds.jose.proc.SecurityContext;
import com.nimbusds.jwt.SignedJWT;
import com.nimbusds.jwt.proc.DefaultJWTProcessor;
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
 * Keys are loaded by {@link TelegramJwksService}, which decompresses gzip JWKS
 * responses that otherwise make Nimbus fail with "Malformed Jwk set".
 */
@Service
@Slf4j
public class TelegramOidcService {

    private static final String ISSUER = "https://oauth.telegram.org";
    private static final long CLOCK_SKEW_SECONDS = 300;

    private final String clientId;
    private final TelegramAuthValidator telegramAuthValidator;
    private final TelegramJwksService jwksService;
    private final NimbusJwtDecoder jwtDecoder;

    public TelegramOidcService(
            @Value("${app.telegram.client-id:}") String clientId,
            TelegramAuthValidator telegramAuthValidator,
            TelegramJwksService jwksService
    ) {
        this.clientId = clientId == null ? "" : clientId.trim();
        this.telegramAuthValidator = telegramAuthValidator;
        this.jwksService = jwksService;
        this.jwtDecoder = buildDecoder(jwksService);
    }

    private static NimbusJwtDecoder buildDecoder(TelegramJwksService jwksService) {
        JWKSource<SecurityContext> jwkSource = (selector, context) -> {
            var matches = selector.select(jwksService.current());
            if (matches.isEmpty()) {
                matches = selector.select(jwksService.refresh());
            }
            return matches;
        };
        DefaultJWTProcessor<SecurityContext> processor = new DefaultJWTProcessor<>();
        processor.setJWSKeySelector(new JWSVerificationKeySelector<>(
                Set.of(JWSAlgorithm.RS256, JWSAlgorithm.ES256),
                jwkSource
        ));
        return new NimbusJwtDecoder(processor);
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
            jwt = decodeWithRetry(idToken);
        } catch (JwtException e) {
            log.warn("Telegram id_token verify failed (alg={}): {}", headerAlg, e.getMessage());
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    userFacingVerifyError(headerAlg, e.getMessage())
            );
        } catch (IllegalStateException e) {
            log.warn("Telegram JWKS unavailable: {}", e.getMessage());
            throw new ApiException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "Не удалось проверить вход Telegram. Попробуйте ещё раз через несколько секунд."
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

    private Jwt decodeWithRetry(String idToken) {
        try {
            return jwtDecoder.decode(idToken);
        } catch (JwtException first) {
            String msg = first.getMessage() != null ? first.getMessage() : "";
            if (msg.contains("Malformed Jwk") || msg.contains("JWK") || msg.contains("JWKS")) {
                jwksService.refresh();
                return jwtDecoder.decode(idToken);
            }
            throw first;
        }
    }

    private static String userFacingVerifyError(String alg, String detail) {
        if (alg != null && (alg.equalsIgnoreCase("ES256K") || alg.equalsIgnoreCase("EdDSA"))) {
            return "Алгоритм " + alg + " в BotFather: переключите на RS256 (Advanced в Login Widget)";
        }
        if (detail != null && (detail.contains("Malformed Jwk") || detail.contains("JWKS"))) {
            return "Не удалось проверить вход Telegram. Попробуйте ещё раз через несколько секунд.";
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
                throw new ApiException(HttpStatus.UNAUTHORIZED, "Некорректное время в Telegram-токене");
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
