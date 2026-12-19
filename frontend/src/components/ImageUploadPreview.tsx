import { useEffect, useMemo } from 'react';
import { AuthImage } from './AuthImage';
import { compressImageFile } from '../utils/compressImage';

type Variant = 'avatar' | 'cover';

export function ImageUploadPreview({
  label,
  variant,
  file,
  existingUrl,
  onChange,
}: {
  label: string;
  variant: Variant;
  file: File | null;
  existingUrl?: string | null;
  onChange: (file: File | null) => void;
}) {
  const objectUrl = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);

  useEffect(() => {
    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [objectUrl]);

  const hasPreview = !!(objectUrl || existingUrl);

  return (
    <div className="field image-upload-field">
      <label>{label}</label>
      <div className={`image-upload-preview image-upload-preview--${variant}`}>
        <div className="image-upload-preview-frame">
          {objectUrl ? (
            <img src={objectUrl} alt="" className="image-upload-preview-img" />
          ) : existingUrl ? (
            <AuthImage src={existingUrl} alt="" className="image-upload-preview-img" />
          ) : (
            <div className="image-upload-preview-placeholder" aria-hidden>
              {variant === 'cover' ? 'Обложка номинации' : 'Фото номинанта'}
            </div>
          )}
        </div>
        <p className="field-hint image-upload-preview-hint">
          Так изображение будет показано в приложении.
        </p>
        <label className="btn btn-ghost image-upload-btn">
          {hasPreview ? 'Заменить файл' : 'Выбрать изображение'}
          <input
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const picked = e.target.files?.[0] || null;
              e.target.value = '';
              if (!picked) {
                onChange(null);
                return;
              }
              void compressImageFile(picked).then(onChange);
            }}
          />
        </label>
        {file && (
          <button
            className="btn btn-ghost btn-compact image-upload-clear"
            type="button"
            onClick={() => onChange(null)}
          >
            Отменить выбор файла
          </button>
        )}
      </div>
    </div>
  );
}