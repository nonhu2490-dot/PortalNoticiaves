export type ArticleCategory =
  | 'Cidades'
  | 'Política'
  | 'Cultura'
  | 'Esportes'
  | 'Economia'
  | 'Oportunidades'
  | 'Geral';

export const ARTICLE_CATEGORIES: readonly ArticleCategory[] = [
  'Cidades',
  'Política',
  'Cultura',
  'Esportes',
  'Economia',
  'Oportunidades',
  'Geral',
] as const;

export interface Article {
  id: string;
  title: string;
  subtitle: string;
  content: string;
  category: ArticleCategory;
  city: string;
  imageUrl: string;
  imageCaption: string;
  authorName: string;
  authorUid: string;
  featured: boolean;
  published: boolean;
  readTimeMinutes: number;
  viewsCount: number;
  createdAtMs: number;
  updatedAtMs: number;
  isPreview?: boolean;
}

export interface ArticleComment {
  id: string;
  articleId: string;
  authorName: string;
  authorUid: string;
  content: string;
  status: 'approved' | 'hidden';
  createdAtMs: number;
  updatedAtMs: number;
}

export interface PortalSettings {
  breakingBannerActive: boolean;
  breakingBannerText: string;
  breakingArticleId: string;
  editionLabel: string;
  whatsappNumber: string;
  contactEmail: string;
  updatedAtMs: number;
}

export interface AdminMember {
  uid: string;
  email: string;
  role: 'admin';
  addedBy: string;
  createdAtMs: number;
}

export interface ArticleFormValues {
  title: string;
  subtitle: string;
  content: string;
  category: ArticleCategory;
  city: string;
  imageUrl: string;
  imageCaption: string;
  authorName: string;
  featured: boolean;
  published: boolean;
  readTimeMinutes: number;
}

export const PORTAL_NAME = 'Noticiáveis';
export const PORTAL_TAGLINE = 'Notícia, informação e credibilidade você encontra aqui';
export const PORTAL_LOGO_URL = '/assets/aistudio/IMG-20261218-WA0002_bb9365b0.jpg';
export const DEFAULT_WHATSAPP_NUMBER = '(21) 99900-0120';
export const DEFAULT_CONTACT_EMAIL = 'notiviaveis@gmail.com';

export const BOOTSTRAP_ADMIN_EMAILS = ['nonhu2490@gmail.com', 'admin@x.com'] as const;

export const FIREBASE_CONSOLE_AUTH_URL =
  'https://console.firebase.google.com/project/intrepid-artwork-k7jcg/authentication/providers';

export const FIREBASE_CONSOLE_USERS_URL =
  'https://console.firebase.google.com/project/intrepid-artwork-k7jcg/authentication/users';

export const FIREBASE_CONSOLE_DOMAINS_URL =
  'https://console.firebase.google.com/project/intrepid-artwork-k7jcg/authentication/settings';
