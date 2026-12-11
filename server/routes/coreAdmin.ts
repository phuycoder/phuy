import { Router } from 'express';
import { getDb, logAudit } from '../db.ts';
import { requireAuth, requirePermission, type AuthenticatedRequest } from '../middleware.ts';
import { generateQrToken, hashPassword, hasPermission } from '../security.ts';

export const coreAdminRouter = Router();
coreAdminRouter.use(requireAuth);

// ---------- DASHBOARD ----------
coreAdminRouter.get('/dashboard', requirePermission('dashboard', 'view'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const currentYear = db.prepare('SELECT * FROM school_years WHERE is_current = 1 LIMIT 1').get() as
    | { id: number; name: string }
    | undefined;
  const syId = currentYear?.id ?? 1;

  const totalMembers = (db.prepare("SELECT COUNT(*) as c FROM members WHERE school_year_id = ? AND status = 'Đang sinh hoạt'").get(syId) as { c: number }).c;
  const maleMembers = (db.prepare("SELECT COUNT(*) as c FROM members WHERE school_year_id = ? AND status = 'Đang sinh hoạt' AND gender = 'Nam'").get(syId) as { c: number }).c;
  const femaleMembers = (db.prepare("SELECT COUNT(*) as c FROM members WHERE school_year_id = ? AND status = 'Đang sinh hoạt' AND gender = 'Nữ'").get(syId) as { c: number }).c;
  const totalTeams = (db.prepare('SELECT COUNT(*) as c FROM teams WHERE school_year_id = ? AND is_archived = 0').get(syId) as { c: number }).c;
  const totalUsers = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  const totalViolations = (db.prepare('SELECT COUNT(*) as c FROM violations WHERE school_year_id = ? AND is_cancelled = 0').get(syId) as { c: number }).c;
  const totalGoodDeeds = (db.prepare("SELECT COUNT(*) as c FROM good_deeds WHERE school_year_id = ? AND status = 'Đã duyệt'").get(syId) as { c: number }).c;
  const totalMovements = (db.prepare('SELECT COUNT(*) as c FROM movements WHERE school_year_id = ?').get(syId) as { c: number }).c;
  const totalContests = (db.prepare('SELECT COUNT(*) as c FROM contests WHERE school_year_id = ?').get(syId) as { c: number }).c;
  const activeContests = (db.prepare("SELECT COUNT(*) as c FROM contests WHERE school_year_id = ? AND status IN ('Đang mở', 'Đang thi')").get(syId) as { c: number }).c;
  const pendingTasks = (db.prepare("SELECT COUNT(*) as c FROM tasks WHERE status IN ('Chưa hoàn thành', 'Đang thực hiện', 'Yêu cầu sửa')").get() as { c: number }).c;
  const pendingContent =
    (db.prepare("SELECT COUNT(*) as c FROM posts WHERE status = 'Chờ duyệt'").get() as { c: number }).c +
    (db.prepare("SELECT COUNT(*) as c FROM congress_wishes WHERE status = 'Chờ duyệt'").get() as { c: number }).c +
    (db.prepare("SELECT COUNT(*) as c FROM contest_candidates WHERE approval_status = 'Chờ duyệt'").get() as { c: number }).c;

  const currentWeek = db
    .prepare('SELECT * FROM school_weeks WHERE school_year_id = ? AND is_locked = 0 ORDER BY week_number ASC LIMIT 1')
    .get(syId);

  const upcomingEvents = db
    .prepare("SELECT id, title, event_type, start_at, location FROM events WHERE status != 'Đã kết thúc' ORDER BY start_at ASC LIMIT 5")
    .all();

  const latestNotifications = db
    .prepare('SELECT id, title, body, is_important, created_at FROM notifications ORDER BY id DESC LIMIT 5')
    .all();

  const latestPub = db
    .prepare("SELECT title, rankings_json FROM emulation_publications WHERE school_year_id = ? AND status = 'Đã công bố' ORDER BY id DESC LIMIT 1")
    .get(syId) as { title: string; rankings_json: string } | undefined;

  const violationsByTeam = db
    .prepare(`
      SELECT t.name as teamName, COUNT(v.id) as count
      FROM teams t
      LEFT JOIN violations v ON v.team_id = t.id AND v.is_cancelled = 0 AND v.school_year_id = ?
      WHERE t.school_year_id = ? AND t.is_archived = 0
      GROUP BY t.id ORDER BY t.grade ASC, t.name ASC
    `)
    .all(syId, syId);

  const movementStats = db
    .prepare(`
      SELECT m.title, COUNT(mp.id) as participants
      FROM movements m
      LEFT JOIN movement_participations mp ON mp.movement_id = m.id AND mp.status = 'Đã duyệt'
      WHERE m.school_year_id = ?
      GROUP BY m.id
    `)
    .all(syId);

  res.json({
    currentYear,
    currentWeek,
    kpis: {
      totalMembers,
      maleMembers,
      femaleMembers,
      totalTeams,
      totalUsers,
      totalViolations,
      totalGoodDeeds,
      totalMovements,
      totalContests,
      activeContests,
      pendingTasks,
      pendingContent,
    },
    rankings: latestPub ? JSON.parse(latestPub.rankings_json || '[]') : [],
    rankingTitle: latestPub?.title ?? '',
    upcomingEvents,
    latestNotifications,
    violationsByTeam,
    movementStats,
  });
});

// ---------- ACCOUNTS & ROLES ----------
coreAdminRouter.get('/roles', requirePermission('accounts', 'view'), (_req, res) => {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM roles ORDER BY is_system DESC, id ASC').all() as Array<{
    id: number;
    code: string;
    name: string;
    description: string;
    is_system: number;
    permissions_json: string;
  }>;
  res.json({
    roles: rows.map((r) => ({ ...r, permissions: JSON.parse(r.permissions_json || '{}') })),
  });
});

