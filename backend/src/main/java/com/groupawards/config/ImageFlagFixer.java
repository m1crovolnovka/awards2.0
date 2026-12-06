package com.groupawards.config;

import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/** Backfill has_image for rows that already have BYTEA payloads. */
@Component
@Order(5)
@RequiredArgsConstructor
@Slf4j
public class ImageFlagFixer implements CommandLineRunner {

    private final EntityManager entityManager;

    @Override
    @Transactional
    public void run(String... args) {
        int noms = entityManager.createNativeQuery(
                "UPDATE nominations SET has_image = TRUE WHERE image_data IS NOT NULL AND (has_image IS NULL OR has_image = FALSE)"
        ).executeUpdate();
        int nominees = entityManager.createNativeQuery(
                "UPDATE nominees SET has_image = TRUE WHERE image_data IS NOT NULL AND (has_image IS NULL OR has_image = FALSE)"
        ).executeUpdate();
        if (noms > 0 || nominees > 0) {
            log.info("Backfilled has_image flags: nominations={}, nominees={}", noms, nominees);
        }
    }
}