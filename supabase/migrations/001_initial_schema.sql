-- Supabase / PostgreSQL Migration for Hệ thống Quản lý Liên đội Trường THCS Hậu Giang
-- Supports primary keys, foreign keys, check constraints, and Row Level Security (RLS).

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS system_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS roles (
  id BIGSERIAL PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  is_system BOOLEAN NOT NULL DEFAULT FALSE,
  permissions_json JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS school_years (
  id BIGSERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  theme TEXT NOT NULL DEFAULT '',
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_current BOOLEAN NOT NULL DEFAULT FALSE,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS school_weeks (
  id BIGSERIAL PRIMARY KEY,
  school_year_id BIGINT NOT NULL REFERENCES school_years(id) ON DELETE CASCADE,
  semester SMALLINT NOT NULL DEFAULT 1 CHECK (semester IN (1, 2)),
  week_number INTEGER NOT NULL,
  name TEXT NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  is_holiday BOOLEAN NOT NULL DEFAULT FALSE,
  is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  locked_at TIMESTAMPTZ,
  locked_by BIGINT,
  UNIQUE (school_year_id, week_number)
);

CREATE TABLE IF NOT EXISTS teams (
  id BIGSERIAL PRIMARY KEY,
  school_year_id BIGINT NOT NULL REFERENCES school_years(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  grade SMALLINT NOT NULL CHECK (grade IN (6, 7, 8, 9)),
  emulation_group TEXT NOT NULL DEFAULT 'Đại trà',
  class_type TEXT NOT NULL DEFAULT 'Đại trà',
  gvcn_name TEXT NOT NULL DEFAULT '',
  leader_name TEXT NOT NULL DEFAULT '',
  target_size INTEGER NOT NULL DEFAULT 40,
  is_archived BOOLEAN NOT NULL DEFAULT FALSE,
  UNIQUE (school_year_id, name)
);

CREATE TABLE IF NOT EXISTS members (
  id BIGSERIAL PRIMARY KEY,
  school_year_id BIGINT NOT NULL REFERENCES school_years(id) ON DELETE CASCADE,
  team_id BIGINT REFERENCES teams(id) ON DELETE SET NULL,
  student_code TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  dob TEXT NOT NULL DEFAULT '',
  gender TEXT NOT NULL DEFAULT 'Nam' CHECK (gender IN ('Nam', 'Nữ')),
  position TEXT NOT NULL DEFAULT 'Đội viên',
  join_date TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'Đang sinh hoạt',
  qr_token TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS app_users (
  id BIGSERIAL PRIMARY KEY,
  auth_uid UUID UNIQUE,
  username TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  full_name TEXT NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  primary_role_code TEXT NOT NULL REFERENCES roles(code),
  extra_roles_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  custom_permissions_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  assigned_team_id BIGINT REFERENCES teams(id) ON DELETE SET NULL,
  assigned_contest_ids_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_locked BOOLEAN NOT NULL DEFAULT FALSE,
  must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security (RLS) on sensitive tables
ALTER TABLE members ENABLE ROW LEVEL SECURITY;
ALTER TABLE app_users ENABLE ROW LEVEL SECURITY;

-- Example RLS Policies (evaluated with auth.uid() when deployed on Supabase)
CREATE POLICY "Users view own profile or Admin views all"
  ON app_users FOR SELECT
  USING (
    auth_uid = auth.uid()
    OR EXISTS (
      SELECT 1 FROM app_users u WHERE u.auth_uid = auth.uid() AND u.primary_role_code = 'admin' AND u.is_locked = FALSE
    )
  );

CREATE POLICY "Members protected by role scope"
  ON members FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM app_users u
      WHERE u.auth_uid = auth.uid()
        AND u.is_locked = FALSE
        AND (
          u.primary_role_code IN ('admin', 'giamthi', 'bch_liendoi')
          OR (u.primary_role_code = 'gvcn' AND u.assigned_team_id = members.team_id)
        )
    )
  );
