import { Newspaper } from 'lucide-react';
import { useState } from 'react';
import { isSafeImageUrl } from '../lib/validation';

interface EditorialImageProps {
  src: string;
  alt: string;
  className?: string;
  aspectClassName?: string;
  priority?: boolean;
}

export function EditorialImage({
  src,
  alt,
  className = '',
  aspectClassName = 'aspect-[4/3]',
  priority = false,
}: EditorialImageProps) {
  const [failed, setFailed] = useState(false);
  const validSrc = src && isSafeImageUrl(src);

  if (!validSrc || failed) {
    return (
      <div
        className={`relative overflow-hidden bg-gradient-to-br from-[#EBE6DD] via-[#E1DCD2] to-[#D4CEC2] flex flex-col items-center justify-center p-6 text-center ${aspectClassName} ${className}`}
        role="img"
        aria-label={alt}
      >
        <Newspaper className="w-8 h-8 text-ink-muted mb-2 opacity-60" aria-hidden="true" />
        <span className="font-editorial-display text-sm font-semibold text-ink-secondary line-clamp-2 max-w-xs">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <div className={`relative overflow-hidden bg-paper-muted ${aspectClassName} ${className}`}>
      <img
        src={src}
        alt={alt}
        loading={priority ? 'eager' : 'lazy'}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
      />
    </div>
  );
}
