import crypto from 'node:crypto';
import { Router } from 'express';
import { getDb, logAudit } from '../db.ts';
import { requireAuth, requirePermission, type AuthenticatedRequest } from '../middleware.ts';
import { generateQrToken, hasPermission } from '../security.ts';

export const eventsAndToolsRouter = Router();
eventsAndToolsRouter.use(requireAuth);

// ---------- CONTESTS, CANDIDATES, CRITERIA, JURY SCORING, DRAWS ----------
eventsAndToolsRouter.get('/contests', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const u = req.authUser!;
  if (!hasPermission(u, 'contests', 'view') && !hasPermission(u, 'jury_scoring', 'view') && !hasPermission(u, 'draw_tools', 'view')) {
    res.status(403).json({ error: 'Không có quyền xem hội thi.' });
    return;
  }
  let contests = db.prepare('SELECT * FROM contests ORDER BY id DESC').all() as Array<Record<string, unknown>>;
  if (
    (u.primaryRoleCode === 'bgk' || u.primaryRoleCode === 'btc') &&
    !u.extraRoleCodes.includes('admin') &&
    u.assignedContestIds.length > 0
  ) {
    const allowed = new Set(u.assignedContestIds);
    contests = contests.filter((c) => allowed.has(Number(c.id)));
  }
  res.json({
    contests: contests.map((c) => ({
      ...c,
      rounds: JSON.parse(String(c.rounds_json || '["Vòng 1"]')),
    })),
  });
});

eventsAndToolsRouter.post('/contests', requirePermission('contests', 'create'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const {
    title,
    category,
    description,
    rules,
    targetAudience,
    mode,
    startDate,
    endDate,
    regOpenAt,
    regCloseAt,
    location,
    bannerUrl,
    rounds,
    scoringAggregation,
  } = req.body as Record<string, unknown>;
  if (!String(title || '').trim() || !startDate || !endDate) {
    res.status(400).json({ error: 'Tên hội thi và thời gian tổ chức là bắt buộc.' });
    return;
  }
  const sy = db.prepare('SELECT id FROM school_years WHERE is_current = 1 LIMIT 1').get() as { id: number };
  const r = db
    .prepare(`
      INSERT INTO contests (school_year_id, title, category, description, rules, target_audience, mode,
                            start_date, end_date, reg_open_at, reg_close_at, location, banner_url, rounds_json, scoring_aggregation)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      sy.id,
      String(title).trim(),
      String(category || 'Hội thi Đội'),
      String(description || ''),
      String(rules || ''),
      String(targetAudience || 'Đội viên khối 6-9'),
      mode === 'Tập thể' ? 'Tập thể' : 'Cá nhân',
      String(startDate),
      String(endDate),
      String(regOpenAt || ''),
      String(regCloseAt || ''),
      String(location || ''),
      String(bannerUrl || '/src/assets/images/contest_chihuy_doi_1796967644538.jpg'),
      JSON.stringify(Array.isArray(rounds) && rounds.length ? rounds : ['Vòng 1']),
      scoringAggregation === 'sum' ? 'sum' : 'average',
    );
  const contestId = Number(r.lastInsertRowid);
  // Default rubric criterion so scoring works right away
  db.prepare('INSERT INTO contest_criteria (contest_id, name, max_score, weight, sort_order) VALUES (?, ?, 10, 1, 1)').run(
    contestId,
    'Điểm thực hành & kỹ năng chuyên môn',
  );
  logAudit(db, req.authUser!.id, req.authUser!.username, 'CREATE_CONTEST', 'contests', contestId, `Tạo hội thi ${String(title)}`);
  res.json({ ok: true, id: contestId });
});

eventsAndToolsRouter.get('/contests/:id/detail', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const contestId = Number(req.params.id);
  const contest = db.prepare('SELECT * FROM contests WHERE id = ?').get(contestId) as Record<string, unknown> | undefined;
  if (!contest) {
    res.status(404).json({ error: 'Hội thi không tồn tại.' });
    return;
  }
  const candidates = db.prepare('SELECT * FROM contest_candidates WHERE contest_id = ? ORDER BY id ASC').all(contestId);
  const criteria = db.prepare('SELECT * FROM contest_criteria WHERE contest_id = ? ORDER BY sort_order ASC').all(contestId);
  const scores = db
    .prepare(`
      SELECT cs.*, u.full_name as judge_name
      FROM contest_scores cs
      JOIN users u ON u.id = cs.judge_user_id
      WHERE cs.contest_id = ?
    `)
    .all(contestId);
  const draws = db.prepare('SELECT * FROM contest_draws WHERE contest_id = ? ORDER BY id DESC').all(contestId);

  res.json({
    contest: { ...contest, rounds: JSON.parse(String(contest.rounds_json || '["Vòng 1"]')) },
    candidates,
    criteria,
    scores,
    draws,
  });
});

eventsAndToolsRouter.post('/contests/:id/candidates', requirePermission('contests', 'create'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const contestId = Number(req.params.id);
  const { memberId, teamId, sbd, fullName, unitName, groupName, roomName } = req.body as {
    memberId?: number | null;
    teamId?: number | null;
    sbd?: string;
    fullName?: string;
    unitName?: string;
    groupName?: string;
    roomName?: string;
  };
  if (!fullName?.trim()) {
    res.status(400).json({ error: 'Tên thí sinh/đội thi là bắt buộc.' });
    return;
  }
  const count = (db.prepare('SELECT COUNT(*) as c FROM contest_candidates WHERE contest_id = ?').get(contestId) as { c: number }).c;
  const finalSbd = (sbd || `TS${String(count + 1).padStart(3, '0')}`).trim().toUpperCase();
  const lookupCode = `HG${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
  const qrToken = generateQrToken('TS');
  const r = db
    .prepare(`
      INSERT INTO contest_candidates (contest_id, member_id, team_id, sbd, lookup_code, full_name, unit_name, group_name, room_name, qr_token, approval_status)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Đã duyệt')
    `)
    .run(
      contestId,
      memberId || null,
      teamId || null,
      finalSbd,
      lookupCode,
      fullName.trim(),
      (unitName || '').trim(),
      groupName || 'Bảng A',
      roomName || 'Phòng 1',
      qrToken,
    );
  logAudit(db, req.authUser!.id, req.authUser!.username, 'ADD_CANDIDATE', 'contests', contestId, `Thêm thí sinh ${fullName} (${finalSbd})`);
  res.json({ ok: true, id: Number(r.lastInsertRowid), sbd: finalSbd, lookupCode, qrToken });
});

eventsAndToolsRouter.post('/contests/:id/candidates/batch', requirePermission('contests', 'create'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const contestId = Number(req.params.id);
  const { items } = req.body as {
    items?: Array<{ sbd?: string; fullName: string; unitName?: string; groupName?: string; roomName?: string }>;
  };
  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: 'Danh sách thí sinh trống.' });
    return;
  }
  let count = (db.prepare('SELECT COUNT(*) as c FROM contest_candidates WHERE contest_id = ?').get(contestId) as { c: number }).c;
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO contest_candidates (contest_id, sbd, lookup_code, full_name, unit_name, group_name, room_name, qr_token, approval_status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Đã duyệt')
  `);
  let added = 0;
  for (const item of items) {
    if (!item.fullName?.trim()) continue;
    count++;
    const sbd = (item.sbd || `TS${String(count).padStart(3, '0')}`).trim().toUpperCase();
    const lookupCode = `HG${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
    stmt.run(
      contestId,
      sbd,
      lookupCode,
      item.fullName.trim(),
      (item.unitName || '').trim(),
      item.groupName || 'Bảng A',
      item.roomName || 'Phòng 1',
      generateQrToken('TS'),
    );
    added++;
  }
  res.json({ ok: true, added });
});

