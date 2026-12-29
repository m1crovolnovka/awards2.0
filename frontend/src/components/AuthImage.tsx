import { useEffect, useState } from 'react';
import { getCachedImageUrl, peekCachedImageUrl } from '../api/imageCache';

export function AuthImage({
  src,
  alt,
  className,
  priority = false,
}: {
  src: string | null | undefined;
  alt: string;
  className?: string;
  /** Skip lazy loading for above-the-fold covers */
  priority?: boolean;
}) {
  const [url, setUrl] = useState<string | null>(() => peekCachedImageUrl(src));
  const [shown, setShown] = useState(() => Boolean(peekCachedImageUrl(src)));

  useEffect(() => {
    let active = true;
    const peeked = peekCachedImageUrl(src);
    if (peeked) {
      setUrl(peeked);
      setShown(true);
      return;
    }
    setUrl(null);
    setShown(false);
    if (!src) return;

    void getCachedImageUrl(src).then((next) => {
      if (!active) return;
      setUrl(next);
    });
    return () => {
      active = false;
    };
  }, [src]);

  if (!url) {
    return <div className={`auth-image-fallback auth-image-skeleton ${className || ''}`} aria-label={alt} />;
  }

  return (
    <img
      src={url}
      alt={alt}
      className={`auth-image ${shown ? 'auth-image-ready' : ''} ${className || ''}`.trim()}
      loading={priority ? 'eager' : 'lazy'}
      decoding="async"
      fetchPriority={priority ? 'high' : 'auto'}
      onLoad={() => setShown(true)}
    />
  );
}
