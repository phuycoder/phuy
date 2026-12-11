import { Router } from 'express';
import { getDb, logAudit } from '../db.ts';
import { requireAuth, requirePermission, type AuthenticatedRequest } from '../middleware.ts';
import { hasPermission } from '../security.ts';
import {
  computeWeeklyRankings,
  DEFAULT_EMULATION_CONFIG,
  type EmulationConfig,
} from '../../src/utils/emulation.ts';

export const operationsRouter = Router();
operationsRouter.use(requireAuth);

function getEmulationConfig(): EmulationConfig {
  const db = getDb();
  const row = db
    .prepare("SELECT value FROM system_settings WHERE key = 'emulation_config_json'")
    .get() as { value: string } | undefined;
  if (!row) return DEFAULT_EMULATION_CONFIG;
  try {
    return { ...DEFAULT_EMULATION_CONFIG, ...JSON.parse(row.value) };
  } catch {
    return DEFAULT_EMULATION_CONFIG;
  }
}

// ---------- VIOLATION TYPES & VIOLATIONS ----------
operationsRouter.get('/violation-types', (_req, res) => {
  const db = getDb();
  res.json({ types: db.prepare('SELECT * FROM violation_types ORDER BY code ASC').all() });
});

operationsRouter.post('/violation-types', requirePermission('violations', 'create'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { code, name, category, deductionPoints, targetScope } = req.body as {
    code?: string;
    name?: string;
    category?: string;
    deductionPoints?: number;
    targetScope?: string;
  };
  if (!code?.trim() || !name?.trim()) {
    res.status(400).json({ error: 'Mã và tên loại vi phạm là bắt buộc.' });
    return;
  }
  db.prepare(`
    INSERT INTO violation_types (code, name, category, deduction_points, target_scope, is_active)
    VALUES (?, ?, ?, ?, ?, 1)
  `).run(
    code.trim().toUpperCase(),
    name.trim(),
    category || 'Nề nếp',
    Number(deductionPoints) || 0.5,
    targetScope || 'Cả hai',
  );
  logAudit(db, req.authUser!.id, req.authUser!.username, 'CREATE_VTYPE', 'violations', code, `Thêm loại vi phạm ${name}`);
  res.json({ ok: true });
});

operationsRouter.put('/violation-types/:id', requirePermission('violations', 'edit'), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { name, category, deductionPoints, targetScope, isActive } = req.body as {
    name?: string;
    category?: string;
    deductionPoints?: number;
    targetScope?: string;
    isActive?: boolean;
  };
  db.prepare(`
    UPDATE violation_types SET
      name = COALESCE(?, name),
      category = COALESCE(?, category),
      deduction_points = COALESCE(?, deduction_points),
      target_scope = COALESCE(?, target_scope),
      is_active = COALESCE(?, is_active)
    WHERE id = ?
  `).run(
    name?.trim() || null,
    category || null,
    deductionPoints !== undefined ? Number(deductionPoints) : null,
    targetScope || null,
    isActive !== undefined ? (isActive ? 1 : 0) : null,
    id,
  );
  res.json({ ok: true });
});