eventsAndToolsRouter.put('/contests/:id/candidates/:candId', requirePermission('contests', 'edit'), (req, res) => {
  const db = getDb();
  const candId = Number(req.params.candId);
  const { approvalStatus, prize, groupName, roomName, appealNote, finalScore, finalRank } = req.body as Record<string, unknown>;
  db.prepare(`
    UPDATE contest_candidates SET
      approval_status = COALESCE(?, approval_status),
      prize = COALESCE(?, prize),
      group_name = COALESCE(?, group_name),
      room_name = COALESCE(?, room_name),
      appeal_note = COALESCE(?, appeal_note),
      final_score = COALESCE(?, final_score),
      final_rank = COALESCE(?, final_rank)
    WHERE id = ?
  `).run(
    approvalStatus ? String(approvalStatus) : null,
    prize !== undefined ? String(prize) : null,
    groupName ? String(groupName) : null,
    roomName ? String(roomName) : null,
    appealNote !== undefined ? String(appealNote) : null,
    finalScore !== undefined ? Number(finalScore) : null,
    finalRank !== undefined ? Number(finalRank) : null,
    candId,
  );
  res.json({ ok: true });
});

eventsAndToolsRouter.delete('/contests/:id/candidates/:candId', requirePermission('contests', 'delete'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const contestId = Number(req.params.id);
  const candId = Number(req.params.candId);
  const cand = db.prepare('SELECT full_name, sbd FROM contest_candidates WHERE id = ? AND contest_id = ?').get(candId, contestId) as
    | { full_name: string; sbd: string }
    | undefined;
  if (!cand) {
    res.status(404).json({ error: 'Thí sinh không tồn tại.' });
    return;
  }
  // Delete candidate AND wipe attendance rows immediately so QR is dead & stats update!
  db.prepare("DELETE FROM qr_attendance WHERE entity_type = 'contest' AND entity_id = ? AND target_id = ?").run(contestId, candId);
  db.prepare('DELETE FROM contest_candidates WHERE id = ?').run(candId);
  logAudit(db, req.authUser!.id, req.authUser!.username, 'DELETE_CANDIDATE', 'contests', contestId, `Xóa thí sinh ${cand.full_name} (${cand.sbd}) và vô hiệu hóa QR`);
  res.json({ ok: true });
});

eventsAndToolsRouter.post('/contests/:id/criteria', requirePermission('contests', 'edit'), (req, res) => {
  const db = getDb();
  const contestId = Number(req.params.id);
  const { name, maxScore, weight } = req.body as { name?: string; maxScore?: number; weight?: number };
  if (!name?.trim()) {
    res.status(400).json({ error: 'Tên tiêu chí là bắt buộc.' });
    return;
  }
  const order = (db.prepare('SELECT COUNT(*) as c FROM contest_criteria WHERE contest_id = ?').get(contestId) as { c: number }).c + 1;
  db.prepare('INSERT INTO contest_criteria (contest_id, name, max_score, weight, sort_order) VALUES (?, ?, ?, ?, ?)').run(
    contestId,
    name.trim(),
    Number(maxScore) || 10,
    Number(weight) || 1,
    order,
  );
  res.json({ ok: true });
});

