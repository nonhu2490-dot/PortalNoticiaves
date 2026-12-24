import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { INITIAL_EDITORIAL_ARTICLES } from '../data/editorialSeed';
import {
  DEFAULT_CONTACT_EMAIL,
  DEFAULT_WHATSAPP_NUMBER,
  type AdminMember,
  type Article,
  type ArticleComment,
  type ArticleFormValues,
  type PortalSettings,
} from '../types';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import { ID_REGEX, sanitizeSlugId, validateArticleForm, validateCommentContent } from './validation';

function toMillis(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'number') return val;
  if (val && typeof val === 'object' && 'toMillis' in val && typeof (val as { toMillis: unknown }).toMillis === 'function') {
    return (val as { toMillis: () => number }).toMillis();
  }
  return Date.now();
}

function mapArticleDoc(id: string, data: Record<string, unknown>): Article {
  return {
    id,
    title: String(data.title ?? ''),
    subtitle: String(data.subtitle ?? ''),
    content: String(data.content ?? ''),
    category: (data.category as Article['category']) ?? 'Geral',
    city: String(data.city ?? ''),
    imageUrl: String(data.imageUrl ?? ''),
    imageCaption: String(data.imageCaption ?? ''),
    authorName: String(data.authorName ?? 'Redação Noticiáveis'),
    authorUid: String(data.authorUid ?? ''),
    featured: Boolean(data.featured),
    published: Boolean(data.published),
    readTimeMinutes: typeof data.readTimeMinutes === 'number' ? data.readTimeMinutes : 3,
    viewsCount: typeof data.viewsCount === 'number' ? data.viewsCount : 0,
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

function mapCommentDoc(id: string, data: Record<string, unknown>): ArticleComment {
  return {
    id,
    articleId: String(data.articleId ?? ''),
    authorName: String(data.authorName ?? 'Leitor'),
    authorUid: String(data.authorUid ?? ''),
    content: String(data.content ?? ''),
    status: data.status === 'hidden' ? 'hidden' : 'approved',
    createdAtMs: toMillis(data.createdAt),
    updatedAtMs: toMillis(data.updatedAt),
  };
}

export async function fetchPublishedArticles(): Promise<Article[]> {
  const path = 'articles';
  try {
    const q = query(
      collection(db, path),
      where('published', '==', true),
      orderBy('createdAt', 'desc'),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapArticleDoc(d.id, d.data()));
  } catch (error) {
    // Fallback without orderBy in case composite index is still building
    try {
      const qFallback = query(collection(db, path), where('published', '==', true), limit(40));
      const snap = await getDocs(qFallback);
      const items = snap.docs.map((d) => mapArticleDoc(d.id, d.data()));
      return items.sort((a, b) => b.createdAtMs - a.createdAtMs);
    } catch {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }
}

export async function fetchAllArticlesForAdmin(): Promise<Article[]> {
  const path = 'articles';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'), limit(80));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapArticleDoc(d.id, d.data()));
  } catch (error) {
    try {
      const qFallback = query(collection(db, path), limit(80));
      const snap = await getDocs(qFallback);
      const items = snap.docs.map((d) => mapArticleDoc(d.id, d.data()));
      return items.sort((a, b) => b.createdAtMs - a.createdAtMs);
    } catch {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }
}

export async function createArticle(values: ArticleFormValues): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Faça login como administrador para publicar notícias.');

  const validationError = validateArticleForm(values);
  if (validationError) throw new Error(validationError);

  const suffix = Date.now().toString(36).slice(-5);
  const articleId = `${sanitizeSlugId(values.title)}-${suffix}`.slice(0, 120);
  const path = `articles/${articleId}`;

  try {
    await setDoc(doc(db, 'articles', articleId), {
      title: values.title.trim(),
      subtitle: values.subtitle.trim(),
      content: values.content.trim(),
      category: values.category,
      city: values.city.trim(),
      imageUrl: values.imageUrl.trim(),
      imageCaption: values.imageCaption.trim(),
      authorName: values.authorName.trim(),
      authorUid: uid,
      featured: values.featured,
      published: values.published,
      readTimeMinutes: Math.max(1, Math.min(60, Math.round(values.readTimeMinutes))),
      viewsCount: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return articleId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateArticle(articleId: string, values: ArticleFormValues): Promise<void> {
  if (!ID_REGEX.test(articleId)) throw new Error('Identificador de notícia inválido.');
  const validationError = validateArticleForm(values);
  if (validationError) throw new Error(validationError);

  const path = `articles/${articleId}`;
  try {
    await updateDoc(doc(db, 'articles', articleId), {
      title: values.title.trim(),
      subtitle: values.subtitle.trim(),
      content: values.content.trim(),
      category: values.category,
      city: values.city.trim(),
      imageUrl: values.imageUrl.trim(),
      imageCaption: values.imageCaption.trim(),
      authorName: values.authorName.trim(),
      featured: values.featured,
      published: values.published,
      readTimeMinutes: Math.max(1, Math.min(60, Math.round(values.readTimeMinutes))),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function toggleArticleField(
  articleId: string,
  field: 'published' | 'featured',
  value: boolean
): Promise<void> {
  if (!ID_REGEX.test(articleId)) throw new Error('Identificador inválido.');
  const path = `articles/${articleId}`;
  try {
    await updateDoc(doc(db, 'articles', articleId), {
      [field]: value,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteArticle(articleId: string): Promise<void> {
  if (!ID_REGEX.test(articleId)) throw new Error('Identificador inválido.');
  const path = `articles/${articleId}`;
  try {
    await deleteDoc(doc(db, 'articles', articleId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function seedInitialArticles(): Promise<number> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Faça login como administrador primeiro.');

  const batch = writeBatch(db);
  for (const item of INITIAL_EDITORIAL_ARTICLES) {
    const safeId = sanitizeSlugId(item.id);
    const ref = doc(db, 'articles', safeId);
    batch.set(ref, {
      title: item.title,
      subtitle: item.subtitle,
      content: item.content,
      category: item.category,
      city: item.city,
      imageUrl: item.imageUrl,
      imageCaption: item.imageCaption,
      authorName: item.authorName,
      authorUid: uid,
      featured: item.featured,
      published: true,
      readTimeMinutes: item.readTimeMinutes,
      viewsCount: item.viewsCount,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
    return INITIAL_EDITORIAL_ARTICLES.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'articles');
  }
}

// -----------------------------------------------------------------------------
// Comments Subcollection
// -----------------------------------------------------------------------------
export async function fetchCommentsForArticle(
  articleId: string,
  includeHidden: boolean
): Promise<ArticleComment[]> {
  if (!ID_REGEX.test(articleId)) return [];
  const path = `articles/${articleId}/comments`;
  try {
    const q = includeHidden
      ? query(collection(db, 'articles', articleId, 'comments'), limit(100))
      : query(
          collection(db, 'articles', articleId, 'comments'),
          where('status', '==', 'approved'),
          limit(100)
        );
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapCommentDoc(d.id, d.data()))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addCommentToArticle(
  articleId: string,
  content: string,
  authorDisplayName?: string
): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('Entre com sua conta para comentar.');
  if (!ID_REGEX.test(articleId)) throw new Error('Artigo inválido.');

  const validationError = validateCommentContent(content);
  if (validationError) throw new Error(validationError);

  const commentId = `c-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  const rawName = authorDisplayName?.trim() || user.displayName?.trim() || user.email?.split('@')[0] || 'Leitor';
  const safeName = rawName.slice(0, 80);
  const path = `articles/${articleId}/comments/${commentId}`;

  try {
    await setDoc(doc(db, 'articles', articleId, 'comments', commentId), {
      articleId,
      authorName: safeName,
      authorUid: user.uid,
      content: content.trim(),
      status: 'approved',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return commentId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCommentModeration(
  articleId: string,
  commentId: string,
  status: 'approved' | 'hidden'
): Promise<void> {
  const path = `articles/${articleId}/comments/${commentId}`;
  try {
    await updateDoc(doc(db, 'articles', articleId, 'comments', commentId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteComment(articleId: string, commentId: string): Promise<void> {
  const path = `articles/${articleId}/comments/${commentId}`;
  try {
    await deleteDoc(doc(db, 'articles', articleId, 'comments', commentId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// -----------------------------------------------------------------------------
// Portal Settings Singleton
// -----------------------------------------------------------------------------
export async function fetchPortalSettings(): Promise<PortalSettings | null> {
  const path = 'settings/portal';
  try {
    const snap = await getDoc(doc(db, 'settings', 'portal'));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      breakingBannerActive: Boolean(data.breakingBannerActive),
      breakingBannerText: String(data.breakingBannerText ?? ''),
      breakingArticleId: String(data.breakingArticleId ?? ''),
      editionLabel: String(data.editionLabel ?? 'Noticiáveis · Edição Digital'),
      whatsappNumber: String(data.whatsappNumber ?? '').trim() || DEFAULT_WHATSAPP_NUMBER,
      contactEmail: String(data.contactEmail ?? '').trim() || DEFAULT_CONTACT_EMAIL,
      updatedAtMs: toMillis(data.updatedAt),
    };
  } catch {
    return null;
  }
}

export async function savePortalSettings(settings: Omit<PortalSettings, 'updatedAtMs'>): Promise<void> {
  const path = 'settings/portal';
  try {
    await setDoc(doc(db, 'settings', 'portal'), {
      breakingBannerActive: settings.breakingBannerActive,
      breakingBannerText: settings.breakingBannerText.trim().slice(0, 200),
      breakingArticleId: settings.breakingArticleId.trim().slice(0, 128),
      editionLabel: settings.editionLabel.trim().slice(0, 80),
      whatsappNumber: settings.whatsappNumber.trim().slice(0, 40),
      contactEmail: settings.contactEmail.trim().slice(0, 150),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// -----------------------------------------------------------------------------
// Admin Members (RBAC)
// -----------------------------------------------------------------------------
export async function fetchAdminMembers(): Promise<AdminMember[]> {
  const path = 'admins';
  try {
    const snap = await getDocs(query(collection(db, 'admins'), limit(50)));
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        uid: d.id,
        email: String(data.email ?? ''),
        role: 'admin',
        addedBy: String(data.addedBy ?? ''),
        createdAtMs: toMillis(data.createdAt),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function addAdminMember(targetUid: string, email: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Acesso não autorizado.');
  const cleanUid = targetUid.trim();
  const cleanEmail = email.trim();
  if (!ID_REGEX.test(cleanUid)) {
    throw new Error('O UID informado contém caracteres inválidos.');
  }
  if (cleanEmail.length < 3 || cleanEmail.length > 150) {
    throw new Error('Informe um e-mail válido.');
  }
  const path = `admins/${cleanUid}`;
  try {
    await setDoc(doc(db, 'admins', cleanUid), {
      uid: cleanUid,
      email: cleanEmail,
      role: 'admin',
      addedBy: uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function removeAdminMember(targetUid: string): Promise<void> {
  const path = `admins/${targetUid}`;
  try {
    await deleteDoc(doc(db, 'admins', targetUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
