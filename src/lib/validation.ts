import { ARTICLE_CATEGORIES, type ArticleCategory, type ArticleFormValues } from '../types';

export const ID_REGEX = /^[a-zA-Z0-9_-]+$/;

export function sanitizeSlugId(input: string): string {
  const base = input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 72);
  return base || 'noticia';
}

export function isSafeImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.length > 1000) return false;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/src/assets/images/')
  );
}

export function isSafeExternalUrl(url: string): boolean {
  const trimmed = url.trim();
  return trimmed.startsWith('https://') || trimmed.startsWith('http://');
}

export function validateArticleForm(values: ArticleFormValues): string | null {
  const title = values.title.trim();
  const subtitle = values.subtitle.trim();
  const content = values.content.trim();
  const city = values.city.trim();
  const imageUrl = values.imageUrl.trim();
  const imageCaption = values.imageCaption.trim();
  const authorName = values.authorName.trim();

  if (title.length < 3 || title.length > 180) {
    return 'A manchete deve ter entre 3 e 180 caracteres.';
  }
  if (subtitle.length > 320) {
    return 'A linha-fina deve ter no máximo 320 caracteres.';
  }
  if (content.length < 10 || content.length > 30000) {
    return 'O texto da reportagem deve ter entre 10 e 30.000 caracteres.';
  }
  if (!ARTICLE_CATEGORIES.includes(values.category as ArticleCategory)) {
    return 'Selecione uma editoria válida.';
  }
  if (city.length > 80) {
    return 'O município deve ter no máximo 80 caracteres.';
  }
  if (!isSafeImageUrl(imageUrl)) {
    return 'Use uma URL de imagem válida iniciando com https://, http:// ou /src/assets/images/.';
  }
  if (imageCaption.length > 240) {
    return 'A legenda da foto deve ter no máximo 240 caracteres.';
  }
  if (authorName.length < 2 || authorName.length > 100) {
    return 'O nome do autor deve ter entre 2 e 100 caracteres.';
  }
  const readTime = Number(values.readTimeMinutes);
  if (!Number.isFinite(readTime) || readTime < 1 || readTime > 60) {
    return 'O tempo de leitura deve ficar entre 1 e 60 minutos.';
  }
  return null;
}

export function validateCommentContent(content: string): string | null {
  const trimmed = content.trim();
  if (trimmed.length < 3) {
    return 'Escreva pelo menos 3 caracteres para publicar seu comentário.';
  }
  if (trimmed.length > 1500) {
    return 'O comentário deve ter no máximo 1.500 caracteres.';
  }
  return null;
}

export function estimateReadTime(content: string): number {
  const words = content.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.min(60, Math.round(words / 200)));
}

export function formatRelativeDatePt(timestampMs: number): string {
  const diffMs = Date.now() - timestampMs;
  const diffMin = Math.floor(diffMs / 60000);
  if (diffMin < 1) return 'agora mesmo';
  if (diffMin < 60) return `há ${diffMin} min`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `há ${diffHours} h`;
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(new Date(timestampMs));
}

export function formatFullDatePt(timestampMs: number): string {
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(timestampMs));
}