// Jury Scoring (BGK or Admin)
eventsAndToolsRouter.post('/contests/:id/scores', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const u = req.authUser!;
  if (!hasPermission(u, 'jury_scoring', 'score') && !hasPermission(u, 'contests', 'score')) {
    res.status(403).json({ error: 'Không có quyền chấm điểm hội thi.' });
    return;
  }
  const contestId = Number(req.params.id);
  if (
    u.primaryRoleCode === 'bgk' &&
    !u.extraRoleCodes.includes('admin') &&
    u.assignedContestIds.length > 0 &&
    !u.assignedContestIds.includes(contestId)
  ) {
    res.status(403).json({ error: 'Bạn không được phân công chấm hội thi này.' });
    return;
  }

  const { candidateId, roundName, criteriaScores, comment, submit } = req.body as {
    candidateId?: number;
    roundName?: string;
    criteriaScores?: Record<string, number>;
    comment?: string;
    submit?: boolean;
  };
  if (!candidateId) {
    res.status(400).json({ error: 'Thiếu thí sinh.' });
    return;
  }
  const round = roundName || 'Vòng 1';
  const existing = db
    .prepare('SELECT is_submitted FROM contest_scores WHERE contest_id = ? AND candidate_id = ? AND judge_user_id = ? AND round_name = ?')
    .get(contestId, candidateId, u.id, round) as { is_submitted: number } | undefined;

  if (existing?.is_submitted === 1 && u.primaryRoleCode !== 'admin') {
    res.status(400).json({ error: 'Bảng điểm đã nộp và khóa, không thể sửa.' });
    return;
  }

  const criteria = db.prepare('SELECT id, weight FROM contest_criteria WHERE contest_id = ?').all(contestId) as Array<{
    id: number;
    weight: number;
  }>;
  let total = 0;
  const scoresMap = criteriaScores || {};
  for (const c of criteria) {
    total += (Number(scoresMap[String(c.id)]) || 0) * c.weight;
  }
  total = Math.round(total * 100) / 100;

  db.prepare(`
    INSERT INTO contest_scores (contest_id, candidate_id, judge_user_id, round_name, criteria_scores_json, total_score, comment, is_submitted, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(contest_id, candidate_id, judge_user_id, round_name) DO UPDATE SET
      criteria_scores_json = excluded.criteria_scores_json,
      total_score = excluded.total_score,
      comment = excluded.comment,
      is_submitted = excluded.is_submitted,
      updated_at = datetime('now')
  `).run(contestId, candidateId, u.id, round, JSON.stringify(scoresMap), total, (comment || '').trim(), submit ? 1 : 0);

  // Re-aggregate candidate final score & rank across submitted judges
  const contest = db.prepare('SELECT scoring_aggregation FROM contests WHERE id = ?').get(contestId) as { scoring_aggregation: string };
  const allCand = db.prepare('SELECT id FROM contest_candidates WHERE contest_id = ?').all(contestId) as Array<{ id: number }>;
  const scoredList: Array<{ id: number; score: number }> = [];
  for (const cand of allCand) {
    const jScores = db
      .prepare('SELECT total_score FROM contest_scores WHERE contest_id = ? AND candidate_id = ?')
      .all(contestId, cand.id) as Array<{ total_score: number }>;
    if (jScores.length > 0) {
      const sum = jScores.reduce((acc, s) => acc + s.total_score, 0);
      const agg = contest.scoring_aggregation === 'sum' ? sum : sum / jScores.length;
      const rounded = Math.round(agg * 100) / 100;
      scoredList.push({ id: cand.id, score: rounded });
    }
  }
  scoredList.sort((a, b) => b.score - a.score);
  scoredList.forEach((item, idx) => {
    db.prepare('UPDATE contest_candidates SET final_score = ?, final_rank = ? WHERE id = ?').run(item.score, idx + 1, item.id);
  });

  logAudit(db, u.id, u.username, submit ? 'SUBMIT_SCORE' : 'DRAFT_SCORE', 'jury_scoring', `${contestId}:${candidateId}`, `Chấm điểm: ${total}`);
  res.json({ ok: true, totalScore: total });
});

eventsAndToolsRouter.post('/contests/:id/publish-results', requirePermission('contests', 'publish'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const contestId = Number(req.params.id);
  const { published, lookupOpen, scheduledAt } = req.body as {
    published?: boolean;
    lookupOpen?: boolean;
    scheduledAt?: string;
  };
  db.prepare(`
    UPDATE contests SET
      results_published = ?,
      lookup_open = ?,
      results_scheduled_at = ?
    WHERE id = ?
  `).run(published ? 1 : 0, lookupOpen !== false ? 1 : 0, scheduledAt || null, contestId);
  logAudit(db, req.authUser!.id, req.authUser!.username, 'PUBLISH_CONTEST_RESULTS', 'contests', contestId, `Công bố kết quả hội thi (${published ? 'Mở' : 'Thu hồi'})`);
  res.json({ ok: true });
});

eventsAndToolsRouter.post('/contests/:id/draws', requirePermission('draw_tools', 'create'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const contestId = Number(req.params.id);
  const { drawType, title, data } = req.body as { drawType?: string; title?: string; data?: unknown };
  db.prepare('INSERT INTO contest_draws (contest_id, draw_type, title, data_json, created_by) VALUES (?, ?, ?, ?, ?)').run(
    contestId || null,
    drawType || 'Bốc thăm',
    title || 'Kết quả bốc thăm',
    JSON.stringify(data || {}),
    req.authUser!.id,
  );
  res.json({ ok: true });
});

// ---------- CONGRESS (ĐẠI HỘI LIÊN ĐỘI) ----------
eventsAndToolsRouter.get('/congresses', requirePermission('congress', 'view'), (_req, res) => {
  const db = getDb();
  const congresses = db.prepare('SELECT * FROM congresses ORDER BY is_active DESC, id DESC').all();
  res.json({ congresses });
});

eventsAndToolsRouter.post('/congresses', requirePermission('congress', 'create'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { title, term, theme, eventDate, location, programText } = req.body as Record<string, string>;
  if (!title?.trim() || !term?.trim() || !eventDate) {
    res.status(400).json({ error: 'Tên Đại hội, nhiệm kỳ và ngày tổ chức là bắt buộc.' });
    return;
  }
  const sy = db.prepare('SELECT id FROM school_years WHERE is_current = 1 LIMIT 1').get() as { id: number };
  const r = db
    .prepare(`
      INSERT INTO congresses (school_year_id, title, term, theme, event_date, location, banner_url, program_text, is_active)
      VALUES (?, ?, ?, ?, ?, ?, '/src/assets/images/congress_daihoi_hall_1796967644400.jpg', ?, 1)
    `)
    .run(sy.id, title.trim(), term.trim(), theme || '', eventDate, location || '', programText || '');
  logAudit(db, req.authUser!.id, req.authUser!.username, 'CREATE_CONGRESS', 'congress', Number(r.lastInsertRowid), `Tạo Đại hội ${term}`);
  res.json({ ok: true, id: Number(r.lastInsertRowid) });
});

eventsAndToolsRouter.put('/congresses/:id', requirePermission('congress', 'edit'), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { programText, summaryReport, directionText, resolutionText, minutesText, electionResults } = req.body as Record<string, unknown>;
  db.prepare(`
    UPDATE congresses SET
      program_text = COALESCE(?, program_text),
      summary_report = COALESCE(?, summary_report),
      direction_text = COALESCE(?, direction_text),
      resolution_text = COALESCE(?, resolution_text),
      minutes_text = COALESCE(?, minutes_text),
      election_results_json = COALESCE(?, election_results_json)
    WHERE id = ?
  `).run(
    programText !== undefined ? String(programText) : null,
    summaryReport !== undefined ? String(summaryReport) : null,
    directionText !== undefined ? String(directionText) : null,
    resolutionText !== undefined ? String(resolutionText) : null,
    minutesText !== undefined ? String(minutesText) : null,
    electionResults ? JSON.stringify(electionResults) : null,
    id,
  );
  res.json({ ok: true });
});

eventsAndToolsRouter.get('/congresses/:id/detail', requirePermission('congress', 'view'), (req, res) => {
  const db = getDb();
  const congressId = Number(req.params.id);
  const congress = db.prepare('SELECT * FROM congresses WHERE id = ?').get(congressId);
  if (!congress) {
    res.status(404).json({ error: 'Đại hội không tồn tại.' });
    return;
  }
  const delegates = db.prepare('SELECT * FROM congress_delegates WHERE congress_id = ? ORDER BY id ASC').all(congressId);
  const wishes = db.prepare('SELECT * FROM congress_wishes WHERE congress_id = ? ORDER BY id DESC').all(congressId);
  res.json({ congress, delegates, wishes });
});

