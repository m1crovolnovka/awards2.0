package com.groupawards.service;

import com.groupawards.util.ApiException;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.IIOImage;
import javax.imageio.ImageIO;
import javax.imageio.ImageWriteParam;
import javax.imageio.ImageWriter;
import javax.imageio.stream.ImageOutputStream;
import java.awt.Graphics2D;
import java.awt.RenderingHints;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.Iterator;

/**
 * Images live in BYTEA columns but are never mapped on JPA entities.
 * Hibernate ignores {@code @Basic(fetch = LAZY)} for byte[] unless bytecode
 * enhancement is on, so listing/updating nominations used to load every photo
 * into heap and crash small containers with OutOfMemoryError.
 */
@Service
@RequiredArgsConstructor
public class ImageStorageService {

    private static final int MAX_SIDE = 1600;
    private static final float JPEG_QUALITY = 0.82f;
    private static final int MAX_FALLBACK_BYTES = 1_500_000;

    private final JdbcTemplate jdbc;

    public record StoredImage(byte[] data, String contentType) {
    }

    public StoredImage prepare(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            return null;
        }
        try {
            byte[] raw = file.getBytes();
            StoredImage compressed = compress(raw);
            if (compressed != null) {
                return compressed;
            }
            if (raw.length <= MAX_FALLBACK_BYTES) {
                String type = file.getContentType() != null ? file.getContentType() : "image/jpeg";
                return new StoredImage(raw, type);
            }
            throw new ApiException(
                    HttpStatus.BAD_REQUEST,
                    "Не удалось обработать изображение. Сохраните фото как JPG или PNG."
            );
        } catch (ApiException e) {
            throw e;
        } catch (IOException e) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "Не удалось прочитать изображение");
        }
    }

    public void saveNominationImage(long id, StoredImage image) {
        save("nominations", id, image);
    }

    public void saveNomineeImage(long id, StoredImage image) {
        save("nominees", id, image);
    }

    public StoredImage loadNominationImage(long id) {
        return load("nominations", id);
    }

    public StoredImage loadNomineeImage(long id) {
        return load("nominees", id);
    }

    private void save(String table, long id, StoredImage image) {
        Timestamp now = Timestamp.from(Instant.now());
        jdbc.update(
                "UPDATE " + table + " SET image_data = ?, image_content_type = ?, has_image = TRUE, image_updated_at = ? WHERE id = ?",
                image.data(),
                image.contentType(),
                now,
                id
        );
    }

    /** Cache-busting query for media URLs so browsers refetch after replace. */
    public static String mediaUrl(String path, Instant imageUpdatedAt) {
        long v = imageUpdatedAt != null ? imageUpdatedAt.toEpochMilli() : 0L;
        return path + "?v=" + v;
    }

    private StoredImage load(String table, long id) {
        return jdbc.query(
                "SELECT image_data, image_content_type FROM " + table + " WHERE id = ?",
                rs -> {
                    if (!rs.next()) {
                        return null;
                    }
                    byte[] data = rs.getBytes(1);
                    if (data == null || data.length == 0) {
                        return null;
                    }
                    String type = rs.getString(2);
                    return new StoredImage(data, type != null ? type : "image/jpeg");
                },
                id
        );
    }

    private StoredImage compress(byte[] raw) throws IOException {
        BufferedImage source = ImageIO.read(new ByteArrayInputStream(raw));
        if (source == null) {
            return null;
        }
        int width = source.getWidth();
        int height = source.getHeight();
        double scale = Math.min(1.0, (double) MAX_SIDE / Math.max(width, height));
        int targetW = Math.max(1, (int) Math.round(width * scale));
        int targetH = Math.max(1, (int) Math.round(height * scale));

        boolean alpha = source.getColorModel().hasAlpha();
        int type = alpha ? BufferedImage.TYPE_INT_ARGB : BufferedImage.TYPE_INT_RGB;
        BufferedImage target = new BufferedImage(targetW, targetH, type);
        Graphics2D g = target.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION, RenderingHints.VALUE_INTERPOLATION_BILINEAR);
        g.drawImage(source, 0, 0, targetW, targetH, null);
        g.dispose();

        if (alpha) {
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            ImageIO.write(target, "png", out);
            return new StoredImage(out.toByteArray(), "image/png");
        }
        return new StoredImage(writeJpeg(target), "image/jpeg");
    }

    private static byte[] writeJpeg(BufferedImage image) throws IOException {
        Iterator<ImageWriter> writers = ImageIO.getImageWritersByFormatName("jpeg");
        if (!writers.hasNext()) {
            ByteArrayOutputStream fallback = new ByteArrayOutputStream();
            ImageIO.write(image, "jpg", fallback);
            return fallback.toByteArray();
        }
        ImageWriter writer = writers.next();
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        try (ImageOutputStream ios = ImageIO.createImageOutputStream(out)) {
            writer.setOutput(ios);
            ImageWriteParam param = writer.getDefaultWriteParam();
            if (param.canWriteCompressed()) {
                param.setCompressionMode(ImageWriteParam.MODE_EXPLICIT);
                param.setCompressionQuality(JPEG_QUALITY);
            }
            writer.write(null, new IIOImage(image, null, null), param);
        } finally {
            writer.dispose();
        }
        return out.toByteArray();
    }
}
