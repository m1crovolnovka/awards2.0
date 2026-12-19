package com.groupawards.service;

import com.nimbusds.jose.jwk.JWKSet;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.zip.GZIPInputStream;

/**
 * Telegram's JWKS endpoint intermittently answers with Content-Encoding: gzip
 * even when the client did not ask for compression. Spring's default
 * NimbusJwtDecoder then parses the gzip bytes as JSON and fails with
 * "Malformed Jwk set". This client always inflates gzip and keeps the last
 * good key set so a single bad fetch does not break login.
 */
@Service
@Slf4j
public class TelegramJwksService {

    static final String JWKS_URI = "https://oauth.telegram.org/.well-known/jwks.json";
    private static final Duration CACHE_TTL = Duration.ofMinutes(15);
    private static final int MAX_ATTEMPTS = 3;

    private final Object lock = new Object();
    private volatile JWKSet cached;
    private volatile Instant cachedAt = Instant.EPOCH;

    public JWKSet current() {
        JWKSet local = cached;
        if (local != null && Instant.now().isBefore(cachedAt.plus(CACHE_TTL))) {
            return local;
        }
        return refresh(false);
    }

    public JWKSet refresh() {
        return refresh(true);
    }

    private JWKSet refresh(boolean force) {
        synchronized (lock) {
            if (!force && cached != null && Instant.now().isBefore(cachedAt.plus(CACHE_TTL))) {
                return cached;
            }
            Exception last = null;
            for (int attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
                try {
                    JWKSet parsed = fetchAndParse();
                    cached = parsed;
                    cachedAt = Instant.now();
                    return parsed;
                } catch (Exception e) {
                    last = e;
                    log.warn("Telegram JWKS fetch attempt {}/{} failed: {}", attempt, MAX_ATTEMPTS, e.getMessage());
                    try {
                        Thread.sleep(150L * attempt);
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                        break;
                    }
                }
            }
            if (cached != null) {
                log.warn("Using stale Telegram JWKS after refresh failure: {}", last != null ? last.getMessage() : "");
                return cached;
            }
            throw new IllegalStateException(
                    "Не удалось загрузить ключи Telegram (JWKS): " + (last != null ? last.getMessage() : "unknown"),
                    last
            );
        }
    }

    private JWKSet fetchAndParse() throws Exception {
        HttpURLConnection conn = (HttpURLConnection) URI.create(JWKS_URI).toURL().openConnection();
        conn.setRequestMethod("GET");
        conn.setConnectTimeout(8000);
        conn.setReadTimeout(8000);
        conn.setRequestProperty("Accept", "application/json, application/jwk-set+json");
        // Ask for uncompressed JSON, but still inflate if Telegram gzips anyway.
        conn.setRequestProperty("Accept-Encoding", "identity");
        conn.setInstanceFollowRedirects(true);
        int code = conn.getResponseCode();
        try (InputStream raw = code >= 400 ? conn.getErrorStream() : conn.getInputStream()) {
            if (raw == null) {
                throw new IllegalStateException("JWKS HTTP " + code + " with empty body");
            }
            byte[] body = raw.readAllBytes();
            String encoding = conn.getContentEncoding();
            byte[] jsonBytes = maybeGunzip(body, encoding);
            if (code >= 400) {
                throw new IllegalStateException("JWKS HTTP " + code);
            }
            String json = new String(jsonBytes, StandardCharsets.UTF_8).trim();
            if (!json.startsWith("{")) {
                throw new IllegalStateException("JWKS response is not JSON");
            }
            JWKSet set = JWKSet.parse(json);
            if (set.getKeys() == null || set.getKeys().isEmpty()) {
                throw new IllegalStateException("JWKS has no keys");
            }
            return set;
        } finally {
            conn.disconnect();
        }
    }

    static byte[] maybeGunzip(byte[] body, String encoding) throws Exception {
        boolean gzipHeader = encoding != null && encoding.toLowerCase().contains("gzip");
        boolean gzipMagic = body.length >= 2 && (body[0] == (byte) 0x1f) && (body[1] == (byte) 0x8b);
        if (!gzipHeader && !gzipMagic) {
            return body;
        }
        try (GZIPInputStream gzip = new GZIPInputStream(new ByteArrayInputStream(body))) {
            return gzip.readAllBytes();
        }
    }
}
