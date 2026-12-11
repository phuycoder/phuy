import crypto from 'node:crypto';
import { Router } from 'express';
import { getDb, logAudit, resolveUserAccess } from '../db.ts';
import {
  clearSessionCookie,
  extractSessionToken,
  requireAuth,
  setSessionCookie,
  type AuthenticatedRequest,
} from '../middleware.ts';
import {
  generateQrToken,
  generateSessionToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from '../security.ts';

export const publicAndAuthRouter = Router();

function isHttpsRequest(req: AuthenticatedRequest): boolean {
  return req.secure || req.headers['x-forwarded-proto'] === 'https';
}

// ---------- AUTHENTICATION ----------

publicAndAuthRouter.post('/auth/login', (req, res) => {
  const { username, password } = req.body as { username?: string; password?: string };
  const uname = (username || '').trim();
  const pwd = password || '';
  if (!uname || !pwd) {
    res.status(400).json({ error: 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.' });
    return;
  }

  const db = getDb();
  const userAgent = String(req.headers['user-agent'] || '').slice(0, 200);
  const user = db
    .prepare(`
      SELECT id, username, password_hash, full_name, title, email, primary_role_code,
             is_locked, must_change_password, assigned_team_id
      FROM users WHERE username = ?
    `)
    .get(uname) as
    | {
        id: number;
        username: string;
        password_hash: string;
        full_name: string;
        title: string;
        email: string;
        primary_role_code: string;
        is_locked: number;
        must_change_password: number;
        assigned_team_id: number | null;
      }
    | undefined;

  if (!user) {
    db.prepare('INSERT INTO login_logs (user_id, username, success, reason, user_agent) VALUES (NULL, ?, 0, ?, ?)').run(
      uname,
      'Sai tên đăng nhập',
      userAgent,
    );
    res.status(401).json({ error: 'Tên đăng nhập hoặc mật khẩu không chính xác.' });
    return;
  }

  if (user.is_locked === 1) {
    db.prepare('INSERT INTO login_logs (user_id, username, success, reason, user_agent) VALUES (?, ?, 0, ?, ?)').run(
      user.id,
      uname,
      'Tài khoản đang bị khóa',
      userAgent,
    );
    res.status(403).json({ error: 'Tài khoản này đã bị khóa. Vui lòng liên hệ Admin Liên đội.' });
    return;
  }

  if (!verifyPassword(pwd, user.password_hash)) {
    db.prepare('INSERT INTO login_logs (user_id, username, success, reason, user_agent) VALUES (?, ?, 0, ?, ?)').run(
      user.id,
      uname,
      'Sai mật khẩu',
      userAgent,
    );
    res.status(401).json({ error: 'Tên đăng nhập hoặc mật khẩu không chính xác.' });
    return;
  }

  const token = generateSessionToken();
  const sessionId = crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 7 * 86400000).toISOString();
  db.prepare(`
    INSERT INTO sessions (id, user_id, token_hash, user_agent, revoked, expires_at)
    VALUES (?, ?, ?, ?, 0, ?)
  `).run(sessionId, user.id, hashToken(token), userAgent, expiresAt);

  db.prepare("UPDATE users SET last_login_at = datetime('now') WHERE id = ?").run(user.id);
  db.prepare('INSERT INTO login_logs (user_id, username, success, reason, user_agent) VALUES (?, ?, 1, ?, ?)').run(
    user.id,
    uname,
    'Đăng nhập thành công',
    userAgent,
  );
  logAudit(db, user.id, user.username, 'LOGIN', 'auth', sessionId, 'Đăng nhập hệ thống');

  const access = resolveUserAccess(db, user.id);
  setSessionCookie(res, token, isHttpsRequest(req));
  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      fullName: user.full_name,
      title: user.title,
      email: user.email,
      primaryRoleCode: user.primary_role_code,
      extraRoleCodes: access?.extraRoleCodes ?? [],
      permissions: access?.permissions ?? {},
      assignedTeamId: user.assigned_team_id,
      assignedContestIds: access?.assignedContestIds ?? [],
      mustChangePassword: user.must_change_password === 1,
    },
  });
});

