import crypto from 'node:crypto';

export type PermissionAction =
  | 'view'
  | 'create'
  | 'edit'
  | 'delete'
  | 'approve'
  | 'score'
  | 'publish'
  | 'export';

export type ModuleKey =
  | 'dashboard'
  | 'accounts'
  | 'school_years'
  | 'teams'
  | 'members'
  | 'violations'
  | 'violations_individual'
  | 'emulation'
  | 'good_deeds'
  | 'training'
  | 'contests'
  | 'jury_scoring'
  | 'congress'
  | 'draw_tools'
  | 'tests'
  | 'forms'
  | 'events'
  | 'clubs'
  | 'duty_tasks'
  | 'plans_reports'
  | 'documents'
  | 'achievements'
  | 'cms_publish'
  | 'notifications'
  | 'equipment'
  | 'finance'
  | 'suggestions'
  | 'reports_stats'
  | 'system_config'
  | 'backup_logs';

export type PermissionMatrix = Partial<Record<ModuleKey, PermissionAction[]>>;

export const ALL_MODULES: ModuleKey[] = [
  'dashboard',
  'accounts',
  'school_years',
  'teams',
  'members',
  'violations',
  'violations_individual',
  'emulation',
  'good_deeds',
  'training',
  'contests',
  'jury_scoring',
  'congress',
  'draw_tools',
  'tests',
  'forms',
  'events',
  'clubs',
  'duty_tasks',
  'plans_reports',
  'documents',
  'achievements',
  'cms_publish',
  'notifications',
  'equipment',
  'finance',
  'suggestions',
  'reports_stats',
  'system_config',
  'backup_logs',
];

const FULL_ACTIONS: PermissionAction[] = [
  'view',
  'create',
  'edit',
  'delete',
  'approve',
  'score',
  'publish',
  'export',
];

function allModulesFull(): PermissionMatrix {
  const matrix: PermissionMatrix = {};
  for (const mod of ALL_MODULES) {
    matrix[mod] = [...FULL_ACTIONS];
  }
  return matrix;
}

export const SYSTEM_ROLE_DEFINITIONS: Array<{
  code: string;
  name: string;
  description: string;
  permissions: PermissionMatrix;
}> = [
  {
    code: 'admin',
    name: 'Admin / Tổng phụ trách Đội',
    description: 'Toàn quyền sử dụng, quản lý và cấu hình hệ thống.',
    permissions: allModulesFull(),
  },
  {
    code: 'bgh',
    name: 'Ban giám hiệu',
    description: 'Xem thống kê toàn Liên đội, kết quả thi đua, bảng xếp hạng, báo cáo, hội thi và phong trào (chỉ xem).',
    permissions: {
      dashboard: ['view'],
      emulation: ['view', 'export'],
      contests: ['view'],
      good_deeds: ['view'],
      reports_stats: ['view', 'export'],
      plans_reports: ['view'],
      achievements: ['view'],
      notifications: ['view'],
    },
  },
  {
    code: 'gvcn',
    name: 'Giáo viên chủ nhiệm',
    description: 'Chỉ xem điểm thi đua, chi tiết điểm cộng/trừ của Chi đội mình và bảng xếp hạng tuần.',
    permissions: {
      emulation: ['view'],
      notifications: ['view'],
    },
  },
  {
    code: 'chidoitruong',
    name: 'Chi đội trưởng',
    description: 'Chỉ xem điểm thi đua, chi tiết cộng/trừ tập thể của Chi đội mình và bảng xếp hạng tuần (không xem vi phạm cá nhân).',
    permissions: {
      emulation: ['view'],
      notifications: ['view'],
    },
  },
  {
    code: 'giamthi',
    name: 'Giám thị',
    description: 'Ghi nhận vi phạm cá nhân/tập thể, chọn Chi đội và đội viên vi phạm, xem nhật ký đã ghi nhận.',
    permissions: {
      dashboard: ['view'],
      violations: ['view', 'create', 'edit', 'export'],
      violations_individual: ['view', 'create', 'edit'],
      notifications: ['view'],
    },
  },
  {
    code: 'bch_liendoi',
    name: 'Ban Chỉ huy Liên đội',
    description: 'Nhập điểm thi đua, chấm điểm sổ đầu bài, theo dõi kết quả, xem lịch trực và nhiệm vụ.',
    permissions: {
      dashboard: ['view'],
      emulation: ['view', 'create', 'edit', 'score'],
      good_deeds: ['view', 'create'],
      duty_tasks: ['view', 'edit'],
      notifications: ['view'],
    },
  },
  {
    code: 'bgk',
    name: 'Ban giám khảo',
    description: 'Xem hội thi được phân công, danh sách thí sinh, chấm điểm theo tiêu chí, nhận xét và nộp bảng điểm.',
    permissions: {
      jury_scoring: ['view', 'score'],
      notifications: ['view'],
    },
  },
  {
    code: 'btc',
    name: 'Ban tổ chức',
    description: 'Quản lý hội thi/sự kiện được phân công, danh sách tham gia, điểm danh QR và tiến độ tổ chức.',
    permissions: {
      dashboard: ['view'],
      contests: ['view', 'create', 'edit', 'approve', 'export'],
      events: ['view', 'create', 'edit', 'approve', 'export'],
      draw_tools: ['view', 'create', 'edit'],
      congress: ['view', 'edit', 'approve', 'export'],
      notifications: ['view'],
    },
  },
];

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt:${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash || !storedHash.startsWith('scrypt:')) {
    return false;
  }
  const parts = storedHash.split(':');
  if (parts.length !== 3) return false;
  const [, salt, hexKey] = parts;
  if (!salt || !hexKey) return false;
  const expected = Buffer.from(hexKey, 'hex');
  const actual = crypto.scryptSync(password, salt, 64);
  if (expected.length !== actual.length) return false;
  return crypto.timingSafeEqual(expected, actual);
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString('hex');
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateQrToken(prefix = 'HG'): string {
  const safePrefix = prefix.replace(/[^A-Z0-9]/gi, '').toUpperCase().slice(0, 4) || 'HG';
  return `${safePrefix}-${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
}

export function isValidQrToken(token: string): boolean {
  return /^[A-Z0-9]{1,6}-[A-F0-9]{12,32}$/i.test(token.trim());
}

export function mergePermissionMatrices(matrices: PermissionMatrix[]): PermissionMatrix {
  const merged: PermissionMatrix = {};
  for (const matrix of matrices) {
    for (const [mod, actions] of Object.entries(matrix)) {
      const m = mod as ModuleKey;
      const existing = new Set<PermissionAction>(merged[m] ?? []);
      if (Array.isArray(actions)) {
        for (const a of actions) {
          existing.add(a);
        }
      }
      merged[m] = Array.from(existing);
    }
  }
  return merged;
}

export interface UserAccessContext {
  id: number;
  username: string;
  primaryRoleCode: string;
  extraRoleCodes: string[];
  permissions: PermissionMatrix;
  assignedTeamId: number | null;
  assignedContestIds: number[];
}

export function hasPermission(
  user: UserAccessContext | null | undefined,
  moduleKey: ModuleKey,
  action: PermissionAction = 'view',
): boolean {
  if (!user) return false;
  if (user.primaryRoleCode === 'admin' || user.extraRoleCodes.includes('admin')) {
    return true;
  }
  // Strict domain boundary: Chi đội trưởng NEVER views individual student violation records
  if (
    moduleKey === 'violations_individual' &&
    user.primaryRoleCode === 'chidoitruong' &&
    !user.extraRoleCodes.includes('giamthi') &&
    !user.extraRoleCodes.includes('admin')
  ) {
    return false;
  }
  const allowed = user.permissions[moduleKey];
  if (!allowed) return false;
  return allowed.includes(action);
}