coreAdminRouter.post('/roles', requirePermission('accounts', 'create'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { code, name, description, permissions } = req.body as {
    code?: string;
    name?: string;
    description?: string;
    permissions?: Record<string, string[]>;
  };
  const cleanCode = (code || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '_');
  if (!cleanCode || !name?.trim()) {
    res.status(400).json({ error: 'Mã vai trò và tên vai trò là bắt buộc.' });
    return;
  }
  const existing = db.prepare('SELECT id FROM roles WHERE code = ?').get(cleanCode);
  if (existing) {
    res.status(409).json({ error: 'Mã vai trò đã tồn tại.' });
    return;
  }
  db.prepare('INSERT INTO roles (code, name, description, is_system, permissions_json) VALUES (?, ?, ?, 0, ?)').run(
    cleanCode,
    name.trim(),
    (description || '').trim(),
    JSON.stringify(permissions || {}),
  );
  logAudit(db, req.authUser!.id, req.authUser!.username, 'CREATE_ROLE', 'accounts', cleanCode, `Tạo vai trò ${name}`);
  res.json({ ok: true });
});

coreAdminRouter.put('/roles/:code', requirePermission('accounts', 'edit'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { name, description, permissions } = req.body as {
    name?: string;
    description?: string;
    permissions?: Record<string, string[]>;
  };
  if (req.params.code === 'admin') {
    res.status(400).json({ error: 'Không thể thu hẹp quyền vai trò Quản trị tối cao.' });
    return;
  }
  db.prepare('UPDATE roles SET name = COALESCE(?, name), description = COALESCE(?, description), permissions_json = COALESCE(?, permissions_json) WHERE code = ?').run(
    name?.trim() || null,
    description !== undefined ? description.trim() : null,
    permissions ? JSON.stringify(permissions) : null,
    req.params.code,
  );
  logAudit(db, req.authUser!.id, req.authUser!.username, 'UPDATE_ROLE', 'accounts', req.params.code, 'Cập nhật phân quyền vai trò');
  res.json({ ok: true });
});

coreAdminRouter.get('/users', requirePermission('accounts', 'view'), (_req, res) => {
  const db = getDb();
  const users = db
    .prepare(`
      SELECT u.id, u.username, u.full_name, u.title, u.email, u.primary_role_code,
             u.extra_roles_json, u.custom_permissions_json, u.assigned_team_id,
             u.assigned_contest_ids_json, u.is_locked, u.must_change_password,
             u.last_login_at, u.created_at, r.name as role_name, t.name as team_name
      FROM users u
      LEFT JOIN roles r ON r.code = u.primary_role_code
      LEFT JOIN teams t ON t.id = u.assigned_team_id
      ORDER BY u.id ASC
    `)
    .all() as Array<Record<string, unknown>>;

  const sessionCounts = db
    .prepare("SELECT user_id, COUNT(*) as active_sessions FROM sessions WHERE revoked = 0 AND datetime(expires_at) > datetime('now') GROUP BY user_id")
    .all() as Array<{ user_id: number; active_sessions: number }>;
  const scMap = new Map(sessionCounts.map((s) => [s.user_id, s.active_sessions]));

  res.json({
    users: users.map((u) => ({
      ...u,
      extraRoles: JSON.parse(String(u.extra_roles_json || '[]')),
      customPermissions: JSON.parse(String(u.custom_permissions_json || '{}')),
      assignedContestIds: JSON.parse(String(u.assigned_contest_ids_json || '[]')),
      activeSessions: scMap.get(Number(u.id)) ?? 0,
    })),
  });
});

