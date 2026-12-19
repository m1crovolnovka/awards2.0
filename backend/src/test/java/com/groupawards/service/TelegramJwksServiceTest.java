package com.groupawards.service;

import com.nimbusds.jose.jwk.JWKSet;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayOutputStream;
import java.nio.charset.StandardCharsets;
import java.util.zip.GZIPOutputStream;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

public class TelegramJwksServiceTest {

    @Test
    void gunzipsTelegramStyleBody() throws Exception {
        String json = "{\"keys\":[{\"kty\":\"RSA\",\"kid\":\"oidc-1\",\"n\":\"AQAB\",\"e\":\"AQAB\"}]}";
        ByteArrayOutputStream buf = new ByteArrayOutputStream();
        try (GZIPOutputStream gzip = new GZIPOutputStream(buf)) {
            gzip.write(json.getBytes(StandardCharsets.UTF_8));
        }
        byte[] inflated = TelegramJwksService.maybeGunzip(buf.toByteArray(), "gzip");
        assertEquals(json, new String(inflated, StandardCharsets.UTF_8));
    }

    @Test
    void fetchesLiveJwks() {
        TelegramJwksService service = new TelegramJwksService();
        JWKSet set = service.current();
        assertFalse(set.getKeys().isEmpty());
        assertTrue(set.getKeys().stream().anyMatch(k -> "oidc-1".equals(k.getKeyID())));
    }
}
