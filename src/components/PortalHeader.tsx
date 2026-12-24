import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { PORTAL_LOGO_URL, PORTAL_NAME, type ArticleCategory } from '../types';

export type NavSection = 'Capa' | ArticleCategory;

const NAV_ITEMS: NavSection[] = ['Capa', 'Cidades', 'Política', 'Cultura', 'Esportes'];

interface PortalHeaderProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  onOpenAdmin: () => void;
  isAdminSignedIn: boolean;
}

export function PortalHeader({
  activeSection,
  onSelectSection,
  onOpenAdmin,
  isAdminSignedIn,
}: PortalHeaderProps) {
  const [logoFailed, setLogoFailed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleNav = (section: NavSection) => {
    onSelectSection(section);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 bg-paper/95 backdrop-blur-sm border-b border-rule">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-8">
        {/* Zone 1: Brand Logo & Wordmark */}
        <button
          type="button"
          onClick={() => handleNav('Capa')}
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-crimson"
          aria-label={`${PORTAL_NAME} — Ir para a capa`}
        >
          {!logoFailed && (
            <img
              src={PORTAL_LOGO_URL}
              alt={PORTAL_NAME}
              referrerPolicy="no-referrer"
              onError={() => setLogoFailed(true)}
              className="h-10 sm:h-11 w-10 sm:w-11 object-contain rounded-full shrink-0"
            />
          )}
          <span className="font-editorial-display text-2xl sm:text-[26px] font-extrabold tracking-tight text-ink whitespace-nowrap">
            {PORTAL_NAME}
          </span>
        </button>

        {/* Zone 2: 5 clean single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium" aria-label="Editorias principais">
          {NAV_ITEMS.map((item) => {
            const active = activeSection === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => handleNav(item)}
                className={`relative py-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  active
                    ? 'text-crimson font-semibold after:content-[""] after:absolute after:left-0 after:right-0 after:-bottom-[1px] after:h-[2px] after:bg-crimson'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                {item}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary Action */}
        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={onOpenAdmin}
            className="hidden sm:inline-flex items-center px-4 py-2 text-xs font-semibold tracking-wide bg-ink text-white hover:bg-crimson transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            {isAdminSignedIn ? 'Painel Admin' : 'Área Admin'}
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="md:hidden p-2 text-ink hover:text-crimson transition-colors cursor-pointer"
            aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="md:hidden border-t border-rule bg-paper px-4 py-4 space-y-1">
          {NAV_ITEMS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => handleNav(item)}
              className={`block w-full text-left px-3 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                activeSection === item
                  ? 'text-crimson bg-paper-muted font-semibold'
                  : 'text-ink hover:bg-paper-muted'
              }`}
            >
              {item}
            </button>
          ))}
          <div className="pt-3 mt-2 border-t border-rule">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAdmin();
              }}
              className="w-full px-4 py-2.5 text-xs font-semibold tracking-wide bg-ink text-white hover:bg-crimson transition-colors cursor-pointer"
            >
              {isAdminSignedIn ? 'Painel Admin' : 'Área Admin'}
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