coreAdminRouter.post('/users', requirePermission('accounts', 'create'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const {
    username,
    password,
    fullName,
    title,
    email,
    primaryRoleCode,
    extraRoles,
    customPermissions,
    assignedTeamId,
    assignedContestIds,
  } = req.body as {
    username?: string;
    password?: string;
    fullName?: string;
    title?: string;
    email?: string;
    primaryRoleCode?: string;
    extraRoles?: string[];
    customPermissions?: Record<string, string[]>;
    assignedTeamId?: number | null;
    assignedContestIds?: number[];
  };
  const uname = (username || '').trim().toLowerCase();
  if (!uname || !password || password.length < 4 || !fullName?.trim() || !primaryRoleCode) {
    res.status(400).json({ error: 'Vui lòng nhập tên đăng nhập, mật khẩu (>=4 ký tự), họ tên và vai trò.' });
    return;
  }
  const dup = db.prepare('SELECT id FROM users WHERE username = ?').get(uname);
  if (dup) {
    res.status(409).json({ error: `Tên đăng nhập "${uname}" đã tồn tại.` });
    return;
  }
  const resIns = db
    .prepare(`
      INSERT INTO users (username, password_hash, full_name, title, email, primary_role_code,
                         extra_roles_json, custom_permissions_json, assigned_team_id, assigned_contest_ids_json)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      uname,
      hashPassword(password),
      fullName.trim(),
      (title || '').trim(),
      (email || '').trim(),
      primaryRoleCode,
      JSON.stringify(extraRoles || []),
      JSON.stringify(customPermissions || {}),
      assignedTeamId || null,
      JSON.stringify(assignedContestIds || []),
    );
  logAudit(db, req.authUser!.id, req.authUser!.username, 'CREATE_USER', 'accounts', Number(resIns.lastInsertRowid), `Tạo tài khoản ${uname} (${primaryRoleCode})`);
  res.json({ ok: true, id: Number(resIns.lastInsertRowid) });
});

coreAdminRouter.post('/users/batch', requirePermission('accounts', 'create'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { items } = req.body as {
    items?: Array<{
      username: string;
      password: string;
      fullName: string;
      title?: string;
      primaryRoleCode: string;
      assignedTeamId?: number | null;
    }>;
  };
  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: 'Danh sách tài khoản trống.' });
    return;
  }
  let created = 0;
  const skipped: string[] = [];
  const stmt = db.prepare(`
    INSERT INTO users (username, password_hash, full_name, title, primary_role_code, assigned_team_id)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (const item of items) {
    const uname = (item.username || '').trim().toLowerCase();
    if (!uname || !item.password || !item.fullName) {
      skipped.push(uname || '(thiếu thông tin)');
      continue;
    }
    const exists = db.prepare('SELECT id FROM users WHERE username = ?').get(uname);
    if (exists) {
      skipped.push(uname);
      continue;
    }
    stmt.run(
      uname,
      hashPassword(item.password),
      item.fullName.trim(),
      (item.title || '').trim(),
      item.primaryRoleCode || 'chidoitruong',
      item.assignedTeamId || null,
    );
    created++;
  }
  logAudit(db, req.authUser!.id, req.authUser!.username, 'BATCH_CREATE_USERS', 'accounts', 'batch', `Tạo hàng loạt ${created} tài khoản`);
  res.json({ ok: true, created, skipped });
});

coreAdminRouter.put('/users/:id', requirePermission('accounts', 'edit'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const {
    fullName,
    title,
    email,
    primaryRoleCode,
    extraRoles,
    customPermissions,
    assignedTeamId,
    assignedContestIds,
  } = req.body as {
    fullName?: string;
    title?: string;
    email?: string;
    primaryRoleCode?: string;
    extraRoles?: string[];
    customPermissions?: Record<string, string[]>;
    assignedTeamId?: number | null;
    assignedContestIds?: number[];
  };
  db.prepare(`
    UPDATE users SET
      full_name = COALESCE(?, full_name),
      title = COALESCE(?, title),
      email = COALESCE(?, email),
      primary_role_code = COALESCE(?, primary_role_code),
      extra_roles_json = COALESCE(?, extra_roles_json),
      custom_permissions_json = COALESCE(?, custom_permissions_json),
      assigned_team_id = ?,
      assigned_contest_ids_json = COALESCE(?, assigned_contest_ids_json)
    WHERE id = ?
  `).run(
    fullName?.trim() || null,
    title !== undefined ? title.trim() : null,
    email !== undefined ? email.trim() : null,
    primaryRoleCode || null,
    extraRoles ? JSON.stringify(extraRoles) : null,
    customPermissions ? JSON.stringify(customPermissions) : null,
    assignedTeamId !== undefined ? assignedTeamId : null,
    assignedContestIds ? JSON.stringify(assignedContestIds) : null,
    id,
  );
  logAudit(db, req.authUser!.id, req.authUser!.username, 'UPDATE_USER', 'accounts', id, 'Cập nhật thông tin & phân quyền tài khoản');
  res.json({ ok: true });
});

coreAdminRouter.post('/users/:id/reset-password', requirePermission('accounts', 'edit'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { newPassword } = req.body as { newPassword?: string };
  if (!newPassword || newPassword.length < 4) {
    res.status(400).json({ error: 'Mật khẩu mới tối thiểu 4 ký tự.' });
    return;
  }
  db.prepare('UPDATE users SET password_hash = ?, must_change_password = 1 WHERE id = ?').run(
    hashPassword(newPassword),
    id,
  );
  db.prepare('UPDATE sessions SET revoked = 1 WHERE user_id = ?').run(id);
  logAudit(db, req.authUser!.id, req.authUser!.username, 'RESET_PASSWORD', 'accounts', id, 'Đặt lại mật khẩu & thu hồi phiên');
  res.json({ ok: true });
});

coreAdminRouter.post('/users/:id/lock', requirePermission('accounts', 'edit'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  if (id === req.authUser!.id) {
    res.status(400).json({ error: 'Không thể tự khóa tài khoản đang đăng nhập.' });
    return;
  }
  const { locked } = req.body as { locked?: boolean };
  const val = locked ? 1 : 0;
  db.prepare('UPDATE users SET is_locked = ? WHERE id = ?').run(val, id);
  if (val === 1) {
    db.prepare('UPDATE sessions SET revoked = 1 WHERE user_id = ?').run(id);
  }
  logAudit(db, req.authUser!.id, req.authUser!.username, val ? 'LOCK_USER' : 'UNLOCK_USER', 'accounts', id, val ? 'Khóa tài khoản' : 'Mở khóa tài khoản');
  res.json({ ok: true });
});

coreAdminRouter.post('/users/:id/revoke-sessions', requirePermission('accounts', 'edit'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  db.prepare('UPDATE sessions SET revoked = 1 WHERE user_id = ?').run(id);
  logAudit(db, req.authUser!.id, req.authUser!.username, 'REVOKE_SESSIONS', 'accounts', id, 'Thu hồi toàn bộ phiên đăng nhập');
  res.json({ ok: true });
});

coreAdminRouter.delete('/users/:id', requirePermission('accounts', 'delete'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  if (id === req.authUser!.id) {
    res.status(400).json({ error: 'Không thể tự xóa chính mình.' });
    return;
  }
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!target) {
    res.status(404).json({ error: 'Tài khoản không tồn tại.' });
    return;
  }
  db.prepare('DELETE FROM users WHERE id = ?').run(id);
  logAudit(db, req.authUser!.id, req.authUser!.username, 'DELETE_USER', 'accounts', id, `Xóa tài khoản ${String(target.username)}`);
  res.json({ ok: true });
});

coreAdminRouter.get('/login-logs', requirePermission('accounts', 'view'), (_req, res) => {
  const db = getDb();
  const logs = db.prepare('SELECT * FROM login_logs ORDER BY id DESC LIMIT 100').all();
  res.json({ logs });
});

// ---------- SCHOOL YEARS & WEEKS ----------
coreAdminRouter.get('/school-years', (_req, res) => {
  const db = getDb();
  const years = db.prepare('SELECT * FROM school_years ORDER BY is_current DESC, id DESC').all();
  const weeks = db.prepare('SELECT * FROM school_weeks ORDER BY school_year_id DESC, week_number ASC').all();
  res.json({ years, weeks });
});

