import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import {
  generateQrToken,
  hashPassword,
  mergePermissionMatrices,
  SYSTEM_ROLE_DEFINITIONS,
  type PermissionMatrix,
  type UserAccessContext,
} from './security.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'liendoi_haugiang.db');
const MIGRATION_PATH = path.resolve(process.cwd(), 'server', 'migrations', '001_init.sql');

let _db: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (_db) return _db;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const db = new DatabaseSync(DB_PATH);
  db.exec('PRAGMA journal_mode = WAL;');
  db.exec('PRAGMA foreign_keys = ON;');
  runMigrations(db);
  seedInitialData(db);
  _db = db;
  return _db;
}

function runMigrations(db: DatabaseSync): void {
  const sql = fs.readFileSync(MIGRATION_PATH, 'utf8');
  db.exec(sql);
  const exists = db
    .prepare('SELECT version FROM schema_migrations WHERE version = ?')
    .get('001_init');
  if (!exists) {
    db.prepare('INSERT INTO schema_migrations (version) VALUES (?)').run('001_init');
  }
}

function seedInitialData(db: DatabaseSync): void {
  // Ensure system roles exist
  const upsertRole = db.prepare(`
    INSERT INTO roles (code, name, description, is_system, permissions_json)
    VALUES (?, ?, ?, 1, ?)
    ON CONFLICT(code) DO UPDATE SET
      name = excluded.name,
      description = excluded.description,
      permissions_json = excluded.permissions_json
  `);
  for (const role of SYSTEM_ROLE_DEFINITIONS) {
    upsertRole.run(role.code, role.name, role.description, JSON.stringify(role.permissions));
  }

  const userCount = (db.prepare('SELECT COUNT(*) as c FROM users').get() as { c: number }).c;
  if (userCount > 0) {
    return;
  }

  const defaultSettings: Record<string, string> = {
    site_name: 'HỆ THỐNG QUẢN LÝ LIÊN ĐỘI TRƯỜNG THCS HẬU GIANG',
    unit_name: 'Liên đội Trường THCS Hậu Giang',
    school_name: 'Trường THCS Hậu Giang',
    address: 'Phường 11, Quận 6, TP. Hồ Chí Minh',
    email: 'liendoi.thcshaugiang@edu.vn',
    phone: '(028) 3875 1234',
    primary_color: '#C8102E',
    accent_color: '#D97706',
    logo_url: '/icon.svg',
    banner_url: '/src/assets/images/hero_liendoi_banner_1796967643392.jpg',
    school_year_theme: 'Thiếu nhi Hậu Giang – Vững bước tiến vào kỷ nguyên mới',
    maintenance_mode: 'false',
    public_portal_enabled: 'true',
    emulation_config_json: JSON.stringify({
      baseScore: 0,
      soDauBaiWeight: 1,
      violationWeight: 1,
      goodDeedWeight: 1,
      movementWeight: 1,
      flagCount: 3,
      thresholds: { xuatSac: 9, tot: 7, dat: 5 },
    }),
    homepage_sections_json: JSON.stringify([
      { key: 'announcements', label: 'Thông báo quan trọng', enabled: true },
      { key: 'emulation', label: 'Kết quả thi đua tuần & tháng', enabled: true },
      { key: 'contests', label: 'Các hội thi đang diễn ra', enabled: true },
      { key: 'news', label: 'Tin tức hoạt động', enabled: true },
      { key: 'schedule', label: 'Lịch hoạt động sắp tới', enabled: true },
      { key: 'gallery', label: 'Thư viện hình ảnh', enabled: true },
    ]),
  };

  const insertSetting = db.prepare('INSERT OR IGNORE INTO system_settings (key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(defaultSettings)) {
    insertSetting.run(k, v);
  }

  // Bootstrap initial admin user (must change password on first login)
  const initialSecret = process.env.ADMIN_INIT_PASSWORD?.trim() || 'admin';
  db.prepare(`
    INSERT INTO users (username, password_hash, full_name, title, email, primary_role_code, must_change_password)
    VALUES (?, ?, ?, ?, ?, 'admin', 1)
  `).run(
    'admin',
    hashPassword(initialSecret),
    'Tổng phụ trách Đội',
    'Giáo viên Tổng phụ trách Đội',
    'tpt.haugiang@edu.vn',
  );

  // School Year 2026-2027
  const syRes = db
    .prepare(`
      INSERT INTO school_years (name, theme, start_date, end_date, is_current, is_archived)
      VALUES (?, ?, ?, ?, 1, 0)
    `)
    .run(
      '2026 - 2027',
      'Thiếu nhi Hậu Giang – Vững bước tiến vào kỷ nguyên mới',
      '2026-09-05',
      '2027-05-31',
    );
  const schoolYearId = Number(syRes.lastInsertRowid);

  // Generate 16 weeks (Weeks 1-4 active/past, Week 5 holiday example)
  const insertWeek = db.prepare(`
    INSERT INTO school_weeks (school_year_id, semester, week_number, name, start_date, end_date, is_holiday, is_locked)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const baseDate = new Date('2026-09-07T00:00:00Z');
  const weekIds: number[] = [];
  for (let w = 1; w <= 16; w++) {
    const start = new Date(baseDate.getTime() + (w - 1) * 7 * 86400000);
    const end = new Date(start.getTime() + 5 * 86400000);
    const startStr = start.toISOString().slice(0, 10);
    const endStr = end.toISOString().slice(0, 10);
    const isLocked = w <= 3 ? 1 : 0;
    const isHoliday = w === 10 ? 1 : 0;
    const res = insertWeek.run(
      schoolYearId,
      w <= 18 ? 1 : 2,
      w,
      `Tuần ${w}`,
      startStr,
      endStr,
      isHoliday,
      isLocked,
    );
    weekIds.push(Number(res.lastInsertRowid));
  }

  // 8 Chi đội across grades 6-9
  const teamsSeed = [
    { name: '6A1', grade: 6, group: 'Tăng cường', classType: 'Tăng cường', gvcn: 'Cô Nguyễn Thị Minh Châu', leader: 'Trần Bảo An' },
    { name: '6A2', grade: 6, group: 'Đại trà', classType: 'Đại trà', gvcn: 'Thầy Lê Hoàng Nam', leader: 'Nguyễn Ngọc Hân' },
    { name: '7A1', grade: 7, group: 'Tăng cường', classType: 'Tăng cường', gvcn: 'Cô Phạm Thu Hà', leader: 'Lê Minh Khôi' },
    { name: '7A2', grade: 7, group: 'Đại trà', classType: 'Đại trà', gvcn: 'Cô Võ Ngọc Bích', leader: 'Đỗ Gia Hân' },
    { name: '8A1', grade: 8, group: 'Tăng cường', classType: 'Tăng cường', gvcn: 'Thầy Trần Quốc Bảo', leader: 'Huỳnh Tấn Phát' },
    { name: '8A2', grade: 8, group: 'Đại trà', classType: 'Đại trà', gvcn: 'Cô Đặng Thanh Thảo', leader: 'Bùi Phương Linh' },
    { name: '9A1', grade: 9, group: 'Tăng cường', classType: 'Tăng cường', gvcn: 'Cô Lý Kim Tuyến', leader: 'Phạm Hoàng Quân' },
    { name: '9A2', grade: 9, group: 'Đại trà', classType: 'Đại trà', gvcn: 'Thầy Ngô Văn Hùng', leader: 'Võ Thị Thu Trang' },
  ];
  const insertTeam = db.prepare(`
    INSERT INTO teams (school_year_id, name, grade, emulation_group, class_type, gvcn_name, leader_name, target_size)
    VALUES (?, ?, ?, ?, ?, ?, ?, 40)
  `);
  const teamIds: number[] = [];
  for (const t of teamsSeed) {
    const r = insertTeam.run(schoolYearId, t.name, t.grade, t.group, t.classType, t.gvcn, t.leader);
    teamIds.push(Number(r.lastInsertRowid));
  }

  // Sample Đội viên (24 realistic students across Chi đội)
  const insertMember = db.prepare(`
    INSERT INTO members (school_year_id, team_id, student_code, full_name, dob, gender, position, join_date, status, qr_token)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Đang sinh hoạt', ?)
  `);
  const sampleFirstNames = [
    ['Trần Bảo An', 'Nữ', 'Chi đội trưởng'],
    ['Nguyễn Minh Trí', 'Nam', 'Chi đội phó'],
    ['Lê Thảo Vy', 'Nữ', 'Đội viên'],
    ['Nguyễn Ngọc Hân', 'Nữ', 'Chi đội trưởng'],
    ['Phạm Quốc Đạt', 'Nam', 'Đội viên'],
    ['Trần Khánh Linh', 'Nữ', 'Đội viên'],
    ['Lê Minh Khôi', 'Nam', 'Chi đội trưởng'],
    ['Võ Ngọc Diệp', 'Nữ', 'Liên đội phó'],
    ['Hoàng Gia Bảo', 'Nam', 'Đội viên'],
    ['Đỗ Gia Hân', 'Nữ', 'Chi đội trưởng'],
    ['Bùi Đức Thịnh', 'Nam', 'Đội viên'],
    ['Trương Mỹ Anh', 'Nữ', 'Đội viên'],
    ['Huỳnh Tấn Phát', 'Nam', 'Chi đội trưởng'],
    ['Nguyễn Thanh Trúc', 'Nữ', 'Liên đội trưởng'],
    ['Phan Nhật Minh', 'Nam', 'Đội viên'],
    ['Bùi Phương Linh', 'Nữ', 'Chi đội trưởng'],
    ['Đoàn Gia Huy', 'Nam', 'Đội viên'],
    ['Lâm Bảo Ngọc', 'Nữ', 'Đội viên'],
    ['Phạm Hoàng Quân', 'Nam', 'Chi đội trưởng'],
    ['Trần Yến Nhi', 'Nữ', 'Ủy viên BCH'],
    ['Ngô Anh Khoa', 'Nam', 'Đội viên'],
    ['Võ Thị Thu Trang', 'Nữ', 'Chi đội trưởng'],
    ['Đinh Hữu Phước', 'Nam', 'Đội viên'],
    ['Mai Phương Thảo', 'Nữ', 'Đội viên'],
  ];
  const memberIds: number[] = [];
  sampleFirstNames.forEach(([fullName, gender, position], idx) => {
    const teamIdx = Math.floor(idx / 3);
    const grade = teamsSeed[teamIdx].grade;
    const birthYear = 2026 - (grade + 5);
    const code = `HG26${String(idx + 1).padStart(4, '0')}`;
    const res = insertMember.run(
      schoolYearId,
      teamIds[teamIdx],
      code,
      fullName,
      `${birthYear}-0${(idx % 9) + 1}-15`,
      gender,
      position,
      '2023-05-19',
      generateQrToken('DV'),
    );
    memberIds.push(Number(res.lastInsertRowid));
  });

  // Violation types
  const vTypes = [
    ['VP01', 'Đi học trễ giờ truy bài', 'Nề nếp', 0.5, 'Cá nhân'],
    ['VP02', 'Không đeo khăn quàng đỏ', 'Đồng phục', 0.5, 'Cá nhân'],
    ['VP03', 'Mất trật tự giờ sinh hoạt đầu tuần', 'Kỷ luật', 1.0, 'Tập thể'],
    ['VP04', 'Chưa giữ gìn vệ sinh lớp học', 'Vệ sinh', 1.0, 'Tập thể'],
    ['VP05', 'Vi phạm đồng phục thể dục', 'Đồng phục', 0.5, 'Cá nhân'],
  ];
  const insertVType = db.prepare(`
    INSERT INTO violation_types (code, name, category, deduction_points, target_scope)
    VALUES (?, ?, ?, ?, ?)
  `);
  const vTypeIds: number[] = [];
  for (const vt of vTypes) {
    const r = insertVType.run(vt[0], vt[1], vt[2], vt[3], vt[4]);
    vTypeIds.push(Number(r.lastInsertRowid));
  }

  // Good deed categories
  const gdCats = [
    ['Nhặt được của rơi trả lại người mất', 1.5],
    ['Giúp đỡ bạn học tập tiến bộ', 1.0],
    ['Tham gia đội hình tình nguyện giữ gìn vệ sinh trường', 1.0],
    ['Bảo vệ tài sản chung của nhà trường', 1.0],
  ];
  const insertGdCat = db.prepare('INSERT INTO good_deed_categories (name, bonus_points) VALUES (?, ?)');
  const gdCatIds: number[] = [];
  for (const [name, pts] of gdCats) {
    const r = insertGdCat.run(name, pts);
    gdCatIds.push(Number(r.lastInsertRowid));
  }

  // Movements
  const m1 = db
    .prepare(`
      INSERT INTO movements (school_year_id, title, description, start_date, end_date, target_metric, bonus_points, status)
      VALUES (?, ?, ?, ?, ?, ?, ?, 'Đang diễn ra')
    `)
    .run(
      schoolYearId,
      'Kế hoạch nhỏ – Thu gom giấy vụn năm học 2026 - 2027',
      'Mỗi đội viên đóng góp tối thiểu 2kg giấy vụn gây quỹ học bổng Nụ cười hồng.',
      '2026-09-15',
      '2026-12-30',
      '2 kg / đội viên',
      2.0,
    );
  db.prepare(`
    INSERT INTO movements (school_year_id, title, description, start_date, end_date, target_metric, bonus_points, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'Đang diễn ra')
  `).run(
    schoolYearId,
    'Nuôi heo đất – Chia sẻ yêu thương',
    'Phong trào tiết kiệm vì bạn nghèo vượt khó nhân dịp Tết thiếu nhi.',
    '2026-10-01',
    '2027-01-20',
    '100% Chi đội tham gia',
    1.5,
  );
  db.prepare(`
    INSERT INTO movement_participations (movement_id, team_id, week_id, result_summary, awarded_points, status)
    VALUES (?, ?, ?, ?, 2.0, 'Đã duyệt')
  `).run(Number(m1.lastInsertRowid), teamIds[0], weekIds[2], 'Đạt 98kg giấy vụn (115% chỉ tiêu)');
  db.prepare(`
    INSERT INTO movement_participations (movement_id, team_id, week_id, result_summary, awarded_points, status)
    VALUES (?, ?, ?, ?, 1.5, 'Đã duyệt')
  `).run(Number(m1.lastInsertRowid), teamIds[4], weekIds[2], 'Đạt 85kg giấy vụn (102% chỉ tiêu)');

  // Sample Violations & Good Deeds across weeks 1-4
  db.prepare(`
    INSERT INTO violations (school_year_id, week_id, team_id, member_id, violation_type_id, scope, occurred_date, occurrences, deducted_points, note, recorded_by, recorded_by_name)
    VALUES (?, ?, ?, ?, ?, 'Cá nhân', '2026-09-21', 1, 0.5, 'Quên khăn quàng buổi sáng', 1, 'Tổng phụ trách Đội')
  `).run(schoolYearId, weekIds[2], teamIds[1], memberIds[4], vTypeIds[1]);
  db.prepare(`
    INSERT INTO violations (school_year_id, week_id, team_id, member_id, violation_type_id, scope, occurred_date, occurrences, deducted_points, note, recorded_by, recorded_by_name)
    VALUES (?, ?, ?, NULL, ?, 'Tập thể', '2026-09-28', 1, 1.0, 'Khu vực hành lang lớp còn giấy rác sau giờ ra chơi', 1, 'Tổng phụ trách Đội')
  `).run(schoolYearId, weekIds[3], teamIds[3], vTypeIds[3]);

  db.prepare(`
    INSERT INTO good_deeds (school_year_id, week_id, team_id, member_id, category_id, scope, title, bonus_points, recorded_date, status, recorded_by)
    VALUES (?, ?, ?, ?, ?, 'Cá nhân', 'Nhặt được ví tiền và giao nộp phòng Giám thị', 1.5, '2026-09-22', 'Đã duyệt', 1)
  `).run(schoolYearId, weekIds[2], teamIds[4], memberIds[13], gdCatIds[0]);
  db.prepare(`
    INSERT INTO good_deeds (school_year_id, week_id, team_id, member_id, category_id, scope, title, bonus_points, recorded_date, status, recorded_by)
    VALUES (?, ?, ?, ?, ?, 'Tập thể', 'Chi đội 8A1 trực nhật khu vực sân cờ sạch đẹp', 1.0, '2026-09-29', 'Đã duyệt', 1)
  `).run(schoolYearId, weekIds[3], teamIds[4], null, gdCatIds[2]);

  // Sample Emulation Entries for Weeks 1-4
  const insertEmu = db.prepare(`
    INSERT INTO emulation_entries (school_year_id, week_id, team_id, so_dau_bai_score, total_periods, manual_bonus, manual_deduction, note, updated_by)
    VALUES (?, ?, ?, ?, 28, ?, 0, ?, 1)
  `);
  const baseScores = [9.8, 8.9, 9.4, 8.5, 9.7, 8.8, 9.5, 9.0];
  for (let w = 0; w < 4; w++) {
    teamIds.forEach((tid, tIdx) => {
      const sdb = Math.min(10, Math.max(7.5, Math.round((baseScores[tIdx] - (w % 2) * 0.2) * 10) / 10));
      const bonus = tIdx % 3 === 0 ? 0.5 : 0;
      insertEmu.run(schoolYearId, weekIds[w], tid, sdb, bonus, 'Chấm điểm nề nếp & sổ đầu bài đầy đủ');
    });
  }

  // Publish Week 3 Emulation Rankings to Public Portal
  const w3Snapshot = teamIds
    .map((tid, idx) => ({
      teamId: tid,
      teamName: teamsSeed[idx].name,
      grade: teamsSeed[idx].grade,
      emulationGroup: teamsSeed[idx].group,
      soDauBaiScore: baseScores[idx],
      totalPeriods: 28,
      violationDeduction: idx === 1 ? 0.5 : 0,
      goodDeedBonus: idx === 4 ? 1.5 : 0,
      movementBonus: idx === 0 ? 2.0 : idx === 4 ? 1.5 : 0,
      manualBonus: idx % 3 === 0 ? 0.5 : 0,
      manualDeduction: 0,
      totalScore:
        Math.round(
          (baseScores[idx] +
            (idx === 4 ? 1.5 : 0) +
            (idx === 0 ? 2.0 : idx === 4 ? 1.5 : 0) +
            (idx % 3 === 0 ? 0.5 : 0) -
            (idx === 1 ? 0.5 : 0)) *
            100,
        ) / 100,
      classification: 'Xuất sắc',
      rank: 1,
      rankDelta: idx === 4 ? 2 : idx === 0 ? 0 : -1,
      hasFlag: false,
    }))
    .sort((a, b) => b.totalScore - a.totalScore)
    .map((r, i) => ({ ...r, rank: i + 1, hasFlag: i < 3 }));

  db.prepare(`
    INSERT INTO emulation_publications (school_year_id, scope_type, scope_ref, title, status, published_at, rankings_json, published_by)
    VALUES (?, 'Tuần', 'Tuần 3', 'Bảng xếp hạng thi đua Tuần 3 – Năm học 2026 - 2027', 'Đã công bố', datetime('now'), ?, 1)
  `).run(schoolYearId, JSON.stringify(w3Snapshot));

  // Specialist Badges & sample training records
  const badges = [
    ['Chăm học', 'Hạng Nhất', 'Hoàn thành tốt nhiệm vụ học tập, giúp đỡ bạn cùng tiến'],
    ['Nghi thức Đội', 'Hạng Nhất', 'Thực hiện thuần thục 7 yêu cầu đội viên và nghi thức Đội'],
    ['An toàn giao thông', 'Hạng Nhì', 'Nắm vững luật giao thông đường bộ và thực hiện đội mũ bảo hiểm'],
    ['Nhà sử học nhỏ tuổi', 'Hạng Ba', 'Tìm hiểu truyền thống Đội TNTP Hồ Chí Minh và lịch sử địa phương'],
  ];
  const insertBadge = db.prepare('INSERT INTO specialist_badges (name, level, criteria) VALUES (?, ?, ?)');
  const badgeIds: number[] = [];
  for (const [n, lvl, cr] of badges) {
    const r = insertBadge.run(n, lvl, cr);
    badgeIds.push(Number(r.lastInsertRowid));
  }
  db.prepare(`
    INSERT INTO member_training_records (member_id, badge_id, school_year_id, score, status, completed_at)
    VALUES (?, ?, ?, 9.5, 'Hoàn thành', datetime('now'))
  `).run(memberIds[0], badgeIds[1], schoolYearId);

  // Sample Contests
  const c1 = db
    .prepare(`
      INSERT INTO contests (school_year_id, title, category, description, rules, target_audience, mode, start_date, end_date, reg_open_at, reg_close_at, location, banner_url, rounds_json, status, results_published, lookup_open)
      VALUES (?, ?, ?, ?, ?, ?, 'Cá nhân', '2026-10-15', '2026-10-25', '2026-09-20', '2026-10-10', 'Sân trường & Hội trường A', '/src/assets/images/contest_chihuy_doi_1796967644538.jpg', '["Vòng sơ khảo", "Vòng chung kết"]', 'Đang mở', 1, 1)
    `)
    .run(
      schoolYearId,
      'Hội thi Chỉ huy Đội giỏi cấp Liên đội 2026',
      'Chỉ huy Đội giỏi',
      'Tìm kiếm và bồi dưỡng đội ngũ Chỉ huy Đội tài năng, bản lĩnh, nắm vững kỹ năng Nghi thức Đội và xử lý tình huống.',
      'Mỗi Chi đội cử ít nhất 01 Chi đội trưởng/phó dự thi 3 phần: Kiến thức Đội, Thực hành Nghi thức, Kỹ năng trại & nút dây.',
      'Ban Chỉ huy các Chi đội khối 6, 7, 8, 9',
    );
  const contest1Id = Number(c1.lastInsertRowid);

  db.prepare(`
    INSERT INTO contests (school_year_id, title, category, description, rules, target_audience, mode, start_date, end_date, reg_open_at, reg_close_at, location, banner_url, rounds_json, status, results_published, lookup_open)
    VALUES (?, ?, ?, ?, ?, ?, 'Tập thể', '2026-11-12', '2026-11-18', '2026-10-20', '2026-11-08', 'Sân trường THCS Hậu Giang', '/src/assets/images/hero_liendoi_banner_1796967643392.jpg', '["Vòng thi khối", "Chung kết toàn trường"]', 'Đang mở', 0, 1)
  `).run(
    schoolYearId,
    'Hội thi Nghi thức Đội và Trống kèn chào mừng 20/11',
    'Nghi thức Đội',
    'Nâng cao chất lượng thực hành Nghi thức Đội và phong trào văn nghệ truyền thống chào mừng Ngày Nhà giáo Việt Nam.',
    'Mỗi Chi đội thành lập 1 đội hình 24 đội viên thực hiện đủ bài trống chào cờ, hành tiến và chỉnh đốn đội ngũ.',
    'Tất cả các Chi đội khối 6, 7, 8, 9',
  );

  // Criteria for Contest 1
  const insertCrit = db.prepare('INSERT INTO contest_criteria (contest_id, name, max_score, weight, sort_order) VALUES (?, ?, ?, ?, ?)');
  insertCrit.run(contest1Id, 'Kiến thức lịch sử Đội & Điều lệ', 10, 1, 1);
  insertCrit.run(contest1Id, 'Thực hành khẩu lệnh & Nghi thức Đội', 10, 2, 2);
  insertCrit.run(contest1Id, 'Kỹ năng truyền tin & Nút dây', 10, 1, 3);

  // Candidates for Contest 1 (with lookup codes for public lookup testing!)
  const insertCand = db.prepare(`
    INSERT INTO contest_candidates (contest_id, member_id, team_id, sbd, lookup_code, full_name, unit_name, group_name, room_name, qr_token, approval_status, prize, final_rank, final_score)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Đã duyệt', ?, ?, ?)
  `);
  insertCand.run(contest1Id, memberIds[0], teamIds[0], 'CHD001', 'HG1001', 'Trần Bảo An', 'Chi đội 6A1', 'Bảng A', 'Phòng 1', generateQrToken('TS'), 'Giải Nhất', 1, 28.5);
  insertCand.run(contest1Id, memberIds[6], teamIds[2], 'CHD002', 'HG1002', 'Lê Minh Khôi', 'Chi đội 7A1', 'Bảng A', 'Phòng 1', generateQrToken('TS'), 'Giải Nhì', 2, 27.0);
  insertCand.run(contest1Id, memberIds[12], teamIds[4], 'CHD003', 'HG1003', 'Huỳnh Tấn Phát', 'Chi đội 8A1', 'Bảng B', 'Phòng 2', generateQrToken('TS'), 'Giải Ba', 3, 26.2);
  insertCand.run(contest1Id, memberIds[18], teamIds[6], 'CHD004', 'HG1004', 'Phạm Hoàng Quân', 'Chi đội 9A1', 'Bảng B', 'Phòng 2', generateQrToken('TS'), 'Khuyến khích', 4, 24.8);

  // Sample Congress
  const congRes = db
    .prepare(`
      INSERT INTO congresses (school_year_id, title, term, theme, event_date, location, banner_url, program_text, summary_report, direction_text, resolution_text, election_results_json, is_active)
      VALUES (?, ?, ?, ?, ?, ?, '/src/assets/images/congress_daihoi_hall_1796967644400.jpg', ?, ?, ?, ?, ?, 1)
    `)
    .run(
      schoolYearId,
      'Đại hội Liên đội Trường THCS Hậu Giang',
      'Nhiệm kỳ 2026 - 2027',
      'Thiếu nhi Hậu Giang – Chăm ngoan, học giỏi, tiếp bước cha anh',
      '2026-10-10',
      'Hội trường Trường THCS Hậu Giang',
      '07:30 Đón đại biểu & Điểm danh QR\n08:00 Chào cờ theo Nghi thức Đội\n08:20 Báo cáo tổng kết nhiệm kỳ cũ\n09:00 Bầu Ban Chỉ huy Liên đội nhiệm kỳ mới',
      'Trong nhiệm kỳ vừa qua, Liên đội đạt danh hiệu Liên đội Xuất sắc cấp Quận, 100% Chi đội đạt danh hiệu Chi đội 3 tốt.',
      'Phấn đấu 100% đội viên hoàn thành chương trình Rèn luyện đội viên, tổ chức tối thiểu 6 sân chơi kỹ năng số.',
      'Đại hội nhất trí thông qua Nghị quyết nhiệm kỳ 2026 - 2027 với 100% đại biểu biểu quyết tán thành.',
      JSON.stringify([
        { name: 'Nguyễn Thanh Trúc', unit: '8A1', role: 'Liên đội trưởng', votes: '98%' },
        { name: 'Võ Ngọc Diệp', unit: '7A1', role: 'Liên đội phó', votes: '94%' },
        { name: 'Trần Yến Nhi', unit: '9A1', role: 'Ủy viên BCH', votes: '91%' },
      ]),
    );
  const congressId = Number(congRes.lastInsertRowid);

  const insertDel = db.prepare(`
    INSERT INTO congress_delegates (congress_id, member_id, team_id, delegate_code, full_name, unit_name, category, position, qr_token)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const del1 = insertDel.run(congressId, memberIds[13], teamIds[4], 'DB001', 'Nguyễn Thanh Trúc', 'Chi đội 8A1', 'Ban tổ chức', 'Liên đội trưởng', generateQrToken('DH'));
  const del2 = insertDel.run(congressId, memberIds[7], teamIds[2], 'DB002', 'Võ Ngọc Diệp', 'Chi đội 7A1', 'Đại biểu chính thức', 'Liên đội phó', generateQrToken('DH'));
  insertDel.run(congressId, memberIds[0], teamIds[0], 'DB003', 'Trần Bảo An', 'Chi đội 6A1', 'Đại biểu chính thức', 'Chi đội trưởng', generateQrToken('DH'));
  insertDel.run(congressId, memberIds[18], teamIds[6], 'DB004', 'Phạm Hoàng Quân', 'Chi đội 9A1', 'Đại biểu chính thức', 'Chi đội trưởng', generateQrToken('DH'));
  insertDel.run(congressId, null, null, 'KM001', 'Cô Nguyễn Thị Lan Anh', 'Ban Giám hiệu', 'Khách mời', 'Hiệu trưởng', generateQrToken('KM'));

  // Mark 2 delegates checked in
  const del1Row = db.prepare('SELECT qr_token FROM congress_delegates WHERE id = ?').get(Number(del1.lastInsertRowid)) as { qr_token: string };
  const del2Row = db.prepare('SELECT qr_token FROM congress_delegates WHERE id = ?').get(Number(del2.lastInsertRowid)) as { qr_token: string };
  db.prepare(`
    INSERT INTO qr_attendance (entity_type, entity_id, session_label, target_id, qr_token, status, method, checked_by)
    VALUES ('congress', ?, 'Phiên chính', ?, ?, 'Có mặt', 'QR', 1)
  `).run(congressId, Number(del1.lastInsertRowid), del1Row.qr_token);
  db.prepare(`
    INSERT INTO qr_attendance (entity_type, entity_id, session_label, target_id, qr_token, status, method, checked_by)
    VALUES ('congress', ?, 'Phiên chính', ?, ?, 'Có mặt', 'QR', 1)
  `).run(congressId, Number(del2.lastInsertRowid), del2Row.qr_token);

  // Congress wishes
  db.prepare(`
    INSERT INTO congress_wishes (congress_id, sender_name, sender_unit, message, status)
    VALUES (?, 'Tập thể Chi đội 6A1', 'Khối 6', 'Chúc Đại hội Liên đội Trường THCS Hậu Giang nhiệm kỳ 2026 - 2027 thành công rực rỡ!', 'Đã duyệt')
  `).run(congressId);
  db.prepare(`
    INSERT INTO congress_wishes (congress_id, sender_name, sender_unit, message, status)
    VALUES (?, 'Thầy Trần Quốc Bảo', 'GVCN 8A1', 'Chúc các em Ban Chỉ huy nhiệm kỳ mới luôn đoàn kết, sáng tạo và dẫn dắt phong trào Đội ngày càng vững mạnh.', 'Đã duyệt')
  `).run(congressId);

  // News & Announcements
  const insertPost = db.prepare(`
    INSERT INTO posts (post_type, category, title, summary, content, cover_url, is_pinned, status, published_at, views, author_name)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'Đã công bố', datetime('now'), ?, ?)
  `);
  insertPost.run(
    'Thông báo',
    'Thông báo hội thi',
    'Kế hoạch tổ chức Hội thi Chỉ huy Đội giỏi năm học 2026 - 2027',
    'Các Chi đội hoàn tất đăng ký thí sinh trước ngày 10/10/2026 để Ban Tổ chức cấp Số báo danh và mã QR dự thi.',
    'Liên đội Trường THCS Hậu Giang triển khai kế hoạch Hội thi Chỉ huy Đội giỏi cấp Liên đội nhằm đánh giá năng lực thực hành nghi thức Đội và kỹ năng sinh hoạt tập thể của Ban Chỉ huy các Chi đội.',
    '/src/assets/images/contest_chihuy_doi_1796967644538.jpg',
    1,
    248,
    'Tổng phụ trách Đội',
  );
  insertPost.run(
    'Thông báo',
    'Thông báo kết quả',
    'Công bố bảng xếp hạng thi đua Tuần 3 và danh sách Chi đội đạt cờ thi đua',
    'Chúc mừng các Chi đội 8A1, 6A1 và 9A1 đã xuất sắc dẫn đầu bảng xếp hạng thi đua Tuần 3.',
    'Ban Thi đua Liên đội công bố kết quả tổng hợp điểm sổ đầu bài, nề nếp, việc tốt và phong trào Kế hoạch nhỏ Tuần 3. Đề nghị các Chi đội tiếp tục phát huy tinh thần tự quản.',
    '',
    1,
    194,
    'Ban Thi đua Liên đội',
  );
  insertPost.run(
    'Tin tức',
    'Hoạt động Liên đội',
    'Liên đội THCS Hậu Giang phát động chủ điểm năm học mới và phong trào Kế hoạch nhỏ',
    'Hơn 1.200 đội viên hào hứng tham gia lễ phát động phong trào Kế hoạch nhỏ và Nghìn việc tốt ngay trong tháng 9.',
    'Sáng thứ Hai đầu tuần, dưới sân cờ Trường THCS Hậu Giang, Liên đội đã tổ chức lễ phát động chủ điểm năm học 2026 - 2027 với nhiều hoạt động thiết thực gắn liền với chuyển đổi số công tác Đội.',
    '/src/assets/images/hero_liendoi_banner_1796967643392.jpg',
    0,
    312,
    'CLB Nhiếp ảnh & Truyền thông',
  );
  insertPost.run(
    'Tin tức',
    'Gương người tốt, việc tốt',
    'Tuyên dương đội viên Nguyễn Thanh Trúc (8A1) nhặt được của rơi trả người đánh mất',
    'Hành động đẹp của em Nguyễn Thanh Trúc đã lan tỏa tinh thần trung thực, nhân ái trong toàn Liên đội.',
    'Trong giờ ra chơi ngày 22/09, em Nguyễn Thanh Trúc – Chi đội 8A1 đã nhặt được một chiếc ví tại khu vực cầu thang dãy B và nhanh chóng bàn giao cho phòng Giám thị để tìm người trả lại.',
    '/src/assets/images/congress_daihoi_hall_1796967644400.jpg',
    0,
    165,
    'Ban Biên tập Liên đội',
  );

  // Events
  const insertEvent = db.prepare(`
    INSERT INTO events (school_year_id, title, event_type, description, start_at, end_at, location, organizer, max_participants, is_public, status)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 120, 1, 'Sắp diễn ra')
  `);
  insertEvent.run(
    schoolYearId,
    'Tập huấn Ban Chỉ huy Chi đội về chuyển đổi số & kỹ năng Nghi thức',
    'Lịch tập huấn',
    'Hướng dẫn Chi đội trưởng sử dụng hệ thống theo dõi thi đua và thực hành chuẩn Nghi thức Đội.',
    '2026-10-18 14:00',
    '2026-10-18 16:30',
    'Phòng Đa năng B1',
    'Tổng phụ trách Đội',
  );
  insertEvent.run(
    schoolYearId,
    'Sinh hoạt truyền thống kỷ niệm Ngày thành lập Hội LHTN Việt Nam',
    'Sinh hoạt Đội',
    'Giao lưu nhân chứng lịch sử và thi rung chuông vàng tìm hiểu truyền thống.',
    '2026-10-15 07:15',
    '2026-10-15 08:30',
    'Sân trường THCS Hậu Giang',
    'Ban Chỉ huy Liên đội',
  );

  // Clubs
  const clubsSeed = [
    ['Câu lạc bộ Chỉ huy Đội', 'Bồi dưỡng kỹ năng lãnh đạo, tổ chức sinh hoạt tập thể và Nghi thức Đội.', 'Thứ Bảy hàng tuần · 14:00 - 15:30', 'Nguyễn Thanh Trúc'],
    ['Câu lạc bộ Trống Kèn', 'Luyện tập nghi lễ chào cờ, hành tiến và biểu diễn nghệ thuật trống kèn.', 'Thứ Tư & Thứ Sáu · 16:30 - 17:30', 'Lê Minh Khôi'],
    ['Đội Sao đỏ', 'Kiểm tra nề nếp đầu giờ, đồng phục và vệ sinh các Chi đội.', 'Thứ Hai đến Thứ Sáu · 06:45 - 07:10', 'Võ Ngọc Diệp'],
    ['Câu lạc bộ Nhiếp ảnh & Truyền thông', 'Ghi hình hoạt động Liên đội và biên tập tin bài cổng thông tin.', 'Thứ Năm hàng tuần · 16:30 - 17:30', 'Trần Yến Nhi'],
  ];
  const insertClub = db.prepare('INSERT INTO clubs (name, description, schedule_text, lead_name) VALUES (?, ?, ?, ?)');
  for (const [n, d, s, l] of clubsSeed) {
    const cr = insertClub.run(n, d, s, l);
    db.prepare(`
      INSERT INTO club_members (club_id, member_id, full_name, unit_name, role, qr_token, evaluation)
      VALUES (?, ?, ?, '8A1', 'Chủ nhiệm CLB', ?, 'Xuất sắc')
    `).run(Number(cr.lastInsertRowid), memberIds[13], l, generateQrToken('CLB'));
  }

  // Documents & Media
  db.prepare(`
    INSERT INTO documents (folder, title, doc_type, file_url, description, visibility, uploaded_by)
    VALUES ('Tài liệu Nghi thức Đội', 'Hướng dẫn thực hành Nghi thức Đội TNTP Hồ Chí Minh (Sửa đổi)', 'PDF', '/api/documents/sample/nghi-thuc-doi', 'Tài liệu chuẩn hóa đội hình, đội ngũ và 7 yêu cầu đối với đội viên.', 'Công khai', 1)
  `).run();
  db.prepare(`
    INSERT INTO documents (folder, title, doc_type, file_url, description, visibility, uploaded_by)
    VALUES ('Văn bản, kế hoạch', 'Biểu mẫu Sổ theo dõi thi đua Chi đội hàng tuần', 'XLSX', '/api/documents/sample/so-thi-dua', 'Mẫu bảng điểm thi đua áp dụng cho Ban Chỉ huy và Sao đỏ.', 'Công khai', 1)
  `).run();

  db.prepare(`
    INSERT INTO media_items (album_name, media_type, title, url)
    VALUES ('Lễ chào cờ đầu tuần', 'image', 'Toàn Liên đội dự lễ chào cờ đầu năm học 2026 - 2027', '/src/assets/images/hero_liendoi_banner_1796967643392.jpg')
  `).run();
  db.prepare(`
    INSERT INTO media_items (album_name, media_type, title, url)
    VALUES ('Hội thi Chỉ huy Đội', 'image', 'Đội hình trống kèn & nghi thức biểu diễn sân trường', '/src/assets/images/contest_chihuy_doi_1796967644538.jpg')
  `).run();
  db.prepare(`
    INSERT INTO media_items (album_name, media_type, title, url)
    VALUES ('Đại hội Liên đội', 'image', 'Quang cảnh Đại hội Liên đội tại Hội trường nhà trường', '/src/assets/images/congress_daihoi_hall_1796967644400.jpg')
  `).run();

  // Sample Form/Survey
  db.prepare(`
    INSERT INTO forms (title, form_type, description, fields_json, is_anonymous, target_scope, is_active, share_code)
    VALUES (?, 'Đăng ký câu lạc bộ', ?, ?, 0, 'Khối 6 - 9', 1, 'DK-CLB-2026')
  `).run(
    'Phiếu đăng ký tham gia Câu lạc bộ Đội năm học 2026 - 2027',
    'Dành cho các bạn đội viên yêu thích hoạt động kỹ năng, trống kèn, truyền thông và Sao đỏ.',
    JSON.stringify([
      { id: 'f1', label: 'Họ và tên đội viên', type: 'short_text', required: true },
      { id: 'f2', label: 'Chi đội', type: 'dropdown', required: true, options: ['6A1', '6A2', '7A1', '7A2', '8A1', '8A2', '9A1', '9A2'] },
      { id: 'f3', label: 'Câu lạc bộ muốn đăng ký', type: 'multiple_choice', required: true, options: ['CLB Chỉ huy Đội', 'CLB Trống Kèn', 'Đội Sao đỏ', 'CLB Nhiếp ảnh & Truyền thông'] },
      { id: 'f4', label: 'Năng khiếu hoặc lý do tham gia', type: 'long_text', required: false },
    ]),
  );

  // Sample Online Test
  db.prepare(`
    INSERT INTO online_tests (title, topic, badge_id, test_code, duration_minutes, max_attempts, shuffle_questions, questions_json, is_published)
    VALUES (?, 'Kiến thức Đội', ?, 'KT-DOI-2026', 10, 3, 1, ?, 1)
  `).run(
    'Kiểm tra kiến thức Lịch sử Đội TNTP Hồ Chí Minh & Chuyên hiệu Nghi thức',
    badgeIds[1],
    JSON.stringify([
      {
        id: 'q1',
        type: 'mcq',
        prompt: 'Đội Thiếu niên Tiền phong Hồ Chí Minh được thành lập vào ngày tháng năm nào?',
        options: ['15/05/1941', '26/03/1931', '19/05/1945', '02/09/1945'],
        answer: '15/05/1941',
        points: 4,
      },
      {
        id: 'q2',
        type: 'tf',
        prompt: 'Màu đỏ của khăn quàng đỏ tượng trưng cho lý tưởng cách mạng và máu của các anh hùng liệt sĩ.',
        options: ['Đúng', 'Sai'],
        answer: 'Đúng',
        points: 3,
      },
      {
        id: 'q3',
        type: 'mcq',
        prompt: 'Người Đội trưởng đầu tiên của Đội Nhi đồng Cứu quốc là ai?',
        options: ['Kim Đồng (Nông Văn Dền)', 'Võ Thị Sáu', 'Lê Văn Tám', 'Nguyễn Bá Ngọc'],
        answer: 'Kim Đồng (Nông Văn Dền)',
        points: 3,
      },
    ]),
  );

  // Sample Duty Schedule, Tasks, Plans, Equipment, Finance, Certificates, Notifications
  db.prepare(`
    INSERT INTO duty_schedules (school_year_id, week_id, duty_date, duty_type, area, target_teams, assigned_to, note)
    VALUES (?, ?, '2026-09-28', 'Trực Sao đỏ', 'Cổng trường & Dãy A', '6A1, 6A2, 7A1, 7A2', 'Đội Sao đỏ Ca 1', 'Kiểm tra khăn quàng và đi trễ từ 06:45')
  `).run(schoolYearId, weekIds[3]);
  db.prepare(`
    INSERT INTO tasks (title, description, assigned_role_code, due_date, status, created_by)
    VALUES ('Hoàn tất tổng hợp số liệu Kế hoạch nhỏ đợt 1', 'Tổng hợp khối lượng giấy vụn các Chi đội gửi về văn phòng Đội.', 'bch_liendoi', '2026-10-12', 'Chưa hoàn thành', 1)
  `).run();

  db.prepare(`
    INSERT INTO plans_reports (school_year_id, plan_type, title, target_value, progress_pct, due_date, status)
    VALUES (?, 'Chỉ tiêu năm học', '100% Chi đội hoàn thành công trình măng non cấp Chi đội', '8/8 Chi đội', 75, '2027-04-30', 'Đang thực hiện')
  `).run(schoolYearId);

  db.prepare(`
    INSERT INTO certificates (school_year_id, cert_type, recipient_name, recipient_unit, member_id, achievement_title, issued_date, verify_code)
    VALUES (?, 'Giấy chứng nhận', 'Trần Bảo An', 'Chi đội 6A1', ?, 'Đạt Giải Nhất Hội thi Chỉ huy Đội giỏi cấp Liên đội 2026', '2026-10-26', 'CN-HG-2026-001')
  `).run(schoolYearId, memberIds[0]);

  db.prepare(`
    INSERT INTO equipment (name, category, quantity, condition_status, borrow_status, custodian)
    VALUES ('Bộ trống cái & trống con Nghi thức', 'Trống - Kèn', 12, 'Tốt', 'Trong kho', 'CLB Trống Kèn')
  `).run();
  db.prepare(`
    INSERT INTO equipment (name, category, quantity, condition_status, borrow_status, custodian)
    VALUES ('Cờ Đội & cán cờ inox nghi lễ', 'Cờ Đội', 10, 'Tốt', 'Trong kho', 'Đội Nghi lễ')
  `).run();

  db.prepare(`
    INSERT INTO finance_entries (school_year_id, entry_type, category, title, amount, entry_date, activity_name, voucher_ref, status, created_by)
    VALUES (?, 'Thu', 'Quỹ Kế hoạch nhỏ', 'Thu quỹ Kế hoạch nhỏ đợt 1 năm học 2026 - 2027', 4500000, '2026-09-25', 'Kế hoạch nhỏ', 'PT-001', 'Đã duyệt', 1)
  `).run(schoolYearId);
  db.prepare(`
    INSERT INTO finance_entries (school_year_id, entry_type, category, title, amount, entry_date, activity_name, voucher_ref, status, created_by)
    VALUES (?, 'Chi', 'Khen thưởng & Hội thi', 'Mua cờ thi đua và phần thưởng Tuần 1-3', 1250000, '2026-09-27', 'Thi đua hàng tuần', 'PC-001', 'Đã duyệt', 1)
  `).run(schoolYearId);

  db.prepare(`
    INSERT INTO suggestions (category, sender_name, sender_unit, is_anonymous, content, assigned_to, status)
    VALUES ('Đề xuất hoạt động', 'Ẩn danh', 'Khối 7', 1, 'Mong Liên đội tổ chức thêm giải bóng đá mini giữa các Chi đội vào chiều thứ Bảy.', 'Ban Tổ chức phong trào', 'Mới tiếp nhận')
  `).run();

  db.prepare(`
    INSERT INTO notifications (title, body, target_scope, target_value, is_important, created_by)
    VALUES ('Chào mừng năm học mới 2026 - 2027', 'Đề nghị các Chi đội và cán bộ Đội cập nhật đầy đủ dữ liệu thi đua Tuần 4 trước 17:00 thứ Sáu.', 'all', '', 1, 1)
  `).run();

  db.prepare(`
    INSERT INTO audit_logs (user_id, username, action, module, target_id, detail)
    VALUES (1, 'admin', 'INIT', 'system', 'bootstrap', 'Khởi tạo hệ thống Quản lý Liên đội Trường THCS Hậu Giang')
  `).run();
}

export function resolveUserAccess(db: DatabaseSync, userId: number): UserAccessContext | null {
  const row = db
    .prepare(`
      SELECT id, username, primary_role_code, extra_roles_json, custom_permissions_json,
             assigned_team_id, assigned_contest_ids_json, is_locked
      FROM users WHERE id = ?
    `)
    .get(userId) as
    | {
        id: number;
        username: string;
        primary_role_code: string;
        extra_roles_json: string;
        custom_permissions_json: string;
        assigned_team_id: number | null;
        assigned_contest_ids_json: string;
        is_locked: number;
      }
    | undefined;
  if (!row || row.is_locked === 1) return null;

  let extraRoles: string[] = [];
  let customPerms: PermissionMatrix = {};
  let assignedContestIds: number[] = [];
  try {
    extraRoles = JSON.parse(row.extra_roles_json || '[]');
  } catch {
    extraRoles = [];
  }
  try {
    customPerms = JSON.parse(row.custom_permissions_json || '{}');
  } catch {
    customPerms = {};
  }
  try {
    assignedContestIds = JSON.parse(row.assigned_contest_ids_json || '[]');
  } catch {
    assignedContestIds = [];
  }

  const allRoleCodes = [row.primary_role_code, ...extraRoles];
  const matrices: PermissionMatrix[] = [];
  const getRoleStmt = db.prepare('SELECT permissions_json FROM roles WHERE code = ?');
  for (const code of allRoleCodes) {
    const r = getRoleStmt.get(code) as { permissions_json: string } | undefined;
    if (r) {
      try {
        matrices.push(JSON.parse(r.permissions_json));
      } catch {
        // ignore invalid json
      }
    }
  }
  matrices.push(customPerms);

  return {
    id: row.id,
    username: row.username,
    primaryRoleCode: row.primary_role_code,
    extraRoleCodes: extraRoles,
    permissions: mergePermissionMatrices(matrices),
    assignedTeamId: row.assigned_team_id,
    assignedContestIds,
  };
}

export function logAudit(
  db: DatabaseSync,
  userId: number | null,
  username: string,
  action: string,
  moduleName: string,
  targetId: string | number,
  detail: string,
): void {
  db.prepare(`
    INSERT INTO audit_logs (user_id, username, action, module, target_id, detail)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(userId, username, action, moduleName, String(targetId), detail);
}
