import { ArrowRight, Search, X } from 'lucide-react';
import { memo, useMemo, useState } from 'react';
import { formatRelativeDatePt } from '../lib/validation';
import { ARTICLE_CATEGORIES, type Article, type ArticleCategory } from '../types';
import { EditorialImage } from './EditorialImage';
import { SocialShareBar } from './SocialShareBar';

interface NewsFrontPageProps {
  articles: Article[];
  activeCategory: ArticleCategory | 'Capa';
  onSelectCategory: (cat: ArticleCategory | 'Capa') => void;
  onOpenArticle: (article: Article) => void;
}

const ArticleCard = memo(function ArticleCard({
  item,
  onOpenArticle,
}: {
  item: Article;
  onOpenArticle: (article: Article) => void;
}) {
  return (
    <article className="flex flex-col justify-between group">
      <div>
        <button
          type="button"
          onClick={() => onOpenArticle(item)}
          className="block w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-crimson"
        >
          <EditorialImage
            src={item.imageUrl}
            alt={item.title}
            aspectClassName="aspect-[4/3]"
          />
        </button>

        <div className="mt-4">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-ink-muted mb-2">
            <span className="font-semibold text-crimson">{item.category}</span>
            {item.city && (
              <>
                <span aria-hidden="true">·</span>
                <span>{item.city}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span>{formatRelativeDatePt(item.createdAtMs)}</span>
          </div>

          <button
            type="button"
            onClick={() => onOpenArticle(item)}
            className="block text-left cursor-pointer"
          >
            <h3 className="font-editorial-display text-xl font-bold text-ink leading-snug group-hover:text-crimson transition-colors">
              {item.title}
            </h3>
          </button>

          <p className="mt-2 text-sm text-ink-secondary leading-relaxed line-clamp-3">
            {item.subtitle}
          </p>
        </div>
      </div>

      <div className="mt-4 pt-3 border-t border-rule flex items-center justify-between gap-3">
        <span className="text-xs text-ink-muted truncate">{item.authorName}</span>
        <SocialShareBar title={item.title} articleId={item.id} compact />
      </div>
    </article>
  );
});

export const NewsFrontPage = memo(function NewsFrontPage({
  articles,
  activeCategory,
  onSelectCategory,
  onOpenArticle,
}: NewsFrontPageProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return articles.filter((a) => {
      const catMatch = activeCategory === 'Capa' || a.category === activeCategory;
      if (!catMatch) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.subtitle.toLowerCase().includes(q) ||
        a.city.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.authorName.toLowerCase().includes(q)
      );
    });
  }, [articles, activeCategory, searchQuery]);

  const isFrontView = activeCategory === 'Capa' && !searchQuery.trim();
  const leadArticle = useMemo(() => {
    if (!isFrontView || filtered.length === 0) return null;
    return filtered.find((a) => a.featured) || filtered[0];
  }, [filtered, isFrontView]);

  const remaining = useMemo(() => {
    if (!leadArticle) return filtered;
    return filtered.filter((a) => a.id !== leadArticle.id);
  }, [filtered, leadArticle]);

  const latestDigest = remaining.slice(0, 4);
  const secondaryGrid = remaining.slice(0, 3);
  const regionalStream = remaining.slice(3);

  const mostRead = useMemo(() => {
    return [...articles]
      .sort((a, b) => b.viewsCount - a.viewsCount || b.createdAtMs - a.createdAtMs)
      .slice(0, 5);
  }, [articles]);

  const tickerItems = useMemo(() => articles.slice(0, 6), [articles]);

  const categoryCounts = useMemo(() => {
    const map: Partial<Record<ArticleCategory, number>> = {};
    for (const art of articles) {
      map[art.category] = (map[art.category] ?? 0) + 1;
    }
    return map;
  }, [articles]);

  return (
    <main>
      {/* Live Headlines Ticker Strip */}
      {isFrontView && tickerItems.length > 0 && (
        <div className="border-b border-rule bg-paper-surface overflow-hidden ticker-wrapper">
          <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 flex items-center gap-4">
            <span className="py-2.5 text-[11px] font-bold tracking-wider uppercase text-crimson whitespace-nowrap shrink-0 border-r border-rule pr-4">
              Giro rápido
            </span>
            <div className="overflow-hidden flex-1 py-2.5">
              <div className="ticker-track items-center gap-8 text-xs text-ink-secondary">
                {[...tickerItems, ...tickerItems].map((item, idx) => (
                  <button
                    key={`${item.id}-${idx}`}
                    type="button"
                    onClick={() => onOpenArticle(item)}
                    className="inline-flex items-center gap-2 hover:text-crimson transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <span className="font-semibold text-ink">{item.category}:</span>
                    <span>{item.title}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 pt-7 pb-10">
        {/* Hero Broadsheet Split */}
        {isFrontView && leadArticle && (
          <section className="pb-12 border-b-2 border-ink" aria-label="Destaque principal">
            <div className="grid lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
              {/* Lead Story — 8 columns */}
              <article className="lg:col-span-8 flex flex-col justify-between group">
                <div>
                  <button
                    type="button"
                    onClick={() => onOpenArticle(leadArticle)}
                    className="block w-full text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-crimson"
                  >
                    <EditorialImage
                      src={leadArticle.imageUrl}
                      alt={leadArticle.title}
                      aspectClassName="aspect-[16/9]"
                      priority
                    />
                  </button>

                  <div className="mt-5">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted mb-2.5">
                      <span className="font-semibold text-crimson">{leadArticle.category}</span>
                      {leadArticle.city && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{leadArticle.city}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{formatRelativeDatePt(leadArticle.createdAtMs)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{leadArticle.readTimeMinutes} min de leitura</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenArticle(leadArticle)}
                      className="block text-left cursor-pointer"
                    >
                      <h1 className="font-editorial-display text-3xl sm:text-4xl lg:text-[46px] font-bold text-ink leading-[1.1] tracking-tight group-hover:text-crimson transition-colors">
                        {leadArticle.title}
                      </h1>
                    </button>

                    {leadArticle.subtitle && (
                      <p className="mt-3.5 font-editorial-body text-base sm:text-[18px] text-ink-secondary leading-relaxed max-w-2xl">
                        {leadArticle.subtitle}
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-rule flex flex-wrap items-center justify-between gap-4">
                  <span className="text-xs text-ink-muted">
                    Por <span className="font-medium text-ink">{leadArticle.authorName}</span>
                  </span>
                  <div className="flex items-center gap-5">
                    <SocialShareBar title={leadArticle.title} articleId={leadArticle.id} compact />
                    <button
                      type="button"
                      onClick={() => onOpenArticle(leadArticle)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink hover:text-crimson transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Ler reportagem
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>

              {/* Right Column — Últimas da Redação */}
              <aside className="lg:col-span-4 lg:border-l lg:border-rule lg:pl-8 flex flex-col">
                <div className="pb-3 border-b-2 border-ink flex items-baseline justify-between">
                  <h2 className="font-editorial-display text-xl font-bold text-ink">
                    Últimas da Redação
                  </h2>
                  <span className="text-[11px] text-ink-muted tabular-nums">
                    {articles.length} no ar
                  </span>
                </div>

                <div className="divide-y divide-rule flex-1">
                  {latestDigest.map((item, idx) => (
                    <article key={item.id} className="py-5 first:pt-4 last:pb-0 group">
                      <button
                        type="button"
                        onClick={() => onOpenArticle(item)}
                        className="w-full text-left cursor-pointer flex items-start gap-3.5"
                      >
                        <span className="font-editorial-display text-2xl font-bold text-rule-strong tabular-nums leading-none pt-0.5 shrink-0">
                          0{idx + 1}.
                        </span>
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-ink-muted mb-1">
                            <span className="font-semibold text-crimson">{item.category}</span>
                            {item.city && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{item.city}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>{formatRelativeDatePt(item.createdAtMs)}</span>
                          </div>
                          <h3 className="font-editorial-display text-[17px] font-bold text-ink leading-snug group-hover:text-crimson transition-colors">
                            {item.title}
                          </h3>
                          <p className="mt-1.5 text-xs text-ink-secondary line-clamp-2 leading-relaxed">
                            {item.subtitle}
                          </p>
                        </div>
                      </button>
                    </article>
                  ))}
                </div>
              </aside>
            </div>
          </section>
        )}

        {/* Editorial Filter & Search Bar */}
        <section
          className="py-5 border-b border-rule flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4"
          aria-label="Filtrar editorias e buscar notícias"
        >
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 lg:pb-0">
            <button
              type="button"
              onClick={() => onSelectCategory('Capa')}
              className={`px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                activeCategory === 'Capa'
                  ? 'bg-ink text-white'
                  : 'text-ink-secondary hover:text-ink hover:bg-paper-muted'
              }`}
            >
              Todas ({articles.length})
            </button>
            {ARTICLE_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => onSelectCategory(category)}
                className={`px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  activeCategory === category
                    ? 'bg-ink text-white'
                    : 'text-ink-secondary hover:text-ink hover:bg-paper-muted'
                }`}
              >
                {category}
                {(categoryCounts[category] ?? 0) > 0 && (
                  <span className="ml-1 opacity-65 tabular-nums">
                    {categoryCounts[category]}
                  </span>
                )}
              </button>
            ))}
          </div>

          <div className="relative w-full lg:w-80 shrink-0">
            <Search
              className="w-4 h-4 text-ink-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Buscar manchete, autor ou cidade..."
              aria-label="Buscar notícias"
              className="w-full pl-9 pr-8 py-2 text-xs bg-paper-surface border border-rule text-ink placeholder:text-ink-muted focus:outline-none focus:border-ink"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-muted hover:text-ink cursor-pointer"
                aria-label="Limpar busca"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </section>

        {/* Secondary Features & Most Read Ranking */}
        {isFrontView ? (
          <>
            {secondaryGrid.length > 0 && (
              <section className="py-12 border-b border-rule" aria-label="Destaques por editoria">
                <div className="flex items-baseline justify-between mb-7">
                  <h2 className="font-editorial-display text-2xl sm:text-[28px] font-bold text-ink">
                    Destaques da Edição
                  </h2>
                  <span className="text-xs text-ink-muted">Cobertura especial Noticiáveis</span>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8 lg:gap-9">
                  {secondaryGrid.map((item) => (
                    <ArticleCard key={item.id} item={item} onOpenArticle={onOpenArticle} />
                  ))}
                </div>
              </section>
            )}

            {/* Split: Regional Stream (8 cols) + Mais Lidas Ranking (4 cols) */}
            <section className="pt-12 grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
              <div className="lg:col-span-8">
                <div className="pb-3 border-b-2 border-ink flex items-baseline justify-between mb-6">
                  <h2 className="font-editorial-display text-2xl font-bold text-ink">
                    Economia, Oportunidades e Cotidiano
                  </h2>
                  <span className="text-xs text-ink-muted tabular-nums">
                    {regionalStream.length} {regionalStream.length === 1 ? 'reportagem' : 'reportagens'}
                  </span>
                </div>

                {regionalStream.length > 0 ? (
                  <div className="divide-y divide-rule">
                    {regionalStream.map((item) => (
                      <article
                        key={item.id}
                        className="py-7 first:pt-0 grid sm:grid-cols-12 gap-6 items-center group"
                      >
                        <div className="sm:col-span-5">
                          <button
                            type="button"
                            onClick={() => onOpenArticle(item)}
                            className="block w-full cursor-pointer"
                          >
                            <EditorialImage
                              src={item.imageUrl}
                              alt={item.title}
                              aspectClassName="aspect-[4/3]"
                            />
                          </button>
                        </div>
                        <div className="sm:col-span-7">
                          <div className="flex flex-wrap items-center gap-2 text-xs text-ink-muted mb-2">
                            <span className="font-semibold text-crimson">{item.category}</span>
                            {item.city && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span>{item.city}</span>
                              </>
                            )}
                            <span aria-hidden="true">·</span>
                            <span>{formatRelativeDatePt(item.createdAtMs)}</span>
                          </div>

                          <button
                            type="button"
                            onClick={() => onOpenArticle(item)}
                            className="block text-left cursor-pointer"
                          >
                            <h3 className="font-editorial-display text-[22px] font-bold text-ink leading-tight group-hover:text-crimson transition-colors">
                              {item.title}
                            </h3>
                          </button>

                          <p className="mt-2 font-editorial-body text-[15px] text-ink-secondary leading-relaxed line-clamp-3">
                            {item.subtitle}
                          </p>

                          <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
                            <span className="text-xs text-ink-muted">Por {item.authorName}</span>
                            <SocialShareBar title={item.title} articleId={item.id} compact />
                          </div>
                        </div>
                      </article>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-ink-muted py-6">
                    Adicione novas reportagens no Painel Admin para ampliar este caderno.
                  </p>
                )}
              </div>

              {/* Mais Lidas Ranking */}
              <aside className="lg:col-span-4 lg:sticky lg:top-24 border-t-2 border-ink pt-3">
                <div className="flex items-baseline justify-between mb-4">
                  <h2 className="font-editorial-display text-xl font-bold text-ink">
                    Mais Lidas
                  </h2>
                  <span className="text-[11px] text-ink-muted">Ranking</span>
                </div>

                <ol className="divide-y divide-rule">
                  {mostRead.map((item, idx) => (
                    <li key={item.id} className="py-4 first:pt-1">
                      <button
                        type="button"
                        onClick={() => onOpenArticle(item)}
                        className="w-full text-left flex items-start gap-4 group cursor-pointer"
                      >
                        <span className="font-editorial-display text-3xl font-extrabold text-crimson/25 group-hover:text-crimson transition-colors tabular-nums leading-none shrink-0 w-8">
                          {idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[11px] text-ink-muted mb-1">
                            <span className="font-semibold text-ink-secondary">{item.category}</span>
                            {' · '}
                            <span className="tabular-nums">{item.viewsCount.toLocaleString('pt-BR')} leituras</span>
                          </p>
                          <h3 className="font-editorial-display text-[15px] font-bold text-ink leading-snug group-hover:text-crimson transition-colors">
                            {item.title}
                          </h3>
                        </div>
                      </button>
                    </li>
                  ))}
                </ol>
              </aside>
            </section>
          </>
        ) : (
          <section className="py-10" aria-label="Resultados da editoria">
            <div className="flex items-baseline justify-between mb-8">
              <h1 className="font-editorial-display text-3xl font-bold text-ink">
                {activeCategory === 'Capa' ? 'Resultados da busca' : activeCategory}
              </h1>
              <span className="text-xs text-ink-muted tabular-nums">
                {filtered.length} {filtered.length === 1 ? 'notícia' : 'notícias'}
              </span>
            </div>

            {filtered.length === 0 ? (
              <div className="py-16 text-center border border-dashed border-rule">
                <p className="font-editorial-display text-xl font-bold text-ink mb-2">
                  Nenhuma reportagem encontrada
                </p>
                <p className="text-sm text-ink-secondary mb-5">
                  Tente buscar por outro termo ou retornar à capa principal do Noticiáveis.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    onSelectCategory('Capa');
                  }}
                  className="px-5 py-2.5 text-xs font-semibold bg-ink text-white hover:bg-crimson transition-colors cursor-pointer"
                >
                  Ver todas as notícias
                </button>
              </div>
            ) : (
              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-8">
                {filtered.map((item) => (
                  <ArticleCard key={item.id} item={item} onOpenArticle={onOpenArticle} />
                ))}
              </div>
            )}
          </section>
        )}
      </div>
    </main>
  );
});
