import { Eye, EyeOff, MessageSquare, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  addCommentToArticle,
  deleteComment,
  fetchCommentsForArticle,
  updateCommentModeration,
} from '../lib/firestoreService';
import { formatRelativeDatePt, validateCommentContent } from '../lib/validation';
import type { ArticleComment } from '../types';

interface CommentsSectionProps {
  articleId: string;
  isPreviewArticle?: boolean;
}

export function CommentsSection({ articleId, isPreviewArticle = false }: CommentsSectionProps) {
  const { user, isAdmin, signInWithGoogle } = useAuth();
  const [comments, setComments] = useState<ArticleComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [content, setContent] = useState('');
  const [authorName, setAuthorName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (user?.displayName && !authorName) {
      setAuthorName(user.displayName);
    }
  }, [user, authorName]);

  const loadComments = useCallback(async () => {
    if (isPreviewArticle) {
      setComments([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const items = await fetchCommentsForArticle(articleId, isAdmin);
      setComments(items);
    } catch {
      setComments([]);
    } finally {
      setLoading(false);
    }
  }, [articleId, isAdmin, isPreviewArticle]);

  useEffect(() => {
    void loadComments();
  }, [loadComments]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const validationError = validateCommentContent(content);
    if (validationError) {
      setError(validationError);
      return;
    }

    if (isPreviewArticle) {
      setError(
        'Esta é uma notícia da edição de demonstração. Publique a edição inicial no Painel Admin para ativar os comentários em tempo real.'
      );
      return;
    }

    setSubmitting(true);
    try {
      await addCommentToArticle(articleId, content, authorName);
      setContent('');
      setSuccessMsg('Comentário publicado com sucesso.');
      await loadComments();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Não foi possível enviar seu comentário.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleVisibility = async (comment: ArticleComment) => {
    try {
      const next = comment.status === 'approved' ? 'hidden' : 'approved';
      await updateCommentModeration(articleId, comment.id, next);
      await loadComments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao moderar comentário.');
    }
  };

  const handleDelete = async (commentId: string) => {
    try {
      await deleteComment(articleId, commentId);
      setPendingDeleteId(null);
      await loadComments();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Falha ao excluir comentário.');
    }
  };

  return (
    <section
      id="comentarios"
      className="mt-12 pt-10 border-t border-rule-strong"
      aria-labelledby="comments-heading"
    >
      <div className="flex items-baseline justify-between gap-4 mb-6">
        <h2
          id="comments-heading"
          className="font-editorial-display text-2xl font-bold text-ink"
        >
          Comentários dos leitores
        </h2>
        <span className="text-xs text-ink-muted tabular-nums whitespace-nowrap">
          {comments.length} {comments.length === 1 ? 'participação' : 'participações'}
        </span>
      </div>

      {/* Composer */}
      <div className="border border-rule bg-paper-surface p-5 sm:p-6 mb-8">
        {!user ? (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-ink mb-1">
                Participe da conversa com respeito
              </p>
              <p className="text-xs text-ink-secondary leading-relaxed">
                Entre rapidamente com sua conta Google verificada para publicar sua opinião sobre esta reportagem.
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                setError('');
                try {
                  await signInWithGoogle();
                } catch {
                  setError('Não foi possível concluir o login com o Google.');
                }
              }}
              className="px-5 py-2.5 text-xs font-semibold bg-ink text-white hover:bg-crimson transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Entrar com Google para comentar
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="comment-author" className="block text-xs font-medium text-ink-secondary mb-1.5">
                  Seu nome exibido
                </label>
                <input
                  id="comment-author"
                  type="text"
                  maxLength={80}
                  value={authorName}
                  onChange={(e) => setAuthorName(e.target.value)}
                  placeholder="Como deseja aparecer"
                  className="w-full px-3.5 py-2 text-sm border border-rule bg-paper text-ink focus:outline-none focus:border-ink"
                />
              </div>
              <div className="flex items-end text-xs text-ink-muted pb-2">
                Conectado como <span className="font-medium text-ink ml-1 truncate">{user.email}</span>
              </div>
            </div>

            <div>
              <label htmlFor="comment-body" className="block text-xs font-medium text-ink-secondary mb-1.5">
                Seu comentário
              </label>
              <textarea
                id="comment-body"
                rows={4}
                maxLength={1500}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Compartilhe sua análise ou relato sobre este tema..."
                className="w-full px-3.5 py-2.5 text-sm border border-rule bg-paper text-ink focus:outline-none focus:border-ink leading-relaxed"
              />
              <div className="mt-1 flex items-center justify-between text-[11px] text-ink-muted">
                <span>Mínimo 3 caracteres</span>
                <span className="tabular-nums">{content.length}/1500</span>
              </div>
            </div>

            <div className="flex items-center justify-between gap-4">
              <p className="text-[11px] text-ink-muted">
                Os comentários seguem as diretrizes editoriais de civilidade do Noticiáveis.
              </p>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2.5 text-xs font-semibold bg-crimson text-white hover:bg-crimson-hover disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {submitting ? 'Publicando...' : 'Publicar comentário'}
              </button>
            </div>
          </form>
        )}

        {error && (
          <p className="mt-4 text-xs font-medium text-crimson" role="alert">
            {error}
          </p>
        )}
        {successMsg && (
          <p className="mt-4 text-xs font-medium text-[#14532D]" role="status">
            {successMsg}
          </p>
        )}
      </div>

      {/* Comments list */}
      {loading ? (
        <p className="text-sm text-ink-muted py-6">Carregando comentários...</p>
      ) : comments.length === 0 ? (
        <div className="py-10 text-center border border-dashed border-rule">
          <MessageSquare className="w-6 h-6 text-ink-muted mx-auto mb-2 opacity-60" aria-hidden="true" />
          <p className="text-sm font-medium text-ink">Ainda não há comentários nesta reportagem.</p>
          <p className="text-xs text-ink-muted mt-1">Seja o primeiro leitor a contribuir com o debate.</p>
        </div>
      ) : (
        <ul className="divide-y divide-rule">
          {comments.map((comment) => {
            const canDelete = isAdmin || (user && user.uid === comment.authorUid);
            return (
              <li
                key={comment.id}
                className={`py-5 ${comment.status === 'hidden' ? 'opacity-60' : ''}`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-ink">{comment.authorName}</span>
                    <span className="text-rule-strong" aria-hidden="true">·</span>
                    <span className="text-ink-muted">
                      {formatRelativeDatePt(comment.createdAtMs)}
                    </span>
                    {comment.status === 'hidden' && (
                      <>
                        <span className="text-rule-strong" aria-hidden="true">·</span>
                        <span className="text-crimson font-medium">Oculto pela moderação</span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => handleToggleVisibility(comment)}
                        className="p-1.5 text-ink-muted hover:text-ink transition-colors cursor-pointer"
                        title={comment.status === 'approved' ? 'Ocultar comentário' : 'Aprovar comentário'}
                        aria-label={comment.status === 'approved' ? 'Ocultar comentário' : 'Aprovar comentário'}
                      >
                        {comment.status === 'approved' ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                    )}

                    {canDelete && (
                      pendingDeleteId === comment.id ? (
                        <div className="flex items-center gap-1.5 text-xs">
                          <button
                            type="button"
                            onClick={() => handleDelete(comment.id)}
                            className="px-2 py-1 bg-crimson text-white cursor-pointer"
                          >
                            Confirmar
                          </button>
                          <button
                            type="button"
                            onClick={() => setPendingDeleteId(null)}
                            className="px-2 py-1 border border-rule text-ink cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPendingDeleteId(comment.id)}
                          className="p-1.5 text-ink-muted hover:text-crimson transition-colors cursor-pointer"
                          title="Excluir comentário"
                          aria-label="Excluir comentário"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )
                    )}
                  </div>
                </div>

                <p className="mt-2.5 text-sm text-ink-secondary font-editorial-body leading-relaxed whitespace-pre-line">
                  {comment.content}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