eventsAndToolsRouter.post('/congresses/:id/delegates', requirePermission('congress', 'edit'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const congressId = Number(req.params.id);
  const { memberId, teamId, delegateCode, fullName, unitName, category, position } = req.body as {
    memberId?: number | null;
    teamId?: number | null;
    delegateCode?: string;
    fullName?: string;
    unitName?: string;
    category?: string;
    position?: string;
  };
  if (!fullName?.trim()) {
    res.status(400).json({ error: 'Họ tên đại biểu là bắt buộc.' });
    return;
  }
  const count = (db.prepare('SELECT COUNT(*) as c FROM congress_delegates WHERE congress_id = ?').get(congressId) as { c: number }).c;
  const code = (delegateCode || `DB${String(count + 1).padStart(3, '0')}`).trim().toUpperCase();
  const dup = db.prepare('SELECT id FROM congress_delegates WHERE congress_id = ? AND delegate_code = ?').get(congressId, code);
  if (dup) {
    res.status(409).json({ error: `Mã đại biểu ${code} đã tồn tại.` });
    return;
  }
  const qrToken = generateQrToken('DH');
  const r = db
    .prepare(`
      INSERT INTO congress_delegates (congress_id, member_id, team_id, delegate_code, full_name, unit_name, category, position, qr_token)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      congressId,
      memberId || null,
      teamId || null,
      code,
      fullName.trim(),
      (unitName || '').trim(),
      category || 'Đại biểu chính thức',
      position || 'Đại biểu',
      qrToken,
    );
  logAudit(db, req.authUser!.id, req.authUser!.username, 'ADD_DELEGATE', 'congress', congressId, `Thêm đại biểu ${fullName} (${code})`);
  res.json({ ok: true, id: Number(r.lastInsertRowid), delegateCode: code, qrToken });
});

eventsAndToolsRouter.post('/congresses/:id/delegates/batch', requirePermission('congress', 'edit'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const congressId = Number(req.params.id);
  const { items } = req.body as {
    items?: Array<{ delegateCode?: string; fullName: string; unitName?: string; category?: string; position?: string }>;
  };
  if (!Array.isArray(items) || items.length === 0) {
    res.status(400).json({ error: 'Danh sách nhập trống.' });
    return;
  }
  let count = (db.prepare('SELECT COUNT(*) as c FROM congress_delegates WHERE congress_id = ?').get(congressId) as { c: number }).c;
  const stmt = db.prepare(`
    INSERT OR IGNORE INTO congress_delegates (congress_id, delegate_code, full_name, unit_name, category, position, qr_token)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `);
  let added = 0;
  for (const item of items) {
    if (!item.fullName?.trim()) continue;
    count++;
    const code = (item.delegateCode || `DB${String(count).padStart(3, '0')}`).trim().toUpperCase();
    stmt.run(
      congressId,
      code,
      item.fullName.trim(),
      (item.unitName || '').trim(),
      item.category || 'Đại biểu chính thức',
      item.position || 'Đại biểu',
      generateQrToken('DH'),
    );
    added++;
  }
  res.json({ ok: true, added });
});

eventsAndToolsRouter.post('/congresses/:id/delegates/:delId/regenerate-qr', requirePermission('congress', 'edit'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const congressId = Number(req.params.id);
  const delId = Number(req.params.delId);
  const newToken = generateQrToken('DH');
  db.prepare('UPDATE congress_delegates SET qr_token = ? WHERE id = ? AND congress_id = ?').run(newToken, delId, congressId);
  db.prepare("UPDATE qr_attendance SET qr_token = ? WHERE entity_type = 'congress' AND entity_id = ? AND target_id = ?").run(
    newToken,
    congressId,
    delId,
  );
  logAudit(db, req.authUser!.id, req.authUser!.username, 'REGEN_QR', 'congress', delId, 'Tạo lại mã QR đại biểu (mã cũ đã vô hiệu)');
  res.json({ ok: true, qrToken: newToken });
});

eventsAndToolsRouter.delete('/congresses/:id/delegates/:delId', requirePermission('congress', 'edit'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const congressId = Number(req.params.id);
  const delId = Number(req.params.delId);
  const del = db.prepare('SELECT full_name, delegate_code FROM congress_delegates WHERE id = ? AND congress_id = ?').get(delId, congressId) as
    | { full_name: string; delegate_code: string }
    | undefined;
  if (!del) {
    res.status(404).json({ error: 'Đại biểu không tồn tại.' });
    return;
  }
  // Remove attendance rows immediately so QR is dead and live counts stay accurate!
  db.prepare("DELETE FROM qr_attendance WHERE entity_type = 'congress' AND entity_id = ? AND target_id = ?").run(congressId, delId);
  db.prepare('DELETE FROM congress_delegates WHERE id = ?').run(delId);
  logAudit(db, req.authUser!.id, req.authUser!.username, 'DELETE_DELEGATE', 'congress', congressId, `Xóa đại biểu ${del.full_name} (${del.delegate_code}) và vô hiệu hóa QR`);
  res.json({ ok: true });
});

eventsAndToolsRouter.post('/congresses/:id/delegates/bulk-delete', requirePermission('congress', 'edit'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const congressId = Number(req.params.id);
  const { ids } = req.body as { ids?: number[] };
  if (!Array.isArray(ids) || ids.length === 0) {
    res.status(400).json({ error: 'Chưa chọn đại biểu để xóa.' });
    return;
  }
  let removed = 0;
  for (const id of ids) {
    const delId = Number(id);
    db.prepare("DELETE FROM qr_attendance WHERE entity_type = 'congress' AND entity_id = ? AND target_id = ?").run(congressId, delId);
    const r = db.prepare('DELETE FROM congress_delegates WHERE id = ? AND congress_id = ?').run(delId, congressId);
    removed += Number(r.changes);
  }
  logAudit(db, req.authUser!.id, req.authUser!.username, 'BULK_DELETE_DELEGATES', 'congress', congressId, `Xóa ${removed} đại biểu và vô hiệu hóa QR`);
  res.json({ ok: true, removed });
});

eventsAndToolsRouter.put('/congresses/:id/wishes/:wishId', requirePermission('congress', 'approve'), (req, res) => {
  const db = getDb();
  const wishId = Number(req.params.wishId);
  const { status, message } = req.body as { status?: string; message?: string };
  db.prepare('UPDATE congress_wishes SET status = COALESCE(?, status), message = COALESCE(?, message) WHERE id = ?').run(
    status || null,
    message !== undefined ? message.trim() : null,
    wishId,
  );
  res.json({ ok: true });
});

eventsAndToolsRouter.delete('/congresses/:id/wishes/:wishId', requirePermission('congress', 'delete'), (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM congress_wishes WHERE id = ?').run(Number(req.params.wishId));
  res.json({ ok: true });
});

// ---------- REUSABLE UNIFIED QR ATTENDANCE ENGINE ----------
type AttendanceEntity = 'contest' | 'congress' | 'event' | 'club';

function loadAttendanceTargets(entityType: AttendanceEntity, entityId: number) {
  const db = getDb();
  if (entityType === 'contest') {
    return db
      .prepare(`
        SELECT id, full_name as fullName, unit_name as unitName, sbd as code, qr_token as qrToken, 'Thí sinh' as category
        FROM contest_candidates WHERE contest_id = ? AND approval_status = 'Đã duyệt'
        ORDER BY id ASC
      `)
      .all(entityId) as Array<{ id: number; fullName: string; unitName: string; code: string; qrToken: string; category: string }>;
  }
  if (entityType === 'congress') {
    return db
      .prepare(`
        SELECT id, full_name as fullName, unit_name as unitName, delegate_code as code, qr_token as qrToken, category
        FROM congress_delegates WHERE congress_id = ?
        ORDER BY id ASC
      `)
      .all(entityId) as Array<{ id: number; fullName: string; unitName: string; code: string; qrToken: string; category: string }>;
  }
  if (entityType === 'event') {
    return db
      .prepare(`
        SELECT id, full_name as fullName, unit_name as unitName, ('EV' || id) as code, qr_token as qrToken, status as category
        FROM event_participants WHERE event_id = ? AND status = 'Đã duyệt'
        ORDER BY id ASC
      `)
      .all(entityId) as Array<{ id: number; fullName: string; unitName: string; code: string; qrToken: string; category: string }>;
  }
  return db
    .prepare(`
      SELECT id, full_name as fullName, unit_name as unitName, ('CLB' || id) as code, qr_token as qrToken, role as category
      FROM club_members WHERE club_id = ?
      ORDER BY id ASC
    `)
    .all(entityId) as Array<{ id: number; fullName: string; unitName: string; code: string; qrToken: string; category: string }>;
}

eventsAndToolsRouter.get('/qr-attendance/:entityType/:entityId', (req, res) => {
  const db = getDb();
  const entityType = req.params.entityType as AttendanceEntity;
  const entityId = Number(req.params.entityId);
  const sessionLabel = String(req.query.session || 'Phiên chính');

  const targets = loadAttendanceTargets(entityType, entityId);
  const targetIds = new Set(targets.map((t) => t.id));
  const rawRecords = db
    .prepare('SELECT * FROM qr_attendance WHERE entity_type = ? AND entity_id = ? AND session_label = ?')
    .all(entityType, entityId, sessionLabel) as Array<{
    id: number;
    target_id: number;
    qr_token: string;
    status: string;
    method: string;
    checked_at: string;
  }>;

  const validRecords = rawRecords.filter((r) => targetIds.has(r.target_id));
  const recMap = new Map(validRecords.map((r) => [r.target_id, r]));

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
      attendanceId: rec?.id ?? null,
      attendanceStatus: rec?.status ?? 'Chưa điểm danh',
      method: rec?.method ?? null,
      checkedAt: rec?.checked_at ?? null,
    };
  });

  res.json({
    sessionLabel,
    stats: {
      total: targets.length,
      present,
      late,
      absent: Math.max(0, targets.length - present - late),
      byUnit,
    },
    roster,
  });
});

eventsAndToolsRouter.post('/qr-attendance/:entityType/:entityId/scan', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const entityType = req.params.entityType as AttendanceEntity;
  const entityId = Number(req.params.entityId);
  const { qrToken, targetId, sessionLabel, status, method } = req.body as {
    qrToken?: string;
    targetId?: number;
    sessionLabel?: string;
    status?: string;
    method?: string;
  };
  const session = sessionLabel || 'Phiên chính';
  const targets = loadAttendanceTargets(entityType, entityId);

  const matched = targetId
    ? targets.find((t) => t.id === Number(targetId))
    : targets.find((t) => t.qrToken.toUpperCase() === String(qrToken || '').trim().toUpperCase());

  if (!matched) {
    res.status(404).json({
      error: 'Mã QR không hợp lệ hoặc thành viên đã bị xóa khỏi danh sách.',
    });
    return;
  }

  const existing = db
    .prepare('SELECT id, checked_at, status FROM qr_attendance WHERE entity_type = ? AND entity_id = ? AND session_label = ? AND target_id = ?')
    .get(entityType, entityId, session, matched.id) as { id: number; checked_at: string; status: string } | undefined;

  if (existing && !targetId) {
    res.status(409).json({
      duplicate: true,
      target: matched,
      error: `Đã điểm danh trước đó lúc ${existing.checked_at} (${matched.fullName} - ${matched.code}).`,
    });
    return;
  }

  const attStatus = status === 'Đi trễ' ? 'Đi trễ' : status === 'Vắng mặt' ? 'Vắng mặt' : 'Có mặt';
  const attMethod = method === 'Thủ công' ? 'Thủ công' : 'QR';

  db.prepare(`
    INSERT INTO qr_attendance (entity_type, entity_id, session_label, target_id, qr_token, status, method, checked_by, checked_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(entity_type, entity_id, session_label, target_id) DO UPDATE SET
      status = excluded.status,
      method = excluded.method,
      checked_by = excluded.checked_by,
      checked_at = datetime('now')
  `).run(entityType, entityId, session, matched.id, matched.qrToken, attStatus, attMethod, req.authUser!.id);

  res.json({
    ok: true,
    target: matched,
    status: attStatus,
    checkedAt: new Date().toISOString(),
  });
});

eventsAndToolsRouter.delete('/qr-attendance/:entityType/:entityId/:targetId', (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const entityType = req.params.entityType;
  const entityId = Number(req.params.entityId);
  const targetId = Number(req.params.targetId);
  const sessionLabel = String(req.query.session || 'Phiên chính');
  db.prepare('DELETE FROM qr_attendance WHERE entity_type = ? AND entity_id = ? AND session_label = ? AND target_id = ?').run(
    entityType,
    entityId,
    sessionLabel,
    targetId,
  );
  logAudit(db, req.authUser!.id, req.authUser!.username, 'CANCEL_ATTENDANCE', entityType, targetId, 'Hủy điểm danh');
  res.json({ ok: true });
});

// ---------- EVENTS, CLUBS, DUTY & TASKS ----------
eventsAndToolsRouter.get('/events', requirePermission('events', 'view'), (_req, res) => {
  const db = getDb();
  const events = db.prepare('SELECT * FROM events ORDER BY start_at ASC').all();
  const participants = db.prepare('SELECT * FROM event_participants ORDER BY id DESC').all();
  res.json({ events, participants });
});

eventsAndToolsRouter.post('/events', requirePermission('events', 'create'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { title, eventType, description, startAt, endAt, location, organizer, maxParticipants, isPublic } = req.body as Record<string, unknown>;
  if (!String(title || '').trim() || !startAt) {
    res.status(400).json({ error: 'Tên sự kiện và thời gian là bắt buộc.' });
    return;
  }
  const sy = db.prepare('SELECT id FROM school_years WHERE is_current = 1 LIMIT 1').get() as { id: number };
  const r = db
    .prepare(`
      INSERT INTO events (school_year_id, title, event_type, description, start_at, end_at, location, organizer, max_participants, is_public)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    .run(
      sy.id,
      String(title).trim(),
      String(eventType || 'Sinh hoạt Đội'),
      String(description || ''),
      String(startAt),
      String(endAt || startAt),
      String(location || ''),
      String(organizer || 'Liên đội'),
      Number(maxParticipants) || 0,
      isPublic === false ? 0 : 1,
    );
  res.json({ ok: true, id: Number(r.lastInsertRowid) });
});

eventsAndToolsRouter.post('/events/:id/participants', requirePermission('events', 'edit'), (req, res) => {
  const db = getDb();
  const eventId = Number(req.params.id);
  const { fullName, unitName } = req.body as { fullName?: string; unitName?: string };
  if (!fullName?.trim()) {
    res.status(400).json({ error: 'Tên người tham gia là bắt buộc.' });
    return;
  }
  db.prepare("INSERT INTO event_participants (event_id, full_name, unit_name, qr_token, status) VALUES (?, ?, ?, ?, 'Đã duyệt')").run(
    eventId,
    fullName.trim(),
    (unitName || '').trim(),
    generateQrToken('EV'),
  );
  res.json({ ok: true });
});

eventsAndToolsRouter.put('/events/:id/participants/:pid', requirePermission('events', 'approve'), (req, res) => {
  const db = getDb();
  const { status } = req.body as { status?: string };
  db.prepare('UPDATE event_participants SET status = ? WHERE id = ?').run(status || 'Đã duyệt', Number(req.params.pid));
  res.json({ ok: true });
});

eventsAndToolsRouter.get('/clubs', requirePermission('clubs', 'view'), (_req, res) => {
  const db = getDb();
  const clubs = db.prepare('SELECT * FROM clubs ORDER BY id ASC').all();
  const members = db.prepare('SELECT * FROM club_members ORDER BY id ASC').all();
  res.json({ clubs, members });
});

eventsAndToolsRouter.post('/clubs', requirePermission('clubs', 'create'), (req, res) => {
  const db = getDb();
  const { name, description, scheduleText, leadName } = req.body as Record<string, string>;
  if (!name?.trim()) {
    res.status(400).json({ error: 'Tên câu lạc bộ là bắt buộc.' });
    return;
  }
  db.prepare('INSERT INTO clubs (name, description, schedule_text, lead_name) VALUES (?, ?, ?, ?)').run(
    name.trim(),
    description || '',
    scheduleText || '',
    leadName || '',
  );
  res.json({ ok: true });
});

eventsAndToolsRouter.post('/clubs/:id/members', requirePermission('clubs', 'edit'), (req, res) => {
  const db = getDb();
  const clubId = Number(req.params.id);
  const { fullName, unitName, role } = req.body as Record<string, string>;
  if (!fullName?.trim()) {
    res.status(400).json({ error: 'Họ tên thành viên là bắt buộc.' });
    return;
  }
  db.prepare('INSERT INTO club_members (club_id, full_name, unit_name, role, qr_token) VALUES (?, ?, ?, ?, ?)').run(
    clubId,
    fullName.trim(),
    unitName || '',
    role || 'Thành viên',
    generateQrToken('CLB'),
  );
  res.json({ ok: true });
});

eventsAndToolsRouter.get('/duty-tasks', requirePermission('duty_tasks', 'view'), (_req, res) => {
  const db = getDb();
  const duties = db.prepare('SELECT * FROM duty_schedules ORDER BY duty_date DESC').all();
  const tasks = db.prepare('SELECT * FROM tasks ORDER BY id DESC').all();
  res.json({ duties, tasks });
});

eventsAndToolsRouter.post('/duty-schedules', requirePermission('duty_tasks', 'create'), (req, res) => {
  const db = getDb();
  const { dutyDate, dutyType, area, targetTeams, assignedTo, note } = req.body as Record<string, string>;
  if (!dutyDate || !assignedTo?.trim()) {
    res.status(400).json({ error: 'Ngày trực và người phụ trách là bắt buộc.' });
    return;
  }
  const sy = db.prepare('SELECT id FROM school_years WHERE is_current = 1 LIMIT 1').get() as { id: number };
  db.prepare('INSERT INTO duty_schedules (school_year_id, duty_date, duty_type, area, target_teams, assigned_to, note) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
    sy.id,
    dutyDate,
    dutyType || 'Trực Sao đỏ',
    area || '',
    targetTeams || '',
    assignedTo.trim(),
    note || '',
  );
  res.json({ ok: true });
});

eventsAndToolsRouter.post('/tasks', requirePermission('duty_tasks', 'create'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { title, description, assignedRoleCode, dueDate } = req.body as Record<string, string>;
  if (!title?.trim() || !dueDate) {
    res.status(400).json({ error: 'Tên nhiệm vụ và thời hạn là bắt buộc.' });
    return;
  }
  db.prepare('INSERT INTO tasks (title, description, assigned_role_code, due_date, created_by) VALUES (?, ?, ?, ?, ?)').run(
    title.trim(),
    description || '',
    assignedRoleCode || 'bch_liendoi',
    dueDate,
    req.authUser!.id,
  );
  res.json({ ok: true });
});

eventsAndToolsRouter.put('/tasks/:id', requirePermission('duty_tasks', 'edit'), (req, res) => {
  const db = getDb();
  const { status, evidenceNote } = req.body as { status?: string; evidenceNote?: string };
  db.prepare('UPDATE tasks SET status = COALESCE(?, status), evidence_note = COALESCE(?, evidence_note) WHERE id = ?').run(
    status || null,
    evidenceNote !== undefined ? evidenceNote : null,
    Number(req.params.id),
  );
  res.json({ ok: true });
});

// ---------- FORMS/SURVEYS & ONLINE TESTS ----------
eventsAndToolsRouter.get('/forms', requirePermission('forms', 'view'), (_req, res) => {
  const db = getDb();
  const forms = db.prepare('SELECT * FROM forms ORDER BY id DESC').all() as Array<Record<string, unknown>>;
  const responses = db.prepare('SELECT * FROM form_responses ORDER BY id DESC').all() as Array<Record<string, unknown>>;
  res.json({
    forms: forms.map((f) => ({ ...f, fields: JSON.parse(String(f.fields_json || '[]')) })),
    responses: responses.map((r) => ({ ...r, answers: JSON.parse(String(r.answers_json || '{}')) })),
  });
});

eventsAndToolsRouter.post('/forms', requirePermission('forms', 'create'), (req, res) => {
  const db = getDb();
  const { title, formType, description, fields, isAnonymous, targetScope } = req.body as Record<string, unknown>;
  if (!String(title || '').trim()) {
    res.status(400).json({ error: 'Tiêu đề biểu mẫu là bắt buộc.' });
    return;
  }
  const shareCode = `BM-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  db.prepare(`
    INSERT INTO forms (title, form_type, description, fields_json, is_anonymous, target_scope, share_code)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(title).trim(),
    String(formType || 'Khảo sát'),
    String(description || ''),
    JSON.stringify(Array.isArray(fields) ? fields : []),
    isAnonymous ? 1 : 0,
    String(targetScope || 'Tất cả'),
    shareCode,
  );
  res.json({ ok: true, shareCode });
});

eventsAndToolsRouter.put('/form-responses/:id', requirePermission('forms', 'approve'), (req, res) => {
  const db = getDb();
  const { approvalStatus } = req.body as { approvalStatus?: string };
  db.prepare('UPDATE form_responses SET approval_status = ? WHERE id = ?').run(approvalStatus || 'Đã duyệt', Number(req.params.id));
  res.json({ ok: true });
});

eventsAndToolsRouter.delete('/forms/:id', requirePermission('forms', 'delete'), (req, res) => {
  const db = getDb();
  db.prepare('DELETE FROM forms WHERE id = ?').run(Number(req.params.id));
  res.json({ ok: true });
});

eventsAndToolsRouter.get('/tests', requirePermission('tests', 'view'), (_req, res) => {
  const db = getDb();
  const tests = db.prepare('SELECT * FROM online_tests ORDER BY id DESC').all() as Array<Record<string, unknown>>;
  const attempts = db.prepare('SELECT * FROM test_attempts ORDER BY id DESC LIMIT 200').all();
  res.json({
    tests: tests.map((t) => ({ ...t, questions: JSON.parse(String(t.questions_json || '[]')) })),
    attempts,
  });
});

eventsAndToolsRouter.post('/tests', requirePermission('tests', 'create'), (req, res) => {
  const db = getDb();
  const { title, topic, badgeId, durationMinutes, maxAttempts, questions } = req.body as Record<string, unknown>;
  if (!String(title || '').trim()) {
    res.status(400).json({ error: 'Tên bài kiểm tra là bắt buộc.' });
    return;
  }
  const testCode = `KT-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  db.prepare(`
    INSERT INTO online_tests (title, topic, badge_id, test_code, duration_minutes, max_attempts, questions_json)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    String(title).trim(),
    String(topic || 'Kiến thức Đội'),
    badgeId ? Number(badgeId) : null,
    testCode,
    Number(durationMinutes) || 15,
    Number(maxAttempts) || 2,
    JSON.stringify(Array.isArray(questions) ? questions : []),
  );
  res.json({ ok: true, testCode });
});

