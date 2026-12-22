package com.groupawards.config;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Ensures has_image columns exist (Hibernate update can lag) and backfills flags.
 * Never fails startup — all errors are logged and swallowed.
 */
@Component
@Order(6)
@RequiredArgsConstructor
@Slf4j
public class ImageFlagFixer implements CommandLineRunner {

    private final JdbcTemplate jdbc;

    @Override
    public void run(String... args) {
        try {
            ensureHasImage("nominations");
            ensureHasImage("nominees");
            ensureImageUpdatedAt("nominations");
            ensureImageUpdatedAt("nominees");
            int noms = jdbc.update(
                    "UPDATE nominations SET has_image = TRUE WHERE image_data IS NOT NULL AND has_image = FALSE"
            );
            int nominees = jdbc.update(
                    "UPDATE nominees SET has_image = TRUE WHERE image_data IS NOT NULL AND has_image = FALSE"
            );
            if (noms > 0 || nominees > 0) {
                log.info("Backfilled has_image: nominations={}, nominees={}", noms, nominees);
            }
        } catch (Exception e) {
            log.warn("ImageFlagFixer skipped: {}", e.getMessage());
        }
    }

    private void ensureHasImage(String table) {
        if (columnExists(table, "has_image")) {
            return;
        }
        log.info("Adding {}.has_image", table);
        jdbc.execute(
                "ALTER TABLE " + table + " ADD COLUMN IF NOT EXISTS has_image BOOLEAN NOT NULL DEFAULT FALSE"
        );
    }

    private void ensureImageUpdatedAt(String table) {
        if (columnExists(table, "image_updated_at")) {
            return;
        }
        log.info("Adding {}.image_updated_at", table);
        jdbc.execute(
                "ALTER TABLE " + table + " ADD COLUMN IF NOT EXISTS image_updated_at TIMESTAMPTZ"
        );
        jdbc.update(
                "UPDATE " + table + " SET image_updated_at = COALESCE(created_at, NOW()) WHERE has_image = TRUE AND image_updated_at IS NULL"
        );
    }

    private boolean columnExists(String table, String column) {
        Boolean exists = jdbc.query(
                """
                SELECT EXISTS (
                  SELECT 1 FROM information_schema.columns
                  WHERE table_schema = 'public' AND table_name = ? AND column_name = ?
                )
                """,
                rs -> rs.next() && rs.getBoolean(1),
                table,
                column
        );
        return Boolean.TRUE.equals(exists);
    }
}