publicAndAuthRouter.get('/auth/session', (req, res) => {
  const token = extractSessionToken(req);
  if (!token) {
    res.json({ authenticated: false, user: null });
    return;
  }
  const db = getDb();
  const session = db
    .prepare(`
      SELECT s.user_id, s.revoked, s.expires_at, u.must_change_password, u.is_locked
      FROM sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ?
    `)
    .get(hashToken(token)) as
    | {
        user_id: number;
        revoked: number;
        expires_at: string;
        must_change_password: number;
        is_locked: number;
      }
    | undefined;

  if (!session || session.revoked === 1 || session.is_locked === 1 || new Date(session.expires_at).getTime() <= Date.now()) {
    res.json({ authenticated: false, user: null });
    return;
  }

  const access = resolveUserAccess(db, session.user_id);
  if (!access) {
    res.json({ authenticated: false, user: null });
    return;
  }

  const u = db
    .prepare(`
      SELECT u.id, u.username, u.full_name, u.title, u.email, u.primary_role_code,
             u.assigned_team_id, u.must_change_password, r.name as role_name, t.name as assigned_team_name
      FROM users u
      LEFT JOIN roles r ON r.code = u.primary_role_code
      LEFT JOIN teams t ON t.id = u.assigned_team_id
      WHERE u.id = ?
    `)
    .get(session.user_id) as {
    id: number;
    username: string;
    full_name: string;
    title: string;
    email: string;
    primary_role_code: string;
    assigned_team_id: number | null;
    must_change_password: number;
    role_name: string;
    assigned_team_name: string | null;
  };

  res.json({
    authenticated: true,
    user: {
      id: u.id,
      username: u.username,
      fullName: u.full_name,
      title: u.title,
      email: u.email,
      primaryRoleCode: u.primary_role_code,
      roleName: u.role_name,
      extraRoleCodes: access.extraRoleCodes,
      permissions: access.permissions,
      assignedTeamId: u.assigned_team_id,
      assignedTeamName: u.assigned_team_name,
      assignedContestIds: access.assignedContestIds,
      mustChangePassword: u.must_change_password === 1,
    },
  });
});

publicAndAuthRouter.get('/auth/me', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const u = db
    .prepare(`
      SELECT u.id, u.username, u.full_name, u.title, u.email, u.primary_role_code,
             u.assigned_team_id, u.must_change_password, r.name as role_name, t.name as assigned_team_name
      FROM users u
      LEFT JOIN roles r ON r.code = u.primary_role_code
      LEFT JOIN teams t ON t.id = u.assigned_team_id
      WHERE u.id = ?
    `)
    .get(req.authUser!.id) as {
    id: number;
    username: string;
    full_name: string;
    title: string;
    email: string;
    primary_role_code: string;
    assigned_team_id: number | null;
    must_change_password: number;
    role_name: string;
    assigned_team_name: string | null;
  };

  res.json({
    user: {
      id: u.id,
      username: u.username,
      fullName: u.full_name,
      title: u.title,
      email: u.email,
      primaryRoleCode: u.primary_role_code,
      roleName: u.role_name,
      extraRoleCodes: req.authUser!.extraRoleCodes,
      permissions: req.authUser!.permissions,
      assignedTeamId: u.assigned_team_id,
      assignedTeamName: u.assigned_team_name,
      assignedContestIds: req.authUser!.assignedContestIds,
      mustChangePassword: u.must_change_password === 1,
    },
  });
});

publicAndAuthRouter.post('/auth/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
  const { currentPassword, newPassword } = req.body as {
    currentPassword?: string;
    newPassword?: string;
  };
  if (!currentPassword || !newPassword || newPassword.length < 6) {
    res.status(400).json({ error: 'Mật khẩu mới phải có ít nhất 6 ký tự.' });
    return;
  }
  if (currentPassword === newPassword) {
    res.status(400).json({ error: 'Mật khẩu mới phải khác mật khẩu hiện tại.' });
    return;
  }

  const db = getDb();
  const row = db
    .prepare('SELECT id, username, password_hash FROM users WHERE id = ?')
    .get(req.authUser!.id) as { id: number; username: string; password_hash: string };

  if (!verifyPassword(currentPassword, row.password_hash)) {
    res.status(400).json({ error: 'Mật khẩu hiện tại không đúng.' });
    return;
  }

  db.prepare('UPDATE users SET password_hash = ?, must_change_password = 0 WHERE id = ?').run(
    hashPassword(newPassword),
    row.id,
  );
  logAudit(db, row.id, row.username, 'CHANGE_PASSWORD', 'auth', row.id, 'Đổi mật khẩu cá nhân');
  res.json({ ok: true, message: 'Đổi mật khẩu thành công.' });
});

