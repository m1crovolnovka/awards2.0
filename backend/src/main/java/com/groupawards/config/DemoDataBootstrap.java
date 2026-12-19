package com.groupawards.config;

import com.groupawards.entity.Nomination;
import com.groupawards.entity.Nominee;
import com.groupawards.repository.NominationRepository;
import com.groupawards.repository.NomineeRepository;
import com.groupawards.service.ImageStorageService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;

/**
 * Lightweight demo seed for empty DBs. Disabled by default in production
 * (set app.demo-seed=true to enable). Avoids AWT image generation that
 * spikes CPU on small containers.
 */
@Component
@Order(3)
@RequiredArgsConstructor
@Slf4j
public class DemoDataBootstrap implements CommandLineRunner {

    private final NomineeRepository nomineeRepository;
    private final NominationRepository nominationRepository;
    private final ImageStorageService imageStorageService;

    @Value("${app.demo-seed:false}")
    private boolean demoSeed;

    @Override
    @Transactional
    public void run(String... args) {
        if (!demoSeed) {
            return;
        }
        if (nominationRepository.count() > 0) {
            return;
        }
        if (nomineeRepository.count() > 0) {
            nomineeRepository.deleteAll();
        }

        Nominee alex = saveNominee("Алекс", "Александр Иванов");
        Nominee maria = saveNominee("Мария", "Мария Петрова");
        Nominee denis = saveNominee("Денис", "Денис Козлов");
        Nominee ira = saveNominee("Ира", "Ирина Смирнова");
        Nominee max = saveNominee("Макс", "Максим Орлов");
        Nominee katya = saveNominee("Катя", "Екатерина Волкова");

        saveNomination("Гонщик года", "Самый быстрый и решительный", Set.of(alex, maria, denis, max));
        saveNomination("Душа компании", "Тот, без кого вечеринка не вечеринка", Set.of(maria, ira, katya, denis));
        saveNomination("Мем лорд", "Король чата и поставщик настроения", Set.of(alex, max, ira, katya));

        log.info("Seeded demo nominees and nominations (lightweight, no AWT)");
    }

    private Nominee saveNominee(String name, String reportName) {
        Nominee nominee = nomineeRepository.save(Nominee.builder()
                .name(name)
                .reportName(reportName)
                .imageContentType("image/png")
                .hasImage(true)
                .build());
        imageStorageService.saveNomineeImage(
                nominee.getId(),
                new ImageStorageService.StoredImage(tinyPng(), "image/png")
        );
        return nominee;
    }

    private void saveNomination(String title, String description, Set<Nominee> nominees) {
        Nomination nomination = nominationRepository.save(Nomination.builder()
                .title(title)
                .description(description)
                .imageContentType("image/png")
                .hasImage(true)
                .nominees(nominees)
                .build());
        imageStorageService.saveNominationImage(
                nomination.getId(),
                new ImageStorageService.StoredImage(tinyPng(), "image/png")
        );
    }

    /** 1x1 transparent PNG — no AWT/CPU cost. */
    private static byte[] tinyPng() {
        // Precomputed minimal PNG
        return new byte[]{
                (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A,
                0x00, 0x00, 0x00, 0x0D, 0x49, 0x48, 0x44, 0x52,
                0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
                0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, (byte) 0xC4,
                (byte) 0x89, 0x00, 0x00, 0x00, 0x0A, 0x49, 0x44, 0x41,
                0x54, 0x78, (byte) 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
                0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, (byte) 0xB4, 0x00,
                0x00, 0x00, 0x00, 0x49, 0x45, 0x4E, 0x44, (byte) 0xAE,
                0x42, 0x60, (byte) 0x82
        };
    }
}