eventsAndToolsRouter.put('/test-attempts/:id/grade', requirePermission('tests', 'score'), (req, res) => {
  const db = getDb();
  const id = Number(req.params.id);
  const { manualScore } = req.body as { manualScore?: number };
  const row = db.prepare('SELECT auto_score FROM test_attempts WHERE id = ?').get(id) as { auto_score: number } | undefined;
  if (!row) {
    res.status(404).json({ error: 'Không tìm thấy bài làm.' });
    return;
  }
  const mScore = Number(manualScore) || 0;
  db.prepare("UPDATE test_attempts SET manual_score = ?, total_score = ?, status = 'Đã chấm' WHERE id = ?").run(
    mScore,
    row.auto_score + mScore,
    id,
  );
  res.json({ ok: true });
});

// ---------- PLANS, CERTIFICATES, EQUIPMENT, FINANCE, SUGGESTIONS ----------
eventsAndToolsRouter.get('/plans', requirePermission('plans_reports', 'view'), (_req, res) => {
  const db = getDb();
  res.json({ plans: db.prepare('SELECT * FROM plans_reports ORDER BY id DESC').all() });
});

eventsAndToolsRouter.post('/plans', requirePermission('plans_reports', 'create'), (req, res) => {
  const db = getDb();
  const { planType, title, targetValue, progressPct, dueDate, status, notes } = req.body as Record<string, unknown>;
  if (!String(title || '').trim()) {
    res.status(400).json({ error: 'Tiêu đề kế hoạch là bắt buộc.' });
    return;
  }
  const sy = db.prepare('SELECT id FROM school_years WHERE is_current = 1 LIMIT 1').get() as { id: number };
  db.prepare('INSERT INTO plans_reports (school_year_id, plan_type, title, target_value, progress_pct, due_date, status, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(
    sy.id,
    String(planType || 'Kế hoạch tháng'),
    String(title).trim(),
    String(targetValue || ''),
    Number(progressPct) || 0,
    String(dueDate || ''),
    String(status || 'Đang thực hiện'),
    String(notes || ''),
  );
  res.json({ ok: true });
});

