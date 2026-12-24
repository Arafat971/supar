// ArtImg — renders artwork images that may be stored as private Supabase
// Storage paths. Storage paths are exchanged for short-lived signed URLs;
// data:/http(s) values pass through. Missing or inaccessible images show a
// clear placeholder instead of a broken-image icon.

import React, { useEffect, useState } from 'react';
import { resolveArtworkSrc } from '../lib/storage';

interface ArtImgProps extends Omit<React.ImgHTMLAttributes<HTMLImageElement>, 'src'> {
  src: string;
  alt?: string;
}

export function ArtImg({ src, alt = '', className, ...rest }: ArtImgProps) {
  const [resolved, setResolved] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let alive = true;
    setFailed(false);
    setResolved(null);
    resolveArtworkSrc(src ?? '')
      .then((v) => {
        if (alive) setResolved(v);
      })
      .catch(() => {
        if (alive) setResolved('');
      });
    return () => {
      alive = false;
    };
  }, [src]);

  if (failed || resolved === '') {
    return (
      <div
        className={cxDefault(className)}
        role="img"
        aria-label={alt || 'Image unavailable'}
      >
        <span className="text-xl text-white/30">◇</span>
      </div>
    );
  }

  if (resolved === null) {
    return <div className={cxDefault('animate-pulse', className)} aria-hidden />;
  }

  return (
    <img
      {...rest}
      src={resolved}
      alt={alt}
      className={className}
      loading="lazy"
      onError={() => setFailed(true)}
    />
  );
}

function cxDefault(...parts: (string | false | null | undefined)[]): string {
  return parts.filter(Boolean).join(' ');
}
