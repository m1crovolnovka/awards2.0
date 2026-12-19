package com.groupawards.service;

import org.junit.jupiter.api.Test;

public class JwksDebugTest {

    @Test
    public void fetchJwks() throws Exception {
        java.net.URL url = new java.net.URL("https://oauth.telegram.org/.well-known/jwks.json");
        java.net.HttpURLConnection conn = (java.net.HttpURLConnection) url.openConnection();
        conn.setRequestMethod("GET");
        conn.setConnectTimeout(10000);
        conn.setReadTimeout(10000);
        int code = conn.getResponseCode();
        System.out.println("HTTP CODE: " + code);
        java.io.InputStream in = code < 400 ? conn.getInputStream() : conn.getErrorStream();
        byte[] data = in.readAllBytes();
        System.out.println("BODY: " + new String(data, 0, Math.min(300, data.length)));
    }
}