eventsAndToolsRouter.put('/plans/:id', requirePermission('plans_reports', 'edit'), (req, res) => {
  const db = getDb();
  const { progressPct, status } = req.body as { progressPct?: number; status?: string };
  db.prepare('UPDATE plans_reports SET progress_pct = COALESCE(?, progress_pct), status = COALESCE(?, status) WHERE id = ?').run(
    progressPct !== undefined ? Number(progressPct) : null,
    status || null,
    Number(req.params.id),
  );
  res.json({ ok: true });
});

eventsAndToolsRouter.get('/certificates', requirePermission('achievements', 'view'), (_req, res) => {
  const db = getDb();
  res.json({ certificates: db.prepare('SELECT * FROM certificates ORDER BY id DESC').all() });
});

eventsAndToolsRouter.post('/certificates', requirePermission('achievements', 'create'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { certType, recipientName, recipientUnit, memberId, achievementTitle, issuedDate } = req.body as Record<string, unknown>;
  if (!String(recipientName || '').trim() || !String(achievementTitle || '').trim()) {
    res.status(400).json({ error: 'Tên người nhận và nội dung khen thưởng là bắt buộc.' });
    return;
  }
  const sy = db.prepare('SELECT id FROM school_years WHERE is_current = 1 LIMIT 1').get() as { id: number };
  const verifyCode = `CN-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
  db.prepare(`
    INSERT INTO certificates (school_year_id, cert_type, recipient_name, recipient_unit, member_id, achievement_title, issued_date, verify_code)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    sy.id,
    String(certType || 'Giấy chứng nhận'),
    String(recipientName).trim(),
    String(recipientUnit || ''),
    memberId ? Number(memberId) : null,
    String(achievementTitle).trim(),
    String(issuedDate || new Date().toISOString().slice(0, 10)),
    verifyCode,
  );
  logAudit(db, req.authUser!.id, req.authUser!.username, 'ISSUE_CERT', 'achievements', verifyCode, `Cấp giấy chứng nhận cho ${String(recipientName)}`);
  res.json({ ok: true, verifyCode });
});

