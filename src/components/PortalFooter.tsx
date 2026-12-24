import { useState } from 'react';
import {
  ARTICLE_CATEGORIES,
  PORTAL_LOGO_URL,
  PORTAL_NAME,
  PORTAL_TAGLINE,
  type ArticleCategory,
  type PortalSettings,
} from '../types';

interface PortalFooterProps {
  settings: PortalSettings;
  onSelectCategory: (category: ArticleCategory | 'Capa') => void;
  onOpenAdmin: () => void;
}

function buildWhatsAppHref(rawNumber: string): string | null {
  const digits = rawNumber.replace(/\D/g, '');
  if (digits.length < 8) return null;
  const full = digits.startsWith('55') || digits.length > 11 ? digits : `55${digits}`;
  return `https://wa.me/${full}`;
}

export function PortalFooter({ settings, onSelectCategory, onOpenAdmin }: PortalFooterProps) {
  const [logoFailed, setLogoFailed] = useState(false);
  const waHref = buildWhatsAppHref(settings.whatsappNumber);
  const hasEmail = settings.contactEmail.trim().length > 0;

  return (
    <footer className="border-t-2 border-ink bg-paper-muted/60 mt-16">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10 pb-10 border-b border-rule">
          <div className="md:col-span-5">
            <div className="flex items-center gap-3 mb-4">
              {!logoFailed && (
                <img
                  src={PORTAL_LOGO_URL}
                  alt={PORTAL_NAME}
                  referrerPolicy="no-referrer"
                  onError={() => setLogoFailed(true)}
                  className="h-14 w-14 object-contain rounded-full shrink-0"
                />
              )}
              <div>
                <p className="font-editorial-display text-3xl font-extrabold text-ink leading-none">
                  {PORTAL_NAME}
                </p>
                <p className="text-xs text-crimson font-medium mt-1">
                  {PORTAL_TAGLINE}
                </p>
              </div>
            </div>
            <p className="text-sm text-ink-secondary leading-relaxed max-w-sm">
              Portal de notícias com cobertura ágil, política, cultura, esportes, economia, oportunidades e serviço ao leitor com credibilidade e transparência.
            </p>
          </div>

          <div className="md:col-span-3">
            <h4 className="text-xs font-semibold tracking-wider text-ink mb-4">Editorias</h4>
            <ul className="space-y-2 text-sm text-ink-secondary">
              <li>
                <button
                  type="button"
                  onClick={() => onSelectCategory('Capa')}
                  className="hover:text-crimson transition-colors cursor-pointer"
                >
                  Capa principal
                </button>
              </li>
              {ARTICLE_CATEGORIES.map((cat) => (
                <li key={cat}>
                  <button
                    type="button"
                    onClick={() => onSelectCategory(cat)}
                    className="hover:text-crimson transition-colors cursor-pointer"
                  >
                    {cat}
                  </button>
                </li>
              ))}
            </ul>
          </div>

          <div className="md:col-span-4 space-y-4">
            <div>
              <h4 className="text-xs font-semibold tracking-wider text-ink mb-3">
                Contato e Redação
              </h4>
              <div className="space-y-2 text-sm text-ink-secondary">
                {waHref ? (
                  <p>
                    WhatsApp:{' '}
                    <a
                      href={waHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-ink font-medium hover:text-crimson transition-colors tabular-nums"
                    >
                      {settings.whatsappNumber}
                    </a>
                  </p>
                ) : (
                  <p className="text-xs text-ink-muted">
                    Configure o número de WhatsApp em{' '}
                    <button
                      type="button"
                      onClick={onOpenAdmin}
                      className="text-crimson font-medium hover:underline cursor-pointer"
                    >
                      Painel Admin → Plantão &amp; Edição
                    </button>
                    .
                  </p>
                )}

                {hasEmail && (
                  <p>
                    E-mail:{' '}
                    <a
                      href={`mailto:${settings.contactEmail.trim()}`}
                      className="text-ink hover:text-crimson transition-colors break-all"
                    >
                      {settings.contactEmail.trim()}
                    </a>
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-ink-muted">
          <p>© {new Date().getFullYear()} {PORTAL_NAME}. Todos os direitos reservados.</p>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="hover:text-crimson transition-colors cursor-pointer"
          >
            Painel Administrativo
          </button>
        </div>
      </div>
    </footer>
  );
}
