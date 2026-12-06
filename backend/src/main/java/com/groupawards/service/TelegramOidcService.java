package com.groupawards.service;

import com.groupawards.util.ApiException;
import com.groupawards.util.TelegramAuthValidator;
import com.nimbusds.jose.JOSEException;
import com.nimbusds.jose.JWSAlgorithm;
import com.nimbusds.jose.jwk.source.JWKSource;
import com.nimbusds.jose.jwk.source.JWKSourceBuilder;
import com.nimbusds.jose.proc.BadJOSEException;
import com.nimbusds.jose.proc.JWSKeySelector;
import com.nimbusds.jose.proc.JWSVerificationKeySelector;
import com.nimbusds.jose.proc.SecurityContext;
import com.nimbusds.jwt.JWTClaimsSet;
import com.nimbusds.jwt.SignedJWT;
import com.nimbusds.jwt.proc.DefaultJWTProcessor;
import lombok.extern.slf4j.Slf4j;
import org.bouncycastle.jce.provider.BouncyCastleProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.net.URL;
import java.security.Security;
import java.text.ParseException;
import java.time.Instant;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.atomic.AtomicReference;

/**
 * Validates id_token from the new Telegram Login library (OIDC).
 * JWKS client is created lazily on first login — not at app startup.
 */
@Service
@Slf4j
public class TelegramOidcService {

    private static final String ISSUER = "https://oauth.telegram.org";
    private static final String JWKS = "https://oauth.telegram.org/.well-known/jwks.json";
    private static final long CLOCK_SKEW_SECONDS = 300;

    private final String clientId;
    private final TelegramAuthValidator telegramAuthValidator;
    private final AtomicReference<DefaultJWTProcessor<SecurityContext>> jwtProcessor = new AtomicReference<>();

    public TelegramOidcService(
            @Value("${app.telegram.client-id:}") String clientId,
            TelegramAuthValidator telegramAuthValidator
    ) {
        this.clientId = clientId == null ? "" : clientId.trim();
        this.telegramAuthValidator = telegramAuthValidator;
    }

    private DefaultJWTProcessor<SecurityContext> processor() {
        DefaultJWTProcessor<SecurityContext> existing = jwtProcessor.get();
        if (existing != null) {
            return existing;
        }
        synchronized (this) {
            existing = jwtProcessor.get();
            if (existing != null) {
                return existing;
            }
            DefaultJWTProcessor<SecurityContext> created = buildProcessor();
            jwtProcessor.set(created);
            return created;
        }
    }

    private DefaultJWTProcessor<SecurityContext> buildProcessor() {
        if (Security.getProvider(BouncyCastleProvider.PROVIDER_NAME) == null) {
            Security.addProvider(new BouncyCastleProvider());
        }

        try {
            JWKSource<SecurityContext> jwkSource = JWKSourceBuilder
                    .create(new URL(JWKS))
                    .retrying(true)
                    .build();

            Set<JWSAlgorithm> algorithms = Set.of(
                    JWSAlgorithm.RS256,
                    JWSAlgorithm.RS384,
                    JWSAlgorithm.RS512,
                    JWSAlgorithm.ES256,
                    JWSAlgorithm.ES384,
                    JWSAlgorithm.ES512,
                    JWSAlgorithm.ES256K,
                    JWSAlgorithm.EdDSA
            );

            JWSKeySelector<SecurityContext> keySelector =
                    new JWSVerificationKeySelector<>(algorithms, jwkSource);

            DefaultJWTProcessor<SecurityContext> processor = new DefaultJWTProcessor<>();
            processor.setJWSKeySelector(keySelector);
            return processor;
        } catch (Exception e) {
            throw new IllegalStateException("Failed to init Telegram JWKS client", e);
        }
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

        JWTClaimsSet claims;
        try {
            claims = processWithRetry(idToken);
        } catch (BadJOSEException | JOSEException | ParseException | IllegalStateException e) {
            log.warn("Telegram id_token verify failed (alg={}): {}", headerAlg, e.getMessage());
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    userFacingVerifyError(headerAlg)
            );
        }

        if (!issuerMatches(claims.getIssuer())) {
            log.warn("Telegram OIDC: bad iss={}, alg={}", claims.getIssuer(), headerAlg);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Неверный издатель токена (iss)");
        }

        if (!audienceMatches(claims, acceptedAudiences)) {
            log.warn(
                    "Telegram OIDC: audience mismatch alg={}, tokenAud={}, expected={}",
                    headerAlg,
                    claims.getAudience(),
                    acceptedAudiences
            );
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    "Audience не совпадает. TELEGRAM_CLIENT_ID должен быть "
                            + getEffectiveClientId()
                            + " (как в BotFather → Login Widget)"
            );
        }

        validateExpiry(claims);

        Long telegramId = asLong(claims.getClaim("id"));
        if (telegramId == null) {
            log.warn("Telegram OIDC: no id claim, alg={} — likely EdDSA/ES256K in BotFather", headerAlg);
            throw new ApiException(
                    HttpStatus.UNAUTHORIZED,
                    "В токене нет id пользователя. В BotFather → Login Widget → Advanced выберите RS256 или ES256 (не EdDSA/ES256K)"
            );
        }

        String given = stringClaim(claims, "given_name");
        String family = stringClaim(claims, "family_name");
        String name = stringClaim(claims, "name");
        String username = stringClaim(claims, "preferred_username");
        String picture = stringClaim(claims, "picture");
        String firstName = given != null ? given : (name != null ? name : username);

        return new VerifiedTelegramUser(telegramId, firstName, family, username, picture);
    }

    private JWTClaimsSet processWithRetry(String idToken)
            throws BadJOSEException, JOSEException, ParseException {
        try {
            return processor().process(idToken, null);
        } catch (BadJOSEException | JOSEException e) {
            log.warn("Telegram JWKS verify retry after: {}", e.getMessage());
            try {
                Thread.sleep(250);
            } catch (InterruptedException ie) {
                Thread.currentThread().interrupt();
            }
            return processor().process(idToken, null);
        }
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

    private static void validateExpiry(JWTClaimsSet claims) {
        Instant now = Instant.now();
        if (claims.getExpirationTime() != null) {
            Instant exp = claims.getExpirationTime().toInstant();
            if (now.isAfter(exp.plusSeconds(CLOCK_SKEW_SECONDS))) {
                throw new ApiException(HttpStatus.UNAUTHORIZED, "Срок действия Telegram-токена истёк");
            }
        }
        if (claims.getIssueTime() != null) {
            Instant iat = claims.getIssueTime().toInstant();
            if (iat.isAfter(now.plusSeconds(CLOCK_SKEW_SECONDS))) {
                throw new ApiException(HttpStatus.UNAUTHORIZED, "Некорректное время в Telegram-токене");
            }
        }
    }

    private static boolean audienceMatches(JWTClaimsSet claims, Set<String> accepted) {
        List<String> audiences = claims.getAudience();
        if (audiences != null) {
            for (String aud : audiences) {
                if (aud != null && accepted.contains(aud.trim())) {
                    return true;
                }
            }
        }
        Object audClaim = claims.getClaim("aud");
        if (audClaim != null) {
            String asString = String.valueOf(audClaim).trim();
            return accepted.contains(asString);
        }
        return false;
    }

    private static String stringClaim(JWTClaimsSet claims, String name) {
        try {
            return claims.getStringClaim(name);
        } catch (ParseException e) {
            return null;
        }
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