eventsAndToolsRouter.post('/certificates/:id/revoke', requirePermission('achievements', 'edit'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  db.prepare('UPDATE certificates SET is_revoked = 1 WHERE id = ?').run(Number(req.params.id));
  logAudit(db, req.authUser!.id, req.authUser!.username, 'REVOKE_CERT', 'achievements', req.params.id, 'Thu hồi giấy chứng nhận');
  res.json({ ok: true });
});

eventsAndToolsRouter.get('/equipment', requirePermission('equipment', 'view'), (_req, res) => {
  const db = getDb();
  res.json({ equipment: db.prepare('SELECT * FROM equipment ORDER BY id DESC').all() });
});

eventsAndToolsRouter.post('/equipment', requirePermission('equipment', 'create'), (req, res) => {
  const db = getDb();
  const { name, category, quantity, conditionStatus, custodian } = req.body as Record<string, unknown>;
  if (!String(name || '').trim()) {
    res.status(400).json({ error: 'Tên thiết bị là bắt buộc.' });
    return;
  }
  db.prepare('INSERT INTO equipment (name, category, quantity, condition_status, custodian) VALUES (?, ?, ?, ?, ?)').run(
    String(name).trim(),
    String(category || 'Dụng cụ Đội'),
    Number(quantity) || 1,
    String(conditionStatus || 'Tốt'),
    String(custodian || ''),
  );
  res.json({ ok: true });
});