publicAndAuthRouter.post('/auth/logout', requireAuth, (req: AuthenticatedRequest, res) => {
  const db = getDb();
  if (req.sessionId) {
    db.prepare('UPDATE sessions SET revoked = 1 WHERE id = ?').run(req.sessionId);
  }
  clearSessionCookie(res, isHttpsRequest(req));
  res.json({ ok: true });
});

// ---------- PUBLIC PORTAL (NO AUTH REQUIRED) ----------

publicAndAuthRouter.get('/public/portal', (_req, res) => {
  const db = getDb();
  const settingsRows = db.prepare('SELECT key, value FROM system_settings').all() as Array<{
    key: string;
    value: string;
  }>;
  const settings: Record<string, string> = {};
  for (const r of settingsRows) settings[r.key] = r.value;

  const currentYear = db
    .prepare('SELECT * FROM school_years WHERE is_current = 1 LIMIT 1')
    .get() as Record<string, unknown> | undefined;

  // Published emulation publications (collective only!)
  const publications = db
    .prepare(`
      SELECT id, scope_type, scope_ref, title, published_at, rankings_json
      FROM emulation_publications
      WHERE status = 'Đã công bố'
         OR (status = 'Đã lên lịch' AND datetime(scheduled_at) <= datetime('now'))
      ORDER BY id DESC LIMIT 10
    `)
    .all() as Array<{
    id: number;
    scope_type: string;
    scope_ref: string;
    title: string;
    published_at: string;
    rankings_json: string;
  }>;

  const posts = db
    .prepare(`
      SELECT id, post_type, category, title, summary, content, cover_url, attachment_url,
             is_pinned, published_at, views, author_name
      FROM posts
      WHERE status = 'Đã công bố'
         OR (status = 'Đã lên lịch' AND datetime(scheduled_at) <= datetime('now'))
      ORDER BY is_pinned DESC, id DESC LIMIT 40
    `)
    .all();

  const events = db
    .prepare(`
      SELECT id, title, event_type, description, start_at, end_at, location, organizer, status, max_participants
      FROM events WHERE is_public = 1 ORDER BY start_at ASC LIMIT 30
    `)
    .all();

  const contests = db
    .prepare(`
      SELECT id, title, category, description, rules, target_audience, mode, start_date, end_date,
             reg_open_at, reg_close_at, location, banner_url, status, results_published, lookup_open
      FROM contests ORDER BY id DESC LIMIT 20
    `)
    .all();

  const clubs = db
    .prepare('SELECT id, name, description, schedule_text, lead_name FROM clubs WHERE is_active = 1')
    .all();

  const documents = db
    .prepare(`
      SELECT id, folder, title, doc_type, file_url, description, created_at
      FROM documents WHERE visibility = 'Công khai' ORDER BY id DESC LIMIT 40
    `)
    .all();

  const media = db
    .prepare('SELECT id, album_name, media_type, title, url, created_at FROM media_items ORDER BY id DESC LIMIT 30')
    .all();

  const forms = db
    .prepare(`
      SELECT id, title, form_type, description, share_code, target_scope, open_at, close_at
      FROM forms WHERE is_active = 1 ORDER BY id DESC LIMIT 20
    `)
    .all();

  const tests = db
    .prepare(`
      SELECT id, title, topic, test_code, duration_minutes, max_attempts
      FROM online_tests WHERE is_published = 1 ORDER BY id DESC LIMIT 20
    `)
    .all();

  const activeCongress = db
    .prepare('SELECT id, title, term, theme, event_date, location, banner_url, program_text, election_results_json FROM congresses WHERE is_active = 1 ORDER BY id DESC LIMIT 1')
    .get();

  const memberCount = (db.prepare("SELECT COUNT(*) as c FROM members WHERE status = 'Đang sinh hoạt'").get() as { c: number }).c;
  const teamCount = (db.prepare('SELECT COUNT(*) as c FROM teams WHERE is_archived = 0').get() as { c: number }).c;
  const achievements = db
    .prepare(`
      SELECT cert_type, recipient_name, recipient_unit, achievement_title, issued_date
      FROM certificates WHERE is_revoked = 0 ORDER BY id DESC LIMIT 12
    `)
    .all();

  const bchMembers = db
    .prepare(`
      SELECT m.full_name, m.position, t.name as team_name
      FROM members m
      LEFT JOIN teams t ON t.id = m.team_id
      WHERE m.position IN ('Liên đội trưởng', 'Liên đội phó', 'Ủy viên BCH')
      ORDER BY m.id ASC
    `)
    .all();

  res.json({
    settings,
    currentYear,
    stats: { memberCount, teamCount },
    publications: publications.map((p) => ({
      ...p,
      rankings: JSON.parse(p.rankings_json || '[]'),
    })),
    posts,
    events,
    contests,
    clubs,
    documents,
    media,
    forms,
    tests,
    activeCongress,
    achievements,
    bchMembers,
  });
});

