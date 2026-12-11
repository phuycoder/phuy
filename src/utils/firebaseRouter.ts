import type { User as FirebaseUser } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type QueryConstraint,
} from 'firebase/firestore';
import type { AuthUser, PortalPayload } from '../types';
import {
  DEFAULT_CERTIFICATES,
  DEFAULT_CONTESTS,
  DEFAULT_CONTEST_CANDIDATES,
  DEFAULT_CONTEST_CRITERIA,
  DEFAULT_CONGRESS_WISHES,
  DEFAULT_FORMS,
  DEFAULT_POSTS,
  DEFAULT_SETTINGS,
  DEFAULT_TESTS,
  buildDefaultPortalPayload,
} from './defaultPortalData';
import { computeWeeklyRankings, DEFAULT_EMULATION_CONFIG, type EmulationConfig } from './emulation';
import { BOOTSTRAP_ADMIN_EMAIL, OperationType, auth, db, handleFirestoreError } from './firebase';
import { ensureSeededByAdmin } from './firebaseSeed';
import {
  SYSTEM_ROLE_DEFINITIONS,
  generateQrToken,
  hasPermission,
  hashAnswerAsync,
  mergePermissionMatrices,
  randomHex,
  type ModuleKey,
  type PermissionAction,
  type PermissionMatrix,
} from './securityClient';

export class RouterApiError extends Error {
  status: number;
  code?: string;
  constructor(message: string, status: number, code?: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

let cachedAuthUser: AuthUser | null = null;
let cachedAuthEmail: string | null = null;

export function getCachedAuthUser(): AuthUser | null {
  return cachedAuthUser;
}

export function clearCachedAuthUser(): void {
  cachedAuthUser = null;
  cachedAuthEmail = null;
}

function cleanId(val: unknown): string {
  return String(val ?? '').replace(/[^a-zA-Z0-9_-]/g, '_');
}

function nowIso(): string {
  return new Date().toISOString();
}

async function allocateId(): Promise<number> {
  const metaRef = doc(db, 'system_meta', 'counters');
  try {
    const snap = await getDoc(metaRef);
    const cur = snap.exists() ? Number(snap.data().nextId || 100) : 100;
    const next = cur + 1;
    await setDoc(metaRef, { nextId: next, updatedAt: nowIso() }, { merge: true });
    return next;
  } catch {
    return Math.floor(Date.now() % 90000000) + 1000;
  }
}

async function listCol<T = Record<string, unknown>>(
  colName: string,
  constraints: QueryConstraint[] = [],
  maxLimit = 500,
): Promise<Array<T & { _docId: string }>> {
  try {
    const q = query(collection(db, colName), ...constraints, limit(maxLimit));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ ...(d.data() as T), _docId: d.id }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, colName);
  }
}

async function getOne<T = Record<string, unknown>>(
  colName: string,
  docId: string,
): Promise<(T & { _docId: string }) | null> {
  try {
    const snap = await getDoc(doc(db, colName, docId));
    if (!snap.exists()) return null;
    return { ...(snap.data() as T), _docId: snap.id };
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `${colName}/${docId}`);
  }
}

async function writeAudit(
  user: AuthUser,
  action: string,
  moduleName: string,
  targetId: string | number,
  detail: string,
): Promise<void> {
  const id = await allocateId();
  try {
    await setDoc(doc(db, 'audit_logs', String(id)), {
      id,
      userId: user.id,
      username: user.username,
      action,
      module: moduleName,
      targetId: String(targetId),
      detail: detail.slice(0, 500),
      createdAt: nowIso(),
    });
  } catch {
    // non-fatal audit log
  }
}

async function writeLoginLog(email: string, username: string, success: boolean, reason: string): Promise<void> {
  const id = await allocateId();
  try {
    await setDoc(doc(db, 'login_logs', String(id)), {
      id,
      username: username.slice(0, 120),
      email: email.toLowerCase().slice(0, 128),
      success,
      reason: reason.slice(0, 200),
      createdAt: nowIso(),
    });
  } catch {
    // ignore log failure if unpermitted
  }
}