coreAdminRouter.post('/school-years', requirePermission('school_years', 'create'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { name, theme, startDate, endDate, totalWeeks } = req.body as {
    name?: string;
    theme?: string;
    startDate?: string;
    endDate?: string;
    totalWeeks?: number;
  };
  if (!name?.trim() || !startDate || !endDate) {
    res.status(400).json({ error: 'Vui lòng nhập tên năm học, ngày khai giảng và bế giảng.' });
    return;
  }
  const resIns = db
    .prepare('INSERT INTO school_years (name, theme, start_date, end_date, is_current, is_archived) VALUES (?, ?, ?, ?, 0, 0)')
    .run(name.trim(), (theme || '').trim(), startDate, endDate);
  const syId = Number(resIns.lastInsertRowid);
  const weeksCount = Math.min(40, Math.max(1, Number(totalWeeks) || 35));
  const base = new Date(`${startDate}T00:00:00Z`);
  const insertWeek = db.prepare(`
    INSERT INTO school_weeks (school_year_id, semester, week_number, name, start_date, end_date)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  for (let w = 1; w <= weeksCount; w++) {
    const s = new Date(base.getTime() + (w - 1) * 7 * 86400000);
    const e = new Date(s.getTime() + 5 * 86400000);
    insertWeek.run(syId, w <= Math.ceil(weeksCount / 2) ? 1 : 2, w, `Tuần ${w}`, s.toISOString().slice(0, 10), e.toISOString().slice(0, 10));
  }
  logAudit(db, req.authUser!.id, req.authUser!.username, 'CREATE_SCHOOL_YEAR', 'school_years', syId, `Tạo năm học ${name}`);
  res.json({ ok: true, id: syId });
});

coreAdminRouter.post('/school-years/:id/activate', requirePermission('school_years', 'edit'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  db.prepare('UPDATE school_years SET is_current = 0').run();
  db.prepare('UPDATE school_years SET is_current = 1, is_archived = 0 WHERE id = ?').run(id);
  logAudit(db, req.authUser!.id, req.authUser!.username, 'ACTIVATE_YEAR', 'school_years', id, 'Chọn năm học hiện hành');
  res.json({ ok: true });
});

coreAdminRouter.post('/school-weeks/:id/toggle-holiday', requirePermission('school_years', 'edit'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const week = db.prepare('SELECT is_holiday FROM school_weeks WHERE id = ?').get(id) as { is_holiday: number } | undefined;
  if (!week) {
    res.status(404).json({ error: 'Tuần không tồn tại.' });
    return;
  }
  db.prepare('UPDATE school_weeks SET is_holiday = ? WHERE id = ?').run(week.is_holiday ? 0 : 1, id);
  logAudit(db, req.authUser!.id, req.authUser!.username, 'TOGGLE_HOLIDAY', 'school_years', id, 'Đổi trạng thái tuần nghỉ lễ');
  res.json({ ok: true });
});

// ---------- TEAMS (CHI ĐỘI) ----------
coreAdminRouter.get('/teams', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const yearId = Number(req.query.schoolYearId) ||
    ((db.prepare('SELECT id FROM school_years WHERE is_current = 1 LIMIT 1').get() as { id: number } | undefined)?.id ?? 1);
  const teams = db
    .prepare(`
      SELECT t.*,
        (SELECT COUNT(*) FROM members m WHERE m.team_id = t.id AND m.status = 'Đang sinh hoạt') as member_count
      FROM teams t
      WHERE t.school_year_id = ? AND t.is_archived = 0
      ORDER BY t.grade ASC, t.name ASC
    `)
    .all(yearId);
  res.json({ teams });
});

coreAdminRouter.post('/teams', requirePermission('teams', 'create'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { schoolYearId, name, grade, emulationGroup, classType, gvcnName, leaderName, targetSize } = req.body as {
    schoolYearId?: number;
    name?: string;
    grade?: number;
    emulationGroup?: string;
    classType?: string;
    gvcnName?: string;
    leaderName?: string;
    targetSize?: number;
  };
  const syId = schoolYearId || ((db.prepare('SELECT id FROM school_years WHERE is_current = 1 LIMIT 1').get() as { id: number }).id);
  if (!name?.trim() || !grade) {
    res.status(400).json({ error: 'Vui lòng nhập tên Chi đội và khối lớp.' });
    return;
  }
  const resIns = db
    .prepare(`
      INSERT INTO teams (school_year_id, name, grade, emulation_group, class_type, gvcn_name, leader_name, target_size)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      syId,
      name.trim(),
      Number(grade),
      emulationGroup || 'Đại trà',
      classType || 'Đại trà',
      (gvcnName || '').trim(),
      (leaderName || '').trim(),
      Number(targetSize) || 40,
    );
  logAudit(db, req.authUser!.id, req.authUser!.username, 'CREATE_TEAM', 'teams', Number(resIns.lastInsertRowid), `Tạo Chi đội ${name}`);
  res.json({ ok: true, id: Number(resIns.lastInsertRowid) });
});

coreAdminRouter.put('/teams/:id', requirePermission('teams', 'edit'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { name, grade, emulationGroup, classType, gvcnName, leaderName, targetSize } = req.body as {
    name?: string;
    grade?: number;
    emulationGroup?: string;
    classType?: string;
    gvcnName?: string;
    leaderName?: string;
    targetSize?: number;
  };
  db.prepare(`
    UPDATE teams SET
      name = COALESCE(?, name),
      grade = COALESCE(?, grade),
      emulation_group = COALESCE(?, emulation_group),
      class_type = COALESCE(?, class_type),
      gvcn_name = COALESCE(?, gvcn_name),
      leader_name = COALESCE(?, leader_name),
      target_size = COALESCE(?, target_size)
    WHERE id = ?
  `).run(
    name?.trim() || null,
    grade ? Number(grade) : null,
    emulationGroup || null,
    classType || null,
    gvcnName !== undefined ? gvcnName.trim() : null,
    leaderName !== undefined ? leaderName.trim() : null,
    targetSize ? Number(targetSize) : null,
    id,
  );
  logAudit(db, req.authUser!.id, req.authUser!.username, 'UPDATE_TEAM', 'teams', id, 'Cập nhật Chi đội');
  res.json({ ok: true });
});

