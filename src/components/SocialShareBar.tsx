import { Check, Link2, Share2 } from 'lucide-react';
import { useState } from 'react';

interface SocialShareBarProps {
  title: string;
  articleId: string;
  compact?: boolean;
}

function buildShareUrl(articleId: string): string {
  const base = `${window.location.origin}${window.location.pathname}`;
  return `${base}#noticia-${encodeURIComponent(articleId)}`;
}

export function SocialShareBar({ title, articleId, compact = false }: SocialShareBarProps) {
  const [copied, setCopied] = useState(false);

  const shareUrl = buildShareUrl(articleId);
  const encodedUrl = encodeURIComponent(shareUrl);
  const encodedText = encodeURIComponent(`${title} — Noticiáveis`);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      const input = document.createElement('input');
      input.value = shareUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title,
          text: `${title} — Noticiáveis`,
          url: shareUrl,
        });
      } catch {
        // User cancelled share sheet
      }
    } else {
      await handleCopy();
    }
  };

  const links = [
    {
      name: 'WhatsApp',
      href: `https://api.whatsapp.com/send?text=${encodedText}%20${encodedUrl}`,
    },
    {
      name: 'X',
      href: `https://twitter.com/intent/tweet?text=${encodedText}&url=${encodedUrl}`,
    },
    {
      name: 'Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    },
    {
      name: 'LinkedIn',
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}`,
    },
    {
      name: 'Telegram',
      href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedText}`,
    },
  ];

  if (compact) {
    return (
      <div className="flex items-center gap-3">
        <a
          href={links[0].href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-xs font-medium text-ink-muted hover:text-crimson transition-colors whitespace-nowrap shrink-0"
          aria-label="Compartilhar no WhatsApp"
        >
          WhatsApp
        </a>
        <span className="text-rule-strong" aria-hidden="true">·</span>
        <button
          type="button"
          onClick={handleNativeShare}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-ink transition-colors cursor-pointer whitespace-nowrap shrink-0"
          aria-label="Compartilhar reportagem"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-crimson" /> : <Share2 className="w-3.5 h-3.5" />}
          {copied ? 'Copiado' : 'Compartilhar'}
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {links.map((item) => (
        <a
          key={item.name}
          href={item.href}
          target="_blank"
          rel="noopener noreferrer"
          className="px-3.5 py-2 text-xs font-medium border border-rule bg-paper-surface text-ink hover:border-ink hover:bg-ink hover:text-white transition-colors whitespace-nowrap shrink-0"
        >
          {item.name}
        </a>
      ))}
      <button
        type="button"
        onClick={handleCopy}
        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium border border-rule bg-paper-surface text-ink hover:border-crimson hover:text-crimson transition-colors cursor-pointer whitespace-nowrap shrink-0"
      >
        {copied ? <Check className="w-3.5 h-3.5" /> : <Link2 className="w-3.5 h-3.5" />}
        {copied ? 'Link copiado' : 'Copiar link'}
      </button>
      {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
        <button
          type="button"
          onClick={handleNativeShare}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-ink text-white hover:bg-crimson transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Share2 className="w-3.5 h-3.5" />
          Mais opções
        </button>
      )}
    </div>
  );
}