publicAndAuthRouter.get('/public/posts/:id', (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const post = db
    .prepare(`
      SELECT id, post_type, category, title, summary, content, cover_url, attachment_url,
             is_pinned, published_at, views, author_name
      FROM posts
      WHERE id = ? AND (status = 'Đã công bố' OR (status = 'Đã lên lịch' AND datetime(scheduled_at) <= datetime('now')))
    `)
    .get(id) as Record<string, unknown> | undefined;
  if (!post) {
    res.status(404).json({ error: 'Không tìm thấy bài viết.' });
    return;
  }
  db.prepare('UPDATE posts SET views = views + 1 WHERE id = ?').run(id);
  const related = db
    .prepare(`
      SELECT id, post_type, category, title, summary, cover_url, published_at, views
      FROM posts
      WHERE id != ? AND status = 'Đã công bố' AND category = ?
      ORDER BY id DESC LIMIT 3
    `)
    .all(id, post.category as string);
  res.json({ post: { ...post, views: Number(post.views) + 1 }, related });
});

// Strict Candidate Lookup: requires contestId + sbd + lookupCode (no bulk/name lookup!)
publicAndAuthRouter.get('/public/contests/lookup', (req, res) => {
  const contestId = Number(req.query.contestId);
  const sbd = String(req.query.sbd || '').trim().toUpperCase();
  const lookupCode = String(req.query.lookupCode || '').trim().toUpperCase();

  if (!contestId || !sbd || !lookupCode) {
    res.status(400).json({
      error: 'Vui lòng chọn hội thi và nhập đầy đủ Số báo danh cùng Mã tra cứu riêng.',
    });
    return;
  }

  const db = getDb();
  const contest = db
    .prepare('SELECT id, title, results_published, lookup_open, results_scheduled_at FROM contests WHERE id = ?')
    .get(contestId) as
    | {
        id: number;
        title: string;
        results_published: number;
        lookup_open: number;
        results_scheduled_at: string | null;
      }
    | undefined;

  if (!contest) {
    res.status(404).json({ error: 'Hội thi không tồn tại.' });
    return;
  }
  const scheduledReady =
    contest.results_scheduled_at && new Date(contest.results_scheduled_at).getTime() <= Date.now();
  if ((contest.results_published !== 1 && !scheduledReady) || contest.lookup_open !== 1) {
    res.status(403).json({ error: 'Cổng tra cứu kết quả hội thi này hiện đang đóng hoặc chưa công bố.' });
    return;
  }

  const candidate = db
    .prepare(`
      SELECT id, sbd, full_name, unit_name, group_name, room_name, prize, final_rank, final_score, appeal_note
      FROM contest_candidates
      WHERE contest_id = ? AND UPPER(sbd) = ? AND UPPER(lookup_code) = ?
    `)
    .get(contestId, sbd, lookupCode) as Record<string, unknown> | undefined;

  if (!candidate) {
    res.status(404).json({ error: 'Không tìm thấy thí sinh khớp với Số báo danh và Mã tra cứu.' });
    return;
  }

  const criteria = db
    .prepare('SELECT id, name, max_score, weight FROM contest_criteria WHERE contest_id = ? ORDER BY sort_order ASC')
    .all(contestId);
  const scores = db
    .prepare(`
      SELECT round_name, criteria_scores_json, total_score, comment
      FROM contest_scores
      WHERE contest_id = ? AND candidate_id = ? AND is_submitted = 1
    `)
    .all(contestId, candidate.id as number) as Array<{
    round_name: string;
    criteria_scores_json: string;
    total_score: number;
    comment: string;
  }>;

  res.json({
    contestTitle: contest.title,
    candidate,
    criteria,
    roundScores: scores.map((s) => ({
      roundName: s.round_name,
      criteriaScores: JSON.parse(s.criteria_scores_json || '{}'),
      totalScore: s.total_score,
      comment: s.comment,
    })),
  });
});

