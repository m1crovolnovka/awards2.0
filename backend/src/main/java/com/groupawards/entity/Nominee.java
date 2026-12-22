package com.groupawards.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.Instant;

@Entity
@Table(name = "nominees")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Nominee {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    /** Used only in PDF reports; never shown in UI. */
    @Column(nullable = false)
    private String reportName;

    /** Image bytes live in BYTEA and are read/written only via ImageStorageService. */
    private String imageContentType;

    @Column(nullable = false)
    @Builder.Default
    private boolean hasImage = false;

    /** Bumped when image bytes change — used as cache-buster in media URLs. */
    private Instant imageUpdatedAt;

    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @PrePersist
    void onCreate() {
        if (createdAt == null) {
            createdAt = Instant.now();
        }
    }
}
