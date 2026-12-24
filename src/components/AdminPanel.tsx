import { sendEmailVerification } from 'firebase/auth';
import {
  ArrowLeft,
  Bold,
  Copy,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Heading2,
  LayoutDashboard,
  List,
  LogOut,
  MessageSquare,
  Pencil,
  Plus,
  Quote,
  Settings,
  Shield,
  Star,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { EDITORIAL_GALLERY } from '../data/editorialSeed';
import {
  addAdminMember,
  createArticle,
  deleteArticle,
  deleteComment,
  fetchAdminMembers,
  fetchAllArticlesForAdmin,
  fetchCommentsForArticle,
  removeAdminMember,
  savePortalSettings,
  seedInitialArticles,
  toggleArticleField,
  updateArticle,
  updateCommentModeration,
} from '../lib/firestoreService';
import { estimateReadTime, formatRelativeDatePt, validateArticleForm } from '../lib/validation';
import {
  ARTICLE_CATEGORIES,
  FIREBASE_CONSOLE_AUTH_URL,
  FIREBASE_CONSOLE_DOMAINS_URL,
  FIREBASE_CONSOLE_USERS_URL,
  PORTAL_NAME,
  type AdminMember,
  type Article,
  type ArticleCategory,
  type ArticleComment,
  type ArticleFormValues,
  type PortalSettings,
} from '../types';
import { renderArticleBlocks } from './ArticleView';
import { EditorialImage } from './EditorialImage';

type AdminTab = 'overview' | 'articles' | 'editor' | 'comments' | 'settings' | 'admins';
type SortOption = 'newest' | 'views' | 'title';

interface AdminPanelProps {
  portalSettings: PortalSettings;
  onBackToPortal: () => void;
  onDataChanged: () => Promise<void>;
  onOpenArticle: (article: Article) => void;
}

const EMPTY_FORM: ArticleFormValues = {
  title: '',
  subtitle: '',
  content: '',
  category: 'Cidades',
  city: 'Rio de Janeiro',
  imageUrl: EDITORIAL_GALLERY[0].url,
  imageCaption: EDITORIAL_GALLERY[0].caption,
  authorName: 'Redação Noticiáveis',
  featured: false,
  published: true,
  readTimeMinutes: 3,
};

function mapAuthError(err: unknown): { message: string; showProviderGuide: boolean } {
  const code = err && typeof err === 'object' && 'code' in err ? String((err as { code: unknown }).code) : '';
  if (code === 'auth/operation-not-allowed') {
    return {
      message: 'Ative o provedor E-mail/senha no console do Firebase para entrar com e-mail.',
      showProviderGuide: true,
    };
  }
  if (code === 'auth/user-not-found' || code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
    return {
      message:
        'Usuário ou senha inválidos no Firebase Authentication. Confira os dados ou entre com Google.',
      showProviderGuide: true,
    };
  }
  if (code === 'auth/unauthorized-domain') {
    return {
      message:
        'Este domínio (ex.: Vercel) ainda não está autorizado no Firebase Authentication. Adicione-o em Domínios autorizados.',
      showProviderGuide: true,
    };
  }
  if (code === 'auth/invalid-email') {
    return { message: 'Informe um e-mail válido.', showProviderGuide: false };
  }
  if (code === 'auth/network-request-failed') {
    return { message: 'Sem conexão com o servidor de autenticação. Verifique sua internet.', showProviderGuide: false };
  }
  if (code === 'auth/popup-closed-by-user') {
    return { message: 'Login cancelado antes da confirmação.', showProviderGuide: false };
  }
  return {
    message: err instanceof Error ? err.message : 'Falha ao realizar autenticação.',
    showProviderGuide: false,
  };
}

export function AdminPanel({
  portalSettings,
  onBackToPortal,
  onDataChanged,
  onOpenArticle,
}: AdminPanelProps) {
  const {
    user,
    isAdmin,
    isBootstrapAdmin,
    checkingAdmin,
    signInWithGoogle,
    signInWithEmail,
    signOutUser,
  } = useAuth();

  // Auth form state
  const [loginEmail, setLoginEmail] = useState('admin@x.com');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authInfo, setAuthInfo] = useState('');
  const [showProviderGuide, setShowProviderGuide] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  // Dashboard state
  const [tab, setTab] = useState<AdminTab>('overview');
  const [articles, setArticles] = useState<Article[]>([]);
  const [loadingArticles, setLoadingArticles] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft' | 'featured'>('all');
  const [categoryFilter, setCategoryFilter] = useState<ArticleCategory | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [pendingBulkDelete, setPendingBulkDelete] = useState(false);
  const [seeding, setSeeding] = useState(false);

  // Editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ArticleFormValues>(EMPTY_FORM);
  const [editorMode, setEditorMode] = useState<'write' | 'preview'>('write');
  const [savingArticle, setSavingArticle] = useState(false);
  const contentRef = useRef<HTMLTextAreaElement>(null);

  // Comments moderation state
  const [selectedCommentArticleId, setSelectedCommentArticleId] = useState<string>('');
  const [comments, setComments] = useState<ArticleComment[]>([]);
  const [commentFilter, setCommentFilter] = useState<'all' | 'approved' | 'hidden'>('all');
  const [commentSearch, setCommentSearch] = useState('');
  const [loadingComments, setLoadingComments] = useState(false);

  // Settings state
  const [breakingActive, setBreakingActive] = useState(portalSettings.breakingBannerActive);
  const [breakingText, setBreakingText] = useState(portalSettings.breakingBannerText);
  const [breakingArticleId, setBreakingArticleId] = useState(portalSettings.breakingArticleId);
  const [editionLabel, setEditionLabel] = useState(portalSettings.editionLabel);
  const [whatsappNumber, setWhatsappNumber] = useState(portalSettings.whatsappNumber);
  const [contactEmail, setContactEmail] = useState(portalSettings.contactEmail);
  const [savingSettings, setSavingSettings] = useState(false);

  // Admins RBAC state
  const [admins, setAdmins] = useState<AdminMember[]>([]);
  const [newAdminUid, setNewAdminUid] = useState('');
  const [newAdminEmail, setNewAdminEmail] = useState('');

  const loadArticles = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingArticles(true);
    try {
      const list = await fetchAllArticlesForAdmin();
      setArticles(list);
      setSelectedCommentArticleId((prev) => prev || (list[0]?.id ?? ''));
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao carregar notícias do banco.',
      });
    } finally {
      setLoadingArticles(false);
    }
  }, [isAdmin]);

  const loadComments = useCallback(
    async (articleId: string) => {
      if (!articleId || !isAdmin) {
        setComments([]);
        return;
      }
      setLoadingComments(true);
      try {
        const list = await fetchCommentsForArticle(articleId, true);
        setComments(list);
      } catch {
        setComments([]);
      } finally {
        setLoadingComments(false);
      }
    },
    [isAdmin]
  );

  const loadAdmins = useCallback(async () => {
    if (!isBootstrapAdmin) return;
    try {
      const list = await fetchAdminMembers();
      setAdmins(list);
    } catch {
      setAdmins([]);
    }
  }, [isBootstrapAdmin]);

  useEffect(() => {
    if (isAdmin) {
      void loadArticles();
    }
  }, [isAdmin, loadArticles]);

  useEffect(() => {
    if (tab === 'comments' && selectedCommentArticleId) {
      void loadComments(selectedCommentArticleId);
    }
  }, [tab, selectedCommentArticleId, loadComments]);

  useEffect(() => {
    if (tab === 'admins' && isBootstrapAdmin) {
      void loadAdmins();
    }
  }, [tab, isBootstrapAdmin, loadAdmins]);

  useEffect(() => {
    setBreakingActive(portalSettings.breakingBannerActive);
    setBreakingText(portalSettings.breakingBannerText);
    setBreakingArticleId(portalSettings.breakingArticleId);
    setEditionLabel(portalSettings.editionLabel);
    setWhatsappNumber(portalSettings.whatsappNumber);
    setContactEmail(portalSettings.contactEmail);
  }, [portalSettings]);

  const stats = useMemo(() => {
    const totalViews = articles.reduce((sum, a) => sum + (a.viewsCount || 0), 0);
    return {
      total: articles.length,
      published: articles.filter((a) => a.published).length,
      drafts: articles.filter((a) => !a.published).length,
      featured: articles.filter((a) => a.featured).length,
      totalViews,
    };
  }, [articles]);

  const categoryBreakdown = useMemo(() => {
    const counts = new Map<ArticleCategory, number>();
    for (const cat of ARTICLE_CATEGORIES) counts.set(cat, 0);
    for (const art of articles) {
      counts.set(art.category, (counts.get(art.category) ?? 0) + 1);
    }
    const maxCount = Math.max(1, ...counts.values());
    return ARTICLE_CATEGORIES.map((cat) => {
      const count = counts.get(cat) ?? 0;
      const pct = Math.round((count / maxCount) * 100);
      return { category: cat, count, pct };
    });
  }, [articles]);

  const topArticles = useMemo(() => {
    return [...articles]
      .sort((a, b) => b.viewsCount - a.viewsCount || b.createdAtMs - a.createdAtMs)
      .slice(0, 5);
  }, [articles]);

  const filteredArticles = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = articles.filter((a) => {
      if (statusFilter === 'published' && !a.published) return false;
      if (statusFilter === 'draft' && a.published) return false;
      if (statusFilter === 'featured' && !a.featured) return false;
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.city.toLowerCase().includes(q) ||
        a.authorName.toLowerCase().includes(q)
      );
    });

    if (sortBy === 'views') {
      return [...list].sort((a, b) => b.viewsCount - a.viewsCount);
    }
    if (sortBy === 'title') {
      return [...list].sort((a, b) => a.title.localeCompare(b.title, 'pt-BR'));
    }
    return [...list].sort((a, b) => b.updatedAtMs - a.updatedAtMs);
  }, [articles, statusFilter, categoryFilter, sortBy, search]);

  const filteredComments = useMemo(() => {
    const q = commentSearch.trim().toLowerCase();
    return comments.filter((c) => {
      if (commentFilter !== 'all' && c.status !== commentFilter) return false;
      if (!q) return true;
      return (
        c.authorName.toLowerCase().includes(q) ||
        c.content.toLowerCase().includes(q)
      );
    });
  }, [comments, commentFilter, commentSearch]);

  const wordCount = useMemo(() => {
    return form.content.trim().split(/\s+/).filter(Boolean).length;
  }, [form.content]);

  const insertFormatting = (before: string, after: string = '', placeholder: string = 'texto') => {
    const el = contentRef.current;
    if (!el) {
      setForm((prev) => ({ ...prev, content: `${prev.content}${before}${placeholder}${after}` }));
      return;
    }
    const start = el.selectionStart;
    const end = el.selectionEnd;
    const selected = form.content.slice(start, end) || placeholder;
    const nextContent =
      form.content.slice(0, start) + before + selected + after + form.content.slice(end);
    setForm((prev) => ({ ...prev, content: nextContent }));
    window.setTimeout(() => {
      el.focus();
      el.setSelectionRange(start + before.length, start + before.length + selected.length);
    }, 0);
  };

  const handleGoogleLogin = async () => {
    setAuthError('');
    setAuthInfo('');
    setShowProviderGuide(false);
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      const mapped = mapAuthError(err);
      setAuthError(mapped.message);
      setShowProviderGuide(mapped.showProviderGuide);
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthInfo('');
    setShowProviderGuide(false);
    setAuthBusy(true);
    try {
      await signInWithEmail(loginEmail, loginPassword);
      setLoginPassword('');
    } catch (err) {
      const mapped = mapAuthError(err);
      setAuthError(mapped.message);
      setShowProviderGuide(mapped.showProviderGuide);
    } finally {
      setAuthBusy(false);
    }
  };

  const startNewArticle = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setEditorMode('write');
    setFeedback(null);
    setTab('editor');
  };

  const startEditArticle = (article: Article) => {
    setEditingId(article.id);
    setForm({
      title: article.title,
      subtitle: article.subtitle,
      content: article.content,
      category: article.category,
      city: article.city,
      imageUrl: article.imageUrl,
      imageCaption: article.imageCaption,
      authorName: article.authorName,
      featured: article.featured,
      published: article.published,
      readTimeMinutes: article.readTimeMinutes,
    });
    setEditorMode('write');
    setFeedback(null);
    setTab('editor');
  };

  const handleDuplicateArticle = (article: Article) => {
    setEditingId(null);
    setForm({
      title: `${article.title} (Cópia)`.slice(0, 180),
      subtitle: article.subtitle,
      content: article.content,
      category: article.category,
      city: article.city,
      imageUrl: article.imageUrl,
      imageCaption: article.imageCaption,
      authorName: article.authorName,
      featured: false,
      published: false,
      readTimeMinutes: article.readTimeMinutes,
    });
    setEditorMode('write');
    setFeedback({ type: 'ok', text: 'Reportagem duplicada como rascunho. Ajuste e publique quando quiser.' });
    setTab('editor');
  };

  const handleSaveArticle = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    const validationErr = validateArticleForm(form);
    if (validationErr) {
      setFeedback({ type: 'error', text: validationErr });
      return;
    }

    setSavingArticle(true);
    try {
      if (editingId) {
        await updateArticle(editingId, form);
        setFeedback({ type: 'ok', text: 'Notícia atualizada com sucesso.' });
      } else {
        await createArticle(form);
        setFeedback({ type: 'ok', text: 'Nova notícia publicada no portal.' });
      }
      await loadArticles();
      await onDataChanged();
      setEditingId(null);
      setTab('articles');
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao salvar notícia.',
      });
    } finally {
      setSavingArticle(false);
    }
  };

  const handleSeedInitial = async () => {
    setSeeding(true);
    setFeedback(null);
    try {
      const count = await seedInitialArticles();
      setFeedback({
        type: 'ok',
        text: `${count} reportagens da edição inicial foram gravadas no Firebase.`,
      });
      await loadArticles();
      await onDataChanged();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível publicar a edição inicial.',
      });
    } finally {
      setSeeding(false);
    }
  };

  const handleToggle = async (article: Article, field: 'published' | 'featured') => {
    try {
      await toggleArticleField(article.id, field, !article[field]);
      await loadArticles();
      await onDataChanged();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Falha ao atualizar status.',
      });
    }
  };

  const handleDeleteArticle = async (id: string) => {
    try {
      await deleteArticle(id);
      setPendingDeleteId(null);
      setSelectedIds((prev) => prev.filter((item) => item !== id));
      setFeedback({ type: 'ok', text: 'Notícia excluída permanentemente.' });
      await loadArticles();
      await onDataChanged();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Falha ao excluir notícia.',
      });
    }
  };

  const toggleSelectAll = () => {
    if (selectedIds.length === filteredArticles.length && filteredArticles.length > 0) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredArticles.map((a) => a.id));
    }
  };

  const handleBulkAction = async (action: 'publish' | 'draft' | 'delete') => {
    if (selectedIds.length === 0) return;
    setBulkBusy(true);
    setFeedback(null);
    try {
      if (action === 'delete') {
        for (const id of selectedIds) {
          await deleteArticle(id);
        }
        setFeedback({ type: 'ok', text: `${selectedIds.length} notícia(s) excluída(s).` });
      } else {
        const value = action === 'publish';
        for (const id of selectedIds) {
          await toggleArticleField(id, 'published', value);
        }
        setFeedback({
          type: 'ok',
          text: `${selectedIds.length} notícia(s) atualizada(s) para ${value ? 'Publicada' : 'Rascunho'}.`,
        });
      }
      setSelectedIds([]);
      setPendingBulkDelete(false);
      await loadArticles();
      await onDataChanged();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao executar ação em lote.',
      });
    } finally {
      setBulkBusy(false);
    }
  };

  const handleExportJson = () => {
    const payload = {
      portal: PORTAL_NAME,
      exportedAt: new Date().toISOString(),
      totalArticles: articles.length,
      settings: portalSettings,
      articles,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `noticiaveis-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setFeedback({ type: 'ok', text: 'Backup JSON baixado com sucesso.' });
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setFeedback(null);
    try {
      await savePortalSettings({
        breakingBannerActive: breakingActive,
        breakingBannerText: breakingText,
        breakingArticleId,
        editionLabel,
        whatsappNumber,
        contactEmail,
      });
      setFeedback({ type: 'ok', text: 'Configurações do portal salvas no Firebase.' });
      await onDataChanged();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Falha ao salvar configurações.',
      });
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddAdmin = async (e: FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    try {
      await addAdminMember(newAdminUid, newAdminEmail);
      setNewAdminUid('');
      setNewAdminEmail('');
      setFeedback({ type: 'ok', text: 'Administrador autorizado com sucesso.' });
      await loadAdmins();
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao adicionar administrador.',
      });
    }
  };

  // Unauthenticated / non-admin login view
  if (!user || (!isAdmin && !checkingAdmin)) {
    return (
      <main className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <button
          type="button"
          onClick={onBackToPortal}
          className="inline-flex items-center gap-2 text-xs font-medium text-ink-secondary hover:text-crimson transition-colors mb-8 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar para o portal
        </button>

        <div className="max-w-md mx-auto border border-rule bg-paper-surface p-7 sm:p-9">
          <p className="text-xs font-semibold text-crimson mb-2">{PORTAL_NAME} · Redação</p>
          <h1 className="font-editorial-display text-3xl font-bold text-ink mb-2">
            Painel Administrativo
          </h1>
          <p className="text-xs text-ink-secondary leading-relaxed mb-6">
            Entre com sua conta administrativa para controlar reportagens, destaques, plantão, comentários e contatos oficiais.
          </p>

          {user && !isAdmin && (
            <div className="mb-6 border border-rule bg-paper-muted p-4 text-xs text-ink-secondary space-y-2">
              <p className="font-semibold text-ink">
                {user.emailVerified
                  ? 'Conta conectada sem permissão administrativa:'
                  : 'E-mail ainda não verificado pelo Firebase:'}
              </p>
              <p className="break-all">{user.email}</p>
              <p className="font-mono text-[11px] break-all text-ink-muted">UID: {user.uid}</p>
              <div className="flex flex-wrap items-center gap-3 pt-1">
                {!user.emailVerified && (
                  <button
                    type="button"
                    onClick={async () => {
                      setAuthError('');
                      setAuthInfo('');
                      try {
                        await sendEmailVerification(user);
                        setAuthInfo('Link de verificação enviado para seu e-mail.');
                      } catch {
                        setAuthError('Não foi possível enviar o e-mail de verificação agora.');
                      }
                    }}
                    className="text-ink font-semibold underline cursor-pointer"
                  >
                    Enviar link de verificação
                  </button>
                )}
                <button
                  type="button"
                  onClick={signOutUser}
                  className="inline-flex items-center gap-1.5 text-crimson font-semibold cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sair desta conta
                </button>
              </div>
            </div>
          )}

          <form onSubmit={handleEmailLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-medium text-ink-secondary mb-1.5">
                E-mail do administrador
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@x.com"
                className="w-full px-3.5 py-2.5 text-sm border border-rule bg-paper text-ink focus:outline-none focus:border-ink"
              />
            </div>

            <div>
              <label htmlFor="admin-password" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Senha
              </label>
              <input
                id="admin-password"
                type="password"
                required
                autoComplete="current-password"
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Digite sua senha"
                className="w-full px-3.5 py-2.5 text-sm border border-rule bg-paper text-ink focus:outline-none focus:border-ink"
              />
            </div>

            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-3 px-4 text-xs font-semibold bg-ink text-white hover:bg-crimson disabled:opacity-50 transition-colors cursor-pointer"
            >
              {authBusy ? 'Entrando...' : 'Entrar no painel'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-[11px] text-ink-muted">
            <div className="flex-1 h-px bg-rule" />
            <span>ou acesso rápido verificado</span>
            <div className="flex-1 h-px bg-rule" />
          </div>

          <button
            type="button"
            disabled={authBusy}
            onClick={handleGoogleLogin}
            className="w-full py-2.5 px-4 text-xs font-semibold border border-ink text-ink hover:bg-ink hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
          >
            Entrar com Google (Admin)
          </button>

          {authInfo && (
            <p className="mt-4 text-xs font-medium text-[#14532D]" role="status">
              {authInfo}
            </p>
          )}

          {authError && (
            <div className="mt-5 p-3.5 border border-crimson/30 bg-[#FDF3F2] text-xs text-crimson leading-relaxed">
              <p className="font-medium">{authError}</p>
              {showProviderGuide && (
                <div className="mt-2.5 pt-2.5 border-t border-crimson/20 text-ink-secondary space-y-1.5">
                  <div className="flex flex-wrap gap-3 pt-1">
                    <a
                      href={FIREBASE_CONSOLE_AUTH_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-crimson font-semibold hover:underline"
                    >
                      Provedores <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href={FIREBASE_CONSOLE_USERS_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-crimson font-semibold hover:underline"
                    >
                      Usuários <ExternalLink className="w-3 h-3" />
                    </a>
                    <a
                      href={FIREBASE_CONSOLE_DOMAINS_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-crimson font-semibold hover:underline"
                    >
                      Domínios <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    );
  }

  const navItems: { id: AdminTab; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'overview', label: 'Visão geral', icon: LayoutDashboard },
    { id: 'articles', label: 'Notícias', icon: FileText },
    { id: 'editor', label: editingId ? 'Editar matéria' : 'Nova matéria', icon: Plus },
    { id: 'comments', label: 'Comentários', icon: MessageSquare },
    { id: 'settings', label: 'Plantão e contatos', icon: Settings },
    ...(isBootstrapAdmin ? [{ id: 'admins' as const, label: 'Administradores', icon: Shield }] : []),
  ];

  return (
    <main className="max-w-[1320px] mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-16">
      {/* Header Bar */}
      <div className="pb-6 border-b border-rule-strong flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBackToPortal}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-crimson transition-colors mb-2.5 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar ao site
          </button>
          <h1 className="font-editorial-display text-3xl sm:text-4xl font-bold text-ink">
            Redação {PORTAL_NAME}
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            Conectado como <span className="text-ink font-medium">{user.email}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium border border-rule bg-paper-surface text-ink hover:border-ink transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Exportar backup
          </button>
          <button
            type="button"
            onClick={startNewArticle}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold bg-crimson text-white hover:bg-crimson-hover transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Nova notícia
          </button>
          <button
            type="button"
            onClick={signOutUser}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium border border-rule bg-paper-surface text-ink hover:border-ink transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair
          </button>
        </div>
      </div>

      {/* Main Responsive Layout: Sidebar + Content */}
      <div className="mt-6 grid lg:grid-cols-12 gap-8 items-start">
        <aside className="lg:col-span-3 lg:sticky lg:top-24">
          <nav
            className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0 border-b lg:border-b-0 border-rule"
            aria-label="Menu administrativo"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center gap-2.5 px-3.5 py-2.5 text-xs font-semibold text-left transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-ink text-white'
                      : 'text-ink-secondary hover:bg-paper-muted hover:text-ink'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span>{item.label}</span>
                  {item.id === 'articles' && (
                    <span className={`ml-auto tabular-nums ${active ? 'text-white/75' : 'text-ink-muted'}`}>
                      {stats.total}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="hidden lg:block mt-6 p-4 border border-rule bg-paper-surface text-xs space-y-2">
            <p className="font-semibold text-ink">Resumo rápido</p>
            <div className="flex justify-between text-ink-secondary">
              <span>Publicadas</span>
              <span className="font-semibold text-ink tabular-nums">{stats.published}</span>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <span>Rascunhos</span>
              <span className="font-semibold text-ink tabular-nums">{stats.drafts}</span>
            </div>
            <div className="flex justify-between text-ink-secondary">
              <span>Leituras totais</span>
              <span className="font-semibold text-ink tabular-nums">{stats.totalViews.toLocaleString('pt-BR')}</span>
            </div>
          </div>
        </aside>

        <div className="lg:col-span-9 min-w-0">
          {feedback && (
            <div
              className={`mb-5 px-4 py-3 text-xs font-medium border flex items-center justify-between gap-4 ${
                feedback.type === 'ok'
                  ? 'border-[#14532D]/30 bg-[#F2F8F4] text-[#14532D]'
                  : 'border-crimson/30 bg-[#FDF3F2] text-crimson'
              }`}
              role="status"
            >
              <span>{feedback.text}</span>
              <button
                type="button"
                onClick={() => setFeedback(null)}
                className="text-current underline cursor-pointer shrink-0"
              >
                Fechar
              </button>
            </div>
          )}

          {/* TAB: OVERVIEW */}
          {tab === 'overview' && (
            <div className="space-y-8">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 border border-rule bg-paper-surface divide-y sm:divide-y-0 sm:divide-x divide-rule">
                {[
                  { label: 'Total', value: stats.total.toLocaleString('pt-BR') },
                  { label: 'Publicadas', value: stats.published.toLocaleString('pt-BR') },
                  { label: 'Rascunhos', value: stats.drafts.toLocaleString('pt-BR') },
                  { label: 'Destaques', value: stats.featured.toLocaleString('pt-BR') },
                  { label: 'Leituras', value: stats.totalViews.toLocaleString('pt-BR') },
                ].map((kpi) => (
                  <div key={kpi.label} className="p-4 sm:p-5">
                    <p className="text-[11px] text-ink-muted">{kpi.label}</p>
                    <p className="font-editorial-display text-2xl sm:text-3xl font-bold text-ink tabular-nums mt-1">
                      {kpi.value}
                    </p>
                  </div>
                ))}
              </div>

              {articles.length === 0 && !loadingArticles && (
                <div className="border border-rule bg-paper-surface p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <h2 className="font-editorial-display text-xl font-bold text-ink">
                      Publique a primeira edição em 1 clique
                    </h2>
                    <p className="text-xs text-ink-secondary mt-1 max-w-xl leading-relaxed">
                      O banco de notícias ainda está vazio. Grave agora as 6 reportagens iniciais do {PORTAL_NAME} para começar a editar ou crie uma nova matéria do zero.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeedInitial}
                    className="px-5 py-2.5 text-xs font-semibold bg-ink text-white hover:bg-crimson disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {seeding ? 'Publicando...' : 'Publicar edição inicial (6)'}
                  </button>
                </div>
              )}

              <div className="grid md:grid-cols-2 gap-6">
                {/* Category Distribution Bar Chart */}
                <div className="border border-rule bg-paper-surface p-5">
                  <h2 className="font-editorial-display text-lg font-bold text-ink mb-4">
                    Distribuição por editoria
                  </h2>
                  <div className="space-y-3">
                    {categoryBreakdown.map((row) => (
                      <div key={row.category} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setCategoryFilter(row.category);
                              setTab('articles');
                            }}
                            className="font-medium text-ink hover:text-crimson cursor-pointer"
                          >
                            {row.category}
                          </button>
                          <span className="text-ink-muted tabular-nums">
                            {row.count} {row.count === 1 ? 'matéria' : 'matérias'}
                          </span>
                        </div>
                        <div className="h-2 bg-paper-muted w-full overflow-hidden">
                          <div
                            className="h-full bg-crimson transition-all duration-300"
                            style={{ width: `${row.count > 0 ? Math.max(6, row.pct) : 0}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Top 5 Most Read */}
                <div className="border border-rule bg-paper-surface p-5">
                  <div className="flex items-baseline justify-between mb-4">
                    <h2 className="font-editorial-display text-lg font-bold text-ink">
                      Mais lidas
                    </h2>
                    <button
                      type="button"
                      onClick={() => setTab('articles')}
                      className="text-xs font-medium text-crimson hover:underline cursor-pointer"
                    >
                      Ver todas
                    </button>
                  </div>
                  {topArticles.length === 0 ? (
                    <p className="text-xs text-ink-muted py-6">Nenhuma matéria cadastrada ainda.</p>
                  ) : (
                    <ul className="divide-y divide-rule">
                      {topArticles.map((art, i) => (
                        <li key={art.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                          <div className="min-w-0 flex items-start gap-2.5">
                            <span className="font-editorial-display font-bold text-rule-strong tabular-nums">
                              0{i + 1}.
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-ink line-clamp-1">{art.title}</p>
                              <p className="text-[11px] text-ink-muted tabular-nums">
                                {art.category} · {art.viewsCount.toLocaleString('pt-BR')} leituras
                              </p>
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => startEditArticle(art)}
                            className="p-1.5 text-ink-muted hover:text-ink cursor-pointer shrink-0"
                            title="Editar"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB: ARTICLES MANAGER */}
          {tab === 'articles' && (
            <section className="space-y-4">
              {articles.length === 0 && !loadingArticles && (
                <div className="border border-rule bg-paper-surface p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <h2 className="font-editorial-display text-lg font-bold text-ink">
                      Nenhuma notícia no banco ainda
                    </h2>
                    <p className="text-xs text-ink-secondary mt-1">
                      Publique as 6 reportagens iniciais ou clique em Nova notícia.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={seeding}
                    onClick={handleSeedInitial}
                    className="px-4 py-2 text-xs font-semibold bg-ink text-white hover:bg-crimson disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    {seeding ? 'Publicando...' : 'Publicar edição inicial (6)'}
                  </button>
                </div>
              )}

              {/* Filters & Sort Toolbar */}
              <div className="border border-rule bg-paper-surface p-4 flex flex-col gap-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'all', label: 'Todas' },
                        { id: 'published', label: 'Publicadas' },
                        { id: 'draft', label: 'Rascunhos' },
                        { id: 'featured', label: 'Destaques' },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setStatusFilter(f.id)}
                        className={`px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                          statusFilter === f.id
                            ? 'bg-ink text-white'
                            : 'text-ink-secondary hover:bg-paper-muted'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Filtrar por editoria"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value as ArticleCategory | 'all')}
                      className="px-2.5 py-1.5 text-xs border border-rule bg-paper text-ink"
                    >
                      <option value="all">Todas editorias</option>
                      {ARTICLE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>

                    <select
                      aria-label="Ordenar notícias"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortOption)}
                      className="px-2.5 py-1.5 text-xs border border-rule bg-paper text-ink"
                    >
                      <option value="newest">Mais recentes</option>
                      <option value="views">Mais lidas</option>
                      <option value="title">Título (A–Z)</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar por manchete, autor ou cidade..."
                    className="w-full sm:w-80 px-3 py-2 text-xs border border-rule bg-paper text-ink focus:outline-none focus:border-ink"
                  />

                  {selectedIds.length > 0 && (
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-semibold text-ink tabular-nums">
                        {selectedIds.length} selecionada(s):
                      </span>
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() => handleBulkAction('publish')}
                        className="px-2.5 py-1 border border-rule bg-paper hover:border-ink cursor-pointer"
                      >
                        Publicar
                      </button>
                      <button
                        type="button"
                        disabled={bulkBusy}
                        onClick={() => handleBulkAction('draft')}
                        className="px-2.5 py-1 border border-rule bg-paper hover:border-ink cursor-pointer"
                      >
                        Rascunho
                      </button>
                      {pendingBulkDelete ? (
                        <>
                          <button
                            type="button"
                            disabled={bulkBusy}
                            onClick={() => handleBulkAction('delete')}
                            className="px-2.5 py-1 bg-crimson text-white cursor-pointer"
                          >
                            Confirmar exclusão
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingBulkDelete(false)}
                            className="px-2.5 py-1 border border-rule cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPendingBulkDelete(true)}
                          className="px-2.5 py-1 text-crimson border border-crimson/30 hover:bg-[#FDF3F2] cursor-pointer"
                        >
                          Excluir
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Articles Table */}
              {loadingArticles ? (
                <p className="py-10 text-sm text-ink-muted">Carregando reportagens...</p>
              ) : filteredArticles.length === 0 ? (
                <p className="py-10 text-sm text-ink-muted border border-dashed border-rule text-center">
                  Nenhuma notícia encontrada para este filtro.
                </p>
              ) : (
                <div className="overflow-x-auto border border-rule bg-paper-surface">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-rule bg-paper-muted/70 text-ink-secondary">
                      <tr>
                        <th className="py-3 px-3 w-10">
                          <input
                            type="checkbox"
                            checked={
                              selectedIds.length > 0 &&
                              selectedIds.length === filteredArticles.length
                            }
                            onChange={toggleSelectAll}
                            aria-label="Selecionar todas as notícias"
                            className="accent-crimson"
                          />
                        </th>
                        <th className="py-3 px-3 font-semibold">Reportagem</th>
                        <th className="py-3 px-3 font-semibold hidden md:table-cell">Status</th>
                        <th className="py-3 px-3 font-semibold hidden sm:table-cell">Leituras</th>
                        <th className="py-3 px-3 font-semibold hidden lg:table-cell">Atualizada</th>
                        <th className="py-3 px-3 font-semibold text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-rule">
                      {filteredArticles.map((art) => (
                        <tr key={art.id} className="hover:bg-paper-muted/40 transition-colors">
                          <td className="py-3 px-3">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(art.id)}
                              onChange={() =>
                                setSelectedIds((prev) =>
                                  prev.includes(art.id)
                                    ? prev.filter((id) => id !== art.id)
                                    : [...prev, art.id]
                                )
                              }
                              aria-label={`Selecionar ${art.title}`}
                              className="accent-crimson"
                            />
                          </td>
                          <td className="py-3 px-3 max-w-sm">
                            <div className="flex items-start gap-3">
                              <img
                                src={art.imageUrl}
                                alt=""
                                className="w-16 h-11 object-cover bg-paper-muted shrink-0 hidden sm:block"
                              />
                              <div className="min-w-0">
                                <p className="font-semibold text-ink line-clamp-2">{art.title}</p>
                                <p className="text-ink-muted mt-0.5 truncate">
                                  {art.category} · {art.city || 'Geral'} · {art.authorName}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap hidden md:table-cell">
                            <span className={art.published ? 'text-[#14532D] font-medium' : 'text-ink-muted'}>
                              {art.published ? 'Publicada' : 'Rascunho'}
                            </span>
                            {art.featured && (
                              <span className="text-crimson font-medium ml-1.5">· Destaque</span>
                            )}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap tabular-nums text-ink-secondary hidden sm:table-cell">
                            {art.viewsCount.toLocaleString('pt-BR')}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap text-ink-muted tabular-nums hidden lg:table-cell">
                            {formatRelativeDatePt(art.updatedAtMs)}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap text-right">
                            <div className="inline-flex items-center gap-0.5">
                              <button
                                type="button"
                                onClick={() => handleToggle(art, 'featured')}
                                className={`p-1.5 cursor-pointer transition-colors ${
                                  art.featured ? 'text-crimson' : 'text-ink-muted hover:text-ink'
                                }`}
                                title={art.featured ? 'Remover destaque' : 'Destacar na capa'}
                              >
                                <Star className={`w-4 h-4 ${art.featured ? 'fill-crimson' : ''}`} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleToggle(art, 'published')}
                                className="p-1.5 text-ink-muted hover:text-ink cursor-pointer transition-colors"
                                title={art.published ? 'Mover para rascunho' : 'Publicar'}
                              >
                                {art.published ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDuplicateArticle(art)}
                                className="p-1.5 text-ink-muted hover:text-ink cursor-pointer transition-colors"
                                title="Duplicar como rascunho"
                              >
                                <Copy className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => startEditArticle(art)}
                                className="p-1.5 text-ink-muted hover:text-ink cursor-pointer transition-colors"
                                title="Editar notícia"
                              >
                                <Pencil className="w-4 h-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => onOpenArticle(art)}
                                className="p-1.5 text-ink-muted hover:text-ink cursor-pointer transition-colors"
                                title="Abrir no portal"
                              >
                                <ExternalLink className="w-4 h-4" />
                              </button>

                              {pendingDeleteId === art.id ? (
                                <span className="inline-flex items-center gap-1 ml-1">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteArticle(art.id)}
                                    className="px-2 py-1 bg-crimson text-white cursor-pointer"
                                  >
                                    Excluir
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setPendingDeleteId(null)}
                                    className="px-2 py-1 border border-rule text-ink cursor-pointer"
                                  >
                                    Não
                                  </button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setPendingDeleteId(art.id)}
                                  className="p-1.5 text-ink-muted hover:text-crimson cursor-pointer transition-colors"
                                  title="Excluir notícia"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* TAB: RICH EDITOR */}
          {tab === 'editor' && (
            <section className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 border-b border-rule pb-4">
                <div>
                  <h2 className="font-editorial-display text-2xl font-bold text-ink">
                    {editingId ? 'Editar reportagem' : 'Escrever nova notícia'}
                  </h2>
                  <p className="text-xs text-ink-muted tabular-nums mt-0.5">
                    {wordCount} palavras · ~{estimateReadTime(form.content)} min de leitura
                  </p>
                </div>

                <div className="flex items-center gap-1 border border-rule bg-paper-surface p-0.5">
                  <button
                    type="button"
                    onClick={() => setEditorMode('write')}
                    className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      editorMode === 'write' ? 'bg-ink text-white' : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    Escrever
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditorMode('preview')}
                    className={`px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                      editorMode === 'preview' ? 'bg-ink text-white' : 'text-ink-secondary hover:text-ink'
                    }`}
                  >
                    Pré-visualizar
                  </button>
                </div>
              </div>

              {editorMode === 'preview' ? (
                <div className="border border-rule bg-paper-surface p-6 sm:p-10 space-y-6">
                  <div className="text-xs text-ink-muted">
                    <span className="text-crimson font-semibold">{form.category}</span>
                    {form.city ? ` · ${form.city}` : ''} · {form.readTimeMinutes} min de leitura
                  </div>
                  <h1 className="font-editorial-display text-3xl sm:text-4xl font-bold text-ink leading-tight">
                    {form.title || 'Título da reportagem'}
                  </h1>
                  {form.subtitle && (
                    <p className="font-editorial-body text-lg text-ink-secondary leading-relaxed">
                      {form.subtitle}
                    </p>
                  )}
                  <figure>
                    <EditorialImage
                      src={form.imageUrl}
                      alt={form.title || 'Capa'}
                      aspectClassName="aspect-[16/9]"
                    />
                    {form.imageCaption && (
                      <figcaption className="mt-2 text-xs italic font-editorial-body text-ink-muted">
                        {form.imageCaption}
                      </figcaption>
                    )}
                  </figure>
                  <div className="max-w-[68ch]">
                    {form.content.trim()
                      ? renderArticleBlocks(form.content, 1)
                      : <p className="text-sm text-ink-muted">Escreva o conteúdo na aba Escrever para visualizar aqui.</p>}
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSaveArticle} className="grid xl:grid-cols-12 gap-6 items-start">
                  <div className="xl:col-span-8 space-y-5 bg-paper-surface border border-rule p-5 sm:p-6">
                    <div>
                      <label htmlFor="art-title" className="block text-xs font-medium text-ink-secondary mb-1.5">
                        Manchete *
                      </label>
                      <input
                        id="art-title"
                        type="text"
                        required
                        maxLength={180}
                        value={form.title}
                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                        placeholder="Título claro e objetivo da notícia"
                        className="w-full px-3.5 py-2.5 text-sm border border-rule bg-paper text-ink focus:outline-none focus:border-ink"
                      />
                    </div>

                    <div>
                      <label htmlFor="art-subtitle" className="block text-xs font-medium text-ink-secondary mb-1.5">
                        Linha-fina / resumo
                      </label>
                      <textarea
                        id="art-subtitle"
                        rows={2}
                        maxLength={320}
                        value={form.subtitle}
                        onChange={(e) => setForm({ ...form, subtitle: e.target.value })}
                        placeholder="Resumo curto exibido abaixo da manchete"
                        className="w-full px-3.5 py-2 text-sm border border-rule bg-paper text-ink focus:outline-none focus:border-ink"
                      />
                    </div>

                    <div className="grid sm:grid-cols-3 gap-4">
                      <div>
                        <label htmlFor="art-category" className="block text-xs font-medium text-ink-secondary mb-1.5">
                          Editoria
                        </label>
                        <select
                          id="art-category"
                          value={form.category}
                          onChange={(e) => setForm({ ...form, category: e.target.value as ArticleCategory })}
                          className="w-full px-3 py-2 text-sm border border-rule bg-paper text-ink focus:outline-none focus:border-ink"
                        >
                          {ARTICLE_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label htmlFor="art-city" className="block text-xs font-medium text-ink-secondary mb-1.5">
                          Cidade / Região
                        </label>
                        <input
                          id="art-city"
                          type="text"
                          maxLength={80}
                          value={form.city}
                          onChange={(e) => setForm({ ...form, city: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-rule bg-paper text-ink focus:outline-none focus:border-ink"
                        />
                      </div>
                      <div>
                        <label htmlFor="art-readtime" className="block text-xs font-medium text-ink-secondary mb-1.5">
                          Leitura (min)
                        </label>
                        <input
                          id="art-readtime"
                          type="number"
                          min={1}
                          max={60}
                          value={form.readTimeMinutes}
                          onChange={(e) =>
                            setForm({ ...form, readTimeMinutes: Number(e.target.value) || 1 })
                          }
                          className="w-full px-3 py-2 text-sm border border-rule bg-paper text-ink focus:outline-none focus:border-ink tabular-nums"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                        <label htmlFor="art-content" className="text-xs font-medium text-ink-secondary">
                          Corpo da reportagem *
                        </label>
                        <div className="flex items-center gap-1 border border-rule bg-paper p-0.5">
                          <button
                            type="button"
                            onClick={() => insertFormatting('\n\n## ', '\n\n', 'Subtítulo da seção')}
                            className="p-1.5 text-ink-secondary hover:text-ink hover:bg-paper-muted cursor-pointer"
                            title="Inserir subtítulo"
                          >
                            <Heading2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => insertFormatting('**', '**', 'destaque')}
                            className="p-1.5 text-ink-secondary hover:text-ink hover:bg-paper-muted cursor-pointer"
                            title="Negrito"
                          >
                            <Bold className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => insertFormatting('\n\n> ', '\n\n', 'Frase ou citação em destaque')}
                            className="p-1.5 text-ink-secondary hover:text-ink hover:bg-paper-muted cursor-pointer"
                            title="Inserir citação"
                          >
                            <Quote className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => insertFormatting('\n\n- ', '\n- Segundo item', 'Primeiro item')}
                            className="p-1.5 text-ink-secondary hover:text-ink hover:bg-paper-muted cursor-pointer"
                            title="Inserir lista"
                          >
                            <List className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <textarea
                        ref={contentRef}
                        id="art-content"
                        required
                        rows={13}
                        maxLength={30000}
                        value={form.content}
                        onChange={(e) => setForm({ ...form, content: e.target.value })}
                        placeholder={`Escreva os parágrafos separados por linha em branco.\n\n## Subtítulo de seção\n\n> Citação em destaque na reportagem`}
                        className="w-full px-3.5 py-3 text-sm font-editorial-body border border-rule bg-paper text-ink focus:outline-none focus:border-ink leading-relaxed"
                      />
                      <div className="mt-1 flex items-center justify-between text-[11px] text-ink-muted">
                        <span>Use a barra acima para subtítulos, negrito, citações e listas</span>
                        <span className="tabular-nums">{form.content.length}/30000</span>
                      </div>
                    </div>

                    <div className="grid sm:grid-cols-2 gap-4">
                      <div>
                        <label htmlFor="art-author" className="block text-xs font-medium text-ink-secondary mb-1.5">
                          Autor / Assinatura
                        </label>
                        <input
                          id="art-author"
                          type="text"
                          required
                          maxLength={100}
                          value={form.authorName}
                          onChange={(e) => setForm({ ...form, authorName: e.target.value })}
                          className="w-full px-3 py-2 text-sm border border-rule bg-paper text-ink focus:outline-none focus:border-ink"
                        />
                      </div>
                      <div className="flex flex-col justify-end gap-2 pb-1">
                        <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                          <input
                            type="checkbox"
                            checked={form.published}
                            onChange={(e) => setForm({ ...form, published: e.target.checked })}
                            className="accent-crimson"
                          />
                          Publicar imediatamente
                        </label>
                        <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
                          <input
                            type="checkbox"
                            checked={form.featured}
                            onChange={(e) => setForm({ ...form, featured: e.target.checked })}
                            className="accent-crimson"
                          />
                          Destaque principal da capa
                        </label>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-rule flex flex-wrap items-center gap-3">
                      <button
                        type="submit"
                        disabled={savingArticle}
                        className="px-6 py-2.5 text-xs font-semibold bg-crimson text-white hover:bg-crimson-hover disabled:opacity-50 transition-colors cursor-pointer"
                      >
                        {savingArticle
                          ? 'Salvando...'
                          : editingId
                            ? 'Salvar alterações'
                            : 'Publicar notícia'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setForm((prev) => ({
                            ...prev,
                            readTimeMinutes: estimateReadTime(prev.content),
                          }))
                        }
                        className="px-4 py-2.5 text-xs font-medium border border-rule text-ink hover:border-ink transition-colors cursor-pointer"
                      >
                        Recalcular leitura
                      </button>
                      <button
                        type="button"
                        onClick={() => setTab('articles')}
                        className="px-4 py-2.5 text-xs font-medium text-ink-muted hover:text-ink cursor-pointer"
                      >
                        Cancelar
                      </button>
                    </div>
                  </div>

                  {/* Image Sidebar */}
                  <div className="xl:col-span-4 space-y-5">
                    <div className="border border-rule bg-paper-surface p-4 space-y-3">
                      <p className="text-xs font-semibold text-ink">Imagem de capa</p>
                      <EditorialImage
                        src={form.imageUrl}
                        alt={form.title || 'Prévia da capa'}
                        aspectClassName="aspect-[16/9]"
                      />
                      <input
                        type="text"
                        maxLength={1000}
                        value={form.imageUrl}
                        onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                        placeholder="URL da imagem (https://...)"
                        className="w-full px-3 py-2 text-xs border border-rule bg-paper text-ink"
                      />
                      <input
                        type="text"
                        maxLength={240}
                        value={form.imageCaption}
                        onChange={(e) => setForm({ ...form, imageCaption: e.target.value })}
                        placeholder="Legenda ou crédito fotográfico"
                        className="w-full px-3 py-2 text-xs border border-rule bg-paper text-ink"
                      />
                    </div>

                    <div className="border border-rule bg-paper-surface p-4">
                      <p className="text-xs font-semibold text-ink mb-3">Galeria editorial</p>
                      <div className="grid grid-cols-2 gap-2">
                        {EDITORIAL_GALLERY.map((photo) => (
                          <button
                            key={photo.url}
                            type="button"
                            onClick={() =>
                              setForm((prev) => ({
                                ...prev,
                                imageUrl: photo.url,
                                imageCaption: photo.caption,
                              }))
                            }
                            className={`text-left border p-1 cursor-pointer transition-colors ${
                              form.imageUrl === photo.url
                                ? 'border-crimson'
                                : 'border-rule hover:border-ink'
                            }`}
                          >
                            <img
                              src={photo.url}
                              alt={photo.label}
                              className="w-full aspect-[4/3] object-cover"
                            />
                            <span className="block text-[10px] text-ink-secondary mt-1 truncate">
                              {photo.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </form>
              )}
            </section>
          )}

          {/* TAB: COMMENTS MODERATION */}
          {tab === 'comments' && (
            <section className="space-y-4">
              <div className="border border-rule bg-paper-surface p-4 space-y-3">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="mod-article" className="block text-[11px] font-medium text-ink-muted mb-1">
                      Reportagem
                    </label>
                    <select
                      id="mod-article"
                      value={selectedCommentArticleId}
                      onChange={(e) => setSelectedCommentArticleId(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-rule bg-paper text-ink"
                    >
                      {articles.length === 0 && <option value="">Nenhuma notícia no banco</option>}
                      {articles.map((art) => (
                        <option key={art.id} value={art.id}>
                          {art.title}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="mod-search" className="block text-[11px] font-medium text-ink-muted mb-1">
                      Buscar comentário
                    </label>
                    <input
                      id="mod-search"
                      type="search"
                      value={commentSearch}
                      onChange={(e) => setCommentSearch(e.target.value)}
                      placeholder="Nome do leitor ou trecho..."
                      className="w-full px-3 py-2 text-xs border border-rule bg-paper text-ink"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  {(
                    [
                      { id: 'all', label: 'Todos' },
                      { id: 'approved', label: 'Visíveis' },
                      { id: 'hidden', label: 'Ocultos' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setCommentFilter(f.id)}
                      className={`px-3 py-1.5 text-xs font-medium cursor-pointer ${
                        commentFilter === f.id
                          ? 'bg-ink text-white'
                          : 'text-ink-secondary hover:bg-paper-muted'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {loadingComments ? (
                <p className="text-sm text-ink-muted py-6">Carregando comentários...</p>
              ) : filteredComments.length === 0 ? (
                <p className="py-10 text-sm text-ink-muted border border-dashed border-rule text-center">
                  Nenhum comentário encontrado para este filtro.
                </p>
              ) : (
                <ul className="divide-y divide-rule border border-rule bg-paper-surface">
                  {filteredComments.map((c) => (
                    <li key={c.id} className="p-4 flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-xs text-ink-muted">
                          <span className="font-semibold text-ink">{c.authorName}</span>
                          {' · '}
                          {formatRelativeDatePt(c.createdAtMs)}
                          {' · '}
                          <span className={c.status === 'approved' ? 'text-[#14532D]' : 'text-crimson'}>
                            {c.status === 'approved' ? 'Visível' : 'Oculto'}
                          </span>
                        </p>
                        <p className="mt-1.5 text-sm text-ink-secondary">{c.content}</p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={async () => {
                            await updateCommentModeration(
                              c.articleId,
                              c.id,
                              c.status === 'approved' ? 'hidden' : 'approved'
                            );
                            await loadComments(selectedCommentArticleId);
                          }}
                          className="px-3 py-1.5 text-xs border border-rule hover:border-ink cursor-pointer"
                        >
                          {c.status === 'approved' ? 'Ocultar' : 'Aprovar'}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await deleteComment(c.articleId, c.id);
                            await loadComments(selectedCommentArticleId);
                          }}
                          className="px-3 py-1.5 text-xs bg-crimson text-white cursor-pointer"
                        >
                          Excluir
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          {/* TAB: SETTINGS */}
          {tab === 'settings' && (
            <section className="max-w-2xl border border-rule bg-paper-surface p-6">
              <h2 className="font-editorial-display text-2xl font-bold text-ink mb-4">
                Plantão, edição e canais oficiais
              </h2>
              <form onSubmit={handleSaveSettings} className="space-y-4">
                <div>
                  <label htmlFor="edition-label" className="block text-xs font-medium text-ink-secondary mb-1.5">
                    Rótulo da edição (topo direito)
                  </label>
                  <input
                    id="edition-label"
                    type="text"
                    maxLength={80}
                    value={editionLabel}
                    onChange={(e) => setEditionLabel(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-rule bg-paper text-ink"
                  />
                </div>

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="portal-whatsapp" className="block text-xs font-medium text-ink-secondary mb-1.5">
                      WhatsApp oficial (com DDD)
                    </label>
                    <input
                      id="portal-whatsapp"
                      type="tel"
                      maxLength={40}
                      value={whatsappNumber}
                      onChange={(e) => setWhatsappNumber(e.target.value)}
                      placeholder="(21) 99900-0120"
                      className="w-full px-3.5 py-2 text-sm border border-rule bg-paper text-ink tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="portal-email" className="block text-xs font-medium text-ink-secondary mb-1.5">
                      E-mail da redação
                    </label>
                    <input
                      id="portal-email"
                      type="email"
                      maxLength={150}
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                      placeholder="notiviaveis@gmail.com"
                      className="w-full px-3.5 py-2 text-sm border border-rule bg-paper text-ink"
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-rule space-y-3">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer">
                    <input
                      type="checkbox"
                      checked={breakingActive}
                      onChange={(e) => setBreakingActive(e.target.checked)}
                      className="accent-crimson"
                    />
                    Exibir faixa de Plantão / Urgente no topo da capa
                  </label>

                  <div>
                    <label htmlFor="breaking-text" className="block text-xs font-medium text-ink-secondary mb-1.5">
                      Texto do Plantão
                    </label>
                    <input
                      id="breaking-text"
                      type="text"
                      maxLength={200}
                      value={breakingText}
                      onChange={(e) => setBreakingText(e.target.value)}
                      placeholder="Ex.: Acompanhe a cobertura completa em tempo real"
                      className="w-full px-3.5 py-2 text-sm border border-rule bg-paper text-ink"
                    />
                  </div>

                  <div>
                    <label htmlFor="breaking-article" className="block text-xs font-medium text-ink-secondary mb-1.5">
                      Vincular notícia ao Plantão (opcional)
                    </label>
                    <select
                      id="breaking-article"
                      value={breakingArticleId}
                      onChange={(e) => setBreakingArticleId(e.target.value)}
                      className="w-full px-3 py-2 text-xs border border-rule bg-paper text-ink"
                    >
                      <option value="">Sem vínculo direto</option>
                      {articles.map((art) => (
                        <option key={art.id} value={art.id}>
                          {art.title}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={savingSettings}
                  className="px-6 py-2.5 text-xs font-semibold bg-crimson text-white hover:bg-crimson-hover disabled:opacity-50 transition-colors cursor-pointer"
                >
                  {savingSettings ? 'Salvando...' : 'Salvar configurações'}
                </button>
              </form>
            </section>
          )}

          {/* TAB: ADMINS */}
          {tab === 'admins' && isBootstrapAdmin && (
            <section className="max-w-2xl space-y-6">
              <div className="border border-rule bg-paper-surface p-6">
                <h2 className="font-editorial-display text-2xl font-bold text-ink mb-2">
                  Autorizar administrador
                </h2>
                <p className="text-xs text-ink-secondary mb-4 leading-relaxed">
                  As contas principais já possuem acesso automático. Adicione outro UID do Firebase Authentication quando quiser compartilhar a redação.
                </p>
                <form onSubmit={handleAddAdmin} className="grid sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={newAdminUid}
                    onChange={(e) => setNewAdminUid(e.target.value)}
                    placeholder="UID do usuário"
                    className="px-3 py-2 text-xs border border-rule bg-paper text-ink"
                  />
                  <input
                    type="email"
                    required
                    value={newAdminEmail}
                    onChange={(e) => setNewAdminEmail(e.target.value)}
                    placeholder="E-mail do usuário"
                    className="px-3 py-2 text-xs border border-rule bg-paper text-ink"
                  />
                  <button
                    type="submit"
                    className="sm:col-span-2 px-5 py-2.5 text-xs font-semibold bg-ink text-white hover:bg-crimson transition-colors cursor-pointer"
                  >
                    Adicionar administrador
                  </button>
                </form>
              </div>

              <div className="border border-rule bg-paper-surface divide-y divide-rule">
                {admins.length === 0 ? (
                  <p className="p-4 text-xs text-ink-muted">
                    Nenhum administrador adicional cadastrado além das contas principais.
                  </p>
                ) : (
                  admins.map((member) => (
                    <div key={member.uid} className="p-4 flex items-center justify-between gap-4 text-xs">
                      <div>
                        <p className="font-semibold text-ink">{member.email}</p>
                        <p className="font-mono text-ink-muted">{member.uid}</p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          await removeAdminMember(member.uid);
                          await loadAdmins();
                        }}
                        className="text-crimson font-semibold cursor-pointer"
                      >
                        Remover
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}
        </div>
      </div>
    </main>
  );
}
