import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminPanel } from './components/AdminPanel';
import { ArticleView } from './components/ArticleView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { NewsFrontPage } from './components/NewsFrontPage';
import { PortalFooter } from './components/PortalFooter';
import { PortalHeader, type NavSection } from './components/PortalHeader';
import { VirtualAssistant } from './components/VirtualAssistant';
import { WeatherClockRibbon } from './components/WeatherClockRibbon';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { INITIAL_EDITORIAL_ARTICLES } from './data/editorialSeed';
import { useLocalWeather } from './hooks/useLocalWeather';
import { fetchPortalSettings, fetchPublishedArticles } from './lib/firestoreService';
import {
  DEFAULT_CONTACT_EMAIL,
  DEFAULT_WHATSAPP_NUMBER,
  type Article,
  type ArticleCategory,
  type PortalSettings,
} from './types';

type ViewMode = 'portal' | 'article' | 'admin';

const DEFAULT_SETTINGS: PortalSettings = {
  breakingBannerActive: false,
  breakingBannerText: '',
  breakingArticleId: '',
  editionLabel: 'Noticiáveis · Edição Digital',
  whatsappNumber: DEFAULT_WHATSAPP_NUMBER,
  contactEmail: DEFAULT_CONTACT_EMAIL,
  updatedAtMs: Date.now(),
};

function PortalShell() {
  const { isAdmin } = useAuth();
  const { formattedDate, formattedTime, weather, detectLocation, selectCity } = useLocalWeather();

  const [view, setView] = useState<ViewMode>('portal');
  const [activeCategory, setActiveCategory] = useState<ArticleCategory | 'Capa'>('Capa');
  const [articles, setArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedArticleId, setSelectedArticleId] = useState<string | null>(null);
  const [settings, setSettings] = useState<PortalSettings>(DEFAULT_SETTINGS);

  const loadPortalData = useCallback(async () => {
    setLoading(true);
    try {
      const [publishedDocs, portalCfg] = await Promise.all([
        fetchPublishedArticles(),
        fetchPortalSettings(),
      ]);
      setArticles(publishedDocs.length > 0 ? publishedDocs : INITIAL_EDITORIAL_ARTICLES);
      if (portalCfg) setSettings(portalCfg);
    } catch {
      setArticles(INITIAL_EDITORIAL_ARTICLES);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPortalData();
  }, [loadPortalData]);

  // Support deep linking via #noticia-<id> for easy social media sharing
  useEffect(() => {
    const syncHash = () => {
      const hash = window.location.hash;
      if (hash.startsWith('#noticia-')) {
        const id = decodeURIComponent(hash.replace('#noticia-', ''));
        if (id) {
          setSelectedArticleId(id);
          setView('article');
        }
      }
    };
    syncHash();
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  const selectedArticle = useMemo(() => {
    if (!selectedArticleId) return null;
    return articles.find((a) => a.id === selectedArticleId) ?? null;
  }, [articles, selectedArticleId]);

  const relatedArticles = useMemo(() => {
    if (!selectedArticle) return [];
    return articles.filter((a) => a.id !== selectedArticle.id);
  }, [articles, selectedArticle]);

  const openArticle = useCallback((article: Article) => {
    setSelectedArticleId(article.id);
    setView('article');
    window.history.replaceState(null, '', `#noticia-${encodeURIComponent(article.id)}`);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handleSelectSection = useCallback((section: NavSection) => {
    setActiveCategory(section);
    setView('portal');
    setSelectedArticleId(null);
    if (window.location.hash) {
      window.history.replaceState(null, '', window.location.pathname);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenAdmin = useCallback(() => {
    setView('admin');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const breakingArticle = useMemo(() => {
    if (!settings.breakingArticleId) return null;
    return articles.find((a) => a.id === settings.breakingArticleId) ?? null;
  }, [articles, settings.breakingArticleId]);

  return (
    <div className="min-h-screen flex flex-col bg-paper text-ink">
      <WeatherClockRibbon
        formattedDate={formattedDate}
        formattedTime={formattedTime}
        weather={weather}
        editionLabel={settings.editionLabel}
        onRefreshLocation={() => {
          void detectLocation();
        }}
        onSelectCity={selectCity}
      />

      <PortalHeader
        activeSection={view === 'portal' ? activeCategory : 'Capa'}
        onSelectSection={handleSelectSection}
        onOpenAdmin={handleOpenAdmin}
        isAdminSignedIn={isAdmin}
      />

      {/* Optional Breaking / Plantão Bar configured from Admin */}
      {view === 'portal' && settings.breakingBannerActive && settings.breakingBannerText && (
        <div className="bg-crimson text-white">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-2 flex items-center justify-between gap-4 text-xs">
            <div className="flex items-center gap-3 min-w-0">
              <span className="font-bold tracking-wider uppercase shrink-0">Plantão</span>
              <span className="truncate">{settings.breakingBannerText}</span>
            </div>
            {breakingArticle && (
              <button
                type="button"
                onClick={() => openArticle(breakingArticle)}
                className="font-semibold underline underline-offset-2 shrink-0 cursor-pointer hover:opacity-85"
              >
                Ler agora
              </button>
            )}
          </div>
        </div>
      )}

      <div className="flex-1">
        {view === 'admin' ? (
          <AdminPanel
            portalSettings={settings}
            onBackToPortal={() => handleSelectSection('Capa')}
            onDataChanged={loadPortalData}
            onOpenArticle={openArticle}
          />
        ) : view === 'article' && selectedArticle ? (
          <ArticleView
            article={selectedArticle}
            relatedArticles={relatedArticles}
            weather={weather}
            onBack={() => handleSelectSection('Capa')}
            onOpenArticle={openArticle}
          />
        ) : loading ? (
          <main className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
            <div className="grid lg:grid-cols-12 gap-10 animate-pulse">
              <div className="lg:col-span-8 space-y-4">
                <div className="aspect-[16/9] bg-paper-muted" />
                <div className="h-9 bg-paper-muted w-4/5" />
                <div className="h-5 bg-paper-muted w-2/3" />
              </div>
              <div className="lg:col-span-4 space-y-5">
                <div className="h-6 bg-paper-muted w-1/2" />
                <div className="h-20 bg-paper-muted" />
                <div className="h-20 bg-paper-muted" />
                <div className="h-20 bg-paper-muted" />
              </div>
            </div>
          </main>
        ) : (
          <NewsFrontPage
            articles={articles}
            activeCategory={activeCategory}
            onSelectCategory={handleSelectSection}
            onOpenArticle={openArticle}
          />
        )}
      </div>

      <PortalFooter
        settings={settings}
        onSelectCategory={handleSelectSection}
        onOpenAdmin={handleOpenAdmin}
      />

      <VirtualAssistant
        articles={articles}
        weather={weather}
        formattedDate={formattedDate}
        formattedTime={formattedTime}
        settings={settings}
        onOpenArticle={openArticle}
        onSelectCategory={handleSelectSection}
        onOpenAdmin={handleOpenAdmin}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <PortalShell />
      </AuthProvider>
    </ErrorBoundary>
  );
}
