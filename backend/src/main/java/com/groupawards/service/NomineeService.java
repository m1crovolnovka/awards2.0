package com.groupawards.service;

import com.groupawards.dto.NominationDtos.NomineeAdminView;
import com.groupawards.entity.Nomination;
import com.groupawards.entity.Nominee;
import com.groupawards.repository.NominationRepository;
import com.groupawards.repository.NomineeRepository;
import com.groupawards.repository.VoteRepository;
import com.groupawards.util.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.Instant;
import java.util.List;

@Service
@RequiredArgsConstructor
public class NomineeService {

    private final NomineeRepository nomineeRepository;
    private final VoteRepository voteRepository;
    private final NominationRepository nominationRepository;
    private final ImageStorageService imageStorageService;

    @Transactional(readOnly = true)
    public List<NomineeAdminView> listAll() {
        return nomineeRepository.findAllByOrderByNameAsc().stream()
                .map(this::toAdminView)
                .toList();
    }

    @Transactional
    public NomineeAdminView create(String name, String reportName, MultipartFile image) {
        Nominee nominee = Nominee.builder()
                .name(name.trim())
                .reportName(reportName.trim())
                .build();
        nominee = nomineeRepository.save(nominee);
        applyImage(nominee, image);
        return toAdminView(nominee);
    }

    @Transactional
    public NomineeAdminView update(Long id, String name, String reportName, MultipartFile image) {
        Nominee nominee = nomineeRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Nominee not found"));
        if (name != null && !name.isBlank()) {
            nominee.setName(name.trim());
        }
        if (reportName != null && !reportName.isBlank()) {
            nominee.setReportName(reportName.trim());
        }
        nominee = nomineeRepository.save(nominee);
        applyImage(nominee, image);
        return toAdminView(nominee);
    }

    @Transactional
    public void delete(Long id) {
        Nominee nominee = nomineeRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Nominee not found"));
        voteRepository.deleteByNomineeId(id);
        for (Nomination nomination : nominationRepository.findAllWithNomineesOrdered()) {
            if (nomination.getWinner() != null && nomination.getWinner().getId().equals(id)) {
                nomination.setWinner(null);
            }
            nomination.getNominees().removeIf(n -> n.getId().equals(id));
            nominationRepository.save(nomination);
        }
        nomineeRepository.delete(nominee);
    }

    @Transactional(readOnly = true)
    public Nominee getEntity(Long id) {
        return nomineeRepository.findById(id)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "Nominee not found"));
    }

    @Transactional(readOnly = true)
    public ImageStorageService.StoredImage getImage(Long id) {
        if (!nomineeRepository.existsById(id)) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Nominee not found");
        }
        ImageStorageService.StoredImage image = imageStorageService.loadNomineeImage(id);
        if (image == null) {
            throw new ApiException(HttpStatus.NOT_FOUND, "Image not found");
        }
        return image;
    }

    private void applyImage(Nominee nominee, MultipartFile image) {
        ImageStorageService.StoredImage stored = imageStorageService.prepare(image);
        if (stored == null) {
            return;
        }
        Instant touched = Instant.now();
        imageStorageService.saveNomineeImage(nominee.getId(), stored);
        nominee.setImageContentType(stored.contentType());
        nominee.setHasImage(true);
        nominee.setImageUpdatedAt(touched);
        nomineeRepository.save(nominee);
    }

    private NomineeAdminView toAdminView(Nominee n) {
        return new NomineeAdminView(
                n.getId(),
                n.getName(),
                n.getReportName(),
                n.isHasImage()
                        ? ImageStorageService.mediaUrl(
                                "/api/media/nominees/" + n.getId() + "/image",
                                n.getImageUpdatedAt())
                        : null
        );
    }
}
