import { ArrowLeft } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { WeatherState } from '../hooks/useLocalWeather';
import { formatFullDatePt, formatRelativeDatePt } from '../lib/validation';
import type { Article } from '../types';
import { CommentsSection } from './CommentsSection';
import { EditorialImage } from './EditorialImage';
import { SocialShareBar } from './SocialShareBar';

interface ArticleViewProps {
  article: Article;
  relatedArticles: Article[];
  weather: WeatherState;
  onBack: () => void;
  onOpenArticle: (article: Article) => void;
}

function renderArticleBlocks(content: string) {
  const blocks = content
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks.map((block, index) => {
    if (block.startsWith('## ')) {
      return (
        <h2
          key={index}
          className="font-editorial-display text-2xl sm:text-[26px] font-bold text-ink mt-9 mb-3 leading-tight"
        >
          {block.replace(/^##\s+/, '')}
        </h2>
      );
    }

    if (block.startsWith('> ')) {
      const quoteText = block.replace(/^>\s+/, '').replace(/^["“]|["”]$/g, '');
      return (
        <blockquote
          key={index}
          className="my-8 py-6 border-y border-rule text-center font-editorial-display italic text-xl sm:text-2xl text-ink leading-snug max-w-xl mx-auto"
        >
          “{quoteText}”
        </blockquote>
      );
    }

    return (
      <p
        key={index}
        className={`font-editorial-body text-[17px] sm:text-[18px] text-[#22201E] leading-[1.8] mb-5 ${
          index === 0 ? 'article-dropcap' : ''
        }`}
      >
        {block}
      </p>
    );
  });
}

export function ArticleView({
  article,
  relatedArticles,
  weather,
  onBack,
  onOpenArticle,
}: ArticleViewProps) {
  const [readProgress, setReadProgress] = useState(0);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    const handleScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      if (docHeight <= 0) {
        setReadProgress(1);
        return;
      }
      setReadProgress(Math.min(1, Math.max(0, window.scrollY / docHeight)));
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [article.id]);

  return (
    <article className="relative">
      {/* Subtle compositor-only reading progress line */}
      <div
        className="fixed top-0 left-0 right-0 h-[3px] bg-crimson origin-left z-50 pointer-events-none"
        style={{ transform: `scaleX(${readProgress})` }}
        aria-hidden="true"
      />

      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-16">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 text-xs font-medium text-ink-secondary hover:text-crimson transition-colors mb-8 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar para a capa
        </button>

        {/* Article Header */}
        <header className="max-w-4xl">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-ink-muted mb-3">
            <span className="text-crimson font-semibold">{article.category}</span>
            {article.city && (
              <>
                <span aria-hidden="true">·</span>
                <span>{article.city}</span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{article.readTimeMinutes} min de leitura</span>
          </div>

          <h1 className="font-editorial-display text-3xl sm:text-4xl lg:text-[46px] font-bold text-ink leading-[1.12] tracking-tight mb-4">
            {article.title}
          </h1>

          {article.subtitle && (
            <p className="font-editorial-body text-lg sm:text-xl text-ink-secondary leading-relaxed mb-6 max-w-3xl">
              {article.subtitle}
            </p>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 py-4 border-y border-rule">
            <div className="text-xs text-ink-secondary space-y-0.5">
              <p>
                Por <span className="font-semibold text-ink">{article.authorName}</span>
              </p>
              <p className="text-ink-muted">{formatFullDatePt(article.createdAtMs)}</p>
            </div>
            <SocialShareBar title={article.title} articleId={article.id} />
          </div>
        </header>

        {/* Asymmetric 70/30 reading canvas */}
        <div className="mt-8 grid lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          <div className="lg:col-span-8">
            <figure className="mb-8">
              <EditorialImage
                src={article.imageUrl}
                alt={article.title}
                aspectClassName="aspect-[16/9]"
                priority
              />
              {article.imageCaption && (
                <figcaption className="mt-2.5 text-xs font-editorial-body italic text-ink-muted">
                  {article.imageCaption}
                </figcaption>
              )}
            </figure>

            <div className="max-w-[68ch]">
              {renderArticleBlocks(article.content)}
            </div>

            <div className="mt-10 pt-6 border-t border-rule flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <p className="text-xs font-semibold text-ink">Gostou desta reportagem? Compartilhe:</p>
              <SocialShareBar title={article.title} articleId={article.id} />
            </div>

            <CommentsSection articleId={article.id} isPreviewArticle={article.isPreview} />
          </div>

          {/* Right Editorial Margin Sidebar */}
          <aside className="lg:col-span-4 space-y-8 lg:sticky lg:top-24">
            <div className="border-t-2 border-ink pt-4">
              <h3 className="font-editorial-display text-lg font-bold text-ink mb-4">
                Leia também
              </h3>
              <div className="divide-y divide-rule">
                {relatedArticles.slice(0, 4).map((rel, idx) => (
                  <button
                    key={rel.id}
                    type="button"
                    onClick={() => onOpenArticle(rel)}
                    className="w-full text-left py-4 first:pt-0 group cursor-pointer block"
                  >
                    <div className="flex items-start gap-3">
                      <span className="font-editorial-display text-lg font-semibold text-rule-strong tabular-nums leading-none mt-0.5">
                        0{idx + 1}.
                      </span>
                      <div>
                        <p className="text-xs text-ink-muted mb-1">
                          <span className="text-crimson font-medium">{rel.category}</span>
                          {' · '}
                          {formatRelativeDatePt(rel.createdAtMs)}
                        </p>
                        <p className="font-editorial-display text-[15px] font-bold text-ink leading-snug group-hover:text-crimson transition-colors">
                          {rel.title}
                        </p>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="border border-rule bg-paper-surface p-5">
              <p className="text-xs font-semibold text-ink mb-1">
                Tempo em {weather.city}
                {weather.region ? `, ${weather.region}` : ''}
              </p>
              <div className="flex items-baseline gap-2.5 mt-2">
                <span className="font-editorial-display text-3xl font-bold text-ink tabular-nums">
                  {weather.temperature !== null ? `${weather.temperature}°C` : '--°C'}
                </span>
                <span className="text-xs text-ink-secondary">{weather.conditionLabel}</span>
              </div>
              {weather.humidity !== null && weather.windSpeed !== null && (
                <p className="text-xs text-ink-muted mt-2 tabular-nums">
                  Sensação {weather.apparentTemperature}°C · Umidade {weather.humidity}% · Vento {weather.windSpeed} km/h
                </p>
              )}
            </div>
          </aside>
        </div>
      </div>
    </article>
  );
}
