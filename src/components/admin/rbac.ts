import type { ModuleKey, PermissionAction } from '../../utils/securityClient';
import type { AuthUser } from '../../types';

export function canDo(
  user: AuthUser | null | undefined,
  moduleKey: ModuleKey,
  action: PermissionAction = 'view',
): boolean {
  if (!user) return false;
  if (user.primaryRoleCode === 'admin' || user.extraRoleCodes.includes('admin')) {
    return true;
  }
  if (
    moduleKey === 'violations_individual' &&
    user.primaryRoleCode === 'chidoitruong' &&
    !user.extraRoleCodes.includes('giamthi') &&
    !user.extraRoleCodes.includes('admin')
  ) {
    return false;
  }
  const list = user.permissions[moduleKey];
  return Array.isArray(list) && list.includes(action);
}

export const MODULE_LABELS: Array<{ key: ModuleKey; label: string }> = [
  { key: 'dashboard', label: 'Bảng điều khiển' },
  { key: 'accounts', label: 'Tài khoản & Phân quyền' },
  { key: 'school_years', label: 'Năm học & Tuần học' },
  { key: 'teams', label: 'Chi đội (Lớp)' },
  { key: 'members', label: 'Hồ sơ Đội viên' },
  { key: 'violations', label: 'Ghi nhận vi phạm' },
  { key: 'violations_individual', label: 'Xem vi phạm cá nhân' },
  { key: 'emulation', label: 'Thi đua & Sổ đầu bài' },
  { key: 'good_deeds', label: 'Việc tốt & Phong trào' },
  { key: 'training', label: 'Rèn luyện & Chuyên hiệu' },
  { key: 'contests', label: 'Quản lý Hội thi' },
  { key: 'jury_scoring', label: 'Ban Giám khảo chấm thi' },
  { key: 'draw_tools', label: 'Bốc thăm & Chia cặp' },
  { key: 'congress', label: 'Đại hội Liên đội' },
  { key: 'events', label: 'Sự kiện & Hoạt động' },
  { key: 'clubs', label: 'Câu lạc bộ & Đội nhóm' },
  { key: 'duty_tasks', label: 'Lịch trực & Nhiệm vụ' },
  { key: 'forms', label: 'Biểu mẫu & Khảo sát' },
  { key: 'tests', label: 'Kiểm tra trực tuyến' },
  { key: 'cms_publish', label: 'Tin tức & Xuất bản' },
  { key: 'documents', label: 'Kho tài liệu & Media' },
  { key: 'plans_reports', label: 'Kế hoạch & Chỉ tiêu' },
  { key: 'achievements', label: 'Khen thưởng & Giấy chứng nhận' },
  { key: 'equipment', label: 'Thiết bị & Cơ sở vật chất' },
  { key: 'finance', label: 'Quỹ hoạt động Đội (Thu/Chi)' },
  { key: 'suggestions', label: 'Hộp thư góp ý' },
  { key: 'notifications', label: 'Thông báo nội bộ' },
  { key: 'reports_stats', label: 'Báo cáo & Thống kê' },
  { key: 'system_config', label: 'Cấu hình hệ thống' },
  { key: 'backup_logs', label: 'Sao lưu & Nhật ký' },
];