publicAndAuthRouter.get('/public/contests/:id/prizes', (req, res) => {
  const db = getDb();
  const contestId = Number(req.params.id);
  const contest = db.prepare('SELECT id, title, results_published FROM contests WHERE id = ?').get(contestId) as
    | { id: number; title: string; results_published: number }
    | undefined;
  if (!contest || contest.results_published !== 1) {
    res.json({ winners: [] });
    return;
  }
  const winners = db
    .prepare(`
      SELECT sbd, full_name, unit_name, prize, final_rank, final_score
      FROM contest_candidates
      WHERE contest_id = ? AND prize != ''
      ORDER BY final_rank ASC, final_score DESC
    `)
    .all(contestId);
  res.json({ contestTitle: contest.title, winners });
});

publicAndAuthRouter.post('/public/contests/:id/register', (req, res) => {
  const db = getDb();
  const contestId = Number(req.params.id);
  const { fullName, unitName, studentCode } = req.body as {
    fullName?: string;
    unitName?: string;
    studentCode?: string;
  };
  if (!fullName?.trim() || !unitName?.trim()) {
    res.status(400).json({ error: 'Vui lòng nhập đầy đủ họ tên và Chi đội/đơn vị.' });
    return;
  }
  const contest = db.prepare('SELECT id, status FROM contests WHERE id = ?').get(contestId) as
    | { id: number; status: string }
    | undefined;
  if (!contest || contest.status === 'Đã kết thúc') {
    res.status(400).json({ error: 'Hội thi không mở đăng ký.' });
    return;
  }
  let memberId: number | null = null;
  if (studentCode?.trim()) {
    const m = db.prepare('SELECT id FROM members WHERE student_code = ?').get(studentCode.trim()) as
      | { id: number }
      | undefined;
    if (m) memberId = m.id;
  }
  const count = (db.prepare('SELECT COUNT(*) as c FROM contest_candidates WHERE contest_id = ?').get(contestId) as { c: number }).c;
  const sbd = `DK${String(count + 1).padStart(3, '0')}`;
  const lookupCode = `HG${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const qrToken = generateQrToken('TS');
  db.prepare(`
    INSERT INTO contest_candidates (contest_id, member_id, sbd, lookup_code, full_name, unit_name, qr_token, approval_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'Chờ duyệt')
  `).run(contestId, memberId, sbd, lookupCode, fullName.trim(), unitName.trim(), qrToken);

  res.json({
    ok: true,
    sbd,
    lookupCode,
    message: 'Đăng ký dự thi thành công. Vui lòng lưu lại Số báo danh và Mã tra cứu.',
  });
});

// Congress Wishes (Public wall & submission)
publicAndAuthRouter.get('/public/congress/:id/wishes', (req, res) => {
  const db = getDb();
  const congressId = Number(req.params.id);
  const wishes = db
    .prepare(`
      SELECT id, sender_name, sender_unit, message, created_at
      FROM congress_wishes
      WHERE congress_id = ? AND status = 'Đã duyệt'
      ORDER BY id DESC LIMIT 50
    `)
    .all(congressId);
  res.json({ wishes });
});

publicAndAuthRouter.post('/public/congress/:id/wishes', (req, res) => {
  const db = getDb();
  const congressId = Number(req.params.id);
  const { senderName, senderUnit, message } = req.body as {
    senderName?: string;
    senderUnit?: string;
    message?: string;
  };
  if (!senderName?.trim() || !message?.trim()) {
    res.status(400).json({ error: 'Vui lòng nhập tên người gửi và nội dung lời chúc.' });
    return;
  }
  const cong = db.prepare('SELECT id FROM congresses WHERE id = ?').get(congressId);
  if (!cong) {
    res.status(404).json({ error: 'Kỳ Đại hội không tồn tại.' });
    return;
  }
  db.prepare(`
    INSERT INTO congress_wishes (congress_id, sender_name, sender_unit, message, status)
    VALUES (?, ?, ?, ?, 'Chờ duyệt')
  `).run(congressId, senderName.trim(), (senderUnit || '').trim(), message.trim().slice(0, 500));
  res.json({ ok: true, message: 'Đã gửi lời chúc Đại hội! Lời chúc sẽ hiển thị sau khi Ban Tổ chức duyệt.' });
});

// Public Form / Survey
publicAndAuthRouter.get('/public/forms/:shareCode', (req, res) => {
  const db = getDb();
  const form = db
    .prepare('SELECT * FROM forms WHERE share_code = ? AND is_active = 1')
    .get(req.params.shareCode) as Record<string, unknown> | undefined;
  if (!form) {
    res.status(404).json({ error: 'Biểu mẫu không tồn tại hoặc đã đóng.' });
    return;
  }
  res.json({
    form: {
      ...form,
      fields: JSON.parse(String(form.fields_json || '[]')),
    },
  });
});

publicAndAuthRouter.post('/public/forms/:shareCode/submit', (req, res) => {
  const db = getDb();
  const form = db
    .prepare('SELECT id, is_active, is_anonymous, fields_json FROM forms WHERE share_code = ?')
    .get(req.params.shareCode) as
    | { id: number; is_active: number; is_anonymous: number; fields_json: string }
    | undefined;
  if (!form || form.is_active !== 1) {
    res.status(404).json({ error: 'Biểu mẫu đã đóng hoặc không tồn tại.' });
    return;
  }
  const { respondentName, respondentUnit, answers, fingerprint } = req.body as {
    respondentName?: string;
    respondentUnit?: string;
    answers?: Record<string, unknown>;
    fingerprint?: string;
  };
  const fp = (fingerprint || '').trim();
  if (fp) {
    const dup = db
      .prepare('SELECT id FROM form_responses WHERE form_id = ? AND client_fingerprint = ?')
      .get(form.id, fp);
    if (dup) {
      res.status(409).json({ error: 'Bạn đã gửi phản hồi cho biểu mẫu này rồi.' });
      return;
    }
  }
  const fields = JSON.parse(form.fields_json || '[]') as Array<{
    id: string;
    label: string;
    required?: boolean;
  }>;
  const ans = answers || {};
  for (const f of fields) {
    if (f.required) {
      const val = ans[f.id];
      const empty = val === undefined || val === null || val === '' || (Array.isArray(val) && val.length === 0);
      if (empty) {
        res.status(400).json({ error: `Vui lòng trả lời câu hỏi bắt buộc: "${f.label}"` });
        return;
      }
    }
  }
  db.prepare(`
    INSERT INTO form_responses (form_id, respondent_name, respondent_unit, client_fingerprint, answers_json)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    form.id,
    form.is_anonymous ? 'Ẩn danh' : (respondentName || 'Đội viên').trim(),
    (respondentUnit || '').trim(),
    fp,
    JSON.stringify(ans),
  );
  res.json({ ok: true, message: 'Đã gửi phản hồi thành công!' });
});