export async function resolveFirebaseAuthUser(fbUser: FirebaseUser | null): Promise<AuthUser | null> {
  if (!fbUser || !fbUser.email) {
    clearCachedAuthUser();
    return null;
  }
  const emailLower = fbUser.email.trim().toLowerCase();
  const isBootstrapAdmin = emailLower === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

  if (isBootstrapAdmin) {
    await ensureSeededByAdmin(emailLower);
  }

  let staffDoc: Record<string, unknown> | null = null;
  try {
    const snap = await getDoc(doc(db, 'users_by_email', emailLower));
    if (snap.exists()) {
      staffDoc = snap.data() as Record<string, unknown>;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users_by_email/${emailLower}`);
  }

  if (!staffDoc && !isBootstrapAdmin) {
    await writeLoginLog(emailLower, emailLower, false, 'Email Google chưa được Admin cấp tài khoản nội bộ');
    throw new RouterApiError(
      `Email Google "${emailLower}" chưa được Admin Liên đội cấp tài khoản nội bộ. Vui lòng liên hệ Tổng phụ trách Đội để thêm email vào hệ thống.`,
      403,
    );
  }

  if (staffDoc?.isLocked === true && !isBootstrapAdmin) {
    await writeLoginLog(emailLower, String(staffDoc.username || emailLower), false, 'Tài khoản đang bị khóa');
    throw new RouterApiError('Tài khoản này đã bị khóa. Vui lòng liên hệ Admin Liên đội.', 403);
  }

  const primaryRoleCode = isBootstrapAdmin
    ? 'admin'
    : String(staffDoc?.primaryRoleCode || 'gvcn');
  const extraRoles = Array.isArray(staffDoc?.extraRoles)
    ? (staffDoc!.extraRoles as string[])
    : [];
  const customPerms = (staffDoc?.customPermissions || {}) as PermissionMatrix;
  const assignedTeamId =
    staffDoc?.assignedTeamId !== undefined && staffDoc?.assignedTeamId !== null
      ? Number(staffDoc.assignedTeamId)
      : null;
  const assignedContestIds = Array.isArray(staffDoc?.assignedContestIds)
    ? (staffDoc!.assignedContestIds as number[]).map(Number)
    : [];

  // Resolve permissions from Firestore roles + built-in fallback
  const roleMap = new Map<string, { name: string; permissions: PermissionMatrix }>(
    SYSTEM_ROLE_DEFINITIONS.map((r) => [r.code, { name: r.name, permissions: r.permissions }]),
  );
  try {
    const roleDocs = await listCol<{ code: string; name: string; permissions: PermissionMatrix }>('roles');
    for (const r of roleDocs) {
      roleMap.set(r.code, { name: r.name, permissions: r.permissions || {} });
    }
  } catch {
    // fallback to defaults
  }

  const matrices: PermissionMatrix[] = [];
  const primaryRoleDef = roleMap.get(primaryRoleCode);
  if (primaryRoleDef) matrices.push(primaryRoleDef.permissions);
  for (const rc of extraRoles) {
    const rd = roleMap.get(rc);
    if (rd) matrices.push(rd.permissions);
  }
  matrices.push(customPerms);

  let assignedTeamName: string | null = null;
  if (assignedTeamId) {
    const t = await getOne<{ name: string }>('teams', String(assignedTeamId));
    if (t) assignedTeamName = t.name;
  }

  const authUser: AuthUser = {
    id: Number(staffDoc?.id || 1),
    username: String(staffDoc?.username || emailLower.split('@')[0] || 'admin'),
    fullName: String(staffDoc?.fullName || fbUser.displayName || 'Tổng phụ trách Đội'),
    title: String(staffDoc?.title || (isBootstrapAdmin ? 'Quản trị hệ thống' : 'Thành viên Liên đội')),
    email: emailLower,
    primaryRoleCode,
    roleName: primaryRoleDef?.name || primaryRoleCode,
    extraRoleCodes: extraRoles,
    permissions: mergePermissionMatrices(matrices),
    assignedTeamId,
    assignedTeamName,
    assignedContestIds,
    mustChangePassword: false,
  };

  if (cachedAuthEmail !== emailLower) {
    await writeLoginLog(emailLower, authUser.username, true, 'Đăng nhập Google thành công');
    if (staffDoc?.id && primaryRoleCode === 'admin') {
      try {
        await updateDoc(doc(db, 'users', String(staffDoc.id)), { lastLoginAt: nowIso() });
        await updateDoc(doc(db, 'users_by_email', emailLower), { lastLoginAt: nowIso() });
      } catch {
        // non-fatal
      }
    }
  }

  cachedAuthUser = authUser;
  cachedAuthEmail = emailLower;
  return authUser;
}

function requireAuthUser(): AuthUser {
  if (!cachedAuthUser || !auth.currentUser) {
    throw new RouterApiError('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.', 401);
  }
  return cachedAuthUser;
}

function requirePerm(mod: ModuleKey, action: PermissionAction = 'view'): AuthUser {
  const u = requireAuthUser();
  if (!hasPermission(u, mod, action)) {
    throw new RouterApiError('Bạn không có quyền thực hiện thao tác này.', 403);
  }
  return u;
}

function isAdminUser(u: AuthUser): boolean {
  return u.primaryRoleCode === 'admin' || u.extraRoleCodes.includes('admin');
}

function isChiDoiTruongOnly(u: AuthUser): boolean {
  return (
    u.primaryRoleCode === 'chidoitruong' &&
    !u.extraRoleCodes.includes('admin') &&
    !u.extraRoleCodes.includes('giamthi')
  );
}

function isGvcnOnly(u: AuthUser): boolean {
  return u.primaryRoleCode === 'gvcn' && !u.extraRoleCodes.includes('admin');
}

// Rebuild public portal snapshot whenever admin updates public data
async function syncPublicPortalSnapshot(): Promise<void> {
  const u = cachedAuthUser;
  if (!u || !isAdminUser(u)) return;
  try {
    const [
      settingsRows,
      years,
      pubs,
      posts,
      events,
      contests,
      clubs,
      documents,
      media,
      forms,
      tests,
      congresses,
      members,
      teams,
      certs,
    ] = await Promise.all([
      listCol<{ key: string; value: string }>('system_settings'),
      listCol<Record<string, unknown>>('school_years'),
      listCol<Record<string, unknown>>('emulation_publications'),
      listCol<Record<string, unknown>>('posts'),
      listCol<Record<string, unknown>>('events'),
      listCol<Record<string, unknown>>('contests'),
      listCol<Record<string, unknown>>('clubs'),
      listCol<Record<string, unknown>>('documents'),
      listCol<Record<string, unknown>>('media_items'),
      listCol<Record<string, unknown>>('forms'),
      listCol<Record<string, unknown>>('online_tests'),
      listCol<Record<string, unknown>>('congresses'),
      listCol<Record<string, unknown>>('members'),
      listCol<Record<string, unknown>>('teams'),
      listCol<Record<string, unknown>>('certificates'),
    ]);

    const settings: Record<string, string> = { ...DEFAULT_SETTINGS };
    for (const r of settingsRows) settings[r.key] = String(r.value);

    const curYear = years.find((y) => y.isCurrent) || years[0] || null;
    const activeMembers = members.filter((m) => m.status === 'Đang sinh hoạt');
    const activeTeams = teams.filter((t) => !t.isArchived);

    const teamMap = new Map(teams.map((t) => [Number(t.id), String(t.name)]));
    const activeCongressRaw = congresses.find((c) => c.isActive) || congresses[0] || null;

    const payload: PortalPayload = {
      settings,
      currentYear: curYear
        ? {
            id: Number(curYear.id),
            name: String(curYear.name),
            theme: String(curYear.theme || ''),
            start_date: String(curYear.startDate || ''),
            end_date: String(curYear.endDate || ''),
          }
        : null,
      stats: {
        memberCount: activeMembers.length,
        teamCount: activeTeams.length,
      },
      publications: pubs
        .filter((p) => p.status === 'Đã công bố')
        .sort((a, b) => Number(b.id) - Number(a.id))
        .slice(0, 10)
        .map((p) => ({
          id: Number(p.id),
          scope_type: String(p.scopeType || 'Tuần'),
          scope_ref: String(p.scopeRef || ''),
          title: String(p.title || ''),
          published_at: String(p.publishedAt || ''),
          rankings: (p.rankings as PortalPayload['publications'][0]['rankings']) || [],
        })),
      posts: posts
        .filter((p) => p.status === 'Đã công bố')
        .sort((a, b) => Number(b.isPinned ? 1 : 0) - Number(a.isPinned ? 1 : 0) || Number(b.id) - Number(a.id))
        .slice(0, 40)
        .map((p) => ({
          id: Number(p.id),
          post_type: (p.postType === 'Thông báo' ? 'Thông báo' : 'Tin tức'),
          category: String(p.category || ''),
          title: String(p.title || ''),
          summary: String(p.summary || ''),
          content: String(p.content || ''),
          cover_url: String(p.coverUrl || ''),
          attachment_url: String(p.attachmentUrl || ''),
          is_pinned: p.isPinned ? 1 : 0,
          status: String(p.status || 'Đã công bố'),
          published_at: String(p.publishedAt || ''),
          views: Number(p.views || 0),
          author_name: String(p.authorName || ''),
        })),
      events: events
        .filter((e) => e.isPublic !== false)
        .sort((a, b) => String(a.startAt || '').localeCompare(String(b.startAt || '')))
        .slice(0, 30)
        .map((e) => ({
          id: Number(e.id),
          title: String(e.title || ''),
          event_type: String(e.eventType || ''),
          description: String(e.description || ''),
          start_at: String(e.startAt || ''),
          end_at: String(e.endAt || ''),
          location: String(e.location || ''),
          organizer: String(e.organizer || ''),
          status: String(e.status || ''),
          max_participants: Number(e.maxParticipants || 0),
        })),
      contests: contests
        .filter((c) => c.isPublic !== false)
        .sort((a, b) => Number(b.id) - Number(a.id))
        .slice(0, 20)
        .map((c) => ({
          id: Number(c.id),
          title: String(c.title || ''),
          category: String(c.category || ''),
          description: String(c.description || ''),
          rules: String(c.rules || ''),
          target_audience: String(c.targetAudience || ''),
          mode: c.mode === 'Tập thể' ? 'Tập thể' : 'Cá nhân',
          start_date: String(c.startDate || ''),
          end_date: String(c.endDate || ''),
          reg_open_at: String(c.regOpenAt || ''),
          reg_close_at: String(c.regCloseAt || ''),
          location: String(c.location || ''),
          banner_url: String(c.bannerUrl || ''),
          rounds: Array.isArray(c.rounds) ? (c.rounds as string[]) : ['Vòng 1'],
          status: String(c.status || 'Đang mở'),
          results_published: c.resultsPublished ? 1 : 0,
          lookup_open: c.lookupOpen !== false ? 1 : 0,
          scoring_aggregation: String(c.scoringAggregation || 'average'),
        })),
      clubs: clubs
        .filter((c) => c.isActive !== false)
        .map((c) => ({
          id: Number(c.id),
          name: String(c.name || ''),
          description: String(c.description || ''),
          schedule_text: String(c.scheduleText || ''),
          lead_name: String(c.leadName || ''),
        })),
      documents: documents
        .filter((d) => d.visibility === 'Công khai')
        .sort((a, b) => Number(b.id) - Number(a.id))
        .slice(0, 40)
        .map((d) => ({
          id: Number(d.id),
          folder: String(d.folder || ''),
          title: String(d.title || ''),
          doc_type: String(d.docType || 'PDF'),
          file_url: String(d.fileUrl || ''),
          description: String(d.description || ''),
          created_at: String(d.createdAt || ''),
        })),
      media: media
        .filter((m) => m.isPublic !== false)
        .sort((a, b) => Number(b.id) - Number(a.id))
        .slice(0, 30)
        .map((m) => ({
          id: Number(m.id),
          album_name: String(m.albumName || ''),
          media_type: String(m.mediaType || 'image'),
          title: String(m.title || ''),
          url: String(m.url || ''),
        })),
      forms: forms
        .filter((f) => f.isActive !== false)
        .sort((a, b) => Number(b.id) - Number(a.id))
        .slice(0, 20)
        .map((f) => ({
          id: Number(f.id),
          title: String(f.title || ''),
          form_type: String(f.formType || ''),
          description: String(f.description || ''),
          share_code: String(f.shareCode || ''),
          target_scope: String(f.targetScope || ''),
        })),
      tests: tests
        .filter((t) => t.isPublished !== false)
        .sort((a, b) => Number(b.id) - Number(a.id))
        .slice(0, 20)
        .map((t) => ({
          id: Number(t.id),
          title: String(t.title || ''),
          topic: String(t.topic || ''),
          test_code: String(t.testCode || ''),
          duration_minutes: Number(t.durationMinutes || 15),
          max_attempts: Number(t.maxAttempts || 2),
        })),
      activeCongress: activeCongressRaw
        ? {
            id: Number(activeCongressRaw.id),
            title: String(activeCongressRaw.title || ''),
            term: String(activeCongressRaw.term || ''),
            theme: String(activeCongressRaw.theme || ''),
            event_date: String(activeCongressRaw.eventDate || ''),
            location: String(activeCongressRaw.location || ''),
            banner_url: String(activeCongressRaw.bannerUrl || ''),
            program_text: String(activeCongressRaw.programText || ''),
            election_results_json: String(activeCongressRaw.electionResultsJson || '[]'),
          }
        : null,
      achievements: certs
        .filter((c) => !c.isRevoked)
        .sort((a, b) => Number(b.id) - Number(a.id))
        .slice(0, 12)
        .map((c) => ({
          cert_type: String(c.certType || ''),
          recipient_name: String(c.recipientName || ''),
          recipient_unit: String(c.recipientUnit || ''),
          achievement_title: String(c.achievementTitle || ''),
          issued_date: String(c.issuedDate || ''),
        })),
      bchMembers: activeMembers
        .filter((m) => ['Liên đội trưởng', 'Liên đội phó', 'Ủy viên BCH'].includes(String(m.position)))
        .sort((a, b) => Number(a.id) - Number(b.id))
        .map((m) => ({
          full_name: String(m.fullName || ''),
          position: String(m.position || ''),
          team_name: teamMap.get(Number(m.teamId)) || String(m.teamName || ''),
        })),
    };

    await setDoc(doc(db, 'public_config', 'portal'), {
      ...payload,
      updatedAt: nowIso(),
    });
  } catch {
    // non-fatal sync error
  }
}

async function syncContestLookupForContest(contestId: number): Promise<void> {
  try {
    const contest = await getOne<Record<string, unknown>>('contests', String(contestId));
    if (!contest) return;
    const candidates = await listCol<Record<string, unknown>>('contest_candidates', [
      where('contestId', '==', contestId),
    ]);
    const scores = await listCol<Record<string, unknown>>('contest_scores', [
      where('contestId', '==', contestId),
    ]);
    const batch = writeBatch(db);
    for (const c of candidates) {
      const lookupKey = cleanId(
        `${contestId}_${String(c.sbd || '').toUpperCase()}_${String(c.lookupCode || '').toUpperCase()}`,
      );
      const candScores = scores
        .filter((s) => Number(s.candidateId) === Number(c.id) && s.isSubmitted)
        .map((s) => ({
          roundName: String(s.roundName || 'Vòng 1'),
          totalScore: Number(s.totalScore || 0),
          comment: String(s.comment || ''),
        }));
      batch.set(doc(db, 'contest_lookup', lookupKey), {
        contestId,
        contestTitle: String(contest.title || ''),
        candidateId: Number(c.id),
        sbd: String(c.sbd || ''),
        fullName: String(c.fullName || ''),
        unitName: String(c.unitName || ''),
        groupName: String(c.groupName || ''),
        roomName: String(c.roomName || ''),
        prize: String(c.prize || ''),
        finalRank: c.finalRank !== undefined && c.finalRank !== null ? Number(c.finalRank) : null,
        finalScore: c.finalScore !== undefined && c.finalScore !== null ? Number(c.finalScore) : null,
        appealNote: String(c.appealNote || ''),
        roundScores: candScores,
        resultsPublished: Boolean(contest.resultsPublished),
        lookupOpen: contest.lookupOpen !== false,
      });
    }
    await batch.commit();
  } catch {
    // ignore
  }
}

function parseJsonBody(init: RequestInit): Record<string, unknown> {
  if (!init.body) return {};
  if (typeof init.body === 'string') {
    try {
      return JSON.parse(init.body) as Record<string, unknown>;
    } catch {
      return {};
    }
  }
  return {};
}

export async function dispatchFirebaseRoute<T = unknown>(
  rawUrl: string,
  init: RequestInit = {},
): Promise<T> {
  const method = (init.method || 'GET').toUpperCase();
  const [pathnameRaw, searchRaw] = rawUrl.split('?');
  const path = pathnameRaw.startsWith('/') ? pathnameRaw : `/${pathnameRaw}`;
  const queryParams = new URLSearchParams(searchRaw || '');
  const body = parseJsonBody(init);

  // ==================== AUTH ====================
  if (path === '/auth/session' && method === 'GET') {
    return { authenticated: Boolean(cachedAuthUser), user: cachedAuthUser } as T;
  }
  if (path === '/auth/me' && method === 'GET') {
    const user = requireAuthUser();
    return { user } as T;
  }
  if (path === '/auth/logout' && method === 'POST') {
    clearCachedAuthUser();
    return { ok: true } as T;
  }

  // ==================== PUBLIC PORTAL ====================
  if (path === '/public/portal' && method === 'GET') {
    let portalDoc: Record<string, unknown> | null = null;
    try {
      const snap = await getDoc(doc(db, 'public_config', 'portal'));
      if (snap.exists()) portalDoc = snap.data() as Record<string, unknown>;
    } catch {
      // fall back cleanly when offline or unseeded
    }
    return (portalDoc || buildDefaultPortalPayload()) as T;
  }

  if (path.startsWith('/public/posts/') && method === 'GET') {
    const id = Number(path.split('/').pop());
    let post: Record<string, unknown> | null = null;
    let allPubPosts: Array<Record<string, unknown>> = [];
    try {
      allPubPosts = await listCol<Record<string, unknown>>('posts', [where('status', '==', 'Đã công bố')], 40);
      post = allPubPosts.find((p) => Number(p.id) === id) || null;
    } catch {
      // ignore if unseeded
    }
    if (!post) {
      const def = DEFAULT_POSTS.find((p) => p.id === id);
      if (!def) throw new RouterApiError('Không tìm thấy bài viết.', 404);
      const related = DEFAULT_POSTS.filter((p) => p.id !== id && p.category === def.category).slice(0, 3);
      return { post: def, related } as T;
    }
    const mapped = {
      id: Number(post.id),
      post_type: post.postType === 'Thông báo' ? 'Thông báo' : 'Tin tức',
      category: String(post.category || ''),
      title: String(post.title || ''),
      summary: String(post.summary || ''),
      content: String(post.content || ''),
      cover_url: String(post.coverUrl || ''),
      attachment_url: String(post.attachmentUrl || ''),
      is_pinned: post.isPinned ? 1 : 0,
      status: String(post.status || 'Đã công bố'),
      published_at: String(post.publishedAt || ''),
      views: Number(post.views || 0),
      author_name: String(post.authorName || ''),
    };
    const related = allPubPosts
      .filter((p) => Number(p.id) !== id && p.category === post!.category)
      .slice(0, 3)
      .map((p) => ({
        id: Number(p.id),
        post_type: p.postType === 'Thông báo' ? 'Thông báo' : 'Tin tức',
        category: String(p.category || ''),
        title: String(p.title || ''),
        summary: String(p.summary || ''),
        cover_url: String(p.coverUrl || ''),
        published_at: String(p.publishedAt || ''),
        views: Number(p.views || 0),
      }));
    return { post: mapped, related } as T;
  }

  if (path === '/public/contests/lookup' && method === 'GET') {
    const contestId = Number(queryParams.get('contestId'));
    const sbd = (queryParams.get('sbd') || '').trim().toUpperCase();
    const lookupCode = (queryParams.get('lookupCode') || '').trim().toUpperCase();
    if (!contestId || !sbd || !lookupCode) {
      throw new RouterApiError('Vui lòng chọn hội thi và nhập đầy đủ Số báo danh cùng Mã tra cứu riêng.', 400);
    }

    const lookupKey = cleanId(`${contestId}_${sbd}_${lookupCode}`);
    let lookupDoc: Record<string, unknown> | null = null;
    try {
      const snap = await getDoc(doc(db, 'contest_lookup', lookupKey));
      if (snap.exists()) lookupDoc = snap.data() as Record<string, unknown>;
    } catch {
      // ignore if contest is unpublished or denied -> verify below
    }

    if (lookupDoc) {
      if (!lookupDoc.resultsPublished || !lookupDoc.lookupOpen) {
        throw new RouterApiError('Cổng tra cứu kết quả hội thi này hiện đang đóng hoặc chưa công bố.', 403);
      }
      return {
        contestTitle: String(lookupDoc.contestTitle || ''),
        candidate: {
          sbd: String(lookupDoc.sbd || ''),
          full_name: String(lookupDoc.fullName || ''),
          unit_name: String(lookupDoc.unitName || ''),
          group_name: String(lookupDoc.groupName || ''),
          room_name: String(lookupDoc.roomName || ''),
          prize: String(lookupDoc.prize || ''),
          final_rank: lookupDoc.finalRank ?? null,
          final_score: lookupDoc.finalScore ?? null,
          appeal_note: String(lookupDoc.appealNote || ''),
        },
        criteria: DEFAULT_CONTEST_CRITERIA,
        roundScores: Array.isArray(lookupDoc.roundScores) ? lookupDoc.roundScores : [],
      } as T;
    }

    // Fallback check against bundled default catalog ONLY when Firestore hasn't been seeded yet
    let isSeeded = false;
    try {
      const p = await getDoc(doc(db, 'public_config', 'portal'));
      isSeeded = p.exists();
    } catch {
      isSeeded = false;
    }
    if (!isSeeded) {
      const defContest = DEFAULT_CONTESTS.find((c) => c.id === contestId);
      if (!defContest) throw new RouterApiError('Hội thi không tồn tại.', 404);
      if (defContest.results_published !== 1 || defContest.lookup_open !== 1) {
        throw new RouterApiError('Cổng tra cứu kết quả hội thi này hiện đang đóng hoặc chưa công bố.', 403);
      }
      const cand = DEFAULT_CONTEST_CANDIDATES.find(
        (c) => c.contest_id === contestId && c.sbd.toUpperCase() === sbd && c.lookup_code.toUpperCase() === lookupCode,
      );
      if (!cand) {
        throw new RouterApiError('Không tìm thấy thí sinh khớp với Số báo danh và Mã tra cứu.', 404);
      }
      return {
        contestTitle: defContest.title,
        candidate: cand,
        criteria: DEFAULT_CONTEST_CRITERIA,
        roundScores: [
          {
            roundName: 'Vòng chung kết',
            totalScore: cand.final_score,
            comment: 'Thực hành nghi thức chững chạc, khẩu lệnh to rõ.',
          },
        ],
      } as T;
    }

    throw new RouterApiError('Không tìm thấy thí sinh khớp với Số báo danh và Mã tra cứu.', 404);
  }

  const contestRegMatch = path.match(/^\/public\/contests\/(\d+)\/register$/);
  if (contestRegMatch && method === 'POST') {
    const contestId = Number(contestRegMatch[1]);
    const fullName = String(body.fullName || '').trim();
    const unitName = String(body.unitName || '').trim();
    const studentCode = String(body.studentCode || '').trim().toUpperCase();
    if (!fullName || !unitName) {
      throw new RouterApiError('Vui lòng nhập đầy đủ họ tên và Chi đội/đơn vị.', 400);
    }
    const id = Math.floor(Date.now() % 90000000) + 1000;
    const sbd = `DK${String(id).slice(-3)}`;
    const lookupCode = `HG${randomHex(2)}`;
    const qrToken = generateQrToken('TS');
    try {
      await setDoc(doc(db, 'contest_registrations', String(id)), {
        id,
        contestId,
        studentCode,
        sbd,
        lookupCode,
        fullName: fullName.slice(0, 120),
        unitName: unitName.slice(0, 80),
        qrToken,
        approvalStatus: 'Chờ duyệt',
        createdAt: nowIso(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `contest_registrations/${id}`);
    }
    return {
      ok: true,
      sbd,
      lookupCode,
      message: 'Đăng ký dự thi thành công. Vui lòng lưu lại Số báo danh và Mã tra cứu.',
    } as T;
  }

  const wishesMatch = path.match(/^\/public\/congress\/(\d+)\/wishes$/);
  if (wishesMatch && method === 'GET') {
    const congressId = Number(wishesMatch[1]);
    let rows: Array<Record<string, unknown>> = [];
    try {
      rows = await listCol<Record<string, unknown>>(
        'congress_wishes',
        [where('status', '==', 'Đã duyệt')],
        60,
      );
    } catch {
      rows = [];
    }
    const filtered = rows
      .filter((w) => Number(w.congressId) === congressId)
      .sort((a, b) => Number(b.id || 0) - Number(a.id || 0));
    if (filtered.length === 0) {
      return {
        wishes: DEFAULT_CONGRESS_WISHES.filter((w) => w.congress_id === congressId),
      } as T;
    }
    return {
      wishes: filtered.map((w) => ({
        id: Number(w.id),
        sender_name: String(w.senderName || ''),
        sender_unit: String(w.senderUnit || ''),
        message: String(w.message || ''),
        created_at: String(w.createdAt || ''),
      })),
    } as T;
  }

  if (wishesMatch && method === 'POST') {
    const congressId = Number(wishesMatch[1]);
    const senderName = String(body.senderName || '').trim();
    const senderUnit = String(body.senderUnit || '').trim();
    const message = String(body.message || '').trim();
    if (!senderName || !message) {
      throw new RouterApiError('Vui lòng nhập tên người gửi và nội dung lời chúc.', 400);
    }
    const id = Math.floor(Date.now() % 90000000) + 1000;
    try {
      await setDoc(doc(db, 'congress_wishes', String(id)), {
        id,
        congressId,
        senderName: senderName.slice(0, 120),
        senderUnit: senderUnit.slice(0, 80),
        message: message.slice(0, 500),
        status: 'Chờ duyệt',
        createdAt: nowIso(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `congress_wishes/${id}`);
    }
    return { ok: true, message: 'Đã gửi lời chúc Đại hội! Lời chúc sẽ hiển thị sau khi Ban Tổ chức duyệt.' } as T;
  }

  const formGetMatch = path.match(/^\/public\/forms\/([^/]+)$/);
  if (formGetMatch && method === 'GET') {
    const shareCode = decodeURIComponent(formGetMatch[1]);
    let found: Record<string, unknown> | null = null;
    try {
      const forms = await listCol<Record<string, unknown>>('forms', [where('isActive', '==', true)], 30);
      found = forms.find((f) => String(f.shareCode) === shareCode) || null;
    } catch {
      found = null;
    }
    if (!found) {
      const def = DEFAULT_FORMS.find((f) => f.share_code === shareCode && f.is_active === 1);
      if (!def) throw new RouterApiError('Biểu mẫu không tồn tại hoặc đã đóng.', 404);
      return { form: def } as T;
    }
    return {
      form: {
        id: Number(found.id),
        title: String(found.title || ''),
        form_type: String(found.formType || ''),
        description: String(found.description || ''),
        share_code: String(found.shareCode || ''),
        is_anonymous: found.isAnonymous ? 1 : 0,
        fields: Array.isArray(found.fields) ? found.fields : [],
      },
    } as T;
  }

  const formSubMatch = path.match(/^\/public\/forms\/([^/]+)\/submit$/);
  if (formSubMatch && method === 'POST') {
    const shareCode = decodeURIComponent(formSubMatch[1]);
    let formObj: { id: number; isAnonymous: boolean; fields: Array<{ id: string; label: string; required?: boolean }> } | null = null;
    try {
      const forms = await listCol<Record<string, unknown>>('forms', [where('isActive', '==', true)], 30);
      const found = forms.find((f) => String(f.shareCode) === shareCode);
      if (found) {
        formObj = {
          id: Number(found.id),
          isAnonymous: Boolean(found.isAnonymous),
          fields: (found.fields as Array<{ id: string; label: string; required?: boolean }>) || [],
        };
      }
    } catch {
      // ignore
    }
    if (!formObj) {
      const def = DEFAULT_FORMS.find((f) => f.share_code === shareCode);
      if (!def) throw new RouterApiError('Biểu mẫu đã đóng hoặc không tồn tại.', 404);
      formObj = { id: def.id, isAnonymous: def.is_anonymous === 1, fields: def.fields };
    }

    const fp = String(body.fingerprint || '').trim();
    const fpKey = fp ? `liendoi_form_fp_${shareCode}` : '';
    if (fpKey) {
      try {
        if (localStorage.getItem(fpKey) === fp) {
          throw new RouterApiError('Bạn đã gửi phản hồi cho biểu mẫu này rồi.', 409);
        }
      } catch (e) {
        if (e instanceof RouterApiError) throw e;
      }
    }

    const ans = (body.answers as Record<string, unknown>) || {};
    for (const f of formObj.fields) {
      if (f.required) {
        const val = ans[f.id];
        const empty = val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0);
        if (empty) throw new RouterApiError(`Vui lòng trả lời câu hỏi bắt buộc: "${f.label}"`, 400);
      }
    }

    const id = Math.floor(Date.now() % 90000000) + 1000;
    try {
      await setDoc(doc(db, 'form_responses', String(id)), {
        id,
        formId: formObj.id,
        shareCode: shareCode.slice(0, 64),
        respondentName: formObj.isAnonymous ? 'Ẩn danh' : String(body.respondentName || 'Đội viên').trim().slice(0, 120),
        respondentUnit: String(body.respondentUnit || '').trim().slice(0, 80),
        clientFingerprint: fp.slice(0, 120),
        answers: ans,
        approvalStatus: 'Đã ghi nhận',
        createdAt: nowIso(),
      });
      if (fpKey) {
        try {
          localStorage.setItem(fpKey, fp);
        } catch {
          // ignore
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `form_responses/${id}`);
    }
    return { ok: true, message: 'Đã gửi phản hồi thành công!' } as T;
  }

  const testGetMatch = path.match(/^\/public\/tests\/([^/]+)$/);
  if (testGetMatch && method === 'GET') {
    const testCode = decodeURIComponent(testGetMatch[1]).trim().toUpperCase();
    let testDoc: Record<string, unknown> | null = null;
    try {
      const snap = await getDoc(doc(db, 'public_tests', testCode));
      if (snap.exists() && snap.data().isPublished) {
        testDoc = snap.data() as Record<string, unknown>;
      }
    } catch {
      testDoc = null;
    }
    if (!testDoc) {
      const def = DEFAULT_TESTS.find((t) => t.test_code === testCode && t.is_published === 1);
      if (!def) throw new RouterApiError('Bài kiểm tra không tồn tại hoặc chưa mở.', 404);
      return {
        test: {
          id: def.id,
          title: def.title,
          topic: def.topic,
          testCode: def.test_code,
          durationMinutes: def.duration_minutes,
          maxAttempts: def.max_attempts,
          shuffleQuestions: def.shuffle_questions === 1,
          questions: def.questions.map((q) => ({
            id: q.id,
            type: q.type,
            prompt: q.prompt,
            options: q.options || [],
            points: q.points,
          })),
        },
      } as T;
    }
    const qs = Array.isArray(testDoc.questions) ? (testDoc.questions as Array<Record<string, unknown>>) : [];
    return {
      test: {
        id: Number(testDoc.id),
        title: String(testDoc.title || ''),
        topic: String(testDoc.topic || ''),
        testCode: String(testDoc.testCode || ''),
        durationMinutes: Number(testDoc.durationMinutes || 15),
        maxAttempts: Number(testDoc.maxAttempts || 2),
        shuffleQuestions: Boolean(testDoc.shuffleQuestions),
        questions: qs.map((q) => ({
          id: String(q.id),
          type: String(q.type),
          prompt: String(q.prompt),
          options: Array.isArray(q.options) ? q.options : [],
          points: Number(q.points || 0),
        })),
      },
    } as T;
  }

  const testSubMatch = path.match(/^\/public\/tests\/([^/]+)\/submit$/);
  if (testSubMatch && method === 'POST') {
    const testCode = decodeURIComponent(testSubMatch[1]).trim().toUpperCase();
    const studentName = String(body.studentName || '').trim();
    const studentCode = String(body.studentCode || '').trim().toUpperCase();
    const unitName = String(body.unitName || '').trim();
    if (!studentName) throw new RouterApiError('Vui lòng nhập họ tên học sinh.', 400);

    let testId = 1;
    let maxAttempts = 3;
    let questions: Array<{ id: string; type: string; points: number; answerHash?: string; answer?: string }> = [];

    try {
      const snap = await getDoc(doc(db, 'public_tests', testCode));
      if (snap.exists() && snap.data().isPublished) {
        const d = snap.data();
        testId = Number(d.id);
        maxAttempts = Number(d.maxAttempts || 3);
        questions = (d.questions as typeof questions) || [];
      }
    } catch {
      // ignore
    }

    if (questions.length === 0) {
      const def = DEFAULT_TESTS.find((t) => t.test_code === testCode);
      if (!def) throw new RouterApiError('Bài kiểm tra không tồn tại.', 404);
      testId = def.id;
      maxAttempts = def.max_attempts;
      questions = def.questions;
    }

    if (studentCode) {
      try {
        const key = `liendoi_test_attempts_${testCode}_${studentCode}`;
        const prev = Number(localStorage.getItem(key) || '0');
        if (prev >= maxAttempts) {
          throw new RouterApiError(`Bạn đã hết số lần làm bài tối đa (${maxAttempts} lần).`, 403);
        }
      } catch (e) {
        if (e instanceof RouterApiError) throw e;
      }
    }

    const ans = (body.answers as Record<string, string>) || {};
    let autoScore = 0;
    let maxScore = 0;
    let hasEssay = false;

    for (const q of questions) {
      maxScore += Number(q.points) || 0;
      if (q.type === 'essay') {
        hasEssay = true;
      } else if (ans[q.id]) {
        const given = String(ans[q.id]).trim();
        if (q.answerHash) {
          const h = await hashAnswerAsync(testCode, q.id, given);
          if (h === q.answerHash) autoScore += Number(q.points) || 0;
        } else if (q.answer && given === String(q.answer).trim()) {
          autoScore += Number(q.points) || 0;
        }
      }
    }

    const status = hasEssay ? 'Chờ chấm tự luận' : 'Đã chấm';
    const id = Math.floor(Date.now() % 90000000) + 1000;
    try {
      await setDoc(doc(db, 'test_attempts', String(id)), {
        id,
        testId,
        testCode: testCode.slice(0, 64),
        studentCode: studentCode.slice(0, 40),
        studentName: studentName.slice(0, 120),
        unitName: unitName.slice(0, 80),
        answers: ans,
        autoScore,
        manualScore: 0,
        totalScore: autoScore,
        maxScore,
        status,
        createdAt: nowIso(),
      });
      if (studentCode) {
        try {
          const key = `liendoi_test_attempts_${testCode}_${studentCode}`;
          localStorage.setItem(key, String(Number(localStorage.getItem(key) || '0') + 1));
        } catch {
          // ignore
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `test_attempts/${id}`);
    }

    return {
      ok: true,
      autoScore,
      maxScore,
      status,
      message: hasEssay
        ? 'Đã nộp bài. Phần trắc nghiệm đã chấm tự động, phần tự luận chờ giáo viên chấm.'
        : `Hoàn thành bài kiểm tra! Điểm đạt được: ${autoScore}/${maxScore}.`,
    } as T;
  }

  const certVerifyMatch = path.match(/^\/public\/certificates\/verify\/([^/]+)$/);
  if (certVerifyMatch && method === 'GET') {
    const code = decodeURIComponent(certVerifyMatch[1]).trim().toUpperCase();
    if (!code) throw new RouterApiError('Vui lòng nhập mã xác thực.', 400);
    let certDoc: Record<string, unknown> | null = null;
    try {
      const snap = await getDoc(doc(db, 'certificates', code));
      if (snap.exists()) certDoc = snap.data() as Record<string, unknown>;
    } catch {
      certDoc = null;
    }
    if (!certDoc) {
      const def = DEFAULT_CERTIFICATES.find((c) => c.verify_code.toUpperCase() === code);
      if (!def) {
        throw new RouterApiError('Không tìm thấy giấy chứng nhận với mã xác thực này.', 404);
      }
      return { valid: def.is_revoked !== 1, certificate: def } as T;
    }
    return {
      valid: !certDoc.isRevoked,
      certificate: {
        cert_type: String(certDoc.certType || ''),
        recipient_name: String(certDoc.recipientName || ''),
        recipient_unit: String(certDoc.recipientUnit || ''),
        achievement_title: String(certDoc.achievementTitle || ''),
        issued_date: String(certDoc.issuedDate || ''),
        verify_code: String(certDoc.verifyCode || ''),
        is_revoked: certDoc.isRevoked ? 1 : 0,
      },
    } as T;
  }

  if (path === '/public/suggestions' && method === 'POST') {
    const content = String(body.content || '').trim();
    if (!content) throw new RouterApiError('Vui lòng nhập nội dung góp ý hoặc đề xuất.', 400);
    const anon = body.isAnonymous !== false;
    const id = Math.floor(Date.now() % 90000000) + 1000;
    try {
      await setDoc(doc(db, 'suggestions', String(id)), {
        id,
        category: String(body.category || 'Đề xuất hoạt động').trim().slice(0, 80),
        senderName: (anon ? 'Ẩn danh' : String(body.senderName || 'Học sinh').trim()).slice(0, 120),
        senderUnit: (anon ? '' : String(body.senderUnit || '').trim()).slice(0, 80),
        isAnonymous: anon,
        content: content.slice(0, 1500),
        assignedTo: '',
        replyText: '',
        status: 'Mới tiếp nhận',
        createdAt: nowIso(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `suggestions/${id}`);
    }
    return { ok: true, message: 'Đã tiếp nhận góp ý của bạn một cách bảo mật.' } as T;
  }

  const eventRegMatch = path.match(/^\/public\/events\/(\d+)\/register$/);
  if (eventRegMatch && method === 'POST') {
    const eventId = Number(eventRegMatch[1]);
    const fullName = String(body.fullName || '').trim();
    const unitName = String(body.unitName || '').trim();
    const studentCode = String(body.studentCode || '').trim().toUpperCase();
    if (!fullName || !unitName) throw new RouterApiError('Vui lòng nhập họ tên và Chi đội.', 400);
    const id = Math.floor(Date.now() % 90000000) + 1000;
    const qrToken = generateQrToken('EV');
    try {
      await setDoc(doc(db, 'event_participants', String(id)), {
        id,
        eventId,
        studentCode,
        fullName: fullName.slice(0, 120),
        unitName: unitName.slice(0, 80),
        qrToken,
        status: 'Chờ duyệt',
        createdAt: nowIso(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `event_participants/${id}`);
    }
    return { ok: true, qrToken, message: 'Đã gửi đăng ký tham gia sự kiện.' } as T;
  }

  // ==================== DASHBOARD ====================
  if (path === '/dashboard' && method === 'GET') {
    const u = requirePerm('dashboard', 'view');
    const [years, weeks, teams, pubs, events, notifs, tasks] = await Promise.all([
      listCol<Record<string, unknown>>('school_years'),
      listCol<Record<string, unknown>>('school_weeks'),
      listCol<Record<string, unknown>>('teams'),
      listCol<Record<string, unknown>>('emulation_publications'),
      listCol<Record<string, unknown>>('events'),
      listCol<Record<string, unknown>>('notifications'),
      listCol<Record<string, unknown>>('tasks'),
    ]);

    const currentYear = years.find((y) => y.isCurrent) || years[0] || null;
    const syId = Number(currentYear?.id || 1);
    const currentWeek = weeks.filter((w) => Number(w.schoolYearId) === syId && !w.isLocked).sort((a, b) => Number(a.weekNumber) - Number(b.weekNumber))[0] || null;

    let members: Array<Record<string, unknown>> = [];
    let violations: Array<Record<string, unknown>> = [];
    let goodDeeds: Array<Record<string, unknown>> = [];
    let movements: Array<Record<string, unknown>> = [];
    let contests: Array<Record<string, unknown>> = [];
    let usersCount = 0;

    if (isAdminUser(u) || hasPermission(u, 'members', 'view')) {
      members = await listCol('members');
    }
    if (isAdminUser(u) || hasPermission(u, 'violations', 'view')) {
      try {
        violations = await listCol('violations');
      } catch {
        violations = [];
      }
    }
    try {
      goodDeeds = await listCol('good_deeds');
      movements = await listCol('movements');
      contests = await listCol('contests');
    } catch {
      // non-fatal for scoped roles
    }
    if (isAdminUser(u)) {
      usersCount = (await listCol('users')).length;
    }

    const activeMembers = members.filter((m) => Number(m.schoolYearId) === syId && m.status === 'Đang sinh hoạt');
    const activeTeams = teams.filter((t) => Number(t.schoolYearId) === syId && !t.isArchived);
    const activeViolations = violations.filter((v) => Number(v.schoolYearId) === syId && !v.isCancelled);
    const latestPub = pubs.filter((p) => Number(p.schoolYearId) === syId && p.status === 'Đã công bố').sort((a, b) => Number(b.id) - Number(a.id))[0];

    const violationsByTeam = activeTeams
      .sort((a, b) => Number(a.grade) - Number(b.grade) || String(a.name).localeCompare(String(b.name)))
      .map((t) => ({
        teamName: String(t.name),
        count: activeViolations.filter((v) => Number(v.teamId) === Number(t.id)).length,
      }));

    return {
      currentYear: currentYear
        ? { id: Number(currentYear.id), name: String(currentYear.name), theme: String(currentYear.theme || '') }
        : null,
      currentWeek: currentWeek
        ? { id: Number(currentWeek.id), name: String(currentWeek.name), week_number: Number(currentWeek.weekNumber) }
        : null,
      kpis: {
        totalMembers: activeMembers.length,
        maleMembers: activeMembers.filter((m) => m.gender === 'Nam').length,
        femaleMembers: activeMembers.filter((m) => m.gender === 'Nữ').length,
        totalTeams: activeTeams.length,
        totalUsers: usersCount || 1,
        totalViolations: activeViolations.length,
        totalGoodDeeds: goodDeeds.filter((g) => Number(g.schoolYearId) === syId && g.status === 'Đã duyệt').length,
        totalMovements: movements.filter((m) => Number(m.schoolYearId) === syId).length,
        totalContests: contests.filter((c) => Number(c.schoolYearId) === syId).length,
        activeContests: contests.filter((c) => ['Đang mở', 'Đang thi'].includes(String(c.status))).length,
        pendingTasks: tasks.filter((t) => ['Chưa hoàn thành', 'Đang thực hiện', 'Yêu cầu sửa'].includes(String(t.status))).length,
        pendingContent: 0,
      },
      rankings: (latestPub?.rankings as unknown[]) || [],
      rankingTitle: String(latestPub?.title || ''),
      upcomingEvents: events
        .filter((e) => e.status !== 'Đã kết thúc')
        .slice(0, 5)
        .map((e) => ({
          id: Number(e.id),
          title: String(e.title),
          event_type: String(e.eventType || ''),
          start_at: String(e.startAt || ''),
          location: String(e.location || ''),
        })),
      latestNotifications: notifs
        .sort((a, b) => Number(b.id) - Number(a.id))
        .slice(0, 5)
        .map((n) => ({
          id: Number(n.id),
          title: String(n.title),
          body: String(n.body),
          is_important: n.isImportant ? 1 : 0,
          created_at: String(n.createdAt || ''),
        })),
      violationsByTeam,
      movementStats: movements.map((m) => ({ title: String(m.title), participants: 1 })),
    } as T;
  }

  // ==================== ACCOUNTS & ROLES ====================
  if (path === '/roles' && method === 'GET') {
    requirePerm('accounts', 'view');
    const roles = await listCol<Record<string, unknown>>('roles');
    return {
      roles: roles.map((r, idx) => ({
        id: idx + 1,
        code: String(r.code),
        name: String(r.name),
        description: String(r.description || ''),
        is_system: r.isSystem ? 1 : 0,
        permissions: r.permissions || {},
      })),
    } as T;
  }

  if (path === '/roles' && method === 'POST') {
    const u = requirePerm('accounts', 'create');
    const cleanCode = String(body.code || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
    const name = String(body.name || '').trim();
    if (!cleanCode || !name) throw new RouterApiError('Mã vai trò và tên vai trò là bắt buộc.', 400);
    const existing = await getOne('roles', cleanCode);
    if (existing) throw new RouterApiError('Mã vai trò đã tồn tại.', 409);
    try {
      await setDoc(doc(db, 'roles', cleanCode), {
        code: cleanCode,
        name,
        description: String(body.description || '').trim(),
        isSystem: false,
        permissions: body.permissions || {},
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `roles/${cleanCode}`);
    }
    await writeAudit(u, 'CREATE_ROLE', 'accounts', cleanCode, `Tạo vai trò ${name}`);
    return { ok: true } as T;
  }

  const rolePutMatch = path.match(/^\/roles\/([^/]+)$/);
  if (rolePutMatch && method === 'PUT') {
    const u = requirePerm('accounts', 'edit');
    const code = rolePutMatch[1];
    if (code === 'admin') throw new RouterApiError('Không thể thu hẹp quyền vai trò Quản trị tối cao.', 400);
    try {
      await updateDoc(doc(db, 'roles', code), {
        ...(body.name ? { name: String(body.name).trim() } : {}),
        ...(body.description !== undefined ? { description: String(body.description).trim() } : {}),
        ...(body.permissions ? { permissions: body.permissions } : {}),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `roles/${code}`);
    }
    await writeAudit(u, 'UPDATE_ROLE', 'accounts', code, 'Cập nhật phân quyền vai trò');
    return { ok: true } as T;
  }

  if (path === '/users' && method === 'GET') {
    requirePerm('accounts', 'view');
    const [users, roles, teams] = await Promise.all([
      listCol<Record<string, unknown>>('users'),
      listCol<Record<string, unknown>>('roles'),
      listCol<Record<string, unknown>>('teams'),
    ]);
    const rMap = new Map(roles.map((r) => [String(r.code), String(r.name)]));
    const tMap = new Map(teams.map((t) => [Number(t.id), String(t.name)]));
    return {
      users: users
        .sort((a, b) => Number(a.id) - Number(b.id))
        .map((usr) => ({
          id: Number(usr.id),
          username: String(usr.username || ''),
          full_name: String(usr.fullName || ''),
          title: String(usr.title || ''),
          email: String(usr.email || ''),
          primary_role_code: String(usr.primaryRoleCode || ''),
          role_name: rMap.get(String(usr.primaryRoleCode)) || String(usr.primaryRoleCode),
          team_name: usr.assignedTeamId ? tMap.get(Number(usr.assignedTeamId)) || null : null,
          assigned_team_id: usr.assignedTeamId !== undefined && usr.assignedTeamId !== null ? Number(usr.assignedTeamId) : null,
          extraRoles: Array.isArray(usr.extraRoles) ? usr.extraRoles : [],
          customPermissions: usr.customPermissions || {},
          assignedContestIds: Array.isArray(usr.assignedContestIds) ? usr.assignedContestIds : [],
          is_locked: usr.isLocked ? 1 : 0,
          must_change_password: 0,
          activeSessions: usr.isLocked ? 0 : 1,
          last_login_at: usr.lastLoginAt || null,
        })),
    } as T;
  }

  if (path === '/users' && method === 'POST') {
    const u = requirePerm('accounts', 'create');
    const email = String(body.email || '').trim().toLowerCase();
    const fullName = String(body.fullName || '').trim();
    const primaryRoleCode = String(body.primaryRoleCode || 'gvcn');
    const username = (String(body.username || '').trim() || email.split('@')[0] || '').toLowerCase();
    if (!email || !email.includes('@') || !fullName || !primaryRoleCode) {
      throw new RouterApiError('Vui lòng nhập đầy đủ Email Google, họ tên và vai trò.', 400);
    }
    const dupEmail = await getOne('users_by_email', email);
    if (dupEmail) throw new RouterApiError(`Email Google "${email}" đã được cấp tài khoản.`, 409);

    const id = await allocateId();
    const userDoc = {
      id,
      username,
      email,
      fullName,
      title: String(body.title || '').trim(),
      primaryRoleCode,
      extraRoles: Array.isArray(body.extraRoles) ? body.extraRoles : [],
      customPermissions: body.customPermissions || {},
      assignedTeamId: body.assignedTeamId ? Number(body.assignedTeamId) : null,
      assignedContestIds: Array.isArray(body.assignedContestIds) ? body.assignedContestIds : [],
      isLocked: false,
      lastLoginAt: null,
      createdAt: nowIso(),
    };
    try {
      const batch = writeBatch(db);
      batch.set(doc(db, 'users', String(id)), userDoc);
      batch.set(doc(db, 'users_by_email', email), userDoc);
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${id}`);
    }
    await writeAudit(u, 'CREATE_USER', 'accounts', id, `Cấp quyền cho ${email} (${primaryRoleCode})`);
    return { ok: true, id } as T;
  }

  if (path === '/users/batch' && method === 'POST') {
    const u = requirePerm('accounts', 'create');
    const items = Array.isArray(body.items) ? (body.items as Array<Record<string, unknown>>) : [];
    if (items.length === 0) throw new RouterApiError('Danh sách tài khoản trống.', 400);
    let created = 0;
    const skipped: string[] = [];
    for (const item of items) {
      const email = String(item.email || item.username || '').trim().toLowerCase();
      const fullName = String(item.fullName || '').trim();
      if (!email || !email.includes('@') || !fullName) {
        skipped.push(email || '(thiếu email Google)');
        continue;
      }
      const exists = await getOne('users_by_email', email);
      if (exists) {
        skipped.push(email);
        continue;
      }
      const id = await allocateId();
      const userDoc = {
        id,
        username: email.split('@')[0],
        email,
        fullName,
        title: String(item.title || '').trim(),
        primaryRoleCode: String(item.primaryRoleCode || 'chidoitruong'),
        extraRoles: [],
        customPermissions: {},
        assignedTeamId: item.assignedTeamId ? Number(item.assignedTeamId) : null,
        assignedContestIds: [],
        isLocked: false,
        lastLoginAt: null,
        createdAt: nowIso(),
      };
      const batch = writeBatch(db);
      batch.set(doc(db, 'users', String(id)), userDoc);
      batch.set(doc(db, 'users_by_email', email), userDoc);
      await batch.commit();
      created++;
    }
    await writeAudit(u, 'BATCH_CREATE_USERS', 'accounts', 'batch', `Tạo hàng loạt ${created} tài khoản Google`);
    return { ok: true, created, skipped } as T;
  }

  const userPutMatch = path.match(/^\/users\/(\d+)$/);
  if (userPutMatch && method === 'PUT') {
    const u = requirePerm('accounts', 'edit');
    const id = Number(userPutMatch[1]);
    const existing = await getOne<Record<string, unknown>>('users', String(id));
    if (!existing) throw new RouterApiError('Tài khoản không tồn tại.', 404);
    const oldEmail = String(existing.email || '').toLowerCase();
    const newEmail = body.email !== undefined ? String(body.email).trim().toLowerCase() : oldEmail;
    const updated = {
      ...existing,
      email: newEmail || oldEmail,
      fullName: body.fullName ? String(body.fullName).trim() : existing.fullName,
      title: body.title !== undefined ? String(body.title).trim() : existing.title,
      primaryRoleCode: body.primaryRoleCode ? String(body.primaryRoleCode) : existing.primaryRoleCode,
      extraRoles: Array.isArray(body.extraRoles) ? body.extraRoles : existing.extraRoles,
      customPermissions: body.customPermissions || existing.customPermissions || {},
      assignedTeamId: body.assignedTeamId !== undefined ? body.assignedTeamId : existing.assignedTeamId,
      assignedContestIds: Array.isArray(body.assignedContestIds) ? body.assignedContestIds : existing.assignedContestIds,
    };
    delete (updated as Record<string, unknown>)._docId;
    const batch = writeBatch(db);
    batch.set(doc(db, 'users', String(id)), updated);
    if (oldEmail && oldEmail !== updated.email) {
      batch.delete(doc(db, 'users_by_email', oldEmail));
    }
    if (updated.email) {
      batch.set(doc(db, 'users_by_email', String(updated.email)), updated);
    }
    await batch.commit();
    await writeAudit(u, 'UPDATE_USER', 'accounts', id, 'Cập nhật thông tin & phân quyền');
    return { ok: true } as T;
  }

  const userLockMatch = path.match(/^\/users\/(\d+)\/lock$/);
  if (userLockMatch && method === 'POST') {
    const u = requirePerm('accounts', 'edit');
    const id = Number(userLockMatch[1]);
    if (id === u.id) throw new RouterApiError('Không thể tự khóa tài khoản đang đăng nhập.', 400);
    const existing = await getOne<Record<string, unknown>>('users', String(id));
    if (!existing) throw new RouterApiError('Tài khoản không tồn tại.', 404);
    const locked = Boolean(body.locked);
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', String(id)), { isLocked: locked });
    if (existing.email) {
      batch.update(doc(db, 'users_by_email', String(existing.email).toLowerCase()), { isLocked: locked });
    }
    await batch.commit();
    await writeAudit(u, locked ? 'LOCK_USER' : 'UNLOCK_USER', 'accounts', id, locked ? 'Khóa tài khoản' : 'Mở khóa tài khoản');
    return { ok: true } as T;
  }

  const userRevokeMatch = path.match(/^\/users\/(\d+)\/revoke-sessions$/);
  if (userRevokeMatch && method === 'POST') {
    const u = requirePerm('accounts', 'edit');
    await writeAudit(u, 'REVOKE_SESSIONS', 'accounts', userRevokeMatch[1], 'Thu hồi phiên truy cập');
    return { ok: true } as T;
  }

  if (userPutMatch && method === 'DELETE') {
    const u = requirePerm('accounts', 'delete');
    const id = Number(userPutMatch[1]);
    if (id === u.id) throw new RouterApiError('Không thể tự xóa chính mình.', 400);
    const target = await getOne<Record<string, unknown>>('users', String(id));
    if (!target) throw new RouterApiError('Tài khoản không tồn tại.', 404);
    const batch = writeBatch(db);
    batch.delete(doc(db, 'users', String(id)));
    if (target.email) {
      batch.delete(doc(db, 'users_by_email', String(target.email).toLowerCase()));
    }
    await batch.commit();
    await writeAudit(u, 'DELETE_USER', 'accounts', id, `Xóa tài khoản ${String(target.email || target.username)}`);
    return { ok: true } as T;
  }

  if (path === '/login-logs' && method === 'GET') {
    requirePerm('accounts', 'view');
    const logs = await listCol<Record<string, unknown>>('login_logs', [], 100);
    return {
      logs: logs
        .sort((a, b) => Number(b.id || 0) - Number(a.id || 0))
        .map((l) => ({
          id: Number(l.id || 0),
          username: String(l.email || l.username || ''),
          success: l.success ? 1 : 0,
          reason: String(l.reason || ''),
          created_at: String(l.createdAt || ''),
        })),
    } as T;
  }

  // ==================== SCHOOL YEARS & WEEKS ====================
  if (path === '/school-years' && method === 'GET') {
    requireAuthUser();
    const [years, weeks] = await Promise.all([
      listCol<Record<string, unknown>>('school_years'),
      listCol<Record<string, unknown>>('school_weeks'),
    ]);
    return {
      years: years
        .sort((a, b) => Number(b.isCurrent ? 1 : 0) - Number(a.isCurrent ? 1 : 0) || Number(b.id) - Number(a.id))
        .map((y) => ({
          id: Number(y.id),
          name: String(y.name),
          theme: String(y.theme || ''),
          start_date: String(y.startDate || ''),
          end_date: String(y.endDate || ''),
          is_current: y.isCurrent ? 1 : 0,
          is_archived: y.isArchived ? 1 : 0,
        })),
      weeks: weeks
        .sort((a, b) => Number(b.schoolYearId) - Number(a.schoolYearId) || Number(a.weekNumber) - Number(b.weekNumber))
        .map((w) => ({
          id: Number(w.id),
          school_year_id: Number(w.schoolYearId),
          semester: Number(w.semester || 1),
          week_number: Number(w.weekNumber),
          name: String(w.name),
          start_date: String(w.startDate || ''),
          end_date: String(w.endDate || ''),
          is_holiday: w.isHoliday ? 1 : 0,
          is_locked: w.isLocked ? 1 : 0,
        })),
    } as T;
  }

  if (path === '/school-years' && method === 'POST') {
    const u = requirePerm('school_years', 'create');
    const name = String(body.name || '').trim();
    const startDate = String(body.startDate || '');
    const endDate = String(body.endDate || '');
    if (!name || !startDate || !endDate) throw new RouterApiError('Vui lòng nhập tên năm học, ngày khai giảng và bế giảng.', 400);
    const syId = await allocateId();
    const weeksCount = Math.min(40, Math.max(1, Number(body.totalWeeks) || 35));
    const batch = writeBatch(db);
    batch.set(doc(db, 'school_years', String(syId)), {
      id: syId,
      name,
      theme: String(body.theme || '').trim(),
      startDate,
      endDate,
      isCurrent: false,
      isArchived: false,
    });
    const base = new Date(`${startDate}T00:00:00Z`);
    for (let w = 1; w <= weeksCount; w++) {
      const wId = await allocateId();
      const s = new Date(base.getTime() + (w - 1) * 7 * 86400000);
      const e = new Date(s.getTime() + 5 * 86400000);
      batch.set(doc(db, 'school_weeks', String(wId)), {
        id: wId,
        schoolYearId: syId,
        semester: w <= Math.ceil(weeksCount / 2) ? 1 : 2,
        weekNumber: w,
        name: `Tuần ${w}`,
        startDate: s.toISOString().slice(0, 10),
        endDate: e.toISOString().slice(0, 10),
        isHoliday: false,
        isLocked: false,
      });
    }
    await batch.commit();
    await writeAudit(u, 'CREATE_SCHOOL_YEAR', 'school_years', syId, `Tạo năm học ${name}`);
    return { ok: true, id: syId } as T;
  }

  const syActMatch = path.match(/^\/school-years\/(\d+)\/activate$/);
  if (syActMatch && method === 'POST') {
    const u = requirePerm('school_years', 'edit');
    const id = Number(syActMatch[1]);
    const years = await listCol<Record<string, unknown>>('school_years');
    const batch = writeBatch(db);
    for (const y of years) {
      batch.update(doc(db, 'school_years', String(y.id)), {
        isCurrent: Number(y.id) === id,
        ...(Number(y.id) === id ? { isArchived: false } : {}),
      });
    }
    await batch.commit();
    await syncPublicPortalSnapshot();
    await writeAudit(u, 'ACTIVATE_YEAR', 'school_years', id, 'Chọn năm học hiện hành');
    return { ok: true } as T;
  }

  const weekHolidayMatch = path.match(/^\/school-weeks\/(\d+)\/toggle-holiday$/);
  if (weekHolidayMatch && method === 'POST') {
    const u = requirePerm('school_years', 'edit');
    const id = Number(weekHolidayMatch[1]);
    const w = await getOne<Record<string, unknown>>('school_weeks', String(id));
    if (!w) throw new RouterApiError('Tuần không tồn tại.', 404);
    await updateDoc(doc(db, 'school_weeks', String(id)), { isHoliday: !w.isHoliday });
    await writeAudit(u, 'TOGGLE_HOLIDAY', 'school_years', id, 'Đổi trạng thái tuần nghỉ lễ');
    return { ok: true } as T;
  }

  // ==================== TEAMS ====================
  if (path === '/teams' && method === 'GET') {
    const u = requireAuthUser();
    const years = await listCol<Record<string, unknown>>('school_years');
    const curYear = years.find((y) => y.isCurrent) || years[0];
    const yearId = Number(queryParams.get('schoolYearId')) || Number(curYear?.id || 1);
    const teams = await listCol<Record<string, unknown>>('teams');
    let members: Array<Record<string, unknown>> = [];
    if (isAdminUser(u) || hasPermission(u, 'members', 'view')) {
      members = await listCol('members');
    }
    return {
      teams: teams
        .filter((t) => Number(t.schoolYearId) === yearId && !t.isArchived)
        .sort((a, b) => Number(a.grade) - Number(b.grade) || String(a.name).localeCompare(String(b.name)))
        .map((t) => ({
          id: Number(t.id),
          school_year_id: Number(t.schoolYearId),
          name: String(t.name),
          grade: Number(t.grade),
          emulation_group: String(t.emulationGroup || 'Đại trà'),
          class_type: String(t.classType || 'Đại trà'),
          gvcn_name: String(t.gvcnName || ''),
          leader_name: String(t.leaderName || ''),
          target_size: Number(t.targetSize || 40),
          member_count: members.filter((m) => Number(m.teamId) === Number(t.id) && m.status === 'Đang sinh hoạt').length,
        })),
    } as T;
  }

  if (path === '/teams' && method === 'POST') {
    const u = requirePerm('teams', 'create');
    const name = String(body.name || '').trim();
    const grade = Number(body.grade);
    if (!name || !grade) throw new RouterApiError('Vui lòng nhập tên Chi đội và khối lớp.', 400);
    const years = await listCol<Record<string, unknown>>('school_years');
    const syId = Number(body.schoolYearId) || Number((years.find((y) => y.isCurrent) || years[0])?.id || 1);
    const id = await allocateId();
    await setDoc(doc(db, 'teams', String(id)), {
      id,
      schoolYearId: syId,
      name,
      grade,
      emulationGroup: String(body.emulationGroup || 'Đại trà'),
      classType: String(body.classType || 'Đại trà'),
      gvcnName: String(body.gvcnName || '').trim(),
      leaderName: String(body.leaderName || '').trim(),
      targetSize: Number(body.targetSize) || 40,
      isArchived: false,
    });
    await syncPublicPortalSnapshot();
    await writeAudit(u, 'CREATE_TEAM', 'teams', id, `Tạo Chi đội ${name}`);
    return { ok: true, id } as T;
  }

  const teamIdMatch = path.match(/^\/teams\/(\d+)$/);
  if (teamIdMatch && method === 'PUT') {
    const u = requirePerm('teams', 'edit');
    const id = Number(teamIdMatch[1]);
    await updateDoc(doc(db, 'teams', String(id)), {
      ...(body.name ? { name: String(body.name).trim() } : {}),
      ...(body.grade ? { grade: Number(body.grade) } : {}),
      ...(body.emulationGroup ? { emulationGroup: String(body.emulationGroup) } : {}),
      ...(body.classType ? { classType: String(body.classType) } : {}),
      ...(body.gvcnName !== undefined ? { gvcnName: String(body.gvcnName).trim() } : {}),
      ...(body.leaderName !== undefined ? { leaderName: String(body.leaderName).trim() } : {}),
      ...(body.targetSize ? { targetSize: Number(body.targetSize) } : {}),
    });
    await syncPublicPortalSnapshot();
    await writeAudit(u, 'UPDATE_TEAM', 'teams', id, 'Cập nhật Chi đội');
    return { ok: true } as T;
  }

  if (teamIdMatch && method === 'DELETE') {
    const u = requirePerm('teams', 'delete');
    const id = Number(teamIdMatch[1]);
    const row = await getOne<Record<string, unknown>>('teams', String(id));
    if (!row) throw new RouterApiError('Chi đội không tồn tại.', 404);
    const trashId = await allocateId();
    const batch = writeBatch(db);
    batch.set(doc(db, 'trash_items', String(trashId)), {
      id: trashId,
      tableName: 'teams',
      recordId: String(id),
      label: `Chi đội ${String(row.name)}`,
      payloadJson: JSON.stringify(row),
      deletedBy: u.username,
      deletedAt: nowIso(),
    });
    batch.update(doc(db, 'teams', String(id)), { isArchived: true });
    await batch.commit();
    await syncPublicPortalSnapshot();
    await writeAudit(u, 'ARCHIVE_TEAM', 'teams', id, `Lưu trữ Chi đội ${String(row.name)}`);
    return { ok: true } as T;
  }

  if (path === '/teams/promote' && method === 'POST') {
    const u = requirePerm('teams', 'edit');
    const fromYearId = Number(body.fromYearId);
    const toYearId = Number(body.toYearId);
    if (!fromYearId || !toYearId || fromYearId === toYearId) {
      throw new RouterApiError('Vui lòng chọn năm học nguồn và năm học đích hợp lệ.', 400);
    }
    const [teams, members] = await Promise.all([
      listCol<Record<string, unknown>>('teams'),
      listCol<Record<string, unknown>>('members'),
    ]);
    const oldTeams = teams.filter((t) => Number(t.schoolYearId) === fromYearId && !t.isArchived);
    let promoted = 0;
    let graduated = 0;
    const batch = writeBatch(db);
    for (const t of oldTeams) {
      const teamMembers = members.filter((m) => Number(m.teamId) === Number(t.id) && m.status === 'Đang sinh hoạt');
      if (Number(t.grade) >= 9) {
        for (const m of teamMembers) {
          batch.update(doc(db, 'members', String(m.id)), { status: 'Đã tốt nghiệp' });
          graduated++;
        }
      } else {
        const newGrade = Number(t.grade) + 1;
        const newName = String(t.name).replace(/^[6789]/, String(newGrade));
        const existingTarget = teams.find((x) => Number(x.schoolYearId) === toYearId && x.name === newName);
        const newTeamId = existingTarget ? Number(existingTarget.id) : await allocateId();
        if (!existingTarget) {
          batch.set(doc(db, 'teams', String(newTeamId)), {
            id: newTeamId,
            schoolYearId: toYearId,
            name: newName,
            grade: newGrade,
            emulationGroup: t.emulationGroup || 'Đại trà',
            classType: t.classType || 'Đại trà',
            gvcnName: '',
            leaderName: '',
            targetSize: 40,
            isArchived: false,
          });
        }
        for (const m of teamMembers) {
          batch.update(doc(db, 'members', String(m.id)), { schoolYearId: toYearId, teamId: newTeamId, teamName: newName, grade: newGrade });
          promoted++;
        }
      }
    }
    await batch.commit();
    await writeAudit(u, 'PROMOTE_MEMBERS', 'teams', toYearId, `Lên lớp ${promoted} đội viên, tốt nghiệp ${graduated}`);
    return { ok: true, promoted, graduated } as T;
  }

  // ==================== MEMBERS ====================
  if (path === '/members' && method === 'GET') {
    const u = requireAuthUser();
    const canViewAll =
      hasPermission(u, 'members', 'view') ||
      hasPermission(u, 'violations_individual', 'create') ||
      hasPermission(u, 'contests', 'view') ||
      hasPermission(u, 'congress', 'view');
    if (!canViewAll && u.primaryRoleCode !== 'gvcn') {
      throw new RouterApiError('Không có quyền xem danh sách đội viên.', 403);
    }

    const teamIdFilter = Number(queryParams.get('teamId')) || 0;
    const search = (queryParams.get('q') || '').trim().toLowerCase();

    const constraints: QueryConstraint[] = [];
    if (isGvcnOnly(u) && u.assignedTeamId) {
      constraints.push(where('teamId', '==', u.assignedTeamId));
    } else if (teamIdFilter) {
      constraints.push(where('teamId', '==', teamIdFilter));
    }

    const [members, teams] = await Promise.all([
      listCol<Record<string, unknown>>('members', constraints, 500),
      listCol<Record<string, unknown>>('teams'),
    ]);
    const tMap = new Map(teams.map((t) => [Number(t.id), t]));
    const filtered = members
      .filter((m) => {
        if (!search) return true;
        return (
          String(m.fullName || '').toLowerCase().includes(search) ||
          String(m.studentCode || '').toLowerCase().includes(search)
        );
      })
      .map((m) => {
        const t = tMap.get(Number(m.teamId));
        return {
          id: Number(m.id),
          school_year_id: Number(m.schoolYearId),
          team_id: Number(m.teamId),
          team_name: t ? String(t.name) : String(m.teamName || ''),
          grade: t ? Number(t.grade) : Number(m.grade || 6),
          student_code: String(m.studentCode || ''),
          full_name: String(m.fullName || ''),
          dob: String(m.dob || ''),
          gender: String(m.gender || 'Nam'),
          position: String(m.position || 'Đội viên'),
          join_date: String(m.joinDate || ''),
          status: String(m.status || 'Đang sinh hoạt'),
          qr_token: String(m.qrToken || ''),
        };
      })
      .sort((a, b) => a.grade - b.grade || a.team_name.localeCompare(b.team_name) || a.full_name.localeCompare(b.full_name));

    return { members: filtered } as T;
  }

  if (path === '/members' && method === 'POST') {
    const u = requirePerm('members', 'create');
    const code = String(body.studentCode || '').trim().toUpperCase();
    const fullName = String(body.fullName || '').trim();
    const teamId = Number(body.teamId);
    if (!code || !fullName || !teamId) throw new RouterApiError('Mã học sinh, họ tên và Chi đội là bắt buộc.', 400);
    const dup = await listCol('members', [where('studentCode', '==', code)], 1);
    if (dup.length > 0) throw new RouterApiError(`Trùng mã học sinh: ${code} đã tồn tại trong hệ thống.`, 409);
    const team = await getOne<Record<string, unknown>>('teams', String(teamId));
    if (!team) throw new RouterApiError('Chi đội không hợp lệ.', 400);

    const id = await allocateId();
    await setDoc(doc(db, 'members', String(id)), {
      id,
      schoolYearId: Number(team.schoolYearId),
      teamId,
      teamName: String(team.name),
      grade: Number(team.grade),
      studentCode: code,
      fullName,
      dob: String(body.dob || ''),
      gender: body.gender === 'Nữ' ? 'Nữ' : 'Nam',
      position: String(body.position || 'Đội viên'),
      joinDate: String(body.joinDate || ''),
      status: String(body.status || 'Đang sinh hoạt'),
      qrToken: generateQrToken('DV'),
    });
    await syncPublicPortalSnapshot();
    await writeAudit(u, 'CREATE_MEMBER', 'members', id, `Thêm đội viên ${fullName} (${code})`);
    return { ok: true, id } as T;
  }

  if (path === '/members/batch' && method === 'POST') {
    const u = requirePerm('members', 'create');
    const items = Array.isArray(body.items) ? (body.items as Array<Record<string, unknown>>) : [];
    if (items.length === 0) throw new RouterApiError('Dữ liệu nhập Excel trống.', 400);
    const [years, teams, existingMembers] = await Promise.all([
      listCol<Record<string, unknown>>('school_years'),
      listCol<Record<string, unknown>>('teams'),
      listCol<Record<string, unknown>>('members'),
    ]);
    const syId = Number((years.find((y) => y.isCurrent) || years[0])?.id || 1);
    const teamMap = new Map(
      teams.filter((t) => Number(t.schoolYearId) === syId).map((t) => [String(t.name).toUpperCase(), t]),
    );
    const existingCodes = new Set(existingMembers.map((m) => String(m.studentCode || '').toUpperCase()));

    let imported = 0;
    const duplicates: string[] = [];
    const errors: string[] = [];
    const batch = writeBatch(db);
    for (const row of items) {
      const code = String(row.studentCode || '').trim().toUpperCase();
      const name = String(row.fullName || '').trim();
      const t = teamMap.get(String(row.teamName || '').trim().toUpperCase());
      if (!code || !name || !t) {
        errors.push(`${code || name}: thiếu thông tin hoặc không tìm thấy Chi đội "${String(row.teamName || '')}"`);
        continue;
      }
      if (existingCodes.has(code)) {
        duplicates.push(code);
        continue;
      }
      existingCodes.add(code);
      const id = await allocateId();
      batch.set(doc(db, 'members', String(id)), {
        id,
        schoolYearId: syId,
        teamId: Number(t.id),
        teamName: String(t.name),
        grade: Number(t.grade),
        studentCode: code,
        fullName: name,
        dob: String(row.dob || ''),
        gender: row.gender === 'Nữ' ? 'Nữ' : 'Nam',
        position: String(row.position || 'Đội viên'),
        joinDate: String(row.joinDate || ''),
        status: 'Đang sinh hoạt',
        qrToken: generateQrToken('DV'),
      });
      imported++;
    }
    if (imported > 0) await batch.commit();
    await syncPublicPortalSnapshot();
    await writeAudit(u, 'IMPORT_MEMBERS', 'members', 'excel', `Nhập ${imported} đội viên từ Excel`);
    return { ok: true, imported, duplicates, errors } as T;
  }

  const memberIdMatch = path.match(/^\/members\/(\d+)$/);
  if (memberIdMatch && method === 'PUT') {
    const u = requirePerm('members', 'edit');
    const id = Number(memberIdMatch[1]);
    let teamFields: Record<string, unknown> = {};
    if (body.teamId) {
      const t = await getOne<Record<string, unknown>>('teams', String(body.teamId));
      if (t) teamFields = { teamId: Number(t.id), teamName: String(t.name), grade: Number(t.grade) };
    }
    await updateDoc(doc(db, 'members', String(id)), {
      ...(body.fullName ? { fullName: String(body.fullName).trim() } : {}),
      ...(body.dob !== undefined ? { dob: String(body.dob) } : {}),
      ...(body.gender ? { gender: String(body.gender) } : {}),
      ...teamFields,
      ...(body.position ? { position: String(body.position) } : {}),
      ...(body.joinDate !== undefined ? { joinDate: String(body.joinDate) } : {}),
      ...(body.status ? { status: String(body.status) } : {}),
    });
    await syncPublicPortalSnapshot();
    await writeAudit(u, 'UPDATE_MEMBER', 'members', id, 'Cập nhật hồ sơ đội viên');
    return { ok: true } as T;
  }

  if (memberIdMatch && method === 'DELETE') {
    const u = requirePerm('members', 'delete');
    const id = Number(memberIdMatch[1]);
    const row = await getOne<Record<string, unknown>>('members', String(id));
    if (!row) throw new RouterApiError('Không tìm thấy đội viên.', 404);
    const trashId = await allocateId();
    const batch = writeBatch(db);
    batch.set(doc(db, 'trash_items', String(trashId)), {
      id: trashId,
      tableName: 'members',
      recordId: String(id),
      label: `${String(row.fullName)} (${String(row.studentCode)})`,
      payloadJson: JSON.stringify(row),
      deletedBy: u.username,
      deletedAt: nowIso(),
    });
    batch.delete(doc(db, 'members', String(id)));
    await batch.commit();
    await syncPublicPortalSnapshot();
    await writeAudit(u, 'DELETE_MEMBER', 'members', id, `Xóa đội viên ${String(row.fullName)}`);
    return { ok: true } as T;
  }

  const memberProfMatch = path.match(/^\/members\/(\d+)\/profile$/);
  if (memberProfMatch && method === 'GET') {
    requirePerm('members', 'view');
    const id = Number(memberProfMatch[1]);
    const member = await getOne<Record<string, unknown>>('members', String(id));
    if (!member) throw new RouterApiError('Đội viên không tồn tại.', 404);
    const [goodDeeds, certs, training, badges, cands, contests] = await Promise.all([
      listCol<Record<string, unknown>>('good_deeds', [where('memberId', '==', id)]),
      listCol<Record<string, unknown>>('certificates', [where('memberId', '==', id)]),
      listCol<Record<string, unknown>>('member_training_records', [where('memberId', '==', id)]),
      listCol<Record<string, unknown>>('specialist_badges'),
      listCol<Record<string, unknown>>('contest_candidates', [where('memberId', '==', id)]),
      listCol<Record<string, unknown>>('contests'),
    ]);
    const bMap = new Map(badges.map((b) => [Number(b.id), b]));
    const cMap = new Map(contests.map((c) => [Number(c.id), c]));
    return {
      member: {
        ...member,
        full_name: member.fullName,
        student_code: member.studentCode,
        team_name: member.teamName,
        qr_token: member.qrToken,
      },
      goodDeeds: goodDeeds.map((g) => ({ ...g, bonus_points: g.bonusPoints, recorded_date: g.recordedDate })),
      certificates: certs.filter((c) => !c.isRevoked).map((c) => ({ ...c, achievement_title: c.achievementTitle, verify_code: c.verifyCode })),
      training: training.map((tr) => ({
        ...tr,
        badge_name: bMap.get(Number(tr.badgeId))?.name || '',
        level: bMap.get(Number(tr.badgeId))?.level || '',
      })),
      contests: cands.map((c) => ({
        sbd: c.sbd,
        prize: c.prize,
        final_score: c.finalScore,
        contest_title: cMap.get(Number(c.contestId))?.title || '',
      })),
    } as T;
  }

  // ==================== VIOLATIONS ====================
  if (path === '/violation-types' && method === 'GET') {
    requireAuthUser();
    const rows = await listCol<Record<string, unknown>>('violation_types');
    return {
      types: rows
        .sort((a, b) => String(a.code).localeCompare(String(b.code)))
        .map((r) => ({
          id: Number(r.id),
          code: String(r.code),
          name: String(r.name),
          category: String(r.category || ''),
          deduction_points: Number(r.deductionPoints || 0.5),
          target_scope: String(r.targetScope || 'Cả hai'),
          is_active: r.isActive !== false ? 1 : 0,
        })),
    } as T;
  }

  if (path === '/violation-types' && method === 'POST') {
    const u = requirePerm('violations', 'create');
    const code = String(body.code || '').trim().toUpperCase();
    const name = String(body.name || '').trim();
    if (!code || !name) throw new RouterApiError('Mã và tên loại vi phạm là bắt buộc.', 400);
    const id = await allocateId();
    await setDoc(doc(db, 'violation_types', String(id)), {
      id,
      code,
      name,
      category: String(body.category || 'Nề nếp'),
      deductionPoints: Number(body.deductionPoints) || 0.5,
      targetScope: String(body.targetScope || 'Cả hai'),
      isActive: true,
    });
    await writeAudit(u, 'CREATE_VTYPE', 'violations', code, `Thêm loại vi phạm ${name}`);
    return { ok: true } as T;
  }

  if (path === '/violations' && method === 'GET') {
    const u = requireAuthUser();
    if (!hasPermission(u, 'violations', 'view') && !hasPermission(u, 'emulation', 'view')) {
      throw new RouterApiError('Không có quyền xem nhật ký vi phạm.', 403);
    }

    const weekIdFilter = Number(queryParams.get('weekId')) || 0;
    const teamIdFilter = Number(queryParams.get('teamId')) || 0;

    const constraints: QueryConstraint[] = [];
    if (isChiDoiTruongOnly(u)) {
      constraints.push(where('scope', '==', 'Tập thể'));
      if (u.assignedTeamId) constraints.push(where('teamId', '==', u.assignedTeamId));
    } else if (isGvcnOnly(u) && u.assignedTeamId) {
      constraints.push(where('teamId', '==', u.assignedTeamId));
    } else if (teamIdFilter) {
      constraints.push(where('teamId', '==', teamIdFilter));
    }
    if (weekIdFilter) constraints.push(where('weekId', '==', weekIdFilter));

    const [violations, teams, vTypes, weeks] = await Promise.all([
      listCol<Record<string, unknown>>('violations', constraints, 300),
      listCol<Record<string, unknown>>('teams'),
      listCol<Record<string, unknown>>('violation_types'),
      listCol<Record<string, unknown>>('school_weeks'),
    ]);

    let membersMap = new Map<number, Record<string, unknown>>();
    if (!isChiDoiTruongOnly(u)) {
      try {
        const memConstraints = isGvcnOnly(u) && u.assignedTeamId ? [where('teamId', '==', u.assignedTeamId)] : [];
        const mems = await listCol<Record<string, unknown>>('members', memConstraints, 500);
        membersMap = new Map(mems.map((m) => [Number(m.id), m]));
      } catch {
        // non-fatal
      }
    }

    const tMap = new Map(teams.map((t) => [Number(t.id), String(t.name)]));
    const vtMap = new Map(vTypes.map((v) => [Number(v.id), v]));
    const wMap = new Map(weeks.map((w) => [Number(w.id), String(w.name)]));

    const scoped = violations
      .filter((v) => {
        if (u.primaryRoleCode === 'giamthi' && !isAdminUser(u)) {
          return String(v.recordedByEmail || '').toLowerCase() === u.email.toLowerCase();
        }
        return true;
      })
      .sort((a, b) => Number(b.id) - Number(a.id))
      .map((v) => {
        const vt = vtMap.get(Number(v.violationTypeId));
        const m = v.memberId && !isChiDoiTruongOnly(u) ? membersMap.get(Number(v.memberId)) : undefined;
        return {
          id: Number(v.id),
          school_year_id: Number(v.schoolYearId),
          week_id: Number(v.weekId),
          team_id: Number(v.teamId),
          member_id: v.memberId ? Number(v.memberId) : null,
          violation_type_id: Number(v.violationTypeId),
          scope: String(v.scope),
          occurred_date: String(v.occurredDate),
          occurrences: Number(v.occurrences || 1),
          deducted_points: Number(v.deductedPoints || 0),
          note: String(v.note || ''),
          recorded_by: Number(v.recordedById || 1),
          recorded_by_name: String(v.recordedByName || ''),
          is_cancelled: v.isCancelled ? 1 : 0,
          team_name: tMap.get(Number(v.teamId)) || '',
          violation_name: String(vt?.name || ''),
          violation_code: String(vt?.code || ''),
          member_name: m ? String(m.fullName) : null,
          student_code: m ? String(m.studentCode) : null,
          week_name: wMap.get(Number(v.weekId)) || '',
        };
      });

    return { violations: scoped } as T;
  }

  if (path === '/violations' && method === 'POST') {
    const u = requirePerm('violations', 'create');
    const weekId = Number(body.weekId);
    const teamId = Number(body.teamId);
    const memberId = body.memberId ? Number(body.memberId) : null;
    const violationTypeId = Number(body.violationTypeId);
    const occurredDate = String(body.occurredDate || '');
    if (!weekId || !teamId || !violationTypeId || !occurredDate) {
      throw new RouterApiError('Vui lòng chọn tuần, Chi đội, loại vi phạm và ngày xảy ra.', 400);
    }
    const week = await getOne<Record<string, unknown>>('school_weeks', String(weekId));
    if (!week) throw new RouterApiError('Tuần thi đua không tồn tại.', 404);
    if (week.isLocked) throw new RouterApiError('Tuần này đã chốt thi đua, không thể ghi nhận vi phạm.', 400);
    const vType = await getOne<Record<string, unknown>>('violation_types', String(violationTypeId));
    if (!vType) throw new RouterApiError('Loại vi phạm không tồn tại.', 404);
    const finalScope = body.scope === 'Cá nhân' ? 'Cá nhân' : 'Tập thể';
    if (finalScope === 'Cá nhân' && !memberId) throw new RouterApiError('Vi phạm cá nhân phải chọn đội viên.', 400);
    const count = Math.max(1, Number(body.occurrences) || 1);
    const deducted = Math.round(Number(vType.deductionPoints) * count * 100) / 100;

    // Duplicate check
    const existingWeekViols = await listCol<Record<string, unknown>>('violations', [where('weekId', '==', weekId)], 300);
    const dup = existingWeekViols.find(
      (v) =>
        !v.isCancelled &&
        Number(v.teamId) === teamId &&
        Number(v.memberId || 0) === Number(memberId || 0) &&
        Number(v.violationTypeId) === violationTypeId &&
        String(v.occurredDate) === occurredDate,
    );
    if (dup) throw new RouterApiError('Phát hiện bản ghi vi phạm trùng lặp trong cùng ngày.', 409);

    const id = await allocateId();
    await setDoc(doc(db, 'violations', String(id)), {
      id,
      schoolYearId: Number(week.schoolYearId),
      weekId,
      teamId,
      memberId: finalScope === 'Cá nhân' ? memberId : null,
      violationTypeId,
      scope: finalScope,
      occurredDate,
      occurrences: count,
      deductedPoints: deducted,
      note: String(body.note || '').trim(),
      evidenceUrl: String(body.evidenceUrl || '').trim(),
      recordedById: u.id,
      recordedByEmail: u.email.toLowerCase(),
      recordedByName: u.fullName,
      isCancelled: false,
      createdAt: nowIso(),
    });
    await writeAudit(u, 'RECORD_VIOLATION', 'violations', id, `Ghi nhận vi phạm (-${deducted}đ)`);
    return { ok: true, id, deductedPoints: deducted } as T;
  }

  const violCancelMatch = path.match(/^\/violations\/(\d+)\/cancel$/);
  if (violCancelMatch && method === 'POST') {
    const u = requirePerm('violations', 'edit');
    const id = Number(violCancelMatch[1]);
    const v = await getOne<Record<string, unknown>>('violations', String(id));
    if (!v) throw new RouterApiError('Bản ghi không tồn tại.', 404);
    if (!isAdminUser(u) && String(v.recordedByEmail || '').toLowerCase() !== u.email.toLowerCase()) {
      throw new RouterApiError('Chỉ người ghi nhận hoặc Admin mới được hủy bản ghi này.', 403);
    }
    const w = await getOne<Record<string, unknown>>('school_weeks', String(v.weekId));
    if (w?.isLocked) throw new RouterApiError('Tuần đã chốt, cần mở khóa tuần trước khi điều chỉnh.', 400);
    await updateDoc(doc(db, 'violations', String(id)), { isCancelled: true });
    await writeAudit(u, 'CANCEL_VIOLATION', 'violations', id, 'Hủy bản ghi vi phạm');
    return { ok: true } as T;
  }

  // ==================== GOOD DEEDS & MOVEMENTS ====================
  if (path === '/good-deed-categories' && method === 'GET') {
    requireAuthUser();
    const cats = await listCol<Record<string, unknown>>('good_deed_categories');
    return {
      categories: cats.map((c) => ({ id: Number(c.id), name: String(c.name), bonus_points: Number(c.bonusPoints || 1) })),
    } as T;
  }

  if (path === '/good-deed-categories' && method === 'POST') {
    requirePerm('good_deeds', 'create');
    const name = String(body.name || '').trim();
    if (!name) throw new RouterApiError('Tên danh mục việc tốt là bắt buộc.', 400);
    const id = await allocateId();
    await setDoc(doc(db, 'good_deed_categories', String(id)), {
      id,
      name,
      bonusPoints: Number(body.bonusPoints) || 1,
    });
    return { ok: true } as T;
  }

  if (path === '/good-deeds' && method === 'GET') {
    requirePerm('good_deeds', 'view');
    const [gds, teams, cats, weeks, mems] = await Promise.all([
      listCol<Record<string, unknown>>('good_deeds'),
      listCol<Record<string, unknown>>('teams'),
      listCol<Record<string, unknown>>('good_deed_categories'),
      listCol<Record<string, unknown>>('school_weeks'),
      listCol<Record<string, unknown>>('members'),
    ]);
    const tMap = new Map(teams.map((t) => [Number(t.id), String(t.name)]));
    const cMap = new Map(cats.map((c) => [Number(c.id), String(c.name)]));
    const wMap = new Map(weeks.map((w) => [Number(w.id), String(w.name)]));
    const mMap = new Map(mems.map((m) => [Number(m.id), String(m.fullName)]));
    return {
      goodDeeds: gds
        .sort((a, b) => Number(b.id) - Number(a.id))
        .map((g) => ({
          id: Number(g.id),
          team_name: tMap.get(Number(g.teamId)) || '',
          member_name: g.memberId ? mMap.get(Number(g.memberId)) || '' : '',
          category_name: cMap.get(Number(g.categoryId)) || '',
          week_name: wMap.get(Number(g.weekId)) || '',
          scope: String(g.scope),
          title: String(g.title),
          bonus_points: Number(g.bonusPoints),
          recorded_date: String(g.recordedDate),
          status: String(g.status),
        })),
    } as T;
  }

  if (path === '/good-deeds' && method === 'POST') {
    const u = requirePerm('good_deeds', 'create');
    const weekId = Number(body.weekId);
    const teamId = Number(body.teamId);
    const categoryId = Number(body.categoryId);
    const title = String(body.title || '').trim();
    if (!weekId || !teamId || !categoryId || !title) {
      throw new RouterApiError('Vui lòng nhập đầy đủ tuần, Chi đội, danh mục và nội dung việc tốt.', 400);
    }
    const [week, cat] = await Promise.all([
      getOne<Record<string, unknown>>('school_weeks', String(weekId)),
      getOne<Record<string, unknown>>('good_deed_categories', String(categoryId)),
    ]);
    if (!week || !cat) throw new RouterApiError('Dữ liệu tuần hoặc danh mục không hợp lệ.', 404);
    const id = await allocateId();
    await setDoc(doc(db, 'good_deeds', String(id)), {
      id,
      schoolYearId: Number(week.schoolYearId),
      weekId,
      teamId,
      memberId: body.scope === 'Cá nhân' ? Number(body.memberId) || null : null,
      categoryId,
      scope: body.scope === 'Cá nhân' ? 'Cá nhân' : 'Tập thể',
      title,
      bonusPoints: Number(cat.bonusPoints || 1),
      recordedDate: String(body.recordedDate || nowIso().slice(0, 10)),
      status: 'Đã duyệt',
      recordedById: u.id,
      createdAt: nowIso(),
    });
    await writeAudit(u, 'CREATE_GOOD_DEED', 'good_deeds', teamId, `Ghi nhận việc tốt (+${cat.bonusPoints}đ)`);
    return { ok: true } as T;
  }

  if (path === '/movements' && method === 'GET') {
    requirePerm('good_deeds', 'view');
    const [movements, parts, teams, weeks] = await Promise.all([
      listCol<Record<string, unknown>>('movements'),
      listCol<Record<string, unknown>>('movement_participations'),
      listCol<Record<string, unknown>>('teams'),
      listCol<Record<string, unknown>>('school_weeks'),
    ]);
    const tMap = new Map(teams.map((t) => [Number(t.id), String(t.name)]));
    const mvMap = new Map(movements.map((m) => [Number(m.id), String(m.title)]));
    const wMap = new Map(weeks.map((w) => [Number(w.id), String(w.name)]));
    return {
      movements: movements.sort((a, b) => Number(b.id) - Number(a.id)).map((m) => ({
        ...m,
        start_date: m.startDate,
        end_date: m.endDate,
        target_metric: m.targetMetric,
        bonus_points: m.bonusPoints,
      })),
      participations: parts.sort((a, b) => Number(b.id) - Number(a.id)).map((p) => ({
        ...p,
        team_name: tMap.get(Number(p.teamId)) || '',
        movement_title: mvMap.get(Number(p.movementId)) || '',
        week_name: p.weekId ? wMap.get(Number(p.weekId)) || '' : '',
        result_summary: p.resultSummary,
        awarded_points: p.awardedPoints,
      })),
    } as T;
  }

  if (path === '/movements' && method === 'POST') {
    requirePerm('good_deeds', 'create');
    const title = String(body.title || '').trim();
    const startDate = String(body.startDate || '');
    const endDate = String(body.endDate || '');
    if (!title || !startDate || !endDate) throw new RouterApiError('Tên phong trào và thời gian bắt đầu/kết thúc là bắt buộc.', 400);
    const years = await listCol<Record<string, unknown>>('school_years');
    const syId = Number((years.find((y) => y.isCurrent) || years[0])?.id || 1);
    const id = await allocateId();
    await setDoc(doc(db, 'movements', String(id)), {
      id,
      schoolYearId: syId,
      title,
      description: String(body.description || ''),
      startDate,
      endDate,
      targetMetric: String(body.targetMetric || ''),
      bonusPoints: Number(body.bonusPoints) || 1.5,
      status: 'Đang diễn ra',
    });
    return { ok: true } as T;
  }

  const mvPartMatch = path.match(/^\/movements\/(\d+)\/participate$/);
  if (mvPartMatch && method === 'POST') {
    requirePerm('good_deeds', 'create');
    const movementId = Number(mvPartMatch[1]);
    const teamId = Number(body.teamId);
    if (!teamId) throw new RouterApiError('Vui lòng chọn Chi đội.', 400);
    const mv = await getOne<Record<string, unknown>>('movements', String(movementId));
    const id = await allocateId();
    await setDoc(doc(db, 'movement_participations', String(id)), {
      id,
      movementId,
      teamId,
      weekId: body.weekId ? Number(body.weekId) : null,
      resultSummary: String(body.resultSummary || ''),
      evidenceUrl: String(body.evidenceUrl || ''),
      awardedPoints: Number(mv?.bonusPoints ?? 1),
      status: 'Chờ duyệt',
      createdAt: nowIso(),
    });
    return { ok: true } as T;
  }

  const mvApproveMatch = path.match(/^\/movement-participations\/(\d+)\/approve$/);
  if (mvApproveMatch && method === 'POST') {
    const u = requirePerm('good_deeds', 'approve');
    const id = Number(mvApproveMatch[1]);
    await updateDoc(doc(db, 'movement_participations', String(id)), {
      status: body.status === 'Từ chối' ? 'Từ chối' : 'Đã duyệt',
      ...(body.awardedPoints !== undefined ? { awardedPoints: Number(body.awardedPoints) } : {}),
    });
    await writeAudit(u, 'APPROVE_MOVEMENT', 'good_deeds', id, `Duyệt kết quả phong trào (${String(body.status)})`);
    return { ok: true } as T;
  }

  // ==================== EMULATION SCORING & PUBLICATIONS ====================
  const emuWeekMatch = path.match(/^\/emulation\/week\/(\d+)$/);
  if (emuWeekMatch && method === 'GET') {
    const u = requirePerm('emulation', 'view');
    const weekId = Number(emuWeekMatch[1]);
    const week = await getOne<Record<string, unknown>>('school_weeks', String(weekId));
    if (!week) throw new RouterApiError('Tuần thi đua không tồn tại.', 404);

    let config: EmulationConfig = { ...DEFAULT_EMULATION_CONFIG };
    try {
      const sDoc = await getOne<{ value: string }>('system_settings', 'emulation_config_json');
      if (sDoc?.value) config = { ...DEFAULT_EMULATION_CONFIG, ...JSON.parse(sDoc.value) };
    } catch {
      // use default
    }

    const [teams, entries, goodDeeds, movementParts, pubs] = await Promise.all([
      listCol<Record<string, unknown>>('teams'),
      listCol<Record<string, unknown>>('emulation_entries', [where('weekId', '==', weekId)]),
      listCol<Record<string, unknown>>('good_deeds', [where('weekId', '==', weekId)]),
      listCol<Record<string, unknown>>('movement_participations', [where('weekId', '==', weekId)]),
      listCol<Record<string, unknown>>('emulation_publications'),
    ]);

    const activeTeams = teams
      .filter((t) => Number(t.schoolYearId) === Number(week.schoolYearId) && !t.isArchived)
      .sort((a, b) => Number(a.grade) - Number(b.grade) || String(a.name).localeCompare(String(b.name)));
    const entryMap = new Map(entries.map((e) => [Number(e.teamId), e]));

    let violations: Array<Record<string, unknown>> = [];
    const violConstraints: QueryConstraint[] = [where('weekId', '==', weekId)];
    if (isChiDoiTruongOnly(u)) {
      violConstraints.push(where('scope', '==', 'Tập thể'));
      if (u.assignedTeamId) violConstraints.push(where('teamId', '==', u.assignedTeamId));
    } else if (isGvcnOnly(u) && u.assignedTeamId) {
      violConstraints.push(where('teamId', '==', u.assignedTeamId));
    }
    try {
      violations = (await listCol<Record<string, unknown>>('violations', violConstraints)).filter((v) => !v.isCancelled);
    } catch {
      violations = [];
    }

    const approvedGoodDeeds = goodDeeds.filter((g) => g.status === 'Đã duyệt');
    const approvedMovements = movementParts.filter((m) => m.status === 'Đã duyệt');

    let rankings = computeWeeklyRankings(
      activeTeams.map((t) => {
        const e = entryMap.get(Number(t.id));
        return {
          teamId: Number(t.id),
          teamName: String(t.name),
          grade: Number(t.grade),
          emulationGroup: String(t.emulationGroup || 'Đại trà'),
          soDauBaiScore: e ? Number(e.soDauBaiScore) : 10,
          totalPeriods: e ? Number(e.totalPeriods) : 25,
          manualBonus: e ? Number(e.manualBonus) : 0,
          manualDeduction: e ? Number(e.manualDeduction) : 0,
          violationRecords: violations
            .filter((v) => Number(v.teamId) === Number(t.id))
            .map((v) => ({ id: Number(v.id), deductedPoints: Number(v.deductedPoints) })),
          goodDeedRecords: approvedGoodDeeds
            .filter((g) => Number(g.teamId) === Number(t.id))
            .map((g) => ({ id: Number(g.id), bonusPoints: Number(g.bonusPoints) })),
          movementRecords: approvedMovements
            .filter((m) => Number(m.teamId) === Number(t.id))
            .map((m) => ({ id: Number(m.id), awardedPoints: Number(m.awardedPoints) })),
          previousRank: null,
        };
      }),
      config,
    );

    // If GVCN or Chi doi truong and there is already a published snapshot for this week, merge published rankings so deductions stay accurate
    if (isGvcnOnly(u) || isChiDoiTruongOnly(u)) {
      const pubForWeek = pubs.find((p) => p.scopeRef === week.name && p.status === 'Đã công bố');
      if (pubForWeek && Array.isArray(pubForWeek.rankings)) {
        rankings = pubForWeek.rankings as typeof rankings;
      }
    }

    const isScoped = (u.primaryRoleCode === 'gvcn' || u.primaryRoleCode === 'chidoitruong') && !isAdminUser(u);
    const myTeamDetails =
      isScoped && u.assignedTeamId
        ? {
            teamId: u.assignedTeamId,
            goodDeeds: approvedGoodDeeds.filter((g) => Number(g.teamId) === u.assignedTeamId),
            violations: violations.filter(
              (v) => Number(v.teamId) === u.assignedTeamId && (u.primaryRoleCode === 'gvcn' || v.scope === 'Tập thể'),
            ),
          }
        : null;

    return {
      week: {
        id: Number(week.id),
        school_year_id: Number(week.schoolYearId),
        week_number: Number(week.weekNumber),
        name: String(week.name),
        is_locked: week.isLocked ? 1 : 0,
        is_holiday: week.isHoliday ? 1 : 0,
      },
      config,
      rankings,
      missingEntryTeamIds: activeTeams.filter((t) => !entryMap.has(Number(t.id))).map((t) => Number(t.id)),
      myTeamDetails,
    } as T;
  }

  if (path === '/emulation/score' && method === 'POST') {
    const u = requirePerm('emulation', 'edit');
    const weekId = Number(body.weekId);
    const teamId = Number(body.teamId);
    if (!weekId || !teamId) throw new RouterApiError('Thiếu tuần hoặc Chi đội.', 400);
    const week = await getOne<Record<string, unknown>>('school_weeks', String(weekId));
    if (!week) throw new RouterApiError('Tuần không tồn tại.', 404);
    if (week.isLocked) throw new RouterApiError('Tuần thi đua đã chốt, không thể chỉnh sửa.', 400);

    await setDoc(doc(db, 'emulation_entries', `${weekId}_${teamId}`), {
      id: weekId * 1000 + teamId,
      schoolYearId: Number(week.schoolYearId),
      weekId,
      teamId,
      soDauBaiScore: Number(body.soDauBaiScore ?? 10),
      totalPeriods: Number(body.totalPeriods ?? 25),
      manualBonus: Number(body.manualBonus ?? 0),
      manualDeduction: Number(body.manualDeduction ?? 0),
      note: String(body.note || '').trim(),
      updatedBy: u.id,
      updatedAt: nowIso(),
    });
    await writeAudit(u, 'SCORE_EMULATION', 'emulation', `${weekId}:${teamId}`, `Cập nhật điểm thi đua SĐB=${String(body.soDauBaiScore)}`);
    return { ok: true } as T;
  }

  const emuLockMatch = path.match(/^\/emulation\/week\/(\d+)\/lock$/);
  if (emuLockMatch && method === 'POST') {
    const u = requirePerm('emulation', 'approve');
    const weekId = Number(emuLockMatch[1]);
    const week = await getOne<Record<string, unknown>>('school_weeks', String(weekId));
    await updateDoc(doc(db, 'school_weeks', String(weekId)), {
      isLocked: true,
      lockedAt: nowIso(),
      lockedBy: u.id,
    });
    if (isAdminUser(u)) {
      const nid = await allocateId();
      await setDoc(doc(db, 'notifications', String(nid)), {
        id: nid,
        title: `Đã chốt điểm thi đua ${String(week?.name || '')}`,
        body: `Bảng điểm thi đua ${String(week?.name || '')} đã được kiểm tra và chốt số liệu chính thức.`,
        targetScope: 'all',
        targetValue: '',
        isImportant: true,
        createdBy: u.id,
        createdAt: nowIso(),
      });
    }
    await writeAudit(u, 'LOCK_WEEK', 'emulation', weekId, `Chốt tuần thi đua ${String(week?.name || '')}`);
    return { ok: true } as T;
  }

  const emuUnlockMatch = path.match(/^\/emulation\/week\/(\d+)\/unlock$/);
  if (emuUnlockMatch && method === 'POST') {
    const u = requirePerm('emulation', 'approve');
    const weekId = Number(emuUnlockMatch[1]);
    const reason = String(body.reason || '').trim();
    if (!reason) throw new RouterApiError('Bắt buộc nhập lý do khi mở khóa tuần thi đua đã chốt.', 400);
    if (!isAdminUser(u)) throw new RouterApiError('Chỉ Admin mới có quyền mở lại tuần đã chốt.', 403);
    await updateDoc(doc(db, 'school_weeks', String(weekId)), { isLocked: false });
    await writeAudit(u, 'UNLOCK_WEEK', 'emulation', weekId, `Mở khóa tuần: ${reason}`);
    return { ok: true } as T;
  }

  if (path === '/emulation/publications' && method === 'GET') {
    requirePerm('emulation', 'view');
    const rows = await listCol<Record<string, unknown>>('emulation_publications', [], 50);
    return {
      publications: rows
        .sort((a, b) => Number(b.id) - Number(a.id))
        .map((p) => ({
          id: Number(p.id),
          scope_type: String(p.scopeType),
          scope_ref: String(p.scopeRef),
          title: String(p.title),
          status: String(p.status),
          published_at: p.publishedAt || null,
          rankings: p.rankings || [],
        })),
    } as T;
  }

  if (path === '/emulation/publish' && method === 'POST') {
    const u = requirePerm('emulation', 'publish');
    const title = String(body.title || '').trim();
    const scopeRef = String(body.scopeRef || '').trim();
    if (!title || !scopeRef || !Array.isArray(body.rankings)) {
      throw new RouterApiError('Thiếu tiêu đề, phạm vi hoặc bảng xếp hạng.', 400);
    }
    const years = await listCol<Record<string, unknown>>('school_years');
    const syId = Number(body.schoolYearId) || Number((years.find((y) => y.isCurrent) || years[0])?.id || 1);
    const id = await allocateId();
    const st = String(body.status || 'Đã công bố');
    await setDoc(doc(db, 'emulation_publications', String(id)), {
      id,
      schoolYearId: syId,
      scopeType: String(body.scopeType || 'Tuần'),
      scopeRef,
      title,
      status: st,
      scheduledAt: body.scheduledAt || null,
      publishedAt: st === 'Đã công bố' ? nowIso() : null,
      rankings: body.rankings,
      publishedBy: u.id,
    });
    await syncPublicPortalSnapshot();
    await writeAudit(u, 'PUBLISH_EMULATION', 'emulation', id, `${st}: ${title}`);
    return { ok: true, id } as T;
  }

  const emuPubPutMatch = path.match(/^\/emulation\/publications\/(\d+)$/);
  if (emuPubPutMatch && method === 'PUT') {
    const u = requirePerm('emulation', 'publish');
    const id = Number(emuPubPutMatch[1]);
    const st = String(body.status || '');
    if (!st) throw new RouterApiError('Thiếu trạng thái mới.', 400);
    await updateDoc(doc(db, 'emulation_publications', String(id)), {
      status: st,
      ...(st === 'Đã công bố' ? { publishedAt: nowIso() } : {}),
    });
    await syncPublicPortalSnapshot();
    await writeAudit(u, 'UPDATE_EMULATION_PUB', 'emulation', id, `Đổi trạng thái công bố: ${st}`);
    return { ok: true } as T;
  }

  // ==================== TRAINING & BADGES ====================
  if (path === '/training' && method === 'GET') {
    requirePerm('training', 'view');
    const [badges, records, members, teams] = await Promise.all([
      listCol<Record<string, unknown>>('specialist_badges'),
      listCol<Record<string, unknown>>('member_training_records'),
      listCol<Record<string, unknown>>('members'),
      listCol<Record<string, unknown>>('teams'),
    ]);
    const mMap = new Map(members.map((m) => [Number(m.id), m]));
    const tMap = new Map(teams.map((t) => [Number(t.id), String(t.name)]));
    const bMap = new Map(badges.map((b) => [Number(b.id), b]));
    return {
      badges: badges.sort((a, b) => Number(a.id) - Number(b.id)),
      records: records
        .sort((a, b) => Number(b.id) - Number(a.id))
        .map((r) => {
          const m = mMap.get(Number(r.memberId));
          const b = bMap.get(Number(r.badgeId));
          return {
            ...r,
            member_name: String(m?.fullName || ''),
            student_code: String(m?.studentCode || ''),
            team_name: m ? tMap.get(Number(m.teamId)) || '' : '',
            badge_name: String(b?.name || ''),
            level: String(b?.level || ''),
          };
        }),
    } as T;
  }

  if (path === '/badges' && method === 'POST') {
    requirePerm('training', 'create');
    const name = String(body.name || '').trim();
    if (!name) throw new RouterApiError('Tên chuyên hiệu là bắt buộc.', 400);
    const id = await allocateId();
    await setDoc(doc(db, 'specialist_badges', String(id)), {
      id,
      name,
      level: String(body.level || 'Hạng Ba'),
      criteria: String(body.criteria || ''),
    });
    return { ok: true } as T;
  }

  if (path === '/training-records' && method === 'POST') {
    requirePerm('training', 'create');
    const memberId = Number(body.memberId);
    const badgeId = Number(body.badgeId);
    if (!memberId || !badgeId) throw new RouterApiError('Vui lòng chọn đội viên và chuyên hiệu.', 400);
    const years = await listCol<Record<string, unknown>>('school_years');
    const syId = Number((years.find((y) => y.isCurrent) || years[0])?.id || 1);
    const docId = `${memberId}_${badgeId}_${syId}`;
    await setDoc(doc(db, 'member_training_records', docId), {
      id: memberId * 100 + badgeId,
      memberId,
      badgeId,
      schoolYearId: syId,
      score: Number(body.score) || 0,
      status: body.status === 'Hoàn thành' ? 'Hoàn thành' : 'Đang rèn luyện',
      completedAt: body.status === 'Hoàn thành' ? nowIso() : null,
    });
    return { ok: true } as T;
  }

  // ==================== CONTESTS & JURY SCORING ====================
  if (path === '/contests' && method === 'GET') {
    const u = requireAuthUser();
    if (!hasPermission(u, 'contests', 'view') && !hasPermission(u, 'jury_scoring', 'view') && !hasPermission(u, 'draw_tools', 'view')) {
      throw new RouterApiError('Không có quyền xem hội thi.', 403);
    }
    let contests = await listCol<Record<string, unknown>>('contests');
    if ((u.primaryRoleCode === 'bgk' || u.primaryRoleCode === 'btc') && !isAdminUser(u) && u.assignedContestIds.length > 0) {
      const allowed = new Set(u.assignedContestIds);
      contests = contests.filter((c) => allowed.has(Number(c.id)));
    }
    return {
      contests: contests
        .sort((a, b) => Number(b.id) - Number(a.id))
        .map((c) => ({
          id: Number(c.id),
          title: String(c.title),
          category: String(c.category || ''),
          description: String(c.description || ''),
          rules: String(c.rules || ''),
          target_audience: String(c.targetAudience || ''),
          mode: String(c.mode || 'Cá nhân'),
          start_date: String(c.startDate || ''),
          end_date: String(c.endDate || ''),
          reg_open_at: String(c.regOpenAt || ''),
          reg_close_at: String(c.regCloseAt || ''),
          location: String(c.location || ''),
          banner_url: String(c.bannerUrl || ''),
          rounds: Array.isArray(c.rounds) ? c.rounds : ['Vòng 1'],
          status: String(c.status || 'Đang mở'),
          results_published: c.resultsPublished ? 1 : 0,
          lookup_open: c.lookupOpen !== false ? 1 : 0,
          scoring_aggregation: String(c.scoringAggregation || 'average'),
        })),
    } as T;
  }

  if (path === '/contests' && method === 'POST') {
    const u = requirePerm('contests', 'create');
    const title = String(body.title || '').trim();
    if (!title || !body.startDate || !body.endDate) throw new RouterApiError('Tên hội thi và thời gian tổ chức là bắt buộc.', 400);
    const years = await listCol<Record<string, unknown>>('school_years');
    const syId = Number((years.find((y) => y.isCurrent) || years[0])?.id || 1);
    const contestId = await allocateId();
    const critId = await allocateId();
    const batch = writeBatch(db);
    batch.set(doc(db, 'contests', String(contestId)), {
      id: contestId,
      schoolYearId: syId,
      title,
      category: String(body.category || 'Hội thi Đội'),
      description: String(body.description || ''),
      rules: String(body.rules || ''),
      targetAudience: String(body.targetAudience || 'Đội viên khối 6-9'),
      mode: body.mode === 'Tập thể' ? 'Tập thể' : 'Cá nhân',
      startDate: String(body.startDate),
      endDate: String(body.endDate),
      regOpenAt: String(body.regOpenAt || ''),
      regCloseAt: String(body.regCloseAt || ''),
      location: String(body.location || ''),
      bannerUrl: String(body.bannerUrl || '/src/assets/images/contest_chihuy_doi_1796967644538.jpg'),
      rounds: Array.isArray(body.rounds) && body.rounds.length ? body.rounds : ['Vòng 1'],
      status: 'Đang mở',
      resultsPublished: false,
      lookupOpen: true,
      scoringAggregation: body.scoringAggregation === 'sum' ? 'sum' : 'average',
      isPublic: true,
    });
    batch.set(doc(db, 'contest_criteria', String(critId)), {
      id: critId,
      contestId,
      name: 'Điểm thực hành & kỹ năng chuyên môn',
      maxScore: 10,
      weight: 1,
      sortOrder: 1,
      isPublic: true,
    });
    await batch.commit();
    await syncPublicPortalSnapshot();
    await writeAudit(u, 'CREATE_CONTEST', 'contests', contestId, `Tạo hội thi ${title}`);
    return { ok: true, id: contestId } as T;
  }

  const contestDetailMatch = path.match(/^\/contests\/(\d+)\/detail$/);
  if (contestDetailMatch && method === 'GET') {
    const u = requireAuthUser();
    const contestId = Number(contestDetailMatch[1]);
    const contest = await getOne<Record<string, unknown>>('contests', String(contestId));
    if (!contest) throw new RouterApiError('Hội thi không tồn tại.', 404);
    const [cands, criteria, scores, draws] = await Promise.all([
      listCol<Record<string, unknown>>('contest_candidates', [where('contestId', '==', contestId)]),
      listCol<Record<string, unknown>>('contest_criteria', [where('contestId', '==', contestId)]),
      listCol<Record<string, unknown>>('contest_scores', [where('contestId', '==', contestId)]),
      listCol<Record<string, unknown>>('contest_draws', [where('contestId', '==', contestId)]),
    ]);

    // Also include pending public registrations if user has BTC/Admin role
    let regs: Array<Record<string, unknown>> = [];
    if (isAdminUser(u) || u.primaryRoleCode === 'btc' || u.extraRoleCodes.includes('btc')) {
      try {
        regs = await listCol<Record<string, unknown>>('contest_registrations', [where('contestId', '==', contestId)]);
      } catch {
        regs = [];
      }
    }

    const candIds = new Set(cands.map((c) => Number(c.id)));
    const combinedCands = [
      ...cands.map((c) => ({
        id: Number(c.id),
        contest_id: Number(c.contestId),
        sbd: String(c.sbd),
        lookup_code: String(c.lookupCode),
        full_name: String(c.fullName),
        unit_name: String(c.unitName || ''),
        group_name: String(c.groupName || 'Bảng A'),
        room_name: String(c.roomName || 'Phòng 1'),
        qr_token: String(c.qrToken || ''),
        approval_status: String(c.approvalStatus || 'Đã duyệt'),
        prize: String(c.prize || ''),
        final_rank: c.finalRank ?? null,
        final_score: c.finalScore ?? null,
        appeal_note: String(c.appealNote || ''),
      })),
      ...regs
        .filter((r) => !candIds.has(Number(r.id)) && r.approvalStatus === 'Chờ duyệt')
        .map((r) => ({
          id: Number(r.id),
          contest_id: Number(r.contestId),
          sbd: String(r.sbd),
          lookup_code: String(r.lookupCode),
          full_name: String(r.fullName),
          unit_name: String(r.unitName || ''),
          group_name: 'Bảng A',
          room_name: 'Phòng 1',
          qr_token: String(r.qrToken || ''),
          approval_status: 'Chờ duyệt',
          prize: '',
          final_rank: null,
          final_score: null,
          appeal_note: '',
        })),
    ].sort((a, b) => a.id - b.id);

    return {
      contest: {
        ...contest,
        rounds: Array.isArray(contest.rounds) ? contest.rounds : ['Vòng 1'],
        results_published: contest.resultsPublished ? 1 : 0,
        lookup_open: contest.lookupOpen !== false ? 1 : 0,
        scoring_aggregation: String(contest.scoringAggregation || 'average'),
      },
      candidates: combinedCands,
      criteria: criteria
        .sort((a, b) => Number(a.sortOrder || 0) - Number(b.sortOrder || 0))
        .map((cr) => ({
          id: Number(cr.id),
          contest_id: Number(cr.contestId),
          name: String(cr.name),
          max_score: Number(cr.maxScore || 10),
          weight: Number(cr.weight || 1),
          sort_order: Number(cr.sortOrder || 1),
        })),
      scores: scores.map((s) => ({
        ...s,
        candidate_id: Number(s.candidateId),
        judge_user_id: Number(s.judgeUserId),
        round_name: String(s.roundName),
        total_score: Number(s.totalScore),
        is_submitted: s.isSubmitted ? 1 : 0,
        judge_name: String(s.judgeName || ''),
      })),
      draws: draws.sort((a, b) => Number(b.id) - Number(a.id)).map((d) => ({
        ...d,
        draw_type: d.drawType,
        data_json: typeof d.data === 'string' ? d.data : JSON.stringify(d.data || {}),
      })),
    } as T;
  }

  const contestCandPostMatch = path.match(/^\/contests\/(\d+)\/candidates$/);
  if (contestCandPostMatch && method === 'POST') {
    const u = requirePerm('contests', 'create');
    const contestId = Number(contestCandPostMatch[1]);
    const fullName = String(body.fullName || '').trim();
    if (!fullName) throw new RouterApiError('Tên thí sinh/đội thi là bắt buộc.', 400);
    const existing = await listCol('contest_candidates', [where('contestId', '==', contestId)]);
    const finalSbd = (String(body.sbd || '').trim() || `TS${String(existing.length + 1).padStart(3, '0')}`).toUpperCase();
    const lookupCode = `HG${randomHex(2)}`;
    const qrToken = generateQrToken('TS');
    const id = await allocateId();
    await setDoc(doc(db, 'contest_candidates', String(id)), {
      id,
      contestId,
      memberId: body.memberId ? Number(body.memberId) : null,
      teamId: body.teamId ? Number(body.teamId) : null,
      sbd: finalSbd,
      lookupCode,
      fullName,
      unitName: String(body.unitName || '').trim(),
      groupName: String(body.groupName || 'Bảng A'),
      roomName: String(body.roomName || 'Phòng 1'),
      qrToken,
      approvalStatus: 'Đã duyệt',
      prize: '',
      finalRank: null,
      finalScore: null,
      appealNote: '',
    });
    await syncContestLookupForContest(contestId);
    await writeAudit(u, 'ADD_CANDIDATE', 'contests', contestId, `Thêm thí sinh ${fullName} (${finalSbd})`);
    return { ok: true, id, sbd: finalSbd, lookupCode, qrToken } as T;
  }

  const contestCandBatchMatch = path.match(/^\/contests\/(\d+)\/candidates\/batch$/);
  if (contestCandBatchMatch && method === 'POST') {
    requirePerm('contests', 'create');
    const contestId = Number(contestCandBatchMatch[1]);
    const items = Array.isArray(body.items) ? (body.items as Array<Record<string, unknown>>) : [];
    if (items.length === 0) throw new RouterApiError('Danh sách thí sinh trống.', 400);
    let count = (await listCol('contest_candidates', [where('contestId', '==', contestId)])).length;
    const batch = writeBatch(db);
    let added = 0;
    for (const item of items) {
      const fullName = String(item.fullName || '').trim();
      if (!fullName) continue;
      count++;
      const id = await allocateId();
      const sbd = (String(item.sbd || '').trim() || `TS${String(count).padStart(3, '0')}`).toUpperCase();
      batch.set(doc(db, 'contest_candidates', String(id)), {
        id,
        contestId,
        memberId: null,
        teamId: null,
        sbd,
        lookupCode: `HG${randomHex(2)}`,
        fullName,
        unitName: String(item.unitName || '').trim(),
        groupName: String(item.groupName || 'Bảng A'),
        roomName: String(item.roomName || 'Phòng 1'),
        qrToken: generateQrToken('TS'),
        approvalStatus: 'Đã duyệt',
        prize: '',
        finalRank: null,
        finalScore: null,
        appealNote: '',
      });
      added++;
    }
    if (added > 0) await batch.commit();
    await syncContestLookupForContest(contestId);
    return { ok: true, added } as T;
  }

  const contestCandItemMatch = path.match(/^\/contests\/(\d+)\/candidates\/(\d+)$/);
  if (contestCandItemMatch && method === 'PUT') {
    requirePerm('contests', 'edit');
    const contestId = Number(contestCandItemMatch[1]);
    const candId = Number(contestCandItemMatch[2]);
    const existingCand = await getOne<Record<string, unknown>>('contest_candidates', String(candId));
    if (!existingCand) {
      // Promote from contest_registrations if present
      const reg = await getOne<Record<string, unknown>>('contest_registrations', String(candId));
      if (!reg) throw new RouterApiError('Thí sinh không tồn tại.', 404);
      const batch = writeBatch(db);
      batch.set(doc(db, 'contest_candidates', String(candId)), {
        id: candId,
        contestId,
        memberId: null,
        teamId: null,
        sbd: String(reg.sbd),
        lookupCode: String(reg.lookupCode),
        fullName: String(reg.fullName),
        unitName: String(reg.unitName || ''),
        groupName: String(body.groupName || 'Bảng A'),
        roomName: String(body.roomName || 'Phòng 1'),
        qrToken: String(reg.qrToken || generateQrToken('TS')),
        approvalStatus: String(body.approvalStatus || 'Đã duyệt'),
        prize: String(body.prize || ''),
        finalRank: body.finalRank !== undefined ? Number(body.finalRank) : null,
        finalScore: body.finalScore !== undefined ? Number(body.finalScore) : null,
        appealNote: String(body.appealNote || ''),
      });
      batch.delete(doc(db, 'contest_registrations', String(candId)));
      await batch.commit();
    } else {
      await updateDoc(doc(db, 'contest_candidates', String(candId)), {
        ...(body.approvalStatus ? { approvalStatus: String(body.approvalStatus) } : {}),
        ...(body.prize !== undefined ? { prize: String(body.prize) } : {}),
        ...(body.groupName ? { groupName: String(body.groupName) } : {}),
        ...(body.roomName ? { roomName: String(body.roomName) } : {}),
        ...(body.appealNote !== undefined ? { appealNote: String(body.appealNote) } : {}),
        ...(body.finalScore !== undefined ? { finalScore: Number(body.finalScore) } : {}),
        ...(body.finalRank !== undefined ? { finalRank: Number(body.finalRank) } : {}),
      });
    }
    await syncContestLookupForContest(contestId);
    return { ok: true } as T;
  }

  if (contestCandItemMatch && method === 'DELETE') {
    const u = requirePerm('contests', 'delete');
    const contestId = Number(contestCandItemMatch[1]);
    const candId = Number(contestCandItemMatch[2]);
    const cand = await getOne<Record<string, unknown>>('contest_candidates', String(candId));
    if (cand) {
      const attRows = await listCol<Record<string, unknown>>('qr_attendance', [
        where('entityType', '==', 'contest'),
        where('entityId', '==', contestId),
        where('targetId', '==', candId),
      ]);
      const batch = writeBatch(db);
      for (const a of attRows) batch.delete(doc(db, 'qr_attendance', a._docId));
      const lookupKey = cleanId(
        `${contestId}_${String(cand.sbd || '').toUpperCase()}_${String(cand.lookupCode || '').toUpperCase()}`,
      );
      batch.delete(doc(db, 'contest_lookup', lookupKey));
      batch.delete(doc(db, 'contest_candidates', String(candId)));
      await batch.commit();
      await writeAudit(u, 'DELETE_CANDIDATE', 'contests', contestId, `Xóa thí sinh ${String(cand.fullName)} (${String(cand.sbd)})`);
    } else {
      await deleteDoc(doc(db, 'contest_registrations', String(candId)));
    }
    return { ok: true } as T;
  }

  const contestCritMatch = path.match(/^\/contests\/(\d+)\/criteria$/);
  if (contestCritMatch && method === 'POST') {
    requirePerm('contests', 'edit');
    const contestId = Number(contestCritMatch[1]);
    const name = String(body.name || '').trim();
    if (!name) throw new RouterApiError('Tên tiêu chí là bắt buộc.', 400);
    const existing = await listCol('contest_criteria', [where('contestId', '==', contestId)]);
    const id = await allocateId();
    await setDoc(doc(db, 'contest_criteria', String(id)), {
      id,
      contestId,
      name,
      maxScore: Number(body.maxScore) || 10,
      weight: Number(body.weight) || 1,
      sortOrder: existing.length + 1,
      isPublic: true,
    });
    return { ok: true } as T;
  }

  const contestScoresMatch = path.match(/^\/contests\/(\d+)\/scores$/);
  if (contestScoresMatch && method === 'POST') {
    const u = requireAuthUser();
    if (!hasPermission(u, 'jury_scoring', 'score') && !hasPermission(u, 'contests', 'score')) {
      throw new RouterApiError('Không có quyền chấm điểm hội thi.', 403);
    }
    const contestId = Number(contestScoresMatch[1]);
    const candidateId = Number(body.candidateId);
    if (!candidateId) throw new RouterApiError('Thiếu thí sinh.', 400);
    const round = String(body.roundName || 'Vòng 1');
    const scoreDocId = cleanId(`${contestId}_${candidateId}_${u.id}_${round}`);
    const existing = await getOne<Record<string, unknown>>('contest_scores', scoreDocId);
    if (existing?.isSubmitted && !isAdminUser(u)) {
      throw new RouterApiError('Bảng điểm đã nộp và khóa, không thể sửa.', 400);
    }

    const criteria = await listCol<Record<string, unknown>>('contest_criteria', [where('contestId', '==', contestId)]);
    const scoresMap = (body.criteriaScores as Record<string, number>) || {};
    let total = 0;
    for (const c of criteria) {
      total += (Number(scoresMap[String(c.id)]) || 0) * Number(c.weight || 1);
    }
    total = Math.round(total * 100) / 100;

    await setDoc(doc(db, 'contest_scores', scoreDocId), {
      id: existing?.id || (await allocateId()),
      contestId,
      candidateId,
      judgeUserId: u.id,
      judgeName: u.fullName,
      roundName: round,
      criteriaScores: scoresMap,
      totalScore: total,
      comment: String(body.comment || '').trim(),
      isSubmitted: Boolean(body.submit),
      updatedAt: nowIso(),
    });

    const [contest, allCand, allScores] = await Promise.all([
      getOne<Record<string, unknown>>('contests', String(contestId)),
      listCol<Record<string, unknown>>('contest_candidates', [where('contestId', '==', contestId)]),
      listCol<Record<string, unknown>>('contest_scores', [where('contestId', '==', contestId)]),
    ]);
    const scoredList: Array<{ id: number; score: number }> = [];
    for (const cand of allCand) {
      const jScores = allScores.filter((s) => Number(s.candidateId) === Number(cand.id));
      if (jScores.length > 0) {
        const sum = jScores.reduce((acc, s) => acc + Number(s.totalScore || 0), 0);
        const agg = contest?.scoringAggregation === 'sum' ? sum : sum / jScores.length;
        scoredList.push({ id: Number(cand.id), score: Math.round(agg * 100) / 100 });
      }
    }
    scoredList.sort((a, b) => b.score - a.score);
    const batch = writeBatch(db);
    scoredList.forEach((item, idx) => {
      batch.update(doc(db, 'contest_candidates', String(item.id)), { finalScore: item.score, finalRank: idx + 1 });
    });
    if (scoredList.length > 0) await batch.commit();
    await syncContestLookupForContest(contestId);
    await writeAudit(u, body.submit ? 'SUBMIT_SCORE' : 'DRAFT_SCORE', 'jury_scoring', `${contestId}:${candidateId}`, `Chấm điểm: ${total}`);
    return { ok: true, totalScore: total } as T;
  }

  const contestPubMatch = path.match(/^\/contests\/(\d+)\/publish-results$/);
  if (contestPubMatch && method === 'POST') {
    const u = requirePerm('contests', 'publish');
    const contestId = Number(contestPubMatch[1]);
    await updateDoc(doc(db, 'contests', String(contestId)), {
      resultsPublished: Boolean(body.published),
      lookupOpen: body.lookupOpen !== false,
      resultsScheduledAt: body.scheduledAt || null,
    });
    await syncContestLookupForContest(contestId);
    await syncPublicPortalSnapshot();
    await writeAudit(u, 'PUBLISH_CONTEST_RESULTS', 'contests', contestId, `Công bố kết quả hội thi (${body.published ? 'Mở' : 'Thu hồi'})`);
    return { ok: true } as T;
  }

  const contestDrawsMatch = path.match(/^\/contests\/(\d+)\/draws$/);
  if (contestDrawsMatch && method === 'POST') {
    const u = requirePerm('draw_tools', 'create');
    const contestId = Number(contestDrawsMatch[1]);
    const id = await allocateId();
    await setDoc(doc(db, 'contest_draws', String(id)), {
      id,
      contestId: contestId || null,
      drawType: String(body.drawType || 'Bốc thăm'),
      title: String(body.title || 'Kết quả bốc thăm'),
      data: body.data || {},
      createdBy: u.id,
      createdAt: nowIso(),
    });
    return { ok: true } as T;
  }

  // ==================== CONGRESS ====================
  if (path === '/congresses' && method === 'GET') {
    requirePerm('congress', 'view');
    const rows = await listCol<Record<string, unknown>>('congresses');
    return {
      congresses: rows
        .sort((a, b) => Number(b.isActive ? 1 : 0) - Number(a.isActive ? 1 : 0) || Number(b.id) - Number(a.id))
        .map((c) => ({
          ...c,
          school_year_id: c.schoolYearId,
          event_date: c.eventDate,
          banner_url: c.bannerUrl,
          program_text: c.programText,
          summary_report: c.summaryReport,
          direction_text: c.directionText,
          resolution_text: c.resolutionText,
          minutes_text: c.minutesText,
          election_results_json: c.electionResultsJson,
          is_active: c.isActive ? 1 : 0,
        })),
    } as T;
  }

  if (path === '/congresses' && method === 'POST') {
    const u = requirePerm('congress', 'create');
    const title = String(body.title || '').trim();
    const term = String(body.term || '').trim();
    const eventDate = String(body.eventDate || '');
    if (!title || !term || !eventDate) throw new RouterApiError('Tên Đại hội, nhiệm kỳ và ngày tổ chức là bắt buộc.', 400);
    const years = await listCol<Record<string, unknown>>('school_years');
    const syId = Number((years.find((y) => y.isCurrent) || years[0])?.id || 1);
    const id = await allocateId();
    await setDoc(doc(db, 'congresses', String(id)), {
      id,
      schoolYearId: syId,
      title,
      term,
      theme: String(body.theme || ''),
      eventDate,
      location: String(body.location || ''),
      bannerUrl: '/src/assets/images/congress_daihoi_hall_1796967644400.jpg',
      programText: String(body.programText || ''),
      summaryReport: '',
      directionText: '',
      resolutionText: '',
      minutesText: '',
      electionResultsJson: '[]',
      isActive: true,
    });
    await syncPublicPortalSnapshot();
    await writeAudit(u, 'CREATE_CONGRESS', 'congress', id, `Tạo Đại hội ${term}`);
    return { ok: true, id } as T;
  }

  const congIdMatch = path.match(/^\/congresses\/(\d+)$/);
  if (congIdMatch && method === 'PUT') {
    requirePerm('congress', 'edit');
    const id = Number(congIdMatch[1]);
    await updateDoc(doc(db, 'congresses', String(id)), {
      ...(body.programText !== undefined ? { programText: String(body.programText) } : {}),
      ...(body.summaryReport !== undefined ? { summaryReport: String(body.summaryReport) } : {}),
      ...(body.directionText !== undefined ? { directionText: String(body.directionText) } : {}),
      ...(body.resolutionText !== undefined ? { resolutionText: String(body.resolutionText) } : {}),
      ...(body.minutesText !== undefined ? { minutesText: String(body.minutesText) } : {}),
      ...(body.electionResults ? { electionResultsJson: JSON.stringify(body.electionResults) } : {}),
    });
    await syncPublicPortalSnapshot();
    return { ok: true } as T;
  }

  const congDetailMatch = path.match(/^\/congresses\/(\d+)\/detail$/);
  if (congDetailMatch && method === 'GET') {
    requirePerm('congress', 'view');
    const congressId = Number(congDetailMatch[1]);
    const congress = await getOne<Record<string, unknown>>('congresses', String(congressId));
    if (!congress) throw new RouterApiError('Đại hội không tồn tại.', 404);
    const [delegates, wishes] = await Promise.all([
      listCol<Record<string, unknown>>('congress_delegates', [where('congressId', '==', congressId)]),
      listCol<Record<string, unknown>>('congress_wishes', [where('congressId', '==', congressId)]),
    ]);
    return {
      congress: {
        ...congress,
        event_date: congress.eventDate,
        program_text: congress.programText,
        summary_report: congress.summaryReport,
        direction_text: congress.directionText,
        resolution_text: congress.resolutionText,
        minutes_text: congress.minutesText,
        election_results_json: congress.electionResultsJson,
      },
      delegates: delegates
        .sort((a, b) => Number(a.id) - Number(b.id))
        .map((d) => ({
          id: Number(d.id),
          congress_id: Number(d.congressId),
          delegate_code: String(d.delegateCode),
          full_name: String(d.fullName),
          unit_name: String(d.unitName || ''),
          category: String(d.category || ''),
          position: String(d.position || ''),
          qr_token: String(d.qrToken || ''),
        })),
      wishes: wishes
        .sort((a, b) => Number(b.id) - Number(a.id))
        .map((w) => ({
          id: Number(w.id),
          sender_name: String(w.senderName),
          sender_unit: String(w.senderUnit || ''),
          message: String(w.message),
          status: String(w.status),
          created_at: String(w.createdAt || ''),
        })),
    } as T;
  }

  const congDelAddMatch = path.match(/^\/congresses\/(\d+)\/delegates$/);
  if (congDelAddMatch && method === 'POST') {
    const u = requirePerm('congress', 'edit');
    const congressId = Number(congDelAddMatch[1]);
    const fullName = String(body.fullName || '').trim();
    if (!fullName) throw new RouterApiError('Họ tên đại biểu là bắt buộc.', 400);
    const existing = await listCol<Record<string, unknown>>('congress_delegates', [where('congressId', '==', congressId)]);
    const code = (String(body.delegateCode || '').trim() || `DB${String(existing.length + 1).padStart(3, '0')}`).toUpperCase();
    if (existing.some((d) => String(d.delegateCode).toUpperCase() === code)) {
      throw new RouterApiError(`Mã đại biểu ${code} đã tồn tại.`, 409);
    }
    const qrToken = generateQrToken('DH');
    const id = await allocateId();
    await setDoc(doc(db, 'congress_delegates', String(id)), {
      id,
      congressId,
      memberId: body.memberId ? Number(body.memberId) : null,
      teamId: body.teamId ? Number(body.teamId) : null,
      delegateCode: code,
      fullName,
      unitName: String(body.unitName || '').trim(),
      category: String(body.category || 'Đại biểu chính thức'),
      position: String(body.position || 'Đại biểu'),
      qrToken,
    });
    await writeAudit(u, 'ADD_DELEGATE', 'congress', congressId, `Thêm đại biểu ${fullName} (${code})`);
    return { ok: true, id, delegateCode: code, qrToken } as T;
  }

  const congDelBatchMatch = path.match(/^\/congresses\/(\d+)\/delegates\/batch$/);
  if (congDelBatchMatch && method === 'POST') {
    requirePerm('congress', 'edit');
    const congressId = Number(congDelBatchMatch[1]);
    const items = Array.isArray(body.items) ? (body.items as Array<Record<string, unknown>>) : [];
    if (items.length === 0) throw new RouterApiError('Danh sách nhập trống.', 400);
    const existing = await listCol<Record<string, unknown>>('congress_delegates', [where('congressId', '==', congressId)]);
    const codes = new Set(existing.map((d) => String(d.delegateCode).toUpperCase()));
    let count = existing.length;
    let added = 0;
    const batch = writeBatch(db);
    for (const item of items) {
      const fullName = String(item.fullName || '').trim();
      if (!fullName) continue;
      count++;
      const code = (String(item.delegateCode || '').trim() || `DB${String(count).padStart(3, '0')}`).toUpperCase();
      if (codes.has(code)) continue;
      codes.add(code);
      const id = await allocateId();
      batch.set(doc(db, 'congress_delegates', String(id)), {
        id,
        congressId,
        memberId: null,
        teamId: null,
        delegateCode: code,
        fullName,
        unitName: String(item.unitName || '').trim(),
        category: String(item.category || 'Đại biểu chính thức'),
        position: String(item.position || 'Đại biểu'),
        qrToken: generateQrToken('DH'),
      });
      added++;
    }
    if (added > 0) await batch.commit();
    return { ok: true, added } as T;
  }

  const congDelRegenMatch = path.match(/^\/congresses\/(\d+)\/delegates\/(\d+)\/regenerate-qr$/);
  if (congDelRegenMatch && method === 'POST') {
    const u = requirePerm('congress', 'edit');
    const congressId = Number(congDelRegenMatch[1]);
    const delId = Number(congDelRegenMatch[2]);
    const newToken = generateQrToken('DH');
    const attRows = await listCol<Record<string, unknown>>('qr_attendance', [
      where('entityType', '==', 'congress'),
      where('entityId', '==', congressId),
      where('targetId', '==', delId),
    ]);
    const batch = writeBatch(db);
    batch.update(doc(db, 'congress_delegates', String(delId)), { qrToken: newToken });
    for (const a of attRows) batch.update(doc(db, 'qr_attendance', a._docId), { qrToken: newToken });
    await batch.commit();
    await writeAudit(u, 'REGEN_QR', 'congress', delId, 'Tạo lại mã QR đại biểu');
    return { ok: true, qrToken: newToken } as T;
  }

  const congDelDeleteMatch = path.match(/^\/congresses\/(\d+)\/delegates\/(\d+)$/);
  if (congDelDeleteMatch && method === 'DELETE') {
    const u = requirePerm('congress', 'edit');
    const congressId = Number(congDelDeleteMatch[1]);
    const delId = Number(congDelDeleteMatch[2]);
    const del = await getOne<Record<string, unknown>>('congress_delegates', String(delId));
    if (!del) throw new RouterApiError('Đại biểu không tồn tại.', 404);
    const attRows = await listCol<Record<string, unknown>>('qr_attendance', [
      where('entityType', '==', 'congress'),
      where('entityId', '==', congressId),
      where('targetId', '==', delId),
    ]);
    const batch = writeBatch(db);
    for (const a of attRows) batch.delete(doc(db, 'qr_attendance', a._docId));
    batch.delete(doc(db, 'congress_delegates', String(delId)));
    await batch.commit();
    await writeAudit(u, 'DELETE_DELEGATE', 'congress', congressId, `Xóa đại biểu ${String(del.fullName)} (${String(del.delegateCode)})`);
    return { ok: true } as T;
  }

  const congDelBulkDelMatch = path.match(/^\/congresses\/(\d+)\/delegates\/bulk-delete$/);
  if (congDelBulkDelMatch && method === 'POST') {
    const u = requirePerm('congress', 'edit');
    const congressId = Number(congDelBulkDelMatch[1]);
    const ids = Array.isArray(body.ids) ? body.ids.map(Number) : [];
    if (ids.length === 0) throw new RouterApiError('Chưa chọn đại biểu để xóa.', 400);
    const attRows = await listCol<Record<string, unknown>>('qr_attendance', [
      where('entityType', '==', 'congress'),
      where('entityId', '==', congressId),
    ]);
    const idSet = new Set(ids);
    const batch = writeBatch(db);
    for (const a of attRows) {
      if (idSet.has(Number(a.targetId))) batch.delete(doc(db, 'qr_attendance', a._docId));
    }
    for (const id of ids) batch.delete(doc(db, 'congress_delegates', String(id)));
    await batch.commit();
    await writeAudit(u, 'BULK_DELETE_DELEGATES', 'congress', congressId, `Xóa ${ids.length} đại biểu`);
    return { ok: true, removed: ids.length } as T;
  }

  const congWishMatch = path.match(/^\/congresses\/(\d+)\/wishes\/(\d+)$/);
  if (congWishMatch && method === 'PUT') {
    requirePerm('congress', 'approve');
    await updateDoc(doc(db, 'congress_wishes', congWishMatch[2]), {
      ...(body.status ? { status: String(body.status) } : {}),
      ...(body.message !== undefined ? { message: String(body.message).trim() } : {}),
    });
    return { ok: true } as T;
  }
  if (congWishMatch && method === 'DELETE') {
    requirePerm('congress', 'delete');
    await deleteDoc(doc(db, 'congress_wishes', congWishMatch[2]));
    return { ok: true } as T;
  }

  // ==================== UNIFIED QR ATTENDANCE ENGINE ====================
  async function loadAttendanceTargets(entityType: string, entityId: number) {
    if (entityType === 'contest') {
      const cands = await listCol<Record<string, unknown>>('contest_candidates', [where('contestId', '==', entityId)]);
      return cands
        .filter((c) => c.approvalStatus === 'Đã duyệt')
        .sort((a, b) => Number(a.id) - Number(b.id))
        .map((c) => ({
          id: Number(c.id),
          fullName: String(c.fullName),
          unitName: String(c.unitName || ''),
          code: String(c.sbd),
          qrToken: String(c.qrToken || ''),
          category: 'Thí sinh',
        }));
    }
    if (entityType === 'congress') {
      const dels = await listCol<Record<string, unknown>>('congress_delegates', [where('congressId', '==', entityId)]);
      return dels
        .sort((a, b) => Number(a.id) - Number(b.id))
        .map((d) => ({
          id: Number(d.id),
          fullName: String(d.fullName),
          unitName: String(d.unitName || ''),
          code: String(d.delegateCode),
          qrToken: String(d.qrToken || ''),
          category: String(d.category || 'Đại biểu'),
        }));
    }
    if (entityType === 'event') {
      const parts = await listCol<Record<string, unknown>>('event_participants', [where('eventId', '==', entityId)]);
      return parts
        .filter((p) => p.status === 'Đã duyệt')
        .sort((a, b) => Number(a.id) - Number(b.id))
        .map((p) => ({
          id: Number(p.id),
          fullName: String(p.fullName),
          unitName: String(p.unitName || ''),
          code: `EV${p.id}`,
          qrToken: String(p.qrToken || ''),
          category: String(p.status),
        }));
    }
    const cms = await listCol<Record<string, unknown>>('club_members', [where('clubId', '==', entityId)]);
    return cms
      .sort((a, b) => Number(a.id) - Number(b.id))
      .map((cm) => ({
        id: Number(cm.id),
        fullName: String(cm.fullName),
        unitName: String(cm.unitName || ''),
        code: `CLB${cm.id}`,
        qrToken: String(cm.qrToken || ''),
        category: String(cm.role || 'Thành viên'),
      }));
  }

  const qrGetMatch = path.match(/^\/qr-attendance\/([^/]+)\/(\d+)$/);
  if (qrGetMatch && method === 'GET') {
    requireAuthUser();
    const entityType = qrGetMatch[1];
    const entityId = Number(qrGetMatch[2]);
    const sessionLabel = queryParams.get('session') || 'Phiên chính';
    const targets = await loadAttendanceTargets(entityType, entityId);
    const targetIds = new Set(targets.map((t) => t.id));
    const rawRecords = await listCol<Record<string, unknown>>('qr_attendance', [
      where('entityType', '==', entityType),
      where('entityId', '==', entityId),
      where('sessionLabel', '==', sessionLabel),
    ]);
    const validRecords = rawRecords.filter((r) => targetIds.has(Number(r.targetId)));
    const recMap = new Map(validRecords.map((r) => [Number(r.targetId), r]));

    let present = 0;
    let late = 0;
    const byUnit: Record<string, { total: number; present: number }> = {};
    const roster = targets.map((t) => {
      const rec = recMap.get(t.id);
      const unit = t.unitName || 'Khác';
      if (!byUnit[unit]) byUnit[unit] = { total: 0, present: 0 };
      byUnit[unit].total++;
      if (rec) {
        if (rec.status === 'Có mặt') {
          present++;
          byUnit[unit].present++;
        } else if (rec.status === 'Đi trễ') {
          late++;
          byUnit[unit].present++;
        }
      }
      return {
        ...t,
        attendanceId: rec ? Number(rec.id) : null,
        attendanceStatus: rec ? String(rec.status) : 'Chưa điểm danh',
        method: rec ? String(rec.method) : null,
        checkedAt: rec ? String(rec.checkedAt) : null,
      };
    });

    return {
      sessionLabel,
      stats: { total: targets.length, present, late, absent: Math.max(0, targets.length - present - late), byUnit },
      roster,
    } as T;
  }

  const qrScanMatch = path.match(/^\/qr-attendance\/([^/]+)\/(\d+)\/scan$/);
  if (qrScanMatch && method === 'POST') {
    const u = requireAuthUser();
    const entityType = qrScanMatch[1];
    const entityId = Number(qrScanMatch[2]);
    const session = String(body.sessionLabel || 'Phiên chính');
    const targets = await loadAttendanceTargets(entityType, entityId);
    const matched = body.targetId
      ? targets.find((t) => t.id === Number(body.targetId))
      : targets.find((t) => t.qrToken.toUpperCase() === String(body.qrToken || '').trim().toUpperCase());

    if (!matched) throw new RouterApiError('Mã QR không hợp lệ hoặc thành viên đã bị xóa khỏi danh sách.', 404);

    const docId = cleanId(`${entityType}_${entityId}_${session}_${matched.id}`);
    const existing = await getOne<Record<string, unknown>>('qr_attendance', docId);
    if (existing && !body.targetId) {
      throw new RouterApiError(`Đã điểm danh trước đó lúc ${String(existing.checkedAt)} (${matched.fullName} - ${matched.code}).`, 409);
    }

    const attStatus = body.status === 'Đi trễ' ? 'Đi trễ' : body.status === 'Vắng mặt' ? 'Vắng mặt' : 'Có mặt';
    const attMethod = body.method === 'Thủ công' ? 'Thủ công' : 'QR';
    const checkedAt = nowIso();
    await setDoc(doc(db, 'qr_attendance', docId), {
      id: existing?.id || (await allocateId()),
      entityType,
      entityId,
      sessionLabel: session,
      targetId: matched.id,
      qrToken: matched.qrToken,
      status: attStatus,
      method: attMethod,
      checkedBy: u.id,
      checkedAt,
    });
    return { ok: true, target: matched, status: attStatus, checkedAt } as T;
  }

  const qrDelMatch = path.match(/^\/qr-attendance\/([^/]+)\/(\d+)\/(\d+)$/);
  if (qrDelMatch && method === 'DELETE') {
    const u = requireAuthUser();
    const entityType = qrDelMatch[1];
    const entityId = Number(qrDelMatch[2]);
    const targetId = Number(qrDelMatch[3]);
    const sessionLabel = queryParams.get('session') || 'Phiên chính';
    const rows = await listCol<Record<string, unknown>>('qr_attendance', [
      where('entityType', '==', entityType),
      where('entityId', '==', entityId),
      where('sessionLabel', '==', sessionLabel),
      where('targetId', '==', targetId),
    ]);
    for (const r of rows) await deleteDoc(doc(db, 'qr_attendance', r._docId));
    await writeAudit(u, 'CANCEL_ATTENDANCE', entityType, targetId, 'Hủy điểm danh');
    return { ok: true } as T;
  }

  // ==================== EVENTS, CLUBS, DUTY, TASKS ====================
  if (path === '/events' && method === 'GET') {
    requirePerm('events', 'view');
    const [events, participants] = await Promise.all([
      listCol<Record<string, unknown>>('events'),
      listCol<Record<string, unknown>>('event_participants'),
    ]);
    return {
      events: events.sort((a, b) => String(a.startAt).localeCompare(String(b.startAt))).map((e) => ({
        ...e,
        event_type: e.eventType,
        start_at: e.startAt,
        end_at: e.endAt,
        max_participants: e.maxParticipants,
        is_public: e.isPublic !== false ? 1 : 0,
      })),
      participants: participants.sort((a, b) => Number(b.id) - Number(a.id)).map((p) => ({
        ...p,
        event_id: p.eventId,
        full_name: p.fullName,
        unit_name: p.unitName,
        qr_token: p.qrToken,
      })),
    } as T;
  }

  if (path === '/events' && method === 'POST') {
    requirePerm('events', 'create');
    const title = String(body.title || '').trim();
    if (!title || !body.startAt) throw new RouterApiError('Tên sự kiện và thời gian là bắt buộc.', 400);
    const years = await listCol<Record<string, unknown>>('school_years');
    const syId = Number((years.find((y) => y.isCurrent) || years[0])?.id || 1);
    const id = await allocateId();
    await setDoc(doc(db, 'events', String(id)), {
      id,
      schoolYearId: syId,
      title,
      eventType: String(body.eventType || 'Sinh hoạt Đội'),
      description: String(body.description || ''),
      startAt: String(body.startAt),
      endAt: String(body.endAt || body.startAt),
      location: String(body.location || ''),
      organizer: String(body.organizer || 'Liên đội'),
      status: 'Sắp diễn ra',
      maxParticipants: Number(body.maxParticipants) || 0,
      isPublic: body.isPublic !== false,
    });
    await syncPublicPortalSnapshot();
    return { ok: true, id } as T;
  }

  const evPartPostMatch = path.match(/^\/events\/(\d+)\/participants$/);
  if (evPartPostMatch && method === 'POST') {
    requirePerm('events', 'edit');
    const eventId = Number(evPartPostMatch[1]);
    const fullName = String(body.fullName || '').trim();
    if (!fullName) throw new RouterApiError('Tên người tham gia là bắt buộc.', 400);
    const id = await allocateId();
    await setDoc(doc(db, 'event_participants', String(id)), {
      id,
      eventId,
      fullName,
      unitName: String(body.unitName || '').trim(),
      qrToken: generateQrToken('EV'),
      status: 'Đã duyệt',
      createdAt: nowIso(),
    });
    return { ok: true } as T;
  }

  const evPartPutMatch = path.match(/^\/events\/(\d+)\/participants\/(\d+)$/);
  if (evPartPutMatch && method === 'PUT') {
    requirePerm('events', 'approve');
    await updateDoc(doc(db, 'event_participants', evPartPutMatch[2]), { status: String(body.status || 'Đã duyệt') });
    return { ok: true } as T;
  }

  if (path === '/clubs' && method === 'GET') {
    requirePerm('clubs', 'view');
    const [clubs, members] = await Promise.all([
      listCol<Record<string, unknown>>('clubs'),
      listCol<Record<string, unknown>>('club_members'),
    ]);
    return {
      clubs: clubs.sort((a, b) => Number(a.id) - Number(b.id)).map((c) => ({
        ...c,
        schedule_text: c.scheduleText,
        lead_name: c.leadName,
        is_active: c.isActive !== false ? 1 : 0,
      })),
      members: members.sort((a, b) => Number(a.id) - Number(b.id)).map((m) => ({
        ...m,
        club_id: m.clubId,
        full_name: m.fullName,
        unit_name: m.unitName,
        qr_token: m.qrToken,
      })),
    } as T;
  }

  if (path === '/clubs' && method === 'POST') {
    requirePerm('clubs', 'create');
    const name = String(body.name || '').trim();
    if (!name) throw new RouterApiError('Tên câu lạc bộ là bắt buộc.', 400);
    const id = await allocateId();
    await setDoc(doc(db, 'clubs', String(id)), {
      id,
      name,
      description: String(body.description || ''),
      scheduleText: String(body.scheduleText || ''),
      leadName: String(body.leadName || ''),
      isActive: true,
    });
    await syncPublicPortalSnapshot();
    return { ok: true } as T;
  }

  const clubMemMatch = path.match(/^\/clubs\/(\d+)\/members$/);
  if (clubMemMatch && method === 'POST') {
    requirePerm('clubs', 'edit');
    const clubId = Number(clubMemMatch[1]);
    const fullName = String(body.fullName || '').trim();
    if (!fullName) throw new RouterApiError('Họ tên thành viên là bắt buộc.', 400);
    const id = await allocateId();
    await setDoc(doc(db, 'club_members', String(id)), {
      id,
      clubId,
      fullName,
      unitName: String(body.unitName || ''),
      role: String(body.role || 'Thành viên'),
      qrToken: generateQrToken('CLB'),
    });
    return { ok: true } as T;
  }

  if (path === '/duty-tasks' && method === 'GET') {
    requirePerm('duty_tasks', 'view');
    const [duties, tasks] = await Promise.all([
      listCol<Record<string, unknown>>('duty_schedules'),
      listCol<Record<string, unknown>>('tasks'),
    ]);
    return {
      duties: duties.sort((a, b) => String(b.dutyDate).localeCompare(String(a.dutyDate))).map((d) => ({
        ...d,
        duty_date: d.dutyDate,
        duty_type: d.dutyType,
        target_teams: d.targetTeams,
        assigned_to: d.assignedTo,
      })),
      tasks: tasks.sort((a, b) => Number(b.id) - Number(a.id)).map((t) => ({
        ...t,
        assigned_role_code: t.assignedRoleCode,
        due_date: t.dueDate,
        evidence_note: t.evidenceNote,
      })),
    } as T;
  }

  if (path === '/duty-schedules' && method === 'POST') {
    requirePerm('duty_tasks', 'create');
    const assignedTo = String(body.assignedTo || '').trim();
    if (!body.dutyDate || !assignedTo) throw new RouterApiError('Ngày trực và người phụ trách là bắt buộc.', 400);
    const years = await listCol<Record<string, unknown>>('school_years');
    const syId = Number((years.find((y) => y.isCurrent) || years[0])?.id || 1);
    const id = await allocateId();
    await setDoc(doc(db, 'duty_schedules', String(id)), {
      id,
      schoolYearId: syId,
      dutyDate: String(body.dutyDate),
      dutyType: String(body.dutyType || 'Trực Sao đỏ'),
      area: String(body.area || ''),
      targetTeams: String(body.targetTeams || ''),
      assignedTo,
      note: String(body.note || ''),
    });
    return { ok: true } as T;
  }

  if (path === '/tasks' && method === 'POST') {
    const u = requirePerm('duty_tasks', 'create');
    const title = String(body.title || '').trim();
    if (!title || !body.dueDate) throw new RouterApiError('Tên nhiệm vụ và thời hạn là bắt buộc.', 400);
    const id = await allocateId();
    await setDoc(doc(db, 'tasks', String(id)), {
      id,
      title,
      description: String(body.description || ''),
      assignedRoleCode: String(body.assignedRoleCode || 'bch_liendoi'),
      dueDate: String(body.dueDate),
      status: 'Chưa hoàn thành',
      evidenceNote: '',
      createdBy: u.id,
    });
    return { ok: true } as T;
  }

  const taskPutMatch = path.match(/^\/tasks\/(\d+)$/);
  if (taskPutMatch && method === 'PUT') {
    requirePerm('duty_tasks', 'edit');
    await updateDoc(doc(db, 'tasks', taskPutMatch[1]), {
      ...(body.status ? { status: String(body.status) } : {}),
      ...(body.evidenceNote !== undefined ? { evidenceNote: String(body.evidenceNote) } : {}),
    });
    return { ok: true } as T;
  }

  // ==================== FORMS & TESTS ====================
  if (path === '/forms' && method === 'GET') {
    requirePerm('forms', 'view');
    const [forms, responses] = await Promise.all([
      listCol<Record<string, unknown>>('forms'),
      listCol<Record<string, unknown>>('form_responses'),
    ]);
    return {
      forms: forms.sort((a, b) => Number(b.id) - Number(a.id)).map((f) => ({
        ...f,
        form_type: f.formType,
        share_code: f.shareCode,
        is_anonymous: f.isAnonymous ? 1 : 0,
        is_active: f.isActive !== false ? 1 : 0,
        target_scope: f.targetScope,
        fields: Array.isArray(f.fields) ? f.fields : [],
      })),
      responses: responses.sort((a, b) => Number(b.id) - Number(a.id)).map((r) => ({
        ...r,
        form_id: r.formId,
        respondent_name: r.respondentName,
        respondent_unit: r.respondentUnit,
        approval_status: r.approvalStatus,
        created_at: r.createdAt,
        answers: r.answers || {},
      })),
    } as T;
  }

  if (path === '/forms' && method === 'POST') {
    requirePerm('forms', 'create');
    const title = String(body.title || '').trim();
    if (!title) throw new RouterApiError('Tiêu đề biểu mẫu là bắt buộc.', 400);
    const id = await allocateId();
    const shareCode = `BM-${randomHex(3)}`;
    await setDoc(doc(db, 'forms', String(id)), {
      id,
      title,
      formType: String(body.formType || 'Khảo sát'),
      description: String(body.description || ''),
      fields: Array.isArray(body.fields) ? body.fields : [],
      isAnonymous: Boolean(body.isAnonymous),
      targetScope: String(body.targetScope || 'Tất cả'),
      shareCode,
      isActive: true,
    });
    await syncPublicPortalSnapshot();
    return { ok: true, shareCode } as T;
  }

  const formRespPutMatch = path.match(/^\/form-responses\/(\d+)$/);
  if (formRespPutMatch && method === 'PUT') {
    requirePerm('forms', 'approve');
    await updateDoc(doc(db, 'form_responses', formRespPutMatch[1]), {
      approvalStatus: String(body.approvalStatus || 'Đã duyệt'),
    });
    return { ok: true } as T;
  }

  const formDelMatch = path.match(/^\/forms\/(\d+)$/);
  if (formDelMatch && method === 'DELETE') {
    requirePerm('forms', 'delete');
    await deleteDoc(doc(db, 'forms', formDelMatch[1]));
    await syncPublicPortalSnapshot();
    return { ok: true } as T;
  }

  if (path === '/tests' && method === 'GET') {
    requirePerm('tests', 'view');
    const [tests, attempts] = await Promise.all([
      listCol<Record<string, unknown>>('online_tests'),
      listCol<Record<string, unknown>>('test_attempts', [], 200),
    ]);
    return {
      tests: tests.sort((a, b) => Number(b.id) - Number(a.id)).map((t) => ({
        ...t,
        test_code: t.testCode,
        duration_minutes: t.durationMinutes,
        max_attempts: t.maxAttempts,
        is_published: t.isPublished !== false ? 1 : 0,
        questions: Array.isArray(t.questions) ? t.questions : [],
      })),
      attempts: attempts.sort((a, b) => Number(b.id) - Number(a.id)).map((a) => ({
        ...a,
        test_id: a.testId,
        student_code: a.studentCode,
        student_name: a.studentName,
        unit_name: a.unitName,
        auto_score: a.autoScore,
        manual_score: a.manualScore,
        total_score: a.totalScore,
        max_score: a.maxScore,
        created_at: a.createdAt,
      })),
    } as T;
  }

  if (path === '/tests' && method === 'POST') {
    requirePerm('tests', 'create');
    const title = String(body.title || '').trim();
    if (!title) throw new RouterApiError('Tên bài kiểm tra là bắt buộc.', 400);
    const id = await allocateId();
    const testCode = `KT-${randomHex(3)}`;
    const rawQuestions = (Array.isArray(body.questions) ? body.questions : []) as Array<{
      id: string;
      type: string;
      prompt: string;
      options?: string[];
      answer?: string;
      points: number;
    }>;
    const hashedQuestions = await Promise.all(
      rawQuestions.map(async (q) => ({
        id: q.id,
        type: q.type,
        prompt: q.prompt,
        options: q.options || [],
        points: q.points,
        answerHash: q.answer ? await hashAnswerAsync(testCode, q.id, q.answer) : '',
      })),
    );
    const batch = writeBatch(db);
    batch.set(doc(db, 'online_tests', String(id)), {
      id,
      title,
      topic: String(body.topic || 'Kiến thức Đội'),
      badgeId: body.badgeId ? Number(body.badgeId) : null,
      testCode,
      durationMinutes: Number(body.durationMinutes) || 15,
      maxAttempts: Number(body.maxAttempts) || 2,
      shuffleQuestions: true,
      isPublished: true,
      questions: rawQuestions,
    });
    batch.set(doc(db, 'public_tests', testCode), {
      id,
      title,
      topic: String(body.topic || 'Kiến thức Đội'),
      badgeId: body.badgeId ? Number(body.badgeId) : null,
      testCode,
      durationMinutes: Number(body.durationMinutes) || 15,
      maxAttempts: Number(body.maxAttempts) || 2,
      shuffleQuestions: true,
      isPublished: true,
      questions: hashedQuestions,
    });
    await batch.commit();
    await syncPublicPortalSnapshot();
    return { ok: true, testCode } as T;
  }

  const testGradeMatch = path.match(/^\/test-attempts\/(\d+)\/grade$/);
  if (testGradeMatch && method === 'PUT') {
    requirePerm('tests', 'score');
    const id = testGradeMatch[1];
    const row = await getOne<Record<string, unknown>>('test_attempts', id);
    if (!row) throw new RouterApiError('Không tìm thấy bài làm.', 404);
    const mScore = Number(body.manualScore) || 0;
    await updateDoc(doc(db, 'test_attempts', id), {
      manualScore: mScore,
      totalScore: Number(row.autoScore || 0) + mScore,
      status: 'Đã chấm',
    });
    return { ok: true } as T;
  }

  // ==================== CMS, DOCUMENTS, MEDIA, NOTIFICATIONS ====================
  if (path === '/posts' && method === 'GET') {
    requirePerm('cms_publish', 'view');
    const rows = await listCol<Record<string, unknown>>('posts');
    return {
      posts: rows.sort((a, b) => Number(b.id) - Number(a.id)).map((p) => ({
        id: Number(p.id),
        post_type: String(p.postType),
        category: String(p.category || ''),
        title: String(p.title),
        summary: String(p.summary || ''),
        content: String(p.content || ''),
        cover_url: String(p.coverUrl || ''),
        is_pinned: p.isPinned ? 1 : 0,
        status: String(p.status),
        views: Number(p.views || 0),
        published_at: String(p.publishedAt || ''),
        author_name: String(p.authorName || ''),
      })),
    } as T;
  }

  if (path === '/posts' && method === 'POST') {
    const u = requirePerm('cms_publish', 'create');
    const title = String(body.title || '').trim();
    const content = String(body.content || '').trim();
    if (!title || !content) throw new RouterApiError('Tiêu đề và nội dung là bắt buộc.', 400);
    const id = await allocateId();
    const st = String(body.status || 'Đã công bố');
    await setDoc(doc(db, 'posts', String(id)), {
      id,
      postType: body.postType === 'Thông báo' ? 'Thông báo' : 'Tin tức',
      category: String(body.category || 'Hoạt động Liên đội'),
      title,
      summary: String(body.summary || '').trim(),
      content,
      coverUrl: String(body.coverUrl || '').trim(),
      attachmentUrl: String(body.attachmentUrl || '').trim(),
      isPinned: Boolean(body.isPinned),
      status: st,
      scheduledAt: body.scheduledAt || null,
      publishedAt: st === 'Đã công bố' ? nowIso() : null,
      views: 0,
      authorName: u.fullName || u.username,
    });
    await syncPublicPortalSnapshot();
    await writeAudit(u, 'CREATE_POST', 'cms_publish', id, `Tạo bài ${title}`);
    return { ok: true, id } as T;
  }

  const postIdMatch = path.match(/^\/posts\/(\d+)$/);
  if (postIdMatch && method === 'PUT') {
    const u = requirePerm('cms_publish', 'edit');
    const id = Number(postIdMatch[1]);
    await updateDoc(doc(db, 'posts', String(id)), {
      ...(body.postType ? { postType: String(body.postType) } : {}),
      ...(body.category ? { category: String(body.category) } : {}),
      ...(body.title ? { title: String(body.title).trim() } : {}),
      ...(body.summary !== undefined ? { summary: String(body.summary).trim() } : {}),
      ...(body.content ? { content: String(body.content).trim() } : {}),
      ...(body.coverUrl !== undefined ? { coverUrl: String(body.coverUrl).trim() } : {}),
      ...(body.isPinned !== undefined ? { isPinned: Boolean(body.isPinned) } : {}),
      ...(body.status ? { status: String(body.status) } : {}),
      ...(body.status === 'Đã công bố' ? { publishedAt: nowIso() } : {}),
    });
    await syncPublicPortalSnapshot();
    await writeAudit(u, 'UPDATE_POST', 'cms_publish', id, `Cập nhật bài viết (${String(body.status || 'edit')})`);
    return { ok: true } as T;
  }

  if (postIdMatch && method === 'DELETE') {
    const u = requirePerm('cms_publish', 'delete');
    await deleteDoc(doc(db, 'posts', postIdMatch[1]));
    await syncPublicPortalSnapshot();
    await writeAudit(u, 'DELETE_POST', 'cms_publish', postIdMatch[1], 'Xóa bài viết');
    return { ok: true } as T;
  }

  if (path === '/documents' && method === 'GET') {
    requirePerm('documents', 'view');
    const docs = await listCol<Record<string, unknown>>('documents');
    return {
      documents: docs.sort((a, b) => Number(b.id) - Number(a.id)).map((d) => ({
        ...d,
        doc_type: d.docType,
        file_url: d.fileUrl,
        created_at: d.createdAt,
      })),
    } as T;
  }

  if (path === '/documents' && method === 'POST') {
    const u = requirePerm('documents', 'create');
    const title = String(body.title || '').trim();
    if (!title) throw new RouterApiError('Tên tài liệu là bắt buộc.', 400);
    const id = await allocateId();
    await setDoc(doc(db, 'documents', String(id)), {
      id,
      folder: String(body.folder || 'Văn bản Liên đội'),
      title,
      docType: String(body.docType || 'PDF'),
      fileUrl: String(body.fileUrl || '/api/documents/sample/van-ban-doi'),
      description: String(body.description || ''),
      visibility: body.visibility === 'Nội bộ' ? 'Nội bộ' : 'Công khai',
      createdAt: nowIso(),
    });
    await syncPublicPortalSnapshot();
    await writeAudit(u, 'CREATE_DOCUMENT', 'documents', id, `Thêm tài liệu ${title}`);
    return { ok: true } as T;
  }

  const docDelMatch = path.match(/^\/documents\/(\d+)$/);
  if (docDelMatch && method === 'DELETE') {
    requirePerm('documents', 'delete');
    await deleteDoc(doc(db, 'documents', docDelMatch[1]));
    await syncPublicPortalSnapshot();
    return { ok: true } as T;
  }

  if (path === '/media' && method === 'POST') {
    requirePerm('cms_publish', 'create');
    const title = String(body.title || '').trim();
    const url = String(body.url || '').trim();
    if (!title || !url) throw new RouterApiError('Tiêu đề và đường dẫn hình ảnh/video là bắt buộc.', 400);
    const id = await allocateId();
    await setDoc(doc(db, 'media_items', String(id)), {
      id,
      albumName: String(body.albumName || 'Hoạt động tiêu biểu'),
      mediaType: body.mediaType === 'video' ? 'video' : 'image',
      title,
      url,
      isPublic: true,
      createdAt: nowIso(),
    });
    await syncPublicPortalSnapshot();
    return { ok: true } as T;
  }

  if (path === '/notifications' && method === 'GET') {
    const u = requireAuthUser();
    const [notifs, reads] = await Promise.all([
      listCol<Record<string, unknown>>('notifications', [], 60),
      listCol<Record<string, unknown>>('notification_reads', [where('userEmail', '==', u.email.toLowerCase())]),
    ]);
    const readIds = new Set(reads.map((r) => Number(r.notificationId)));
    const filtered = notifs
      .filter((n) => {
        if (isAdminUser(u)) return true;
        if (n.targetScope === 'all') return true;
        if (n.targetScope === 'role') return n.targetValue === u.primaryRoleCode || u.extraRoleCodes.includes(String(n.targetValue));
        if (n.targetScope === 'team') return String(u.assignedTeamId ?? '') === String(n.targetValue);
        if (n.targetScope === 'user') return String(u.id) === String(n.targetValue);
        return false;
      })
      .sort((a, b) => Number(b.id) - Number(a.id))
      .map((n) => ({
        id: Number(n.id),
        title: String(n.title),
        body: String(n.body),
        target_scope: String(n.targetScope || 'all'),
        is_important: n.isImportant ? 1 : 0,
        created_at: String(n.createdAt || ''),
        isRead: readIds.has(Number(n.id)),
      }));
    return { notifications: filtered } as T;
  }

  if (path === '/notifications' && method === 'POST') {
    const u = requirePerm('notifications', 'create');
    const title = String(body.title || '').trim();
    const msgBody = String(body.body || '').trim();
    if (!title || !msgBody) throw new RouterApiError('Vui lòng nhập tiêu đề và nội dung thông báo.', 400);
    const id = await allocateId();
    await setDoc(doc(db, 'notifications', String(id)), {
      id,
      title,
      body: msgBody,
      targetScope: String(body.targetScope || 'all'),
      targetValue: String(body.targetValue || ''),
      isImportant: Boolean(body.isImportant),
      createdBy: u.id,
      createdAt: nowIso(),
    });
    return { ok: true } as T;
  }

  const notifReadMatch = path.match(/^\/notifications\/(\d+)\/read$/);
  if (notifReadMatch && method === 'POST') {
    const u = requireAuthUser();
    const nid = Number(notifReadMatch[1]);
    const docId = cleanId(`${nid}_${u.email.toLowerCase()}`);
    await setDoc(doc(db, 'notification_reads', docId), {
      notificationId: nid,
      userId: u.id,
      userEmail: u.email.toLowerCase(),
      readAt: nowIso(),
    });
    return { ok: true } as T;
  }

  // ==================== PLANS, CERTIFICATES, EQUIPMENT, FINANCE, SUGGESTIONS, SETTINGS, LOGS ====================
  if (path === '/plans' && method === 'GET') {
    requirePerm('plans_reports', 'view');
    const rows = await listCol<Record<string, unknown>>('plans_reports');
    return {
      plans: rows.sort((a, b) => Number(b.id) - Number(a.id)).map((p) => ({
        ...p,
        plan_type: p.planType,
        target_value: p.targetValue,
        progress_pct: p.progressPct,
        due_date: p.dueDate,
      })),
    } as T;
  }

  if (path === '/plans' && method === 'POST') {
    requirePerm('plans_reports', 'create');
    const title = String(body.title || '').trim();
    if (!title) throw new RouterApiError('Tiêu đề kế hoạch là bắt buộc.', 400);
    const years = await listCol<Record<string, unknown>>('school_years');
    const syId = Number((years.find((y) => y.isCurrent) || years[0])?.id || 1);
    const id = await allocateId();
    await setDoc(doc(db, 'plans_reports', String(id)), {
      id,
      schoolYearId: syId,
      planType: String(body.planType || 'Kế hoạch tháng'),
      title,
      targetValue: String(body.targetValue || ''),
      progressPct: Number(body.progressPct) || 0,
      dueDate: String(body.dueDate || ''),
      status: String(body.status || 'Đang thực hiện'),
      notes: String(body.notes || ''),
    });
    return { ok: true } as T;
  }

  const planPutMatch = path.match(/^\/plans\/(\d+)$/);
  if (planPutMatch && method === 'PUT') {
    requirePerm('plans_reports', 'edit');
    await updateDoc(doc(db, 'plans_reports', planPutMatch[1]), {
      ...(body.progressPct !== undefined ? { progressPct: Number(body.progressPct) } : {}),
      ...(body.status ? { status: String(body.status) } : {}),
    });
    return { ok: true } as T;
  }

  if (path === '/certificates' && method === 'GET') {
    requirePerm('achievements', 'view');
    const rows = await listCol<Record<string, unknown>>('certificates');
    return {
      certificates: rows.sort((a, b) => Number(b.id) - Number(a.id)).map((c) => ({
        ...c,
        cert_type: c.certType,
        recipient_name: c.recipientName,
        recipient_unit: c.recipientUnit,
        achievement_title: c.achievementTitle,
        issued_date: c.issuedDate,
        verify_code: c.verifyCode,
        is_revoked: c.isRevoked ? 1 : 0,
      })),
    } as T;
  }

  if (path === '/certificates' && method === 'POST') {
    const u = requirePerm('achievements', 'create');
    const recipientName = String(body.recipientName || '').trim();
    const achievementTitle = String(body.achievementTitle || '').trim();
    if (!recipientName || !achievementTitle) throw new RouterApiError('Tên người nhận và nội dung khen thưởng là bắt buộc.', 400);
    const years = await listCol<Record<string, unknown>>('school_years');
    const syId = Number((years.find((y) => y.isCurrent) || years[0])?.id || 1);
    const id = await allocateId();
    const verifyCode = `CN-${randomHex(3)}`;
    await setDoc(doc(db, 'certificates', verifyCode), {
      id,
      schoolYearId: syId,
      certType: String(body.certType || 'Giấy chứng nhận'),
      recipientName,
      recipientUnit: String(body.recipientUnit || ''),
      memberId: body.memberId ? Number(body.memberId) : null,
      achievementTitle,
      issuedDate: String(body.issuedDate || nowIso().slice(0, 10)),
      verifyCode,
      isRevoked: false,
    });
    await syncPublicPortalSnapshot();
    await writeAudit(u, 'ISSUE_CERT', 'achievements', verifyCode, `Cấp giấy chứng nhận cho ${recipientName}`);
    return { ok: true, verifyCode } as T;
  }

  const certRevokeMatch = path.match(/^\/certificates\/(\d+)\/revoke$/);
  if (certRevokeMatch && method === 'POST') {
    const u = requirePerm('achievements', 'edit');
    const id = Number(certRevokeMatch[1]);
    const certs = await listCol<Record<string, unknown>>('certificates');
    const target = certs.find((c) => Number(c.id) === id);
    if (target) {
      await updateDoc(doc(db, 'certificates', target._docId), { isRevoked: true });
      await syncPublicPortalSnapshot();
      await writeAudit(u, 'REVOKE_CERT', 'achievements', id, 'Thu hồi giấy chứng nhận');
    }
    return { ok: true } as T;
  }

  if (path === '/equipment' && method === 'GET') {
    requirePerm('equipment', 'view');
    const rows = await listCol<Record<string, unknown>>('equipment');
    return {
      equipment: rows.sort((a, b) => Number(b.id) - Number(a.id)).map((eq) => ({
        ...eq,
        condition_status: eq.conditionStatus,
        borrow_status: eq.borrowStatus,
        borrowed_by: eq.borrowedBy,
      })),
    } as T;
  }

  if (path === '/equipment' && method === 'POST') {
    requirePerm('equipment', 'create');
    const name = String(body.name || '').trim();
    if (!name) throw new RouterApiError('Tên thiết bị là bắt buộc.', 400);
    const id = await allocateId();
    await setDoc(doc(db, 'equipment', String(id)), {
      id,
      name,
      category: String(body.category || 'Dụng cụ Đội'),
      quantity: Number(body.quantity) || 1,
      conditionStatus: String(body.conditionStatus || 'Tốt'),
      borrowStatus: 'Sẵn sàng',
      borrowedBy: '',
      custodian: String(body.custodian || ''),
      updatedAt: nowIso(),
    });
    return { ok: true } as T;
  }

  const eqPutMatch = path.match(/^\/equipment\/(\d+)$/);
  if (eqPutMatch && method === 'PUT') {
    requirePerm('equipment', 'edit');
    await updateDoc(doc(db, 'equipment', eqPutMatch[1]), {
      ...(body.borrowStatus ? { borrowStatus: String(body.borrowStatus) } : {}),
      ...(body.borrowedBy !== undefined ? { borrowedBy: String(body.borrowedBy) } : {}),
      ...(body.conditionStatus ? { conditionStatus: String(body.conditionStatus) } : {}),
      updatedAt: nowIso(),
    });
    return { ok: true } as T;
  }

  if (path === '/finance' && method === 'GET') {
    requirePerm('finance', 'view');
    const rows = await listCol<Record<string, unknown>>('finance_entries');
    let totalIn = 0;
    let totalOut = 0;
    for (const e of rows) {
      if (e.status === 'Đã duyệt') {
        if (e.entryType === 'Thu') totalIn += Number(e.amount || 0);
        else totalOut += Number(e.amount || 0);
      }
    }
    return {
      entries: rows.sort((a, b) => String(b.entryDate).localeCompare(String(a.entryDate))).map((e) => ({
        ...e,
        entry_type: e.entryType,
        entry_date: e.entryDate,
        activity_name: e.activityName,
        voucher_ref: e.voucherRef,
      })),
      summary: { totalIn, totalOut, balance: totalIn - totalOut },
    } as T;
  }

  if (path === '/finance' && method === 'POST') {
    const u = requirePerm('finance', 'create');
    const title = String(body.title || '').trim();
    if (!title || !body.amount) throw new RouterApiError('Nội dung và số tiền là bắt buộc.', 400);
    const years = await listCol<Record<string, unknown>>('school_years');
    const syId = Number((years.find((y) => y.isCurrent) || years[0])?.id || 1);
    const id = await allocateId();
    await setDoc(doc(db, 'finance_entries', String(id)), {
      id,
      schoolYearId: syId,
      entryType: body.entryType === 'Chi' ? 'Chi' : 'Thu',
      category: String(body.category || 'Hoạt động Đội'),
      title,
      amount: Math.max(0, Math.round(Number(body.amount))),
      entryDate: String(body.entryDate || nowIso().slice(0, 10)),
      activityName: String(body.activityName || ''),
      voucherRef: String(body.voucherRef || ''),
      status: 'Đã duyệt',
      createdBy: u.id,
    });
    return { ok: true } as T;
  }

  if (path === '/suggestions' && method === 'GET') {
    requirePerm('suggestions', 'view');
    const rows = await listCol<Record<string, unknown>>('suggestions');
    return {
      suggestions: rows.sort((a, b) => Number(b.id) - Number(a.id)).map((s) => ({
        ...s,
        sender_name: s.senderName,
        sender_unit: s.senderUnit,
        is_anonymous: s.isAnonymous ? 1 : 0,
        assigned_to: s.assignedTo,
        reply_text: s.replyText,
        created_at: s.createdAt,
      })),
    } as T;
  }

  const sugPutMatch = path.match(/^\/suggestions\/(\d+)$/);
  if (sugPutMatch && method === 'PUT') {
    requirePerm('suggestions', 'edit');
    await updateDoc(doc(db, 'suggestions', sugPutMatch[1]), {
      ...(body.replyText !== undefined ? { replyText: String(body.replyText) } : {}),
      ...(body.status ? { status: String(body.status) } : {}),
      ...(body.assignedTo ? { assignedTo: String(body.assignedTo) } : {}),
    });
    return { ok: true } as T;
  }

  if (path === '/settings' && method === 'GET') {
    requirePerm('system_config', 'view');
    const rows = await listCol<{ key: string; value: string }>('system_settings');
    const settings: Record<string, string> = { ...DEFAULT_SETTINGS };
    for (const r of rows) settings[r.key] = String(r.value);
    return { settings } as T;
  }

  if (path === '/settings' && method === 'PUT') {
    const u = requirePerm('system_config', 'edit');
    const settings = body.settings as Record<string, string> | undefined;
    if (!settings) throw new RouterApiError('Thiếu dữ liệu cấu hình.', 400);
    const batch = writeBatch(db);
    for (const [k, v] of Object.entries(settings)) {
      batch.set(doc(db, 'system_settings', cleanId(k)), { key: k, value: String(v), updatedAt: nowIso() });
    }
    await batch.commit();
    await syncPublicPortalSnapshot();
    await writeAudit(u, 'UPDATE_SETTINGS', 'system_config', 'settings', 'Cập nhật cấu hình website & thi đua');
    return { ok: true } as T;
  }

  if (path === '/audit-logs' && method === 'GET') {
    requirePerm('backup_logs', 'view');
    const logs = await listCol<Record<string, unknown>>('audit_logs', [], 150);
    return {
      logs: logs.sort((a, b) => Number(b.id) - Number(a.id)).map((l) => ({
        ...l,
        target_id: l.targetId,
        created_at: l.createdAt,
      })),
    } as T;
  }

  if (path === '/trash' && method === 'GET') {
    requirePerm('backup_logs', 'view');
    const items = await listCol<Record<string, unknown>>('trash_items', [], 100);
    return {
      items: items.sort((a, b) => Number(b.id) - Number(a.id)).map((t) => ({
        ...t,
        table_name: t.tableName,
        record_id: t.recordId,
        deleted_by: t.deletedBy,
        deleted_at: t.deletedAt,
      })),
    } as T;
  }

  const trashRestoreMatch = path.match(/^\/trash\/(\d+)\/restore$/);
  if (trashRestoreMatch && method === 'POST') {
    const u = requirePerm('backup_logs', 'edit');
    const id = trashRestoreMatch[1];
    const item = await getOne<Record<string, unknown>>('trash_items', id);
    if (!item) throw new RouterApiError('Không tìm thấy bản ghi trong thùng rác.', 404);
    const payload = JSON.parse(String(item.payloadJson || '{}')) as Record<string, unknown>;
    delete payload._docId;
    if (item.tableName === 'teams') {
      await updateDoc(doc(db, 'teams', String(item.recordId)), { isArchived: false });
    } else if (item.tableName === 'members') {
      await setDoc(doc(db, 'members', String(item.recordId)), payload);
    }
    await deleteDoc(doc(db, 'trash_items', id));
    await syncPublicPortalSnapshot();
    await writeAudit(u, 'RESTORE_TRASH', 'backup_logs', String(item.recordId), `Khôi phục ${String(item.label)}`);
    return { ok: true } as T;
  }

  if (path === '/backup' && method === 'GET') {
    requirePerm('backup_logs', 'export');
    const [
      system_settings,
      school_years,
      school_weeks,
      teams,
      members,
      violation_types,
      violations,
      good_deeds,
      movements,
      emulation_entries,
      emulation_publications,
      contests,
      contest_candidates,
      congresses,
      congress_delegates,
      posts,
    ] = await Promise.all([
      listCol('system_settings'),
      listCol('school_years'),
      listCol('school_weeks'),
      listCol('teams'),
      listCol('members'),
      listCol('violation_types'),
      listCol('violations'),
      listCol('good_deeds'),
      listCol('movements'),
      listCol('emulation_entries'),
      listCol('emulation_publications'),
      listCol('contests'),
      listCol('contest_candidates'),
      listCol('congresses'),
      listCol('congress_delegates'),
      listCol('posts'),
    ]);
    return {
      exportedAt: nowIso(),
      system_settings,
      school_years,
      school_weeks,
      teams,
      members,
      violation_types,
      violations,
      good_deeds,
      movements,
      emulation_entries,
      emulation_publications,
      contests,
      contest_candidates,
      congresses,
      congress_delegates,
      posts,
    } as T;
  }

  // Fallback check on unused increment warning if unused
  void increment;
  throw new RouterApiError(`Không tìm thấy chức năng (${method} ${path})`, 404);
}
