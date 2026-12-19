package com.groupawards.service;

import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;

public class NimbusDecoderDebugTest {

    @Test
    public void decodeWithDecoder() {
        NimbusJwtDecoder decoder = NimbusJwtDecoder.withJwkSetUri("https://oauth.telegram.org/.well-known/jwks.json").build();
        try {
            decoder.decode("garbage.token.here");
            System.out.println("DECODE SUCCEEDED (unexpected)");
        } catch (JwtException e) {
            System.out.println("JwtException: " + e.getMessage());
        } catch (Exception e) {
            System.out.println("Exception: " + e);
        }
    }
}
