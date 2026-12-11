import React, { useEffect, useMemo, useState } from 'react';
import {
  Award,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  ChevronLeft,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Database,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  Flag,
  FolderOpen,
  Landmark,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Moon,
  Package,
  Settings,
  Shield,
  Shuffle,
  Sun,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import type { ModuleKey } from '../../utils/securityClient';
import type { AuthUser } from '../../types';
import { apiFetch } from '../../utils/api';
import { PWAInstallButton } from '../../utils/pwa';
import {
  AccountsRolesView,
  DashboardView,
  MembersView,
  SchoolYearsTeamsView,
} from './DashboardAndCore';
import { GoodDeedsTrainingView, EmulationView, ViolationsView } from './EmulationAndViolations';
import { CongressView, ContestsView, DrawToolsView } from './ContestsAndCongress';
import {
  AdminToolsView,
  CmsAndPublishingView,
  EventsClubsTasksView,
  FormsTestsView,
} from './PortalAndOperations';
import { canDo } from './rbac';

interface NavGroup {
  groupTitle: string;
  items: Array<{ key: ModuleKey; label: string; icon: React.ReactNode }>;
}

const NAV_GROUPS: NavGroup[] = [
  {
    groupTitle: 'Tổng quan & Tổ chức',
    items: [
      { key: 'dashboard', label: 'Bảng điều khiển', icon: <LayoutDashboard className="w-4 h-4" /> },
      { key: 'accounts', label: 'Tài khoản & Phân quyền', icon: <Shield className="w-4 h-4" /> },
      { key: 'school_years', label: 'Năm học & Tuần học', icon: <Calendar className="w-4 h-4" /> },
      { key: 'teams', label: 'Chi đội (Lớp)', icon: <Flag className="w-4 h-4" /> },
      { key: 'members', label: 'Hồ sơ Đội viên', icon: <Users className="w-4 h-4" /> },
    ],
  },
  {
    groupTitle: 'Thi đua & Rèn luyện',
    items: [
      { key: 'violations', label: 'Ghi nhận vi phạm', icon: <ClipboardCheck className="w-4 h-4" /> },
      { key: 'emulation', label: 'Thi đua & Sổ đầu bài', icon: <BarChart3 className="w-4 h-4" /> },
      { key: 'good_deeds', label: 'Việc tốt & Phong trào', icon: <Award className="w-4 h-4" /> },
      { key: 'training', label: 'Chuyên hiệu Rèn luyện', icon: <BookOpen className="w-4 h-4" /> },
    ],
  },
  {
    groupTitle: 'Hội thi & Đại hội',
    items: [
      { key: 'contests', label: 'Quản lý Hội thi', icon: <Trophy className="w-4 h-4" /> },
      { key: 'jury_scoring', label: 'Chấm điểm Giám khảo', icon: <UserCheck className="w-4 h-4" /> },
      { key: 'draw_tools', label: 'Bốc thăm & Sơ đồ đấu', icon: <Shuffle className="w-4 h-4" /> },
      { key: 'congress', label: 'Đại hội Liên đội', icon: <Landmark className="w-4 h-4" /> },
    ],
  },
  {
    groupTitle: 'Hoạt động & Khảo sát',
    items: [
      { key: 'events', label: 'Sự kiện & QR Điểm danh', icon: <Calendar className="w-4 h-4" /> },
      { key: 'clubs', label: 'Câu lạc bộ & Đội nhóm', icon: <Users className="w-4 h-4" /> },
      { key: 'duty_tasks', label: 'Lịch trực & Nhiệm vụ', icon: <ClipboardList className="w-4 h-4" /> },
      { key: 'forms', label: 'Biểu mẫu & Khảo sát', icon: <FileSpreadsheet className="w-4 h-4" /> },
      { key: 'tests', label: 'Kiểm tra trực tuyến', icon: <FileText className="w-4 h-4" /> },
    ],
  },
  {
    groupTitle: 'Nội dung & Quản trị',
    items: [
      { key: 'cms_publish', label: 'Tin tức & Xuất bản', icon: <FileText className="w-4 h-4" /> },
      { key: 'documents', label: 'Kho tài liệu & Media', icon: <FolderOpen className="w-4 h-4" /> },
      { key: 'notifications', label: 'Thông báo nội bộ', icon: <Bell className="w-4 h-4" /> },
      { key: 'plans_reports', label: 'Kế hoạch & Chỉ tiêu', icon: <ClipboardList className="w-4 h-4" /> },
      { key: 'achievements', label: 'Khen thưởng & Chứng nhận', icon: <Award className="w-4 h-4" /> },
      { key: 'equipment', label: 'Thiết bị & Cơ sở vật chất', icon: <Package className="w-4 h-4" /> },
      { key: 'finance', label: 'Quỹ hoạt động Đội', icon: <FileSpreadsheet className="w-4 h-4" /> },
      { key: 'suggestions', label: 'Hộp thư góp ý', icon: <MessageSquare className="w-4 h-4" /> },
      { key: 'reports_stats', label: 'Báo cáo tổng hợp', icon: <BarChart3 className="w-4 h-4" /> },
      { key: 'system_config', label: 'Cấu hình hệ thống', icon: <Settings className="w-4 h-4" /> },
      { key: 'backup_logs', label: 'Sao lưu & Nhật ký', icon: <Database className="w-4 h-4" /> },
    ],
  },
];

export const AdminWorkspace: React.FC<{
  user: AuthUser;
  darkMode: boolean;
  onToggleDark: () => void;
  onBackToPortal: () => void;
  onLogout: () => void;
  onPortalRefresh: () => void;
}> = ({ user, darkMode, onToggleDark, onBackToPortal, onLogout, onPortalRefresh }) => {
  const visibleGroups = useMemo(
    () =>
      NAV_GROUPS.map((g) => ({
        ...g,
        items: g.items.filter((it) => canDo(user, it.key, 'view')),
      })).filter((g) => g.items.length > 0),
    [user],
  );

  const firstPermitted = visibleGroups[0]?.items[0]?.key ?? 'notifications';
  const [activeKey, setActiveKey] = useState<ModuleKey>(firstPermitted);
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!canDo(user, activeKey, 'view')) {
      setActiveKey(firstPermitted);
    }
  }, [user, activeKey, firstPermitted]);

  useEffect(() => {
    apiFetch<{ notifications: Array<{ isRead: boolean }> }>('/notifications')
      .then((r) => setUnreadCount(r.notifications.filter((n) => !n.isRead).length))
      .catch(() => {});
  }, [activeKey]);

  const renderContent = () => {
    switch (activeKey) {
      case 'dashboard':
        return <DashboardView user={user} onNavigate={setActiveKey} />;
      case 'accounts':
        return <AccountsRolesView user={user} />;
      case 'school_years':
      case 'teams':
        return <SchoolYearsTeamsView user={user} />;
      case 'members':
        return <MembersView user={user} />;
      case 'violations':
        return <ViolationsView user={user} />;
      case 'emulation':
        return <EmulationView user={user} />;
      case 'good_deeds':
        return <GoodDeedsTrainingView user={user} initialTab="good_deeds" />;
      case 'training':
        return <GoodDeedsTrainingView user={user} initialTab="training" />;
      case 'contests':
        return <ContestsView user={user} />;
      case 'jury_scoring':
        return <ContestsView user={user} initialJuryOnly />;
      case 'draw_tools':
        return <DrawToolsView />;
      case 'congress':
        return <CongressView user={user} />;
      case 'events':
        return <EventsClubsTasksView user={user} initialTab="events" />;
      case 'clubs':
        return <EventsClubsTasksView user={user} initialTab="clubs" />;
      case 'duty_tasks':
        return <EventsClubsTasksView user={user} initialTab="duty_tasks" />;
      case 'forms':
        return <FormsTestsView user={user} initialTab="forms" />;
      case 'tests':
        return <FormsTestsView user={user} initialTab="tests" />;
      case 'cms_publish':
        return <CmsAndPublishingView user={user} initialTab="cms_publish" />;
      case 'documents':
        return <CmsAndPublishingView user={user} initialTab="documents" />;
      case 'notifications':
        return <CmsAndPublishingView user={user} initialTab="notifications" />;
      case 'plans_reports':
      case 'achievements':
      case 'equipment':
      case 'finance':
      case 'suggestions':
      case 'reports_stats':
      case 'system_config':
      case 'backup_logs':
        return (
          <AdminToolsView
            user={user}
            section={activeKey}
            onSettingsUpdated={onPortalRefresh}
          />
        );
      default:
        return <DashboardView user={user} onNavigate={setActiveKey} />;
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4 py-4">
        {!collapsed && (
          <div>
            <div className="text-sm font-extrabold text-red-700 dark:text-red-400">THCS HẬU GIANG</div>
            <div className="text-xs text-slate-500">Quản lý Liên đội</div>
          </div>
        )}
        <button
          type="button"
          aria-label="Thu gọn thanh bên"
          onClick={() => setCollapsed((v) => !v)}
          className="hidden lg:inline-flex rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
        >
          {collapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        {visibleGroups.map((group) => (
          <div key={group.groupTitle} className="space-y-1">
            {!collapsed && (
              <div className="px-2.5 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                {group.groupTitle}
              </div>
            )}
            {group.items.map((item) => {
              const active = activeKey === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  title={item.label}
                  onClick={() => {
                    setActiveKey(item.key);
                    setMobileOpen(false);
                  }}
                  className={`w-full flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-xs font-semibold transition-colors ${
                    active
                      ? 'bg-red-700 text-white'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="shrink-0">{item.icon}</span>
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </div>
        ))}
      </nav>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 transition-all no-print ${
          collapsed ? 'w-16' : 'w-64'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800 h-full">
            <div className="flex justify-end p-2">
              <button type="button" onClick={() => setMobileOpen(false)} className="p-2">
                <X className="w-5 h-5" />
              </button>
            </div>
            {sidebarContent}
          </div>
          <div className="flex-1 bg-black/50" onClick={() => setMobileOpen(false)} />
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="sticky top-0 z-30 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Mở menu quản trị"
              onClick={() => setMobileOpen(true)}
              className="lg:hidden rounded-lg border border-slate-200 dark:border-slate-700 p-2"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div>
              <div className="text-sm font-bold text-slate-900 dark:text-white">{user.fullName}</div>
              <div className="text-xs text-slate-500">
                {user.roleName || user.primaryRoleCode}
                {user.assignedTeamName ? ` · Chi đội ${user.assignedTeamName}` : ''}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <PWAInstallButton />
            <button
              type="button"
              onClick={() => setActiveKey('notifications')}
              className="relative rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <Bell className="w-3.5 h-3.5" />
              <span className="tabular-nums">{unreadCount}</span>
            </button>
            <button
              type="button"
              onClick={onBackToPortal}
              className="rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Cổng công khai</span>
            </button>
            <button
              type="button"
              aria-label="Đổi giao diện sáng tối"
              onClick={onToggleDark}
              className="rounded-lg border border-slate-200 dark:border-slate-700 p-1.5"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="rounded-lg bg-slate-900 dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white inline-flex items-center gap-1.5 hover:bg-red-700"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Đăng xuất</span>
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto">{renderContent()}</main>
      </div>
    </div>
  );
};