eventsAndToolsRouter.put('/equipment/:id', requirePermission('equipment', 'edit'), (req, res) => {
  const db = getDb();
  const { borrowStatus, borrowedBy, conditionStatus } = req.body as Record<string, string>;
  db.prepare(`
    UPDATE equipment SET
      borrow_status = COALESCE(?, borrow_status),
      borrowed_by = COALESCE(?, borrowed_by),
      condition_status = COALESCE(?, condition_status),
      updated_at = datetime('now')
    WHERE id = ?
  `).run(borrowStatus || null, borrowedBy !== undefined ? borrowedBy : null, conditionStatus || null, Number(req.params.id));
  res.json({ ok: true });
});

eventsAndToolsRouter.get('/finance', requirePermission('finance', 'view'), (_req, res) => {
  const db = getDb();
  const entries = db.prepare('SELECT * FROM finance_entries ORDER BY entry_date DESC, id DESC').all() as Array<{
    entry_type: string;
    amount: number;
    status: string;
  }>;
  let totalIn = 0;
  let totalOut = 0;
  for (const e of entries) {
    if (e.status === 'Đã duyệt') {
      if (e.entry_type === 'Thu') totalIn += e.amount;
      else totalOut += e.amount;
    }
  }
  res.json({ entries, summary: { totalIn, totalOut, balance: totalIn - totalOut } });
});

eventsAndToolsRouter.post('/finance', requirePermission('finance', 'create'), (req: AuthenticatedRequest, res) => {
  const db = getDb();
  const { entryType, category, title, amount, entryDate, activityName, voucherRef } = req.body as Record<string, unknown>;
  if (!String(title || '').trim() || !amount) {
    res.status(400).json({ error: 'Nội dung và số tiền là bắt buộc.' });
    return;
  }
  const sy = db.prepare('SELECT id FROM school_years WHERE is_current = 1 LIMIT 1').get() as { id: number };
  db.prepare(`
    INSERT INTO finance_entries (school_year_id, entry_type, category, title, amount, entry_date, activity_name, voucher_ref, created_by)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    sy.id,
    entryType === 'Chi' ? 'Chi' : 'Thu',
    String(category || 'Hoạt động Đội'),
    String(title).trim(),
    Math.max(0, Math.round(Number(amount))),
    String(entryDate || new Date().toISOString().slice(0, 10)),
    String(activityName || ''),
    String(voucherRef || ''),
    req.authUser!.id,
  );
  res.json({ ok: true });
});

eventsAndToolsRouter.get('/suggestions', requirePermission('suggestions', 'view'), (_req, res) => {
  const db = getDb();
  res.json({ suggestions: db.prepare('SELECT * FROM suggestions ORDER BY id DESC').all() });
});

eventsAndToolsRouter.put('/suggestions/:id', requirePermission('suggestions', 'edit'), (req, res) => {
  const db = getDb();
  const { replyText, status, assignedTo } = req.body as Record<string, string>;
  db.prepare('UPDATE suggestions SET reply_text = COALESCE(?, reply_text), status = COALESCE(?, status), assigned_to = COALESCE(?, assigned_to) WHERE id = ?').run(
    replyText !== undefined ? replyText : null,
    status || null,
    assignedTo || null,
    Number(req.params.id),
  );
  res.json({ ok: true });
});
