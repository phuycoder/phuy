import type { ModuleKey, PermissionMatrix } from './utils/securityClient';

export interface AuthUser {
  id: number;
  username: string;
  fullName: string;
  title: string;
  email: string;
  primaryRoleCode: string;
  roleName?: string;
  extraRoleCodes: string[];
  permissions: PermissionMatrix;
  assignedTeamId: number | null;
  assignedTeamName?: string | null;
  assignedContestIds: number[];
  mustChangePassword: boolean;
}

export interface EmulationRankingRow {
  teamId: number;
  teamName: string;
  grade: number;
  emulationGroup: string;
  soDauBaiScore: number;
  totalPeriods: number;
  violationDeduction: number;
  goodDeedBonus: number;
  movementBonus: number;
  manualBonus: number;
  manualDeduction: number;
  totalScore: number;
  classification: string;
  rank: number;
  rankDelta: number | null;
  hasFlag: boolean;
}

export interface PostItem {
  id: number;
  post_type: 'Tin tức' | 'Thông báo';
  category: string;
  title: string;
  summary: string;
  content: string;
  cover_url: string;
  attachment_url: string;
  is_pinned: number;
  status: string;
  published_at: string;
  views: number;
  author_name: string;
}

export interface ContestItem {
  id: number;
  title: string;
  category: string;
  description: string;
  rules: string;
  target_audience: string;
  mode: 'Cá nhân' | 'Tập thể';
  start_date: string;
  end_date: string;
  reg_open_at: string;
  reg_close_at: string;
  location: string;
  banner_url: string;
  rounds?: string[];
  status: string;
  results_published: number;
  lookup_open: number;
  scoring_aggregation?: string;
}

export interface PortalPayload {
  settings: Record<string, string>;
  currentYear: { id: number; name: string; theme: string; start_date: string; end_date: string } | null;
  stats: { memberCount: number; teamCount: number };
  publications: Array<{
    id: number;
    scope_type: string;
    scope_ref: string;
    title: string;
    published_at: string;
    rankings: EmulationRankingRow[];
  }>;
  posts: PostItem[];
  events: Array<{
    id: number;
    title: string;
    event_type: string;
    description: string;
    start_at: string;
    end_at: string;
    location: string;
    organizer: string;
    status: string;
    max_participants: number;
  }>;
  contests: ContestItem[];
  clubs: Array<{ id: number; name: string; description: string; schedule_text: string; lead_name: string }>;
  documents: Array<{
    id: number;
    folder: string;
    title: string;
    doc_type: string;
    file_url: string;
    description: string;
    created_at: string;
  }>;
  media: Array<{ id: number; album_name: string; media_type: string; title: string; url: string }>;
  forms: Array<{
    id: number;
    title: string;
    form_type: string;
    description: string;
    share_code: string;
    target_scope: string;
  }>;
  tests: Array<{
    id: number;
    title: string;
    topic: string;
    test_code: string;
    duration_minutes: number;
    max_attempts: number;
  }>;
  activeCongress: {
    id: number;
    title: string;
    term: string;
    theme: string;
    event_date: string;
    location: string;
    banner_url: string;
    program_text: string;
    election_results_json: string;
  } | null;
  achievements: Array<{
    cert_type: string;
    recipient_name: string;
    recipient_unit: string;
    achievement_title: string;
    issued_date: string;
  }>;
  bchMembers: Array<{ full_name: string; position: string; team_name: string }>;
}

export type AdminSectionKey = ModuleKey;
