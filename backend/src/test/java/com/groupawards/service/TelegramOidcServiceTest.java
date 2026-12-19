package com.groupawards.service;

import com.groupawards.util.ApiException;
import com.groupawards.util.TelegramAuthValidator;
import ch.qos.logback.classic.Level;
import ch.qos.logback.classic.Logger;
import ch.qos.logback.classic.spi.ILoggingEvent;
import ch.qos.logback.core.read.ListAppender;
import org.junit.jupiter.api.Test;
import org.slf4j.LoggerFactory;

public class TelegramOidcServiceTest {

    @Test
    public void debugUnderlyingError() {
        Logger logger = (Logger) LoggerFactory.getLogger(TelegramOidcService.class);
        ListAppender<ILoggingEvent> appender = new ListAppender<>();
        appender.start();
        logger.addAppender(appender);
        logger.setLevel(Level.WARN);

        TelegramAuthValidator validator = new TelegramAuthValidator("9209156418:TEST", 86400, true);
        TelegramOidcService service = new TelegramOidcService("9209156418", validator, new TelegramJwksService());

        String fakeJwt = "eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJodHRwczovL29hdXRoLnRlbGVncmFtLm9yZyIsImF1ZCI6IjkyMDkxNTY0MTgiLCJpZCI6MTIzNDU2LCJpYXQiOjE3OTc2MjU1MTYsImV4cCI6MTc5NzYyOTExNiwibmFtZSI6IlRlc3QgVXNlciIsInByZWZlcnJlZF91c2VybmFtZSI6InRlc3R1c2VyIn0.VGtzRWw3Ly9QUjhMM3RLZnFIcW5yeW5RWXZNTTlmZXNUZFhraTl0SmwzcGNKdGsxSGVmN1ZzSjJuT0hUWmplNEpxb0V5YlpZSWMzcWFsRXpNdHJwSUE9PQ";
        try {
            service.verifyIdToken(fakeJwt);
            System.out.println("NO EXCEPTION THROWN");
        } catch (ApiException e) {
            System.out.println("ApiException: " + e.getMessage());
        } catch (Throwable t) {
            System.out.println("Throwable: " + t);
        }
        for (ILoggingEvent event : appender.list) {
            System.out.println("LOG: " + event.getFormattedMessage());
        }
    }
}
