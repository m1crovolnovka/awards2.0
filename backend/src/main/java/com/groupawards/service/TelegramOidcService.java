package com.groupawards.service;

import com.groupawards.util.ApiException;
import com.groupawards.util.TelegramAuthValidator;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtIssuerValidator;
import org.springframework.security.oauth2.jwt.JwtTimestampValidator;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/**
 * Validates id_token from the new Telegram Login library (OIDC).
 * https://core.telegram.org/bots/telegram-login
 */
@Service
@Slf4j
public class TelegramOidcService {

    private static final String ISSUER = "https://oauth.telegram.org";
    private static final String JWKS = "https://oauth.telegram.org/.well-known/jwks.json";

    private final String clientId;
    private final TelegramAuthValidator telegramAuthValidator;
    private final JwtDecoder jwtDecoder;

    public TelegramOidcService(
            @Value("${app.telegram.client-id:}") String clientId,
            TelegramAuthValidator telegramAuthValidator
    ) {
        this.clientId = clientId == null ? "" : clientId.trim();
        this.telegramAuthValidator = telegramAuthValidator;

        NimbusJwtDecoder decoder = NimbusJwtDecoder.withJwkSetUri(JWKS).build();
        JwtTimestampValidator timestamps = new JwtTimestampValidator(Duration.ofMinutes(5));
        OAuth2TokenValidator<Jwt> validator = new DelegatingOAuth2TokenValidator<>(
                timestamps,
                new JwtIssuerValidator(ISSUER)
        );
        decoder.setJwtValidator(validator);
        this.jwtDecoder = decoder;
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
                    "Set TELEGRAM_CLIENT_ID (Login Widget Client ID from BotFather)"
            );
        }

        try {
            Jwt jwt = jwtDecoder.decode(idToken);

            if (!audienceMatches(jwt, acceptedAudiences)) {
                log.warn(
                        "Telegram OIDC: audience mismatch. tokenAud={}, expected TELEGRAM_CLIENT_ID={} (BotFather Login Widget, not bot username)",
                        jwt.getAudience(),
                        clientId.isBlank() ? "(not set, using bot token id only)" : clientId
                );
                throw new ApiException(
                        HttpStatus.UNAUTHORIZED,
                        "Неверный Client ID на сервере. Укажите TELEGRAM_CLIENT_ID из BotFather → Login Widget."
                );
            }

            Long telegramId = asLong(jwt.getClaim("id"));
            if (telegramId == null) {
                log.warn("Telegram OIDC: token has no profile id claim — request openid+profile scopes");
                throw new ApiException(HttpStatus.UNAUTHORIZED, "В токене нет id пользователя (нужен scope profile)");
            }

            String given = jwt.getClaimAsString("given_name");
            String family = jwt.getClaimAsString("family_name");
            String name = jwt.getClaimAsString("name");
            String username = jwt.getClaimAsString("preferred_username");
            String picture = jwt.getClaimAsString("picture");
            String firstName = given != null ? given : (name != null ? name : username);

            return new VerifiedTelegramUser(telegramId, firstName, family, username, picture);
        } catch (ApiException e) {
            throw e;
        } catch (JwtException e) {
            log.warn("Telegram id_token verification failed: {}", e.getMessage());
            throw new ApiException(HttpStatus.UNAUTHORIZED, "Не удалось проверить Telegram-токен (истёк или подпись неверна)");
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
            if (accepted.contains(asString)) {
                return true;
            }
        }
        return false;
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