operationsRouter.get('/violations', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const u = req.authUser!;
  const canViewAll = hasPermission(u, 'violations', 'view') || hasPermission(u, 'emulation', 'view');
  if (!canViewAll) {
    res.status(403).json({ error: 'Không có quyền xem nhật ký vi phạm.' });
    return;
  }

  const weekId = Number(req.query.weekId) || 0;
  const teamId = Number(req.query.teamId) || 0;

  let sql = `
    SELECT v.*, t.name as team_name, vt.name as violation_name, vt.code as violation_code,
           m.full_name as member_name, m.student_code, w.name as week_name
    FROM violations v
    JOIN teams t ON t.id = v.team_id
    JOIN violation_types vt ON vt.id = v.violation_type_id
    JOIN school_weeks w ON w.id = v.week_id
    LEFT JOIN members m ON m.id = v.member_id
    WHERE 1=1
  `;
  const params: Array<string | number> = [];

  // Strict RBAC scope enforcement:
  // Chi đội trưởng CANNOT see individual student violations!
  if (u.primaryRoleCode === 'chidoitruong' && !u.extraRoleCodes.includes('admin') && !u.extraRoleCodes.includes('giamthi')) {
    sql += " AND v.scope = 'Tập thể'";
    if (u.assignedTeamId) {
      sql += ' AND v.team_id = ?';
      params.push(u.assignedTeamId);
    }
  } else if (u.primaryRoleCode === 'gvcn' && u.assignedTeamId) {
    sql += ' AND v.team_id = ?';
    params.push(u.assignedTeamId);
  } else if (u.primaryRoleCode === 'giamthi' && !u.extraRoleCodes.includes('admin')) {
    sql += ' AND v.recorded_by = ?';
    params.push(u.id);
  }

  if (weekId) {
    sql += ' AND v.week_id = ?';
    params.push(weekId);
  }
  if (teamId && u.primaryRoleCode !== 'gvcn' && u.primaryRoleCode !== 'chidoitruong') {
    sql += ' AND v.team_id = ?';
    params.push(teamId);
  }
  sql += ' ORDER BY v.id DESC LIMIT 300';
  res.json({ violations: db.prepare(sql).all(...params) });
});

operationsRouter.post('/violations', requirePermission('violations', 'create'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { weekId, teamId, memberId, violationTypeId, scope, occurredDate, occurrences, note, evidenceUrl } = req.body as {
    weekId?: number;
    teamId?: number;
    memberId?: number | null;
    violationTypeId?: number;
    scope?: string;
    occurredDate?: string;
    occurrences?: number;
    note?: string;
    evidenceUrl?: string;
  };
  if (!weekId || !teamId || !violationTypeId || !occurredDate) {
    res.status(400).json({ error: 'Vui lòng chọn tuần, Chi đội, loại vi phạm và ngày xảy ra.' });
    return;
  }
  const week = db.prepare('SELECT id, school_year_id, is_locked FROM school_weeks WHERE id = ?').get(weekId) as
    | { id: number; school_year_id: number; is_locked: number }
    | undefined;
  if (!week) {
    res.status(404).json({ error: 'Tuần thi đua không tồn tại.' });
    return;
  }
  if (week.is_locked === 1) {
    res.status(400).json({ error: 'Tuần này đã chốt thi đua, không thể ghi nhận vi phạm.' });
    return;
  }
  const vType = db.prepare('SELECT deduction_points FROM violation_types WHERE id = ?').get(violationTypeId) as
    | { deduction_points: number }
    | undefined;
  if (!vType) {
    res.status(404).json({ error: 'Loại vi phạm không tồn tại.' });
    return;
  }
  const finalScope = scope === 'Cá nhân' ? 'Cá nhân' : 'Tập thể';
  if (finalScope === 'Cá nhân' && !memberId) {
    res.status(400).json({ error: 'Vi phạm cá nhân phải chọn đội viên.' });
    return;
  }
  const count = Math.max(1, Number(occurrences) || 1);
  const deducted = Math.round(vType.deduction_points * count * 100) / 100;

  // Duplicate check
  const dup = db
    .prepare(`
      SELECT id FROM violations
      WHERE week_id = ? AND team_id = ? AND COALESCE(member_id, 0) = COALESCE(?, 0)
        AND violation_type_id = ? AND occurred_date = ? AND is_cancelled = 0
    `)
    .get(weekId, teamId, memberId || null, violationTypeId, occurredDate);
  if (dup) {
    res.status(409).json({ error: 'Phát hiện bản ghi vi phạm trùng lặp trong cùng ngày.' });
    return;
  }

  const recorderRow = db.prepare('SELECT full_name FROM users WHERE id = ?').get(req.authUser!.id) as { full_name: string };
  const r = db
    .prepare(`
      INSERT INTO violations (school_year_id, week_id, team_id, member_id, violation_type_id, scope,
                              occurred_date, occurrences, deducted_points, note, evidence_url, recorded_by, recorded_by_name)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      week.school_year_id,
      weekId,
      teamId,
      finalScope === 'Cá nhân' ? (memberId ?? null) : null,
      violationTypeId,
      finalScope,
      occurredDate,
      count,
      deducted,
      (note || '').trim(),
      (evidenceUrl || '').trim(),
      req.authUser!.id,
      recorderRow.full_name,
    );
  logAudit(db, req.authUser!.id, req.authUser!.username, 'RECORD_VIOLATION', 'violations', Number(r.lastInsertRowid), `Ghi nhận vi phạm (-${deducted}đ)`);
  res.json({ ok: true, id: Number(r.lastInsertRowid), deductedPoints: deducted });
});

operationsRouter.post('/violations/:id/cancel', requirePermission('violations', 'edit'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const v = db.prepare('SELECT recorded_by, week_id FROM violations WHERE id = ?').get(id) as
    | { recorded_by: number; week_id: number }
    | undefined;
  if (!v) {
    res.status(404).json({ error: 'Bản ghi không tồn tại.' });
    return;
  }
  if (req.authUser!.primaryRoleCode !== 'admin' && v.recorded_by !== req.authUser!.id) {
    res.status(403).json({ error: 'Chỉ người ghi nhận hoặc Admin mới được hủy bản ghi này.' });
    return;
  }
  const week = db.prepare('SELECT is_locked FROM school_weeks WHERE id = ?').get(v.week_id) as { is_locked: number };
  if (week?.is_locked === 1) {
    res.status(400).json({ error: 'Tuần đã chốt, cần mở khóa tuần trước khi điều chỉnh.' });
    return;
  }
  db.prepare('UPDATE violations SET is_cancelled = 1 WHERE id = ?').run(id);
  logAudit(db, req.authUser!.id, req.authUser!.username, 'CANCEL_VIOLATION', 'violations', id, 'Hủy bản ghi vi phạm');
  res.json({ ok: true });
});

// ---------- GOOD DEEDS & MOVEMENTS ----------
operationsRouter.get('/good-deed-categories', (_req, res) => {
  const db = getDb();
  res.json({ categories: db.prepare('SELECT * FROM good_deed_categories ORDER BY id ASC').all() });
});

operationsRouter.post('/good-deed-categories', requirePermission('good_deeds', 'create'), (req, res) => {
  const db = getDb();
  const { name, bonusPoints } = req.body as { name?: string; bonusPoints?: number };
  if (!name?.trim()) {
    res.status(400).json({ error: 'Tên danh mục việc tốt là bắt buộc.' });
    return;
  }
  db.prepare('INSERT INTO good_deed_categories (name, bonus_points) VALUES (?, ?)').run(name.trim(), Number(bonusPoints) || 1);
  res.json({ ok: true });
});

operationsRouter.get('/good-deeds', requirePermission('good_deeds', 'view'), (_req, res) => {
  const db = getDb();
  const rows = db
    .prepare(`
      SELECT g.*, t.name as team_name, m.full_name as member_name, c.name as category_name, w.name as week_name
      FROM good_deeds g
      JOIN teams t ON t.id = g.team_id
      JOIN good_deed_categories c ON c.id = g.category_id
      JOIN school_weeks w ON w.id = g.week_id
      LEFT JOIN members m ON m.id = g.member_id
      ORDER BY g.id DESC LIMIT 200
    `)
    .all();
  res.json({ goodDeeds: rows });
});

operationsRouter.post('/good-deeds', requirePermission('good_deeds', 'create'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { weekId, teamId, memberId, categoryId, scope, title, recordedDate } = req.body as {
    weekId?: number;
    teamId?: number;
    memberId?: number | null;
    categoryId?: number;
    scope?: string;
    title?: string;
    recordedDate?: string;
  };
  if (!weekId || !teamId || !categoryId || !title?.trim()) {
    res.status(400).json({ error: 'Vui lòng nhập đầy đủ tuần, Chi đội, danh mục và nội dung việc tốt.' });
    return;
  }
  const week = db.prepare('SELECT school_year_id FROM school_weeks WHERE id = ?').get(weekId) as { school_year_id: number } | undefined;
  const cat = db.prepare('SELECT bonus_points FROM good_deed_categories WHERE id = ?').get(categoryId) as { bonus_points: number } | undefined;
  if (!week || !cat) {
    res.status(404).json({ error: 'Dữ liệu tuần hoặc danh mục không hợp lệ.' });
    return;
  }
  db.prepare(`
    INSERT INTO good_deeds (school_year_id, week_id, team_id, member_id, category_id, scope, title, bonus_points, recorded_date, status, recorded_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Đã duyệt', ?)
  `).run(
    week.school_year_id,
    weekId,
    teamId,
    scope === 'Cá nhân' ? memberId || null : null,
    categoryId,
    scope === 'Cá nhân' ? 'Cá nhân' : 'Tập thể',
    title.trim(),
    cat.bonus_points,
    recordedDate || new Date().toISOString().slice(0, 10),
    req.authUser!.id,
  );
  logAudit(db, req.authUser!.id, req.authUser!.username, 'CREATE_GOOD_DEED', 'good_deeds', teamId, `Ghi nhận việc tốt (+${cat.bonus_points}đ)`);
  res.json({ ok: true });
});

operationsRouter.get('/movements', requirePermission('good_deeds', 'view'), (_req, res) => {
  const db = getDb();
  const movements = db.prepare('SELECT * FROM movements ORDER BY id DESC').all();
  const participations = db
    .prepare(`
      SELECT mp.*, t.name as team_name, m.title as movement_title, w.name as week_name
      FROM movement_participations mp
      JOIN teams t ON t.id = mp.team_id
      JOIN movements m ON m.id = mp.movement_id
      LEFT JOIN school_weeks w ON w.id = mp.week_id
      ORDER BY mp.id DESC
    `)
    .all();
  res.json({ movements, participations });
});

operationsRouter.post('/movements', requirePermission('good_deeds', 'create'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { title, description, startDate, endDate, targetMetric, bonusPoints } = req.body as {
    title?: string;
    description?: string;
    startDate?: string;
    endDate?: string;
    targetMetric?: string;
    bonusPoints?: number;
  };
  if (!title?.trim() || !startDate || !endDate) {
    res.status(400).json({ error: 'Tên phong trào và thời gian bắt đầu/kết thúc là bắt buộc.' });
    return;
  }
  const sy = db.prepare('SELECT id FROM school_years WHERE is_current = 1 LIMIT 1').get() as { id: number };
  db.prepare(`
    INSERT INTO movements (school_year_id, title, description, start_date, end_date, target_metric, bonus_points, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'Đang diễn ra')
  `).run(sy.id, title.trim(), description || '', startDate, endDate, targetMetric || '', Number(bonusPoints) || 1.5);
  res.json({ ok: true });
});

operationsRouter.post('/movements/:id/participate', requirePermission('good_deeds', 'create'), (req, res) => {
  const db = getDb();
  const movementId = Number(req.params.id);
  const { teamId, weekId, resultSummary, evidenceUrl } = req.body as {
    teamId?: number;
    weekId?: number;
    resultSummary?: string;
    evidenceUrl?: string;
  };
  if (!teamId) {
    res.status(400).json({ error: 'Vui lòng chọn Chi đội.' });
    return;
  }
  const mv = db.prepare('SELECT bonus_points FROM movements WHERE id = ?').get(movementId) as { bonus_points: number } | undefined;
  db.prepare(`
    INSERT INTO movement_participations (movement_id, team_id, week_id, result_summary, evidence_url, awarded_points, status)
    VALUES (?, ?, ?, ?, ?, ?, 'Chờ duyệt')
  `).run(movementId, teamId, weekId || null, resultSummary || '', evidenceUrl || '', mv?.bonus_points ?? 1);
  res.json({ ok: true });
});

operationsRouter.post('/movement-participations/:id/approve', requirePermission('good_deeds', 'approve'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { status, awardedPoints } = req.body as { status?: string; awardedPoints?: number };
  db.prepare('UPDATE movement_participations SET status = ?, awarded_points = COALESCE(?, awarded_points) WHERE id = ?').run(
    status === 'Từ chối' ? 'Từ chối' : 'Đã duyệt',
    awardedPoints !== undefined ? Number(awardedPoints) : null,
    id,
  );
  logAudit(db, req.authUser!.id, req.authUser!.username, 'APPROVE_MOVEMENT', 'good_deeds', id, `Duyệt kết quả phong trào (${status})`);
  res.json({ ok: true });
});

// ---------- EMULATION SCORING, LOCK/UNLOCK & PUBLISHING ----------
operationsRouter.get('/emulation/week/:weekId', requirePermission('emulation', 'view'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const weekId = Number(req.params.weekId);
  const week = db.prepare('SELECT * FROM school_weeks WHERE id = ?').get(weekId) as
    | { id: number; school_year_id: number; week_number: number; name: string; is_locked: number; is_holiday: number }
    | undefined;
  if (!week) {
    res.status(404).json({ error: 'Tuần thi đua không tồn tại.' });
    return;
  }

  const teams = db
    .prepare('SELECT * FROM teams WHERE school_year_id = ? AND is_archived = 0 ORDER BY grade ASC, name ASC')
    .all(week.school_year_id) as Array<{
    id: number;
    name: string;
    grade: number;
    emulation_group: string;
  }>;

  const entries = db.prepare('SELECT * FROM emulation_entries WHERE week_id = ?').all(weekId) as Array<{
    team_id: number;
    so_dau_bai_score: number;
    total_periods: number;
    manual_bonus: number;
    manual_deduction: number;
    note: string;
  }>;
  const entryMap = new Map(entries.map((e) => [e.team_id, e]));

  const violations = db
    .prepare('SELECT id, team_id, deducted_points, scope, note FROM violations WHERE week_id = ? AND is_cancelled = 0')
    .all(weekId) as Array<{ id: number; team_id: number; deducted_points: number; scope: string; note: string }>;

  const goodDeeds = db
    .prepare("SELECT id, team_id, bonus_points, title FROM good_deeds WHERE week_id = ? AND status = 'Đã duyệt'")
    .all(weekId) as Array<{ id: number; team_id: number; bonus_points: number; title: string }>;

  const movementParts = db
    .prepare("SELECT id, team_id, awarded_points FROM movement_participations WHERE week_id = ? AND status = 'Đã duyệt'")
    .all(weekId) as Array<{ id: number; team_id: number; awarded_points: number }>;

  // Previous week rank for delta comparison
  let prevRankMap = new Map<number, number>();
  if (week.week_number > 1) {
    const prevWeek = db
      .prepare('SELECT name FROM school_weeks WHERE school_year_id = ? AND week_number = ?')
      .get(week.school_year_id, week.week_number - 1) as { name: string } | undefined;
    if (prevWeek) {
      const prevPub = db
        .prepare("SELECT rankings_json FROM emulation_publications WHERE school_year_id = ? AND scope_type = 'Tuần' AND scope_ref = ? ORDER BY id DESC LIMIT 1")
        .get(week.school_year_id, prevWeek.name) as { rankings_json: string } | undefined;
      if (prevPub) {
        try {
          const parsed = JSON.parse(prevPub.rankings_json) as Array<{ teamId: number; rank: number }>;
          prevRankMap = new Map(parsed.map((r) => [r.teamId, r.rank]));
        } catch {
          // ignore
        }
      }
    }
  }

  const config = getEmulationConfig();
  const inputs = teams.map((t) => {
    const e = entryMap.get(t.id);
    return {
      teamId: t.id,
      teamName: t.name,
      grade: t.grade,
      emulationGroup: t.emulation_group,
      soDauBaiScore: e ? e.so_dau_bai_score : 10,
      totalPeriods: e ? e.total_periods : 25,
      manualBonus: e ? e.manual_bonus : 0,
      manualDeduction: e ? e.manual_deduction : 0,
      violationRecords: violations
        .filter((v) => v.team_id === t.id)
        .map((v) => ({ id: v.id, deductedPoints: v.deducted_points })),
      goodDeedRecords: goodDeeds
        .filter((g) => g.team_id === t.id)
        .map((g) => ({ id: g.id, bonusPoints: g.bonus_points })),
      movementRecords: movementParts
        .filter((m) => m.team_id === t.id)
        .map((m) => ({ id: m.id, awardedPoints: m.awarded_points })),
      previousRank: prevRankMap.get(t.id) ?? null,
    };
  });

  const rankings = computeWeeklyRankings(inputs, config);
  const missingEntryTeamIds = teams.filter((t) => !entryMap.has(t.id)).map((t) => t.id);

  // Scoped details for GVCN / Chi đội trưởng
  const u = req.authUser!;
  const isScoped = (u.primaryRoleCode === 'gvcn' || u.primaryRoleCode === 'chidoitruong') && !u.extraRoleCodes.includes('admin');
  const myTeamDetails = isScoped && u.assignedTeamId
    ? {
        teamId: u.assignedTeamId,
        goodDeeds: goodDeeds.filter((g) => g.team_id === u.assignedTeamId),
        violations: violations.filter((v) =>
          v.team_id === u.assignedTeamId &&
          (u.primaryRoleCode === 'gvcn' || v.scope === 'Tập thể'),
        ),
      }
    : null;

  res.json({
    week,
    config,
    rankings,
    missingEntryTeamIds,
    myTeamDetails,
  });
});

operationsRouter.post('/emulation/score', requirePermission('emulation', 'edit'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { weekId, teamId, soDauBaiScore, totalPeriods, manualBonus, manualDeduction, note } = req.body as {
    weekId?: number;
    teamId?: number;
    soDauBaiScore?: number;
    totalPeriods?: number;
    manualBonus?: number;
    manualDeduction?: number;
    note?: string;
  };
  if (!weekId || !teamId) {
    res.status(400).json({ error: 'Thiếu tuần hoặc Chi đội.' });
    return;
  }
  const week = db.prepare('SELECT school_year_id, is_locked FROM school_weeks WHERE id = ?').get(weekId) as
    | { school_year_id: number; is_locked: number }
    | undefined;
  if (!week) {
    res.status(404).json({ error: 'Tuần không tồn tại.' });
    return;
  }
  if (week.is_locked === 1) {
    res.status(400).json({ error: 'Tuần thi đua đã chốt, không thể chỉnh sửa.' });
    return;
  }
  db.prepare(`
    INSERT INTO emulation_entries (school_year_id, week_id, team_id, so_dau_bai_score, total_periods, manual_bonus, manual_deduction, note, updated_by, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(week_id, team_id) DO UPDATE SET
      so_dau_bai_score = excluded.so_dau_bai_score,
      total_periods = excluded.total_periods,
      manual_bonus = excluded.manual_bonus,
      manual_deduction = excluded.manual_deduction,
      note = excluded.note,
      updated_by = excluded.updated_by,
      updated_at = datetime('now')
  `).run(
    week.school_year_id,
    weekId,
    teamId,
    Number(soDauBaiScore ?? 10),
    Number(totalPeriods ?? 25),
    Number(manualBonus ?? 0),
    Number(manualDeduction ?? 0),
    (note || '').trim(),
    req.authUser!.id,
  );
  logAudit(db, req.authUser!.id, req.authUser!.username, 'SCORE_EMULATION', 'emulation', `${weekId}:${teamId}`, `Cập nhật điểm thi đua SĐB=${soDauBaiScore}`);
  res.json({ ok: true });
});

operationsRouter.post('/emulation/week/:weekId/lock', requirePermission('emulation', 'approve'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const weekId = Number(req.params.weekId);
  db.prepare("UPDATE school_weeks SET is_locked = 1, locked_at = datetime('now'), locked_by = ? WHERE id = ?").run(
    req.authUser!.id,
    weekId,
  );
  const week = db.prepare('SELECT name FROM school_weeks WHERE id = ?').get(weekId) as { name: string };
  db.prepare("INSERT INTO notifications (title, body, target_scope, is_important, created_by) VALUES (?, ?, 'all', 1, ?)").run(
    `Đã chốt điểm thi đua ${week?.name || ''}`,
    `Bảng điểm thi đua ${week?.name || ''} đã được kiểm tra và chốt số liệu chính thức.`,
    req.authUser!.id,
  );
  logAudit(db, req.authUser!.id, req.authUser!.username, 'LOCK_WEEK', 'emulation', weekId, `Chốt tuần thi đua ${week?.name}`);
  res.json({ ok: true });
});

operationsRouter.post('/emulation/week/:weekId/unlock', requirePermission('emulation', 'approve'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const weekId = Number(req.params.weekId);
  const { reason } = req.body as { reason?: string };
  if (!reason?.trim()) {
    res.status(400).json({ error: 'Bắt buộc nhập lý do khi mở khóa tuần thi đua đã chốt.' });
    return;
  }
  if (req.authUser!.primaryRoleCode !== 'admin' && !req.authUser!.extraRoleCodes.includes('admin')) {
    res.status(403).json({ error: 'Chỉ Admin mới có quyền mở lại tuần đã chốt.' });
    return;
  }
  db.prepare('UPDATE school_weeks SET is_locked = 0 WHERE id = ?').run(weekId);
  logAudit(db, req.authUser!.id, req.authUser!.username, 'UNLOCK_WEEK', 'emulation', weekId, `Mở khóa tuần: ${reason.trim()}`);
  res.json({ ok: true });
});

operationsRouter.get('/emulation/publications', requirePermission('emulation', 'view'), (_req, res) => {
  const db = getDb();
  const rows = db.prepare('SELECT * FROM emulation_publications ORDER BY id DESC LIMIT 50').all() as Array<Record<string, unknown>>;
  res.json({
    publications: rows.map((p) => ({ ...p, rankings: JSON.parse(String(p.rankings_json || '[]')) })),
  });
});

operationsRouter.post('/emulation/publish', requirePermission('emulation', 'publish'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { schoolYearId, scopeType, scopeRef, title, status, scheduledAt, rankings } = req.body as {
    schoolYearId?: number;
    scopeType?: string;
    scopeRef?: string;
    title?: string;
    status?: string;
    scheduledAt?: string;
    rankings?: unknown[];
  };
  if (!title?.trim() || !scopeRef?.trim() || !Array.isArray(rankings)) {
    res.status(400).json({ error: 'Thiếu tiêu đề, phạm vi hoặc bảng xếp hạng.' });
    return;
  }
  const syId = schoolYearId || ((db.prepare('SELECT id FROM school_years WHERE is_current = 1 LIMIT 1').get() as { id: number }).id);
  const st = status || 'Đã công bố';
  const pubAt = st === 'Đã công bố' ? new Date().toISOString() : null;
  const r = db
    .prepare(`
      INSERT INTO emulation_publications (school_year_id, scope_type, scope_ref, title, status, scheduled_at, published_at, rankings_json, published_by)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(syId, scopeType || 'Tuần', scopeRef.trim(), title.trim(), st, scheduledAt || null, pubAt, JSON.stringify(rankings), req.authUser!.id);
  logAudit(db, req.authUser!.id, req.authUser!.username, 'PUBLISH_EMULATION', 'emulation', Number(r.lastInsertRowid), `${st}: ${title}`);
  res.json({ ok: true, id: Number(r.lastInsertRowid) });
});

operationsRouter.put('/emulation/publications/:id', requirePermission('emulation', 'publish'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { status } = req.body as { status?: string };
  if (!status) {
    res.status(400).json({ error: 'Thiếu trạng thái mới.' });
    return;
  }
  const pubAt = status === 'Đã công bố' ? new Date().toISOString() : null;
  db.prepare('UPDATE emulation_publications SET status = ?, published_at = COALESCE(?, published_at) WHERE id = ?').run(status, pubAt, id);
  logAudit(db, req.authUser!.id, req.authUser!.username, 'UPDATE_EMULATION_PUB', 'emulation', id, `Đổi trạng thái công bố: ${status}`);
  res.json({ ok: true });
});

// ---------- TRAINING PROGRAM & SPECIALIST BADGES ----------
operationsRouter.get('/training', requirePermission('training', 'view'), (_req, res) => {
  const db = getDb();
  const badges = db.prepare('SELECT * FROM specialist_badges ORDER BY id ASC').all();
  const records = db
    .prepare(`
      SELECT tr.*, m.full_name as member_name, m.student_code, t.name as team_name, sb.name as badge_name, sb.level
      FROM member_training_records tr
      JOIN members m ON m.id = tr.member_id
      LEFT JOIN teams t ON t.id = m.team_id
      JOIN specialist_badges sb ON sb.id = tr.badge_id
      ORDER BY tr.id DESC
    `)
    .all();
  res.json({ badges, records });
});

operationsRouter.post('/badges', requirePermission('training', 'create'), (req, res) => {
  const db = getDb();
  const { name, level, criteria } = req.body as { name?: string; level?: string; criteria?: string };
  if (!name?.trim()) {
    res.status(400).json({ error: 'Tên chuyên hiệu là bắt buộc.' });
    return;
  }
  db.prepare('INSERT INTO specialist_badges (name, level, criteria) VALUES (?, ?, ?)').run(
    name.trim(),
    level || 'Hạng Ba',
    criteria || '',
  );
  res.json({ ok: true });
});

operationsRouter.post('/training-records', requirePermission('training', 'create'), (req, res) => {
  const db = getDb();
  const { memberId, badgeId, score, status } = req.body as {
    memberId?: number;
    badgeId?: number;
    score?: number;
    status?: string;
  };
  if (!memberId || !badgeId) {
    res.status(400).json({ error: 'Vui lòng chọn đội viên và chuyên hiệu.' });
    return;
  }
  const sy = db.prepare('SELECT id FROM school_years WHERE is_current = 1 LIMIT 1').get() as { id: number };
  db.prepare(`
    INSERT INTO member_training_records (member_id, badge_id, school_year_id, score, status, completed_at)
    VALUES (?, ?, ?, ?, ?, ?)
    ON CONFLICT(member_id, badge_id, school_year_id) DO UPDATE SET
      score = excluded.score,
      status = excluded.status,
      completed_at = excluded.completed_at
  `).run(
    memberId,
    badgeId,
    sy.id,
    Number(score) || 0,
    status === 'Hoàn thành' ? 'Hoàn thành' : 'Đang rèn luyện',
    status === 'Hoàn thành' ? new Date().toISOString() : null,
  );
  res.json({ ok: true });
});