// Public Online Test Taking & Auto-Grading
publicAndAuthRouter.get('/public/tests/:testCode', (req, res) => {
  const db = getDb();
  const test = db
    .prepare('SELECT id, title, topic, badge_id, test_code, duration_minutes, max_attempts, shuffle_questions, questions_json, is_published FROM online_tests WHERE test_code = ? AND is_published = 1')
    .get(req.params.testCode) as Record<string, unknown> | undefined;
  if (!test) {
    res.status(404).json({ error: 'Bài kiểm tra không tồn tại hoặc chưa mở.' });
    return;
  }
  const rawQuestions = JSON.parse(String(test.questions_json || '[]')) as Array<{
    id: string;
    type: string;
    prompt: string;
    options?: string[];
    points: number;
  }>;
  // Strip correct answers from public payload!
  const sanitizedQuestions = rawQuestions.map((q) => ({
    id: q.id,
    type: q.type,
    prompt: q.prompt,
    options: q.options || [],
    points: q.points,
  }));
  res.json({
    test: {
      id: test.id,
      title: test.title,
      topic: test.topic,
      testCode: test.test_code,
      durationMinutes: test.duration_minutes,
      maxAttempts: test.max_attempts,
      shuffleQuestions: test.shuffle_questions === 1,
      questions: sanitizedQuestions,
    },
  });
});