coreAdminRouter.delete('/teams/:id', requirePermission('teams', 'delete'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM teams WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Chi đội không tồn tại.' });
    return;
  }
  db.prepare('INSERT INTO trash_items (table_name, record_id, label, payload_json, deleted_by) VALUES (?, ?, ?, ?, ?)').run(
    'teams',
    String(id),
    `Chi đội ${String(row.name)}`,
    JSON.stringify(row),
    req.authUser!.username,
  );
  db.prepare('UPDATE teams SET is_archived = 1 WHERE id = ?').run(id);
  logAudit(db, req.authUser!.id, req.authUser!.username, 'ARCHIVE_TEAM', 'teams', id, `Lưu trữ Chi đội ${String(row.name)}`);
  res.json({ ok: true });
});

coreAdminRouter.post('/teams/promote', requirePermission('teams', 'edit'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { fromYearId, toYearId } = req.body as { fromYearId?: number; toYearId?: number };
  if (!fromYearId || !toYearId || fromYearId === toYearId) {
    res.status(400).json({ error: 'Vui lòng chọn năm học nguồn và năm học đích hợp lệ.' });
    return;
  }
  const oldTeams = db.prepare('SELECT * FROM teams WHERE school_year_id = ? AND is_archived = 0').all(fromYearId) as Array<{
    id: number;
    name: string;
    grade: number;
    emulation_group: string;
    class_type: string;
  }>;
  let promoted = 0;
  let graduated = 0;
  for (const t of oldTeams) {
    if (t.grade >= 9) {
      const r = db.prepare("UPDATE members SET status = 'Đã tốt nghiệp' WHERE team_id = ? AND status = 'Đang sinh hoạt'").run(t.id);
      graduated += Number(r.changes);
    } else {
      const newGrade = t.grade + 1;
      const newName = t.name.replace(/^[6789]/, String(newGrade));
      const existing = db.prepare('SELECT id FROM teams WHERE school_year_id = ? AND name = ?').get(toYearId, newName) as { id: number } | undefined;
      const newTeamId = existing
        ? existing.id
        : Number(
            db
              .prepare('INSERT INTO teams (school_year_id, name, grade, emulation_group, class_type) VALUES (?, ?, ?, ?, ?)')
              .run(toYearId, newName, newGrade, t.emulation_group, t.class_type).lastInsertRowid,
          );
      const r = db
        .prepare("UPDATE members SET school_year_id = ?, team_id = ? WHERE team_id = ? AND status = 'Đang sinh hoạt'")
        .run(toYearId, newTeamId, t.id);
      promoted += Number(r.changes);
    }
  }
  logAudit(db, req.authUser!.id, req.authUser!.username, 'PROMOTE_MEMBERS', 'teams', toYearId, `Lên lớp ${promoted} đội viên, tốt nghiệp ${graduated}`);
  res.json({ ok: true, promoted, graduated });
});

// ---------- MEMBERS (ĐỘI VIÊN) ----------
coreAdminRouter.get('/members', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const canViewAll =
    hasPermission(req.authUser, 'members', 'view') ||
    hasPermission(req.authUser, 'violations_individual', 'create') ||
    hasPermission(req.authUser, 'contests', 'view') ||
    hasPermission(req.authUser, 'congress', 'view');

  if (!canViewAll && req.authUser?.primaryRoleCode !== 'gvcn') {
    res.status(403).json({ error: 'Không có quyền xem danh sách đội viên.' });
    return;
  }

  const teamIdFilter = Number(req.query.teamId) || 0;
  const search = String(req.query.q || '').trim().toLowerCase();

  let sql = `
    SELECT m.*, t.name as team_name, t.grade
    FROM members m
    LEFT JOIN teams t ON t.id = m.team_id
    WHERE 1=1
  `;
  const params: Array<string | number> = [];

  if (!canViewAll && req.authUser?.assignedTeamId) {
    sql += ' AND m.team_id = ?';
    params.push(req.authUser.assignedTeamId);
  } else if (teamIdFilter) {
    sql += ' AND m.team_id = ?';
    params.push(teamIdFilter);
  }

  if (search) {
    sql += ' AND (LOWER(m.full_name) LIKE ? OR LOWER(m.student_code) LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }
  sql += ' ORDER BY t.grade ASC, t.name ASC, m.full_name ASC LIMIT 500';
  const members = db.prepare(sql).all(...params);
  res.json({ members });
});

