import {
  ArrowLeft,
  ExternalLink,
  Eye,
  EyeOff,
  LogOut,
  Pencil,
  Plus,
  Star,
  Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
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
  FIREBASE_CONSOLE_USERS_URL,
  type AdminMember,
  type Article,
  type ArticleCategory,
  type ArticleComment,
  type ArticleFormValues,
  type PortalSettings,
} from '../types';
import { EditorialImage } from './EditorialImage';

type AdminTab = 'articles' | 'editor' | 'comments' | 'settings' | 'admins';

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
  city: 'Ouro Preto',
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
      message:
        'O provedor E-mail/Senha ainda precisa ser ativado no console do Firebase para este projeto.',
      showProviderGuide: true,
    };
  }
  if (code === 'auth/user-not-found' || code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
    return {
      message:
        'Credenciais não encontradas ou incorretas. Confirme se o usuário admin@x.com foi cadastrado no Firebase Authentication ou entre com sua conta Google administrativa.',
      showProviderGuide: true,
    };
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
  const [showProviderGuide, setShowProviderGuide] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);

  // Dashboard state
  const [tab, setTab] = useState<AdminTab>('articles');
  const [articles, setArticles] = useState<Article[]>([]);
  const [loadingArticles, setLoadingArticles] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'draft'>('all');
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Article editor state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<ArticleFormValues>(EMPTY_FORM);
  const [savingArticle, setSavingArticle] = useState(false);

  // Comments moderation state
  const [selectedCommentArticleId, setSelectedCommentArticleId] = useState<string>('');
  const [comments, setComments] = useState<ArticleComment[]>([]);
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
      if (!selectedCommentArticleId && list.length > 0) {
        setSelectedCommentArticleId(list[0].id);
      }
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao carregar notícias do banco.',
      });
    } finally {
      setLoadingArticles(false);
    }
  }, [isAdmin, selectedCommentArticleId]);

  const loadComments = useCallback(async (articleId: string) => {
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
  }, [isAdmin]);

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
    return {
      total: articles.length,
      published: articles.filter((a) => a.published).length,
      drafts: articles.filter((a) => !a.published).length,
      featured: articles.filter((a) => a.featured).length,
    };
  }, [articles]);

  const filteredArticles = useMemo(() => {
    const q = search.trim().toLowerCase();
    return articles.filter((a) => {
      if (statusFilter === 'published' && !a.published) return false;
      if (statusFilter === 'draft' && a.published) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.category.toLowerCase().includes(q) ||
        a.city.toLowerCase().includes(q)
      );
    });
  }, [articles, statusFilter, search]);

  const handleGoogleLogin = async () => {
    setAuthError('');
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
    setFeedback(null);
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
        text: `${count} reportagens da edição inicial foram gravadas no Firebase com sucesso.`,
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
      setFeedback({ type: 'ok', text: 'Configurações do portal atualizadas.' });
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

  // Unauthenticated or non-admin screen
  if (!user || (!isAdmin && !checkingAdmin)) {
    return (
      <main className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <button
          type="button"
          onClick={onBackToPortal}
          className="inline-flex items-center gap-2 text-xs font-medium text-ink-secondary hover:text-crimson transition-colors mb-8 cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar para o portal
        </button>

        <div className="max-w-md mx-auto border border-rule bg-paper-surface p-7 sm:p-9">
          <p className="text-xs font-semibold text-crimson mb-2">Noticiáveis · Redação</p>
          <h1 className="font-editorial-display text-3xl font-bold text-ink mb-2">
            Painel Administrativo
          </h1>
          <p className="text-xs text-ink-secondary leading-relaxed mb-6">
            Acesse com sua conta autorizada para publicar notícias, gerenciar destaques, configurar o plantão e moderar comentários.
          </p>

          {user && !isAdmin && (
            <div className="mb-6 border border-rule bg-paper-muted p-4 text-xs text-ink-secondary space-y-2">
              <p className="font-semibold text-ink">
                Conta conectada sem permissão administrativa:
              </p>
              <p className="break-all">{user.email}</p>
              <p className="font-mono text-[11px] break-all text-ink-muted">
                UID: {user.uid}
              </p>
              <button
                type="button"
                onClick={signOutUser}
                className="inline-flex items-center gap-1.5 text-crimson font-semibold cursor-pointer pt-1"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sair desta conta
              </button>
            </div>
          )}

          <button
            type="button"
            disabled={authBusy}
            onClick={handleGoogleLogin}
            className="w-full py-3 px-4 text-xs font-semibold bg-ink text-white hover:bg-crimson disabled:opacity-50 transition-colors cursor-pointer"
          >
            {authBusy ? 'Conectando...' : 'Entrar com Google (Acesso rápido Admin)'}
          </button>

          <div className="my-6 flex items-center gap-3 text-[11px] text-ink-muted">
            <div className="flex-1 h-px bg-rule" />
            <span>ou entrar com e-mail e senha</span>
            <div className="flex-1 h-px bg-rule" />
          </div>

          <form onSubmit={handleEmailLogin} className="space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-medium text-ink-secondary mb-1.5">
                E-mail do administrador
              </label>
              <input
                id="admin-email"
                type="email"
                required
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
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="Digite sua senha"
                className="w-full px-3.5 py-2.5 text-sm border border-rule bg-paper text-ink focus:outline-none focus:border-ink"
              />
            </div>

            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-2.5 px-4 text-xs font-semibold border border-ink text-ink hover:bg-ink hover:text-white disabled:opacity-50 transition-colors cursor-pointer"
            >
              Entrar com e-mail
            </button>
          </form>

          {authError && (
            <div className="mt-5 p-3.5 border border-crimson/30 bg-[#FDF3F2] text-xs text-crimson leading-relaxed">
              <p className="font-medium">{authError}</p>
              {showProviderGuide && (
                <div className="mt-2.5 pt-2.5 border-t border-crimson/20 text-ink-secondary space-y-1.5">
                  <p className="font-medium text-ink">Como ativar login por e-mail no Firebase:</p>
                  <ol className="list-decimal list-inside space-y-1">
                    <li>Ative o provedor <strong>E-mail/senha</strong> em Authentication → Sign-in method.</li>
                    <li>Crie o usuário <strong>admin@x.com</strong> em Authentication → Users.</li>
                    <li>Confirme o e-mail verificado ou autorize o UID pela conta Google administrativa.</li>
                  </ol>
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
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
    );
  }

  return (
    <main className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 pb-16">
      {/* Top Admin Header */}
      <div className="pb-6 border-b border-rule-strong flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={onBackToPortal}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-secondary hover:text-crimson transition-colors mb-3 cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Voltar ao site
          </button>
          <h1 className="font-editorial-display text-3xl sm:text-4xl font-bold text-ink">
            Painel Administrativo
          </h1>
          <p className="text-xs text-ink-muted mt-1">
            Conectado como <span className="text-ink font-medium">{user.email}</span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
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
            className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium border border-rule bg-paper-surface text-ink hover:border-ink transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sair
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 border-b border-rule">
        {[
          { label: 'Total no banco', value: stats.total },
          { label: 'Publicadas', value: stats.published },
          { label: 'Rascunhos', value: stats.drafts },
          { label: 'Em destaque', value: stats.featured },
        ].map((kpi, idx) => (
          <div
            key={kpi.label}
            className={`py-5 ${idx > 0 ? 'md:border-l md:border-rule md:pl-6' : ''} ${
              idx % 2 === 1 ? 'border-l border-rule pl-6 md:pl-6' : ''
            }`}
          >
            <p className="text-xs text-ink-muted">{kpi.label}</p>
            <p className="font-editorial-display text-3xl font-bold text-ink tabular-nums mt-1">
              {kpi.value}
            </p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-rule overflow-x-auto mt-6">
        {(
          [
            { id: 'articles', label: 'Notícias' },
            { id: 'editor', label: editingId ? 'Editar notícia' : 'Nova notícia' },
            { id: 'comments', label: 'Comentários' },
            { id: 'settings', label: 'Plantão & Edição' },
            ...(isBootstrapAdmin ? [{ id: 'admins' as const, label: 'Administradores' }] : []),
          ] as { id: AdminTab; label: string }[]
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`px-4 py-3 text-xs font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              tab === item.id
                ? 'border-crimson text-crimson'
                : 'border-transparent text-ink-secondary hover:text-ink'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {feedback && (
        <div
          className={`mt-5 px-4 py-3 text-xs font-medium border ${
            feedback.type === 'ok'
              ? 'border-[#14532D]/30 bg-[#F2F8F4] text-[#14532D]'
              : 'border-crimson/30 bg-[#FDF3F2] text-crimson'
          }`}
          role="status"
        >
          {feedback.text}
        </div>
      )}

      {/* TAB 1: ARTICLES LIST */}
      {tab === 'articles' && (
        <section className="mt-6">
          {articles.length === 0 && !loadingArticles && (
            <div className="mb-8 border border-rule bg-paper-surface p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="font-editorial-display text-xl font-bold text-ink">
                  Seu banco de notícias está pronto
                </h2>
                <p className="text-xs text-ink-secondary mt-1 max-w-xl leading-relaxed">
                  Você pode começar criando uma notícia do zero ou publicar agora as 6 reportagens editoriais iniciais do Noticiáveis no Firebase para editar quando quiser.
                </p>
              </div>
              <button
                type="button"
                disabled={seeding}
                onClick={handleSeedInitial}
                className="px-5 py-2.5 text-xs font-semibold bg-ink text-white hover:bg-crimson disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {seeding ? 'Publicando...' : 'Publicar edição inicial (6 notícias)'}
              </button>
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'Todas' },
                  { id: 'published', label: 'Publicadas' },
                  { id: 'draft', label: 'Rascunhos' },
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

            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filtrar por manchete ou cidade..."
              className="w-full sm:w-64 px-3 py-1.5 text-xs border border-rule bg-paper-surface text-ink focus:outline-none focus:border-ink"
            />
          </div>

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
                    <th className="py-3 px-4 font-semibold">Manchete</th>
                    <th className="py-3 px-4 font-semibold">Editoria</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold">Atualizada</th>
                    <th className="py-3 px-4 font-semibold text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-rule">
                  {filteredArticles.map((art) => (
                    <tr key={art.id} className="hover:bg-paper-muted/40 transition-colors">
                      <td className="py-3.5 px-4 max-w-sm">
                        <p className="font-semibold text-ink line-clamp-2">{art.title}</p>
                        <p className="text-ink-muted mt-0.5">
                          {art.city || 'Minas Gerais'} · {art.authorName}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-ink-secondary">
                        {art.category}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={art.published ? 'text-[#14532D] font-medium' : 'text-ink-muted'}>
                          {art.published ? 'Publicada' : 'Rascunho'}
                        </span>
                        {art.featured && (
                          <span className="text-crimson font-medium ml-2">· Destaque</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-ink-muted tabular-nums">
                        {formatRelativeDatePt(art.updatedAtMs)}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleToggle(art, 'featured')}
                            className={`p-1.5 cursor-pointer transition-colors ${
                              art.featured ? 'text-crimson' : 'text-ink-muted hover:text-ink'
                            }`}
                            title={art.featured ? 'Remover destaque' : 'Marcar como destaque'}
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
                            title="Visualizar no portal"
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

      {/* TAB 2: EDITOR */}
      {tab === 'editor' && (
        <section className="mt-6 grid lg:grid-cols-12 gap-8 items-start">
          <form onSubmit={handleSaveArticle} className="lg:col-span-8 space-y-5 bg-paper-surface border border-rule p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-editorial-display text-2xl font-bold text-ink">
                {editingId ? 'Editar reportagem' : 'Publicar nova notícia'}
              </h2>
              {editingId && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingId(null);
                    setForm(EMPTY_FORM);
                  }}
                  className="text-xs text-ink-muted hover:text-ink cursor-pointer"
                >
                  Limpar para nova
                </button>
              )}
            </div>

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
                placeholder="Complemento curto que aparece abaixo da manchete"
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
                  Município / Região
                </label>
                <input
                  id="art-city"
                  type="text"
                  maxLength={80}
                  value={form.city}
                  onChange={(e) => setForm({ ...form, city: e.target.value })}
                  placeholder="Ouro Preto"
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
              <div>
                <label htmlFor="art-img" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  URL da imagem de capa
                </label>
                <input
                  id="art-img"
                  type="text"
                  maxLength={1000}
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  placeholder="https://..."
                  className="w-full px-3 py-2 text-sm border border-rule bg-paper text-ink focus:outline-none focus:border-ink"
                />
              </div>
            </div>

            <div>
              <label htmlFor="art-caption" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Legenda / crédito fotográfico
              </label>
              <input
                id="art-caption"
                type="text"
                maxLength={240}
                value={form.imageCaption}
                onChange={(e) => setForm({ ...form, imageCaption: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-rule bg-paper text-ink focus:outline-none focus:border-ink"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="art-content" className="text-xs font-medium text-ink-secondary">
                  Texto completo da reportagem *
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setForm((prev) => ({
                      ...prev,
                      readTimeMinutes: estimateReadTime(prev.content),
                    }))
                  }
                  className="text-[11px] font-medium text-crimson hover:underline cursor-pointer"
                >
                  Calcular tempo de leitura
                </button>
              </div>
              <textarea
                id="art-content"
                required
                rows={12}
                maxLength={30000}
                value={form.content}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                placeholder={`Escreva os parágrafos separados por linha em branco.\n\n## Subtítulo de seção\n\n> Citação em destaque na reportagem`}
                className="w-full px-3.5 py-3 text-sm font-editorial-body border border-rule bg-paper text-ink focus:outline-none focus:border-ink leading-relaxed"
              />
              <p className="mt-1 text-[11px] text-ink-muted">
                Dica: use <code>## </code> para subtítulos e <code>&gt; </code> para citações editoriais.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-2">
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

            <div className="pt-4 border-t border-rule flex items-center gap-3">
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
                onClick={() => setTab('articles')}
                className="px-5 py-2.5 text-xs font-medium border border-rule text-ink hover:border-ink transition-colors cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </form>

          {/* Image Preview & Quick Gallery */}
          <aside className="lg:col-span-4 space-y-5">
            <div className="border border-rule bg-paper-surface p-4">
              <p className="text-xs font-semibold text-ink mb-3">Prévia da capa</p>
              <EditorialImage
                src={form.imageUrl}
                alt={form.title || 'Prévia da reportagem'}
                aspectClassName="aspect-[16/9]"
              />
              <p className="mt-2 text-xs text-ink-muted italic font-editorial-body">
                {form.imageCaption || 'Sem legenda definida'}
              </p>
            </div>

            <div className="border border-rule bg-paper-surface p-4">
              <p className="text-xs font-semibold text-ink mb-3">Banco de imagens editoriais</p>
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
          </aside>
        </section>
      )}

      {/* TAB 3: COMMENTS MODERATION */}
      {tab === 'comments' && (
        <section className="mt-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <label htmlFor="mod-article" className="text-xs font-semibold text-ink shrink-0">
              Selecionar reportagem:
            </label>
            <select
              id="mod-article"
              value={selectedCommentArticleId}
              onChange={(e) => setSelectedCommentArticleId(e.target.value)}
              className="w-full max-w-xl px-3 py-2 text-xs border border-rule bg-paper-surface text-ink"
            >
              {articles.length === 0 && <option value="">Nenhuma notícia no banco</option>}
              {articles.map((art) => (
                <option key={art.id} value={art.id}>
                  {art.title}
                </option>
              ))}
            </select>
          </div>

          {loadingComments ? (
            <p className="text-sm text-ink-muted py-6">Carregando comentários...</p>
          ) : comments.length === 0 ? (
            <p className="py-10 text-sm text-ink-muted border border-dashed border-rule text-center">
              Nenhum comentário encontrado nesta notícia.
            </p>
          ) : (
            <ul className="divide-y divide-rule border border-rule bg-paper-surface">
              {comments.map((c) => (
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

      {/* TAB 4: PORTAL SETTINGS */}
      {tab === 'settings' && (
        <section className="mt-6 max-w-2xl border border-rule bg-paper-surface p-6">
          <h2 className="font-editorial-display text-2xl font-bold text-ink mb-4">
            Plantão e identificação da edição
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

            <div className="grid sm:grid-cols-2 gap-4 pt-1">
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
                  placeholder="Ex.: (21) 99900-0120"
                  className="w-full px-3.5 py-2 text-sm border border-rule bg-paper text-ink tabular-nums"
                />
              </div>
              <div>
                <label htmlFor="portal-email" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  E-mail da redação (opcional)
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

            <label className="inline-flex items-center gap-2 text-xs font-semibold text-ink cursor-pointer pt-2">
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
                placeholder="Ex.: Acompanhe a cobertura ao vivo direto de Ouro Preto"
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

      {/* TAB 5: ADMINS RBAC */}
      {tab === 'admins' && isBootstrapAdmin && (
        <section className="mt-6 max-w-2xl space-y-6">
          <div className="border border-rule bg-paper-surface p-6">
            <h2 className="font-editorial-display text-2xl font-bold text-ink mb-2">
              Autorizar administrador
            </h2>
            <p className="text-xs text-ink-secondary mb-4 leading-relaxed">
              Contas principais já possuem acesso automático. Use este formulário para adicionar outro UID verificado do Firebase Authentication.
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
    </main>
  );
}