publicAndAuthRouter.post('/public/tests/:testCode/submit', (req, res) => {
  const db = getDb();
  const test = db
    .prepare('SELECT id, badge_id, max_attempts, questions_json, is_published FROM online_tests WHERE test_code = ? AND is_published = 1')
    .get(req.params.testCode) as
    | { id: number; badge_id: number | null; max_attempts: number; questions_json: string; is_published: number }
    | undefined;
  if (!test) {
    res.status(404).json({ error: 'Bài kiểm tra không tồn tại.' });
    return;
  }
  const { studentCode, studentName, unitName, answers } = req.body as {
    studentCode?: string;
    studentName?: string;
    unitName?: string;
    answers?: Record<string, string>;
  };
  if (!studentName?.trim()) {
    res.status(400).json({ error: 'Vui lòng nhập họ tên học sinh.' });
    return;
  }
  const code = (studentCode || '').trim().toUpperCase();
  if (code) {
    const attemptCount = (
      db
        .prepare('SELECT COUNT(*) as c FROM test_attempts WHERE test_id = ? AND UPPER(student_code) = ?')
        .get(test.id, code) as { c: number }
    ).c;
    if (attemptCount >= test.max_attempts) {
      res.status(403).json({ error: `Bạn đã hết số lần làm bài tối đa (${test.max_attempts} lần).` });
      return;
    }
  }

  const questions = JSON.parse(test.questions_json || '[]') as Array<{
    id: string;
    type: string;
    answer?: string;
    points: number;
  }>;
  let autoScore = 0;
  let maxScore = 0;
  let hasEssay = false;
  const ans = answers || {};

  for (const q of questions) {
    maxScore += Number(q.points) || 0;
    if (q.type === 'essay') {
      hasEssay = true;
    } else if (ans[q.id] && q.answer && String(ans[q.id]).trim() === String(q.answer).trim()) {
      autoScore += Number(q.points) || 0;
    }
  }

  let memberId: number | null = null;
  if (code) {
    const m = db.prepare('SELECT id, school_year_id FROM members WHERE UPPER(student_code) = ?').get(code) as
      | { id: number; school_year_id: number }
      | undefined;
    if (m) {
      memberId = m.id;
      // Auto-sync passed test with training record if badge is linked and score >= 50%
      if (test.badge_id && !hasEssay && maxScore > 0 && autoScore >= maxScore * 0.5) {
        const score10 = Math.round((autoScore / maxScore) * 100) / 10;
        db.prepare(`
          INSERT INTO member_training_records (member_id, badge_id, school_year_id, score, status, completed_at)
          VALUES (?, ?, ?, ?, 'Hoàn thành', datetime('now'))
          ON CONFLICT(member_id, badge_id, school_year_id) DO UPDATE SET
            score = MAX(score, excluded.score),
            status = 'Hoàn thành',
            completed_at = datetime('now')
        `).run(m.id, test.badge_id, m.school_year_id, score10);
      }
    }
  }

  const status = hasEssay ? 'Chờ chấm tự luận' : 'Đã chấm';
  db.prepare(`
    INSERT INTO test_attempts (test_id, member_id, student_code, student_name, unit_name, answers_json, auto_score, manual_score, total_score, max_score, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
  `).run(
    test.id,
    memberId,
    code,
    studentName.trim(),
    (unitName || '').trim(),
    JSON.stringify(ans),
    autoScore,
    autoScore,
    maxScore,
    status,
  );

  res.json({
    ok: true,
    autoScore,
    maxScore,
    status,
    message: hasEssay
      ? 'Đã nộp bài. Phần trắc nghiệm đã chấm tự động, phần tự luận chờ giáo viên chấm.'
      : `Hoàn thành bài kiểm tra! Điểm đạt được: ${autoScore}/${maxScore}.`,
  });
});