coreAdminRouter.post('/members', requirePermission('members', 'create'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { studentCode, fullName, dob, gender, teamId, position, joinDate, status } = req.body as {
    studentCode?: string;
    fullName?: string;
    dob?: string;
    gender?: string;
    teamId?: number;
    position?: string;
    joinDate?: string;
    status?: string;
  };
  const code = (studentCode || '').trim().toUpperCase();
  if (!code || !fullName?.trim() || !teamId) {
    res.status(400).json({ error: 'Mã học sinh, họ tên và Chi đội là bắt buộc.' });
    return;
  }
  const dup = db.prepare('SELECT id FROM members WHERE UPPER(student_code) = ?').get(code);
  if (dup) {
    res.status(409).json({ error: `Trùng mã học sinh: ${code} đã tồn tại trong hệ thống.` });
    return;
  }
  const team = db.prepare('SELECT school_year_id FROM teams WHERE id = ?').get(teamId) as { school_year_id: number } | undefined;
  if (!team) {
    res.status(400).json({ error: 'Chi đội không hợp lệ.' });
    return;
  }
  const resIns = db
    .prepare(`
      INSERT INTO members (school_year_id, team_id, student_code, full_name, dob, gender, position, join_date, status, qr_token)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      team.school_year_id,
      teamId,
      code,
      fullName.trim(),
      dob || '',
      gender === 'Nữ' ? 'Nữ' : 'Nam',
      position || 'Đội viên',
      joinDate || '',
      status || 'Đang sinh hoạt',
      generateQrToken('DV'),
    );
  logAudit(db, req.authUser!.id, req.authUser!.username, 'CREATE_MEMBER', 'members', Number(resIns.lastInsertRowid), `Thêm đội viên ${fullName} (${code})`);
  res.json({ ok: true, id: Number(resIns.lastInsertRowid) });
});

coreAdminRouter.post('/members/batch', requirePermission('members', 'create'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { items } = req.body as {
    items?: Array<{
      studentCode: string;
      fullName: string;
      dob?: string;
      gender?: string;
      teamName: string;
      position?: string;
      joinDate?: string;
    }>;
  };
  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: 'Dữ liệu nhập Excel trống.' });
    return;
  }
  const sy = db.prepare('SELECT id FROM school_years WHERE is_current = 1 LIMIT 1').get() as { id: number };
  const allTeams = db.prepare('SELECT id, name FROM teams WHERE school_year_id = ?').all(sy.id) as Array<{ id: number; name: string }>;
  const teamMap = new Map(allTeams.map((t) => [t.name.toUpperCase(), t.id]));

  let imported = 0;
  const duplicates: string[] = [];
  const errors: string[] = [];

  const insertStmt = db.prepare(`
    INSERT INTO members (school_year_id, team_id, student_code, full_name, dob, gender, position, join_date, status, qr_token)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Đang sinh hoạt', ?)
  `);
  for (const row of items) {
    const code = String(row.studentCode || '').trim().toUpperCase();
    const name = String(row.fullName || '').trim();
    const tId = teamMap.get(String(row.teamName || '').trim().toUpperCase());
    if (!code || !name || !tId) {
      errors.push(`${code || name}: thiếu thông tin hoặc không tìm thấy Chi đội "${row.teamName}"`);
      continue;
    }
    const dup = db.prepare('SELECT id FROM members WHERE UPPER(student_code) = ?').get(code);
    if (dup) {
      duplicates.push(code);
      continue;
    }
    insertStmt.run(
      sy.id,
      tId,
      code,
      name,
      row.dob || '',
      row.gender === 'Nữ' ? 'Nữ' : 'Nam',
      row.position || 'Đội viên',
      row.joinDate || '',
      generateQrToken('DV'),
    );
    imported++;
  }
  logAudit(db, req.authUser!.id, req.authUser!.username, 'IMPORT_MEMBERS', 'members', 'excel', `Nhập ${imported} đội viên từ Excel`);
  res.json({ ok: true, imported, duplicates, errors });
});

coreAdminRouter.put('/members/:id', requirePermission('members', 'edit'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { fullName, dob, gender, teamId, position, joinDate, status } = req.body as {
    fullName?: string;
    dob?: string;
    gender?: string;
    teamId?: number;
    position?: string;
    joinDate?: string;
    status?: string;
  };
  db.prepare(`
    UPDATE members SET
      full_name = COALESCE(?, full_name),
      dob = COALESCE(?, dob),
      gender = COALESCE(?, gender),
      team_id = COALESCE(?, team_id),
      position = COALESCE(?, position),
      join_date = COALESCE(?, join_date),
      status = COALESCE(?, status)
    WHERE id = ?
  `).run(
    fullName?.trim() || null,
    dob !== undefined ? dob : null,
    gender || null,
    teamId || null,
    position || null,
    joinDate !== undefined ? joinDate : null,
    status || null,
    id,
  );
  logAudit(db, req.authUser!.id, req.authUser!.username, 'UPDATE_MEMBER', 'members', id, 'Cập nhật hồ sơ đội viên');
  res.json({ ok: true });
});

coreAdminRouter.delete('/members/:id', requirePermission('members', 'delete'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const row = db.prepare('SELECT * FROM members WHERE id = ?').get(id) as Record<string, unknown> | undefined;
  if (!row) {
    res.status(404).json({ error: 'Không tìm thấy đội viên.' });
    return;
  }
  db.prepare('INSERT INTO trash_items (table_name, record_id, label, payload_json, deleted_by) VALUES (?, ?, ?, ?, ?)').run(
    'members',
    String(id),
    `${String(row.full_name)} (${String(row.student_code)})`,
    JSON.stringify(row),
    req.authUser!.username,
  );
  db.prepare('DELETE FROM members WHERE id = ?').run(id);
  logAudit(db, req.authUser!.id, req.authUser!.username, 'DELETE_MEMBER', 'members', id, `Xóa đội viên ${String(row.full_name)}`);
  res.json({ ok: true });
});

coreAdminRouter.get('/members/:id/profile', requirePermission('members', 'view'), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const member = db
    .prepare('SELECT m.*, t.name as team_name, t.grade FROM members m LEFT JOIN teams t ON t.id = m.team_id WHERE m.id = ?')
    .get(id);
  if (!member) {
    res.status(404).json({ error: 'Đội viên không tồn tại.' });
    return;
  }
  const goodDeeds = db.prepare('SELECT * FROM good_deeds WHERE member_id = ? ORDER BY id DESC').all(id);
  const certificates = db.prepare('SELECT * FROM certificates WHERE member_id = ? AND is_revoked = 0 ORDER BY id DESC').all(id);
  const training = db
    .prepare(`
      SELECT tr.*, sb.name as badge_name, sb.level
      FROM member_training_records tr
      JOIN specialist_badges sb ON sb.id = tr.badge_id
      WHERE tr.member_id = ?
    `)
    .all(id);
  const contests = db
    .prepare(`
      SELECT cc.sbd, cc.prize, cc.final_score, c.title as contest_title
      FROM contest_candidates cc
      JOIN contests c ON c.id = cc.contest_id
      WHERE cc.member_id = ?
    `)
    .all(id);
  res.json({ member, goodDeeds, certificates, training, contests });
});

// ---------- CMS, SETTINGS, PUBLISHING CENTER, NOTIFICATIONS, LOGS, BACKUP ----------
coreAdminRouter.get('/settings', requirePermission('system_config', 'view'), (_req, res) => {
  const db = getDb();
  const rows = db.prepare('SELECT key, value FROM system_settings').all() as Array<{ key: string; value: string }>;
  const settings: Record<string, string> = {};
  for (const r of rows) settings[r.key] = r.value;
  res.json({ settings });
});

coreAdminRouter.put('/settings', requirePermission('system_config', 'edit'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { settings } = req.body as { settings?: Record<string, string> };
  if (!settings) {
    res.status(400).json({ error: 'Thiếu dữ liệu cấu hình.' });
    return;
  }
  const stmt = db.prepare(`
    INSERT INTO system_settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
  `);
  for (const [k, v] of Object.entries(settings)) {
    stmt.run(k, String(v));
  }
  logAudit(db, req.authUser!.id, req.authUser!.username, 'UPDATE_SETTINGS', 'system_config', 'settings', 'Cập nhật cấu hình website & thi đua');
  res.json({ ok: true });
});

coreAdminRouter.get('/posts', requirePermission('cms_publish', 'view'), (_req, res) => {
  const db = getDb();
  res.json({ posts: db.prepare('SELECT * FROM posts ORDER BY id DESC').all() });
});

coreAdminRouter.post('/posts', requirePermission('cms_publish', 'create'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { postType, category, title, summary, content, coverUrl, attachmentUrl, isPinned, status, scheduledAt } = req.body as {
    postType?: string;
    category?: string;
    title?: string;
    summary?: string;
    content?: string;
    coverUrl?: string;
    attachmentUrl?: string;
    isPinned?: boolean;
    status?: string;
    scheduledAt?: string;
  };
  if (!title?.trim() || !content?.trim()) {
    res.status(400).json({ error: 'Tiêu đề và nội dung là bắt buộc.' });
    return;
  }
  const st = status || 'Đã công bố';
  const pubAt = st === 'Đã công bố' ? new Date().toISOString() : null;
  const r = db
    .prepare(`
      INSERT INTO posts (post_type, category, title, summary, content, cover_url, attachment_url, is_pinned, status, scheduled_at, published_at, author_name)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      postType === 'Thông báo' ? 'Thông báo' : 'Tin tức',
      category || 'Hoạt động Liên đội',
      title.trim(),
      (summary || '').trim(),
      content.trim(),
      (coverUrl || '').trim(),
      (attachmentUrl || '').trim(),
      isPinned ? 1 : 0,
      st,
      scheduledAt || null,
      pubAt,
      req.authUser!.username,
    );
  logAudit(db, req.authUser!.id, req.authUser!.username, 'CREATE_POST', 'cms_publish', Number(r.lastInsertRowid), `Tạo bài ${title}`);
  res.json({ ok: true, id: Number(r.lastInsertRowid) });
});

