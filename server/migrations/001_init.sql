PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 1. System Settings & Customization
CREATE TABLE IF NOT EXISTS system_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 2. Roles & Users & Sessions
CREATE TABLE IF NOT EXISTS roles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_system INTEGER NOT NULL DEFAULT 0 CHECK (is_system IN (0, 1)),
  permissions_json TEXT NOT NULL DEFAULT '{}'
);

CREATE TABLE IF NOT EXISTS school_years (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  theme TEXT NOT NULL DEFAULT '',
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  is_current INTEGER NOT NULL DEFAULT 0 CHECK (is_current IN (0, 1)),
  is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS school_weeks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_year_id INTEGER NOT NULL REFERENCES school_years(id) ON DELETE CASCADE,
  semester INTEGER NOT NULL DEFAULT 1 CHECK (semester IN (1, 2)),
  week_number INTEGER NOT NULL,
  name TEXT NOT NULL,
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  is_holiday INTEGER NOT NULL DEFAULT 0 CHECK (is_holiday IN (0, 1)),
  is_locked INTEGER NOT NULL DEFAULT 0 CHECK (is_locked IN (0, 1)),
  locked_at TEXT,
  locked_by INTEGER,
  UNIQUE (school_year_id, week_number)
);

CREATE TABLE IF NOT EXISTS teams (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_year_id INTEGER NOT NULL REFERENCES school_years(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  grade INTEGER NOT NULL CHECK (grade IN (6, 7, 8, 9)),
  emulation_group TEXT NOT NULL DEFAULT 'Đại trà',
  class_type TEXT NOT NULL DEFAULT 'Đại trà',
  gvcn_name TEXT NOT NULL DEFAULT '',
  leader_name TEXT NOT NULL DEFAULT '',
  target_size INTEGER NOT NULL DEFAULT 40,
  is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
  UNIQUE (school_year_id, name)
);

CREATE TABLE IF NOT EXISTS members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_year_id INTEGER NOT NULL REFERENCES school_years(id) ON DELETE CASCADE,
  team_id INTEGER REFERENCES teams(id) ON DELETE SET NULL,
  student_code TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  dob TEXT NOT NULL DEFAULT '',
  gender TEXT NOT NULL DEFAULT 'Nam' CHECK (gender IN ('Nam', 'Nữ')),
  position TEXT NOT NULL DEFAULT 'Đội viên',
  join_date TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Đang sinh hoạt' CHECK (status IN ('Đang sinh hoạt', 'Chuyển đến', 'Chuyển đi', 'Trưởng thành Đội', 'Đã tốt nghiệp')),
  qr_token TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  primary_role_code TEXT NOT NULL REFERENCES roles(code),
  extra_roles_json TEXT NOT NULL DEFAULT '[]',
  custom_permissions_json TEXT NOT NULL DEFAULT '{}',
  assigned_team_id INTEGER REFERENCES teams(id) ON DELETE SET NULL,
  assigned_contest_ids_json TEXT NOT NULL DEFAULT '[]',
  is_locked INTEGER NOT NULL DEFAULT 0 CHECK (is_locked IN (0, 1)),
  must_change_password INTEGER NOT NULL DEFAULT 0 CHECK (must_change_password IN (0, 1)),
  last_login_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  user_agent TEXT NOT NULL DEFAULT '',
  revoked INTEGER NOT NULL DEFAULT 0 CHECK (revoked IN (0, 1)),
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS login_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  username TEXT NOT NULL,
  success INTEGER NOT NULL CHECK (success IN (0, 1)),
  reason TEXT NOT NULL DEFAULT '',
  user_agent TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 3. Violations & Good Deeds & Movements
CREATE TABLE IF NOT EXISTS violation_types (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Nề nếp',
  deduction_points REAL NOT NULL DEFAULT 1,
  target_scope TEXT NOT NULL DEFAULT 'Cả hai' CHECK (target_scope IN ('Cá nhân', 'Tập thể', 'Cả hai')),
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS violations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_year_id INTEGER NOT NULL REFERENCES school_years(id) ON DELETE CASCADE,
  week_id INTEGER NOT NULL REFERENCES school_weeks(id) ON DELETE CASCADE,
  team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
  violation_type_id INTEGER NOT NULL REFERENCES violation_types(id) ON DELETE RESTRICT,
  scope TEXT NOT NULL CHECK (scope IN ('Cá nhân', 'Tập thể')),
  occurred_date TEXT NOT NULL,
  occurrences INTEGER NOT NULL DEFAULT 1 CHECK (occurrences >= 1),
  deducted_points REAL NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  evidence_url TEXT NOT NULL DEFAULT '',
  recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  recorded_by_name TEXT NOT NULL DEFAULT '',
  is_cancelled INTEGER NOT NULL DEFAULT 0 CHECK (is_cancelled IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS good_deed_categories (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  bonus_points REAL NOT NULL DEFAULT 1,
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS good_deeds (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_year_id INTEGER NOT NULL REFERENCES school_years(id) ON DELETE CASCADE,
  week_id INTEGER NOT NULL REFERENCES school_weeks(id) ON DELETE CASCADE,
  team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
  category_id INTEGER NOT NULL REFERENCES good_deed_categories(id) ON DELETE RESTRICT,
  scope TEXT NOT NULL DEFAULT 'Cá nhân' CHECK (scope IN ('Cá nhân', 'Tập thể')),
  title TEXT NOT NULL,
  bonus_points REAL NOT NULL DEFAULT 1,
  recorded_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Đã duyệt' CHECK (status IN ('Chờ duyệt', 'Đã duyệt', 'Từ chối')),
  recorded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS movements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_year_id INTEGER NOT NULL REFERENCES school_years(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  target_metric TEXT NOT NULL DEFAULT '',
  bonus_points REAL NOT NULL DEFAULT 2,
  status TEXT NOT NULL DEFAULT 'Đang diễn ra' CHECK (status IN ('Sắp diễn ra', 'Đang diễn ra', 'Đã kết thúc')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS movement_participations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  movement_id INTEGER NOT NULL REFERENCES movements(id) ON DELETE CASCADE,
  team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  week_id INTEGER REFERENCES school_weeks(id) ON DELETE SET NULL,
  result_summary TEXT NOT NULL DEFAULT '',
  evidence_url TEXT NOT NULL DEFAULT '',
  awarded_points REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Chờ duyệt' CHECK (status IN ('Đã đăng ký', 'Chờ duyệt', 'Đã duyệt', 'Từ chối')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 4. Emulation Weekly Scores & Publishing
CREATE TABLE IF NOT EXISTS emulation_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_year_id INTEGER NOT NULL REFERENCES school_years(id) ON DELETE CASCADE,
  week_id INTEGER NOT NULL REFERENCES school_weeks(id) ON DELETE CASCADE,
  team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
  so_dau_bai_score REAL NOT NULL DEFAULT 10,
  total_periods INTEGER NOT NULL DEFAULT 25,
  manual_bonus REAL NOT NULL DEFAULT 0,
  manual_deduction REAL NOT NULL DEFAULT 0,
  note TEXT NOT NULL DEFAULT '',
  updated_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (week_id, team_id)
);

CREATE TABLE IF NOT EXISTS emulation_publications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_year_id INTEGER NOT NULL REFERENCES school_years(id) ON DELETE CASCADE,
  scope_type TEXT NOT NULL CHECK (scope_type IN ('Tuần', 'Tháng', 'Học kỳ', 'Năm học')),
  scope_ref TEXT NOT NULL,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Bản nháp' CHECK (status IN ('Bản nháp', 'Chờ duyệt', 'Đã duyệt', 'Đã lên lịch', 'Đã công bố', 'Đã thu hồi')),
  scheduled_at TEXT,
  published_at TEXT,
  rankings_json TEXT NOT NULL DEFAULT '[]',
  published_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 5. Training Program & Specialist Badges
CREATE TABLE IF NOT EXISTS specialist_badges (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  level TEXT NOT NULL DEFAULT 'Hạng Ba',
  criteria TEXT NOT NULL DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS member_training_records (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  member_id INTEGER NOT NULL REFERENCES members(id) ON DELETE CASCADE,
  badge_id INTEGER NOT NULL REFERENCES specialist_badges(id) ON DELETE CASCADE,
  school_year_id INTEGER NOT NULL REFERENCES school_years(id) ON DELETE CASCADE,
  score REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'Đang rèn luyện' CHECK (status IN ('Đang rèn luyện', 'Hoàn thành')),
  completed_at TEXT,
  UNIQUE (member_id, badge_id, school_year_id)
);

-- 6. Contests, Candidates, Criteria, Jury Scores & Published Results
CREATE TABLE IF NOT EXISTS contests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_year_id INTEGER NOT NULL REFERENCES school_years(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Hội thi Đội',
  description TEXT NOT NULL DEFAULT '',
  rules TEXT NOT NULL DEFAULT '',
  target_audience TEXT NOT NULL DEFAULT 'Đội viên khối 6-9',
  mode TEXT NOT NULL DEFAULT 'Cá nhân' CHECK (mode IN ('Cá nhân', 'Tập thể')),
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  reg_open_at TEXT NOT NULL DEFAULT '',
  reg_close_at TEXT NOT NULL DEFAULT '',
  location TEXT NOT NULL DEFAULT '',
  banner_url TEXT NOT NULL DEFAULT '',
  rounds_json TEXT NOT NULL DEFAULT '["Vòng 1"]',
  status TEXT NOT NULL DEFAULT 'Đang mở' CHECK (status IN ('Chuẩn bị', 'Đang mở', 'Đang thi', 'Đã kết thúc')),
  results_published INTEGER NOT NULL DEFAULT 0 CHECK (results_published IN (0, 1)),
  lookup_open INTEGER NOT NULL DEFAULT 1 CHECK (lookup_open IN (0, 1)),
  results_scheduled_at TEXT,
  scoring_aggregation TEXT NOT NULL DEFAULT 'average' CHECK (scoring_aggregation IN ('average', 'sum')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS contest_candidates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contest_id INTEGER NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
  member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
  team_id INTEGER REFERENCES teams(id) ON DELETE SET NULL,
  sbd TEXT NOT NULL,
  lookup_code TEXT NOT NULL,
  full_name TEXT NOT NULL,
  unit_name TEXT NOT NULL DEFAULT '',
  group_name TEXT NOT NULL DEFAULT 'Bảng A',
  room_name TEXT NOT NULL DEFAULT 'Phòng 1',
  qr_token TEXT NOT NULL UNIQUE,
  approval_status TEXT NOT NULL DEFAULT 'Đã duyệt' CHECK (approval_status IN ('Chờ duyệt', 'Đã duyệt', 'Từ chối')),
  prize TEXT NOT NULL DEFAULT '',
  final_rank INTEGER,
  final_score REAL,
  appeal_note TEXT NOT NULL DEFAULT '',
  UNIQUE (contest_id, sbd)
);

CREATE TABLE IF NOT EXISTS contest_criteria (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contest_id INTEGER NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  max_score REAL NOT NULL DEFAULT 10,
  weight REAL NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS contest_scores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contest_id INTEGER NOT NULL REFERENCES contests(id) ON DELETE CASCADE,
  candidate_id INTEGER NOT NULL REFERENCES contest_candidates(id) ON DELETE CASCADE,
  judge_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  round_name TEXT NOT NULL DEFAULT 'Vòng 1',
  criteria_scores_json TEXT NOT NULL DEFAULT '{}',
  total_score REAL NOT NULL DEFAULT 0,
  comment TEXT NOT NULL DEFAULT '',
  is_submitted INTEGER NOT NULL DEFAULT 0 CHECK (is_submitted IN (0, 1)),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (contest_id, candidate_id, judge_user_id, round_name)
);

CREATE TABLE IF NOT EXISTS contest_draws (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  contest_id INTEGER REFERENCES contests(id) ON DELETE CASCADE,
  draw_type TEXT NOT NULL,
  title TEXT NOT NULL,
  data_json TEXT NOT NULL DEFAULT '{}',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 7. Congress (Đại hội Liên đội)
CREATE TABLE IF NOT EXISTS congresses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_year_id INTEGER NOT NULL REFERENCES school_years(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  term TEXT NOT NULL,
  theme TEXT NOT NULL DEFAULT '',
  event_date TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  banner_url TEXT NOT NULL DEFAULT '',
  program_text TEXT NOT NULL DEFAULT '',
  summary_report TEXT NOT NULL DEFAULT '',
  direction_text TEXT NOT NULL DEFAULT '',
  resolution_text TEXT NOT NULL DEFAULT '',
  minutes_text TEXT NOT NULL DEFAULT '',
  election_results_json TEXT NOT NULL DEFAULT '[]',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS congress_delegates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  congress_id INTEGER NOT NULL REFERENCES congresses(id) ON DELETE CASCADE,
  member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
  team_id INTEGER REFERENCES teams(id) ON DELETE SET NULL,
  delegate_code TEXT NOT NULL,
  full_name TEXT NOT NULL,
  unit_name TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'Đại biểu chính thức' CHECK (category IN ('Đại biểu chính thức', 'Khách mời', 'Ban tổ chức')),
  position TEXT NOT NULL DEFAULT 'Đại biểu',
  qr_token TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (congress_id, delegate_code)
);

CREATE TABLE IF NOT EXISTS congress_wishes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  congress_id INTEGER NOT NULL REFERENCES congresses(id) ON DELETE CASCADE,
  sender_name TEXT NOT NULL,
  sender_unit TEXT NOT NULL DEFAULT '',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Chờ duyệt' CHECK (status IN ('Chờ duyệt', 'Đã duyệt', 'Từ chối')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 8. Unified QR Attendance Engine (Contests, Congress, Events, Clubs)
CREATE TABLE IF NOT EXISTS qr_attendance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  entity_type TEXT NOT NULL CHECK (entity_type IN ('contest', 'congress', 'event', 'club')),
  entity_id INTEGER NOT NULL,
  session_label TEXT NOT NULL DEFAULT 'Phiên chính',
  target_id INTEGER NOT NULL,
  qr_token TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Có mặt' CHECK (status IN ('Có mặt', 'Đi trễ', 'Vắng mặt')),
  method TEXT NOT NULL DEFAULT 'QR' CHECK (method IN ('QR', 'Thủ công')),
  checked_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  checked_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (entity_type, entity_id, session_label, target_id)
);

-- 9. Events, Clubs, Duty & Tasks
CREATE TABLE IF NOT EXISTS events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_year_id INTEGER NOT NULL REFERENCES school_years(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  event_type TEXT NOT NULL DEFAULT 'Sinh hoạt Đội',
  description TEXT NOT NULL DEFAULT '',
  start_at TEXT NOT NULL,
  end_at TEXT NOT NULL,
  location TEXT NOT NULL DEFAULT '',
  organizer TEXT NOT NULL DEFAULT '',
  max_participants INTEGER NOT NULL DEFAULT 0,
  is_public INTEGER NOT NULL DEFAULT 1 CHECK (is_public IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'Sắp diễn ra' CHECK (status IN ('Sắp diễn ra', 'Đang diễn ra', 'Đã kết thúc')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS event_participants (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_id INTEGER NOT NULL REFERENCES events(id) ON DELETE CASCADE,
  member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  unit_name TEXT NOT NULL DEFAULT '',
  qr_token TEXT NOT NULL UNIQUE,
  status TEXT NOT NULL DEFAULT 'Đã duyệt' CHECK (status IN ('Chờ duyệt', 'Đã duyệt', 'Từ chối')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS clubs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL UNIQUE,
  description TEXT NOT NULL DEFAULT '',
  schedule_text TEXT NOT NULL DEFAULT '',
  lead_name TEXT NOT NULL DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1))
);

CREATE TABLE IF NOT EXISTS club_members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  club_id INTEGER NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
  full_name TEXT NOT NULL,
  unit_name TEXT NOT NULL DEFAULT '',
  role TEXT NOT NULL DEFAULT 'Thành viên',
  qr_token TEXT NOT NULL UNIQUE,
  evaluation TEXT NOT NULL DEFAULT 'Tốt'
);

CREATE TABLE IF NOT EXISTS duty_schedules (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_year_id INTEGER NOT NULL REFERENCES school_years(id) ON DELETE CASCADE,
  week_id INTEGER REFERENCES school_weeks(id) ON DELETE SET NULL,
  duty_date TEXT NOT NULL,
  duty_type TEXT NOT NULL DEFAULT 'Trực Sao đỏ',
  area TEXT NOT NULL DEFAULT '',
  target_teams TEXT NOT NULL DEFAULT '',
  assigned_to TEXT NOT NULL,
  note TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  assigned_to_user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  assigned_role_code TEXT NOT NULL DEFAULT '',
  due_date TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'Chưa hoàn thành' CHECK (status IN ('Chưa hoàn thành', 'Đang thực hiện', 'Chờ duyệt', 'Hoàn thành', 'Yêu cầu sửa')),
  evidence_note TEXT NOT NULL DEFAULT '',
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 10. Public Portal: Posts, Announcements, Documents, Albums
CREATE TABLE IF NOT EXISTS posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_type TEXT NOT NULL DEFAULT 'Tin tức' CHECK (post_type IN ('Tin tức', 'Thông báo')),
  category TEXT NOT NULL DEFAULT 'Hoạt động Liên đội',
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  content TEXT NOT NULL,
  cover_url TEXT NOT NULL DEFAULT '',
  attachment_url TEXT NOT NULL DEFAULT '',
  is_pinned INTEGER NOT NULL DEFAULT 0 CHECK (is_pinned IN (0, 1)),
  status TEXT NOT NULL DEFAULT 'Đã công bố' CHECK (status IN ('Bản nháp', 'Chờ duyệt', 'Đã duyệt', 'Đã lên lịch', 'Đã công bố', 'Đã thu hồi')),
  scheduled_at TEXT,
  published_at TEXT,
  views INTEGER NOT NULL DEFAULT 0,
  author_name TEXT NOT NULL DEFAULT 'Ban Biên tập Liên đội',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS documents (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  folder TEXT NOT NULL DEFAULT 'Văn bản Liên đội',
  title TEXT NOT NULL,
  doc_type TEXT NOT NULL DEFAULT 'PDF',
  file_url TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  visibility TEXT NOT NULL DEFAULT 'Công khai' CHECK (visibility IN ('Công khai', 'Nội bộ')),
  uploaded_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS media_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  album_name TEXT NOT NULL DEFAULT 'Hoạt động tiêu biểu',
  media_type TEXT NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video')),
  title TEXT NOT NULL,
  url TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 11. Surveys/Forms & Online Tests
CREATE TABLE IF NOT EXISTS forms (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  form_type TEXT NOT NULL DEFAULT 'Khảo sát',
  description TEXT NOT NULL DEFAULT '',
  fields_json TEXT NOT NULL DEFAULT '[]',
  is_anonymous INTEGER NOT NULL DEFAULT 0 CHECK (is_anonymous IN (0, 1)),
  target_scope TEXT NOT NULL DEFAULT 'Tất cả',
  open_at TEXT NOT NULL DEFAULT '',
  close_at TEXT NOT NULL DEFAULT '',
  is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
  share_code TEXT NOT NULL UNIQUE,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS form_responses (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  form_id INTEGER NOT NULL REFERENCES forms(id) ON DELETE CASCADE,
  respondent_name TEXT NOT NULL DEFAULT 'Ẩn danh',
  respondent_unit TEXT NOT NULL DEFAULT '',
  client_fingerprint TEXT NOT NULL DEFAULT '',
  answers_json TEXT NOT NULL DEFAULT '{}',
  approval_status TEXT NOT NULL DEFAULT 'Đã ghi nhận' CHECK (approval_status IN ('Đã ghi nhận', 'Đã duyệt', 'Từ chối')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS online_tests (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  topic TEXT NOT NULL DEFAULT 'Kiến thức Đội',
  badge_id INTEGER REFERENCES specialist_badges(id) ON DELETE SET NULL,
  test_code TEXT NOT NULL UNIQUE,
  duration_minutes INTEGER NOT NULL DEFAULT 15,
  max_attempts INTEGER NOT NULL DEFAULT 2,
  shuffle_questions INTEGER NOT NULL DEFAULT 1 CHECK (shuffle_questions IN (0, 1)),
  questions_json TEXT NOT NULL DEFAULT '[]',
  is_published INTEGER NOT NULL DEFAULT 1 CHECK (is_published IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS test_attempts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  test_id INTEGER NOT NULL REFERENCES online_tests(id) ON DELETE CASCADE,
  member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
  student_code TEXT NOT NULL DEFAULT '',
  student_name TEXT NOT NULL,
  unit_name TEXT NOT NULL DEFAULT '',
  answers_json TEXT NOT NULL DEFAULT '{}',
  auto_score REAL NOT NULL DEFAULT 0,
  manual_score REAL NOT NULL DEFAULT 0,
  total_score REAL NOT NULL DEFAULT 0,
  max_score REAL NOT NULL DEFAULT 10,
  status TEXT NOT NULL DEFAULT 'Đã chấm' CHECK (status IN ('Chờ chấm tự luận', 'Đã chấm')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- 12. Plans, Certificates, Equipment, Finance, Suggestions, Notifications, Audit Logs, Trash
CREATE TABLE IF NOT EXISTS plans_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_year_id INTEGER NOT NULL REFERENCES school_years(id) ON DELETE CASCADE,
  plan_type TEXT NOT NULL DEFAULT 'Kế hoạch tháng',
  title TEXT NOT NULL,
  target_value TEXT NOT NULL DEFAULT '',
  progress_pct INTEGER NOT NULL DEFAULT 0 CHECK (progress_pct >= 0 AND progress_pct <= 100),
  due_date TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Đang thực hiện',
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS certificates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_year_id INTEGER NOT NULL REFERENCES school_years(id) ON DELETE CASCADE,
  cert_type TEXT NOT NULL DEFAULT 'Giấy chứng nhận',
  recipient_name TEXT NOT NULL,
  recipient_unit TEXT NOT NULL DEFAULT '',
  member_id INTEGER REFERENCES members(id) ON DELETE SET NULL,
  achievement_title TEXT NOT NULL,
  issued_date TEXT NOT NULL,
  verify_code TEXT NOT NULL UNIQUE,
  is_revoked INTEGER NOT NULL DEFAULT 0 CHECK (is_revoked IN (0, 1)),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS equipment (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'Trống - Kèn',
  quantity INTEGER NOT NULL DEFAULT 1,
  condition_status TEXT NOT NULL DEFAULT 'Tốt' CHECK (condition_status IN ('Tốt', 'Cần bảo trì', 'Hư hỏng')),
  borrowed_by TEXT NOT NULL DEFAULT '',
  borrow_status TEXT NOT NULL DEFAULT 'Trong kho' CHECK (borrow_status IN ('Trong kho', 'Đang mượn')),
  custodian TEXT NOT NULL DEFAULT '',
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS finance_entries (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  school_year_id INTEGER NOT NULL REFERENCES school_years(id) ON DELETE CASCADE,
  entry_type TEXT NOT NULL CHECK (entry_type IN ('Thu', 'Chi')),
  category TEXT NOT NULL,
  title TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK (amount >= 0),
  entry_date TEXT NOT NULL,
  activity_name TEXT NOT NULL DEFAULT '',
  voucher_ref TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Đã duyệt' CHECK (status IN ('Chờ duyệt', 'Đã duyệt', 'Từ chối')),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS suggestions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  category TEXT NOT NULL DEFAULT 'Đề xuất hoạt động',
  sender_name TEXT NOT NULL DEFAULT 'Ẩn danh',
  sender_unit TEXT NOT NULL DEFAULT '',
  is_anonymous INTEGER NOT NULL DEFAULT 1 CHECK (is_anonymous IN (0, 1)),
  content TEXT NOT NULL,
  assigned_to TEXT NOT NULL DEFAULT 'Tổng phụ trách Đội',
  reply_text TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Mới tiếp nhận' CHECK (status IN ('Mới tiếp nhận', 'Đang xử lý', 'Đã phản hồi')),
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notifications (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  body TEXT NOT NULL,
  target_scope TEXT NOT NULL DEFAULT 'all',
  target_value TEXT NOT NULL DEFAULT '',
  is_important INTEGER NOT NULL DEFAULT 0 CHECK (is_important IN (0, 1)),
  created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS notification_reads (
  notification_id INTEGER NOT NULL REFERENCES notifications(id) ON DELETE CASCADE,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  read_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (notification_id, user_id)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
  username TEXT NOT NULL DEFAULT '',
  action TEXT NOT NULL,
  module TEXT NOT NULL,
  target_id TEXT NOT NULL DEFAULT '',
  detail TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS trash_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  table_name TEXT NOT NULL,
  record_id TEXT NOT NULL,
  label TEXT NOT NULL,
  payload_json TEXT NOT NULL,
  deleted_by TEXT NOT NULL DEFAULT '',
  deleted_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_members_team ON members(team_id);
CREATE INDEX IF NOT EXISTS idx_violations_week_team ON violations(week_id, team_id);
CREATE INDEX IF NOT EXISTS idx_good_deeds_week_team ON good_deeds(week_id, team_id);
CREATE INDEX IF NOT EXISTS idx_qr_attendance_lookup ON qr_attendance(entity_type, entity_id, qr_token);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at DESC);