// Certificate QR verification
publicAndAuthRouter.get('/public/certificates/verify/:code', (req, res) => {
  const db = getDb();
  const cert = db
    .prepare(`
      SELECT cert_type, recipient_name, recipient_unit, achievement_title, issued_date, verify_code, is_revoked
      FROM certificates WHERE UPPER(verify_code) = ?
    `)
    .get(req.params.code.trim().toUpperCase()) as Record<string, unknown> | undefined;
  if (!cert) {
    res.status(404).json({ valid: false, error: 'Không tìm thấy giấy chứng nhận với mã xác thực này.' });
    return;
  }
  res.json({ valid: cert.is_revoked !== 1, certificate: cert });
});

// Public Suggestion Box
publicAndAuthRouter.post('/public/suggestions', (req, res) => {
  const db = getDb();
  const { category, senderName, senderUnit, isAnonymous, content } = req.body as {
    category?: string;
    senderName?: string;
    senderUnit?: string;
    isAnonymous?: boolean;
    content?: string;
  };
  if (!content?.trim()) {
    res.status(400).json({ error: 'Vui lòng nhập nội dung góp ý hoặc đề xuất.' });
    return;
  }
  const anon = isAnonymous !== false;
  db.prepare(`
    INSERT INTO suggestions (category, sender_name, sender_unit, is_anonymous, content)
    VALUES (?, ?, ?, ?, ?)
  `).run(
    (category || 'Đề xuất hoạt động').trim(),
    anon ? 'Ẩn danh' : (senderName || 'Học sinh').trim(),
    anon ? '' : (senderUnit || '').trim(),
    anon ? 1 : 0,
    content.trim().slice(0, 1500),
  );
  res.json({ ok: true, message: 'Đã tiếp nhận góp ý của bạn một cách bảo mật.' });
});

// Public Event Registration
publicAndAuthRouter.post('/public/events/:id/register', (req, res) => {
  const db = getDb();
  const eventId = Number(req.params.id);
  const { fullName, unitName, studentCode } = req.body as {
    fullName?: string;
    unitName?: string;
    studentCode?: string;
  };
  if (!fullName?.trim() || !unitName?.trim()) {
    res.status(400).json({ error: 'Vui lòng nhập họ tên và Chi đội.' });
    return;
  }
  const event = db.prepare('SELECT id, max_participants FROM events WHERE id = ? AND is_public = 1').get(eventId) as
    | { id: number; max_participants: number }
    | undefined;
  if (!event) {
    res.status(404).json({ error: 'Sự kiện không tồn tại.' });
    return;
  }
  const count = (db.prepare("SELECT COUNT(*) as c FROM event_participants WHERE event_id = ? AND status != 'Từ chối'").get(eventId) as { c: number }).c;
  if (event.max_participants > 0 && count >= event.max_participants) {
    res.status(400).json({ error: 'Sự kiện đã đủ số lượng đăng ký.' });
    return;
  }
  let memberId: number | null = null;
  if (studentCode?.trim()) {
    const m = db.prepare('SELECT id FROM members WHERE student_code = ?').get(studentCode.trim()) as
      | { id: number }
      | undefined;
    if (m) memberId = m.id;
  }
  const qrToken = generateQrToken('EV');
  db.prepare(`
    INSERT INTO event_participants (event_id, member_id, full_name, unit_name, qr_token, status)
    VALUES (?, ?, ?, ?, ?, 'Chờ duyệt')
  `).run(eventId, memberId, fullName.trim(), unitName.trim(), qrToken);
  res.json({ ok: true, qrToken, message: 'Đã gửi đăng ký tham gia sự kiện.' });
});

// Downloadable sample documents
publicAndAuthRouter.get('/documents/sample/:slug', (req, res) => {
  const slug = req.params.slug;
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${slug}.txt"`);
  res.send(
    `LIÊN ĐỘI TRƯỜNG THCS HẬU GIANG\nTÀI LIỆU: ${slug.toUpperCase()}\n\n1. Thực hiện đúng 7 yêu cầu đối với đội viên Đội TNTP Hồ Chí Minh.\n2. Chấp hành nghiêm túc nề nếp, khăn quàng đỏ và các phong trào thi đua hàng tuần.\n`,
  );
});