coreAdminRouter.put('/posts/:id', requirePermission('cms_publish', 'edit'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { postType, category, title, summary, content, coverUrl, isPinned, status, scheduledAt } = req.body as {
    postType?: string;
    category?: string;
    title?: string;
    summary?: string;
    content?: string;
    coverUrl?: string;
    isPinned?: boolean;
    status?: string;
    scheduledAt?: string;
  };
  const pubAt = status === 'Đã công bố' ? new Date().toISOString() : null;
  db.prepare(`
    UPDATE posts SET
      post_type = COALESCE(?, post_type),
      category = COALESCE(?, category),
      title = COALESCE(?, title),
      summary = COALESCE(?, summary),
      content = COALESCE(?, content),
      cover_url = COALESCE(?, cover_url),
      is_pinned = COALESCE(?, is_pinned),
      status = COALESCE(?, status),
      scheduled_at = ?,
      published_at = COALESCE(?, published_at)
    WHERE id = ?
  `).run(
    postType || null,
    category || null,
    title?.trim() || null,
    summary !== undefined ? summary.trim() : null,
    content?.trim() || null,
    coverUrl !== undefined ? coverUrl.trim() : null,
    isPinned !== undefined ? (isPinned ? 1 : 0) : null,
    status || null,
    scheduledAt || null,
    pubAt,
    id,
  );
  logAudit(db, req.authUser!.id, req.authUser!.username, 'UPDATE_POST', 'cms_publish', id, `Cập nhật bài viết (${status || 'edit'})`);
  res.json({ ok: true });
});

coreAdminRouter.delete('/posts/:id', requirePermission('cms_publish', 'delete'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  db.prepare('DELETE FROM posts WHERE id = ?').run(id);
  logAudit(db, req.authUser!.id, req.authUser!.username, 'DELETE_POST', 'cms_publish', id, 'Xóa bài viết');
  res.json({ ok: true });
});

// Documents & Media
coreAdminRouter.get('/documents', requirePermission('documents', 'view'), (_req, res) => {
  const db = getDb();
  res.json({ documents: db.prepare('SELECT * FROM documents ORDER BY id DESC').all() });
});

coreAdminRouter.post('/documents', requirePermission('documents', 'create'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { folder, title, docType, fileUrl, description, visibility } = req.body as {
    folder?: string;
    title?: string;
    docType?: string;
    fileUrl?: string;
    description?: string;
    visibility?: string;
  };
  if (!title?.trim()) {
    res.status(400).json({ error: 'Tên tài liệu là bắt buộc.' });
    return;
  }
  const r = db
    .prepare('INSERT INTO documents (folder, title, doc_type, file_url, description, visibility, uploaded_by) VALUES (?, ?, ?, ?, ?, ?, ?)')
    .run(
      folder || 'Văn bản Liên đội',
      title.trim(),
      docType || 'PDF',
      fileUrl || '/api/documents/sample/van-ban-doi',
      description || '',
      visibility === 'Nội bộ' ? 'Nội bộ' : 'Công khai',
      req.authUser!.id,
    );
  logAudit(db, req.authUser!.id, req.authUser!.username, 'CREATE_DOCUMENT', 'documents', Number(r.lastInsertRowid), `Thêm tài liệu ${title}`);
  res.json({ ok: true });
});

