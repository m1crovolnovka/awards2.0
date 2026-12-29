package com.groupawards.controller;

import com.groupawards.service.ImageStorageService;
import com.groupawards.service.NominationService;
import com.groupawards.service.NomineeService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/media")
@RequiredArgsConstructor
public class MediaController {

    private final NominationService nominationService;
    private final NomineeService nomineeService;

    @GetMapping("/nominations/{id}/image")
    public ResponseEntity<byte[]> nominationImage(@PathVariable Long id) {
        return imageResponse(nominationService.getImage(id));
    }

    @GetMapping("/nominees/{id}/image")
    public ResponseEntity<byte[]> nomineeImage(@PathVariable Long id) {
        return imageResponse(nomineeService.getImage(id));
    }

    private static ResponseEntity<byte[]> imageResponse(ImageStorageService.StoredImage image) {
        String type = image.contentType() != null ? image.contentType() : "image/jpeg";
        // Long cache is safe: clients request /image?v=<imageUpdatedAtEpoch>
        return ResponseEntity.ok()
                .header(HttpHeaders.CACHE_CONTROL, "private, max-age=31536000, immutable")
                .contentType(MediaType.parseMediaType(type))
                .body(image.data());
    }
}