coreAdminRouter.delete('/documents/:id', requirePermission('documents', 'delete'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  db.prepare('DELETE FROM documents WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

coreAdminRouter.post('/media', requirePermission('cms_publish', 'create'), (req, res) => {
  const db = getDb();
  const { albumName, mediaType, title, url } = req.body as {
    albumName?: string;
    mediaType?: string;
    title?: string;
    url?: string;
  };
  if (!title?.trim() || !url?.trim()) {
    res.status(400).json({ error: 'Tiêu đề và đường dẫn hình ảnh/video là bắt buộc.' });
    return;
  }
  db.prepare('INSERT INTO media_items (album_name, media_type, title, url) VALUES (?, ?, ?, ?)').run(
    albumName || 'Hoạt động tiêu biểu',
    mediaType === 'video' ? 'video' : 'image',
    title.trim(),
    url.trim(),
  );
  res.json({ ok: true });
});

// Internal Notifications
coreAdminRouter.get('/notifications', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const u = req.authUser!;
  const all = db.prepare('SELECT * FROM notifications ORDER BY id DESC LIMIT 60').all() as Array<{
    id: number;
    title: string;
    body: string;
    target_scope: string;
    target_value: string;
    is_important: number;
    created_at: string;
  }>;
  const reads = new Set(
    (db.prepare('SELECT notification_id FROM notification_reads WHERE user_id = ?').all(u.id) as Array<{ notification_id: number }>).map(
      (r) => r.notification_id,
    ),
  );
  const filtered = all.filter((n) => {
    if (u.primaryRoleCode === 'admin') return true;
    if (n.target_scope === 'all') return true;
    if (n.target_scope === 'role') return n.target_value === u.primaryRoleCode || u.extraRoleCodes.includes(n.target_value);
    if (n.target_scope === 'team') return String(u.assignedTeamId ?? '') === n.target_value;
    if (n.target_scope === 'user') return String(u.id) === n.target_value;
    return false;
  });
  res.json({
    notifications: filtered.map((n) => ({ ...n, isRead: reads.has(n.id) })),
  });
});

coreAdminRouter.post('/notifications', requirePermission('notifications', 'create'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { title, body, targetScope, targetValue, isImportant } = req.body as {
    title?: string;
    body?: string;
    targetScope?: string;
    targetValue?: string;
    isImportant?: boolean;
  };
  if (!title?.trim() || !body?.trim()) {
    res.status(400).json({ error: 'Vui lòng nhập tiêu đề và nội dung thông báo.' });
    return;
  }
  db.prepare('INSERT INTO notifications (title, body, target_scope, target_value, is_important, created_by) VALUES (?, ?, ?, ?, ?, ?)').run(
    title.trim(),
    body.trim(),
    targetScope || 'all',
    targetValue || '',
    isImportant ? 1 : 0,
    req.authUser!.id,
  );
  res.json({ ok: true });
});

coreAdminRouter.post('/notifications/:id/read', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  db.prepare('INSERT OR IGNORE INTO notification_reads (notification_id, user_id) VALUES (?, ?)').run(
    Number(req.params.id),
    req.authUser!.id,
  );
  res.json({ ok: true });
});

// Audit Logs, Trash & Backup/Restore
coreAdminRouter.get('/audit-logs', requirePermission('backup_logs', 'view'), (_req, res) => {
  const db = getDb();
  res.json({ logs: db.prepare('SELECT * FROM audit_logs ORDER BY id DESC LIMIT 150').all() });
});

coreAdminRouter.get('/trash', requirePermission('backup_logs', 'view'), (_req, res) => {
  const db = getDb();
  res.json({ items: db.prepare('SELECT * FROM trash_items ORDER BY id DESC LIMIT 100').all() });
});

coreAdminRouter.post('/trash/:id/restore', requirePermission('backup_logs', 'edit'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const item = db.prepare('SELECT * FROM trash_items WHERE id = ?').get(id) as
    | { table_name: string; record_id: string; label: string; payload_json: string }
    | undefined;
  if (!item) {
    res.status(404).json({ error: 'Không tìm thấy bản ghi trong thùng rác.' });
    return;
  }
  const payload = JSON.parse(item.payload_json) as Record<string, unknown>;
  if (item.table_name === 'teams') {
    db.prepare('UPDATE teams SET is_archived = 0 WHERE id = ?').run(Number(item.record_id));
  } else if (item.table_name === 'members') {
    db.prepare(`
      INSERT OR IGNORE INTO members (id, school_year_id, team_id, student_code, full_name, dob, gender, position, join_date, status, qr_token)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      Number(payload.id),
      Number(payload.school_year_id),
      Number(payload.team_id),
      String(payload.student_code || ''),
      String(payload.full_name || ''),
      String(payload.dob || ''),
      String(payload.gender || 'Nam'),
      String(payload.position || 'Đội viên'),
      String(payload.join_date || ''),
      String(payload.status || 'Đang sinh hoạt'),
      String(payload.qr_token || generateQrToken('DV')),
    );
  }
  db.prepare('DELETE FROM trash_items WHERE id = ?').run(id);
  logAudit(db, req.authUser!.id, req.authUser!.username, 'RESTORE_TRASH', 'backup_logs', item.record_id, `Khôi phục ${item.label}`);
  res.json({ ok: true });
});

coreAdminRouter.get('/backup', requirePermission('backup_logs', 'export'), (_req, res) => {
  const db = getDb();
  const snapshot = {
    exportedAt: new Date().toISOString(),
    system_settings: db.prepare('SELECT * FROM system_settings').all(),
    school_years: db.prepare('SELECT * FROM school_years').all(),
    school_weeks: db.prepare('SELECT * FROM school_weeks').all(),
    teams: db.prepare('SELECT * FROM teams').all(),
    members: db.prepare('SELECT * FROM members').all(),
    violation_types: db.prepare('SELECT * FROM violation_types').all(),
    violations: db.prepare('SELECT * FROM violations').all(),
    good_deeds: db.prepare('SELECT * FROM good_deeds').all(),
    movements: db.prepare('SELECT * FROM movements').all(),
    emulation_entries: db.prepare('SELECT * FROM emulation_entries').all(),
    emulation_publications: db.prepare('SELECT * FROM emulation_publications').all(),
    contests: db.prepare('SELECT * FROM contests').all(),
    contest_candidates: db.prepare('SELECT * FROM contest_candidates').all(),
    congresses: db.prepare('SELECT * FROM congresses').all(),
    congress_delegates: db.prepare('SELECT * FROM congress_delegates').all(),
    posts: db.prepare('SELECT * FROM posts').all(),
  };
  res.json(snapshot);
});
