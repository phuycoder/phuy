import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRightLeft,
  CalendarDays,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Lock,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Shield,
  Trash2,
  Unlock,
  UserPlus,
  Users,
} from 'lucide-react';
import type { ModuleKey, PermissionAction } from '../../utils/securityClient';
import type { AuthUser, EmulationRankingRow } from '../../types';
import { apiFetch, exportToExcel, readExcelRows } from '../../utils/api';
import { ConfirmDialog, MiniBarChart, Modal, QrCodeImage, useToast } from '../SharedUI';
import { canDo, MODULE_LABELS } from './rbac';

// ======================== 1. DASHBOARD VIEW ========================
interface DashboardData {
  currentYear: { id: number; name: string; theme: string } | null;
  currentWeek: { id: number; name: string; start_date: string; end_date: string } | null;
  kpis: {
    totalMembers: number;
    maleMembers: number;
    femaleMembers: number;
    totalTeams: number;
    totalUsers: number;
    totalViolations: number;
    totalGoodDeeds: number;
    totalMovements: number;
    totalContests: number;
    activeContests: number;
    pendingTasks: number;
    pendingContent: number;
  };
  rankings: EmulationRankingRow[];
  rankingTitle: string;
  upcomingEvents: Array<{ id: number; title: string; event_type: string; start_at: string; location: string }>;
  latestNotifications: Array<{ id: number; title: string; body: string; is_important: number; created_at: string }>;
  violationsByTeam: Array<{ teamName: string; count: number }>;
  movementStats: Array<{ title: string; participants: number }>;
}

export const DashboardView: React.FC<{
  user: AuthUser;
  onNavigate: (mod: ModuleKey) => void;
}> = ({ user, onNavigate }) => {
  const { notify } = useToast();
  const [data, setData] = useState<DashboardData | null>(null);

  useEffect(() => {
    apiFetch<DashboardData>('/dashboard')
      .then(setData)
      .catch((err) => notify(err instanceof Error ? err.message : 'Không tải được bảng điều khiển', 'error'));
  }, [notify]);

  if (!data) {
    return <div className="py-16 text-center text-sm text-slate-500">Đang tải số liệu tổng hợp Liên đội...</div>;
  }

  const k = data.kpis;
  const allQuickButtons: Array<{ mod: ModuleKey; label: string }> = [
    { mod: 'violations', label: 'Ghi nhận vi phạm' },
    { mod: 'emulation', label: 'Nhập điểm thi đua' },
    { mod: 'members', label: 'Quản lý đội viên' },
    { mod: 'contests', label: 'Tổ chức hội thi' },
    { mod: 'congress', label: 'Đại hội Liên đội' },
    { mod: 'cms_publish', label: 'Đăng tin tức' },
  ];
  const quickButtons = allQuickButtons.filter((b) => canDo(user, b.mod, 'view'));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            Bảng điều khiển quản lý Liên đội
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Năm học {data.currentYear?.name || '2026 - 2027'} · {data.currentWeek ? `${data.currentWeek.name} (${data.currentWeek.start_date})` : 'Đang vận hành'}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {quickButtons.map((b) => (
            <button
              key={b.mod}
              type="button"
              onClick={() => onNavigate(b.mod)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-red-400 hover:text-red-700 dark:hover:text-red-400"
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        {[
          { label: 'Tổng Đội viên', value: k.totalMembers, sub: `${k.maleMembers} Nam · ${k.femaleMembers} Nữ`, tone: 'text-red-700 dark:text-red-400' },
          { label: 'Số Chi đội', value: k.totalTeams, sub: 'Khối 6 - Khối 9', tone: 'text-slate-900 dark:text-white' },
          { label: 'Tài khoản hệ thống', value: k.totalUsers, sub: 'Phân quyền RBAC', tone: 'text-slate-900 dark:text-white' },
          { label: 'Vi phạm tuần/năm', value: k.totalViolations, sub: 'Đã ghi nhận hợp lệ', tone: 'text-amber-700 dark:text-amber-400' },
          { label: 'Việc tốt & Phong trào', value: k.totalGoodDeeds, sub: `${k.totalMovements} phong trào`, tone: 'text-emerald-700 dark:text-emerald-400' },
          { label: 'Hội thi & Chờ duyệt', value: k.activeContests, sub: `${k.totalContests} hội thi · ${k.pendingContent} chờ duyệt`, tone: 'text-red-700 dark:text-red-400' },
        ].map((card) => (
          <div key={card.label} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs font-medium text-slate-500 dark:text-slate-400">{card.label}</div>
            <div className={`mt-1.5 text-2xl font-extrabold tabular-nums ${card.tone}`}>{card.value}</div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">{card.sub}</div>
          </div>
        ))}
      </div>

      {/* Charts & Rankings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              {data.rankingTitle || 'Xếp hạng thi đua Chi đội gần nhất'}
            </h2>
            {canDo(user, 'emulation', 'view') && (
              <button
                type="button"
                onClick={() => onNavigate('emulation')}
                className="text-xs font-semibold text-red-700 dark:text-red-400 hover:underline"
              >
                Mở bảng điểm chi tiết
              </button>
            )}
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                <tr>
                  <th className="py-2 pr-3">Hạng</th>
                  <th className="py-2 pr-3">Chi đội</th>
                  <th className="py-2 pr-3 text-right">Tổng điểm</th>
                  <th className="py-2">Xếp loại</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {data.rankings.slice(0, 8).map((r) => (
                  <tr key={r.teamId}>
                    <td className="py-2 pr-3 font-bold tabular-nums">#{r.rank}</td>
                    <td className="py-2 pr-3 font-semibold">Chi đội {r.teamName}</td>
                    <td className="py-2 pr-3 text-right font-mono tabular-nums text-red-700 dark:text-red-400 font-semibold">
                      {r.totalScore.toFixed(2)}
                    </td>
                    <td className="py-2 text-xs">{r.classification}</td>
                  </tr>
                ))}
                {data.rankings.length === 0 && (
                  <tr>
                    <td colSpan={4} className="py-6 text-center text-xs text-slate-500">
                      Chưa có bảng xếp hạng nào được công bố.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">Vi phạm theo Chi đội</h2>
            <MiniBarChart
              data={data.violationsByTeam.map((v) => ({ label: v.teamName, value: v.count }))}
              colorClass="bg-amber-600"
              unit=" lỗi"
            />
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="text-base font-bold text-slate-900 dark:text-white">
              Sự kiện & Thông báo mới ({k.pendingTasks} việc cần xử lý)
            </h2>
            <div className="space-y-2.5">
              {data.upcomingEvents.map((ev) => (
                <div key={ev.id} className="flex items-start justify-between gap-2 text-xs border-b border-slate-100 dark:border-slate-800 pb-2">
                  <div>
                    <div className="font-semibold text-slate-900 dark:text-white">{ev.title}</div>
                    <div className="text-slate-500">{ev.event_type} · {ev.location}</div>
                  </div>
                  <div className="font-mono text-slate-500 shrink-0">{ev.start_at.slice(0, 10)}</div>
                </div>
              ))}
              {data.latestNotifications.slice(0, 3).map((n) => (
                <div key={n.id} className="rounded-lg bg-slate-50 dark:bg-slate-800/50 p-2.5 text-xs">
                  <div className="font-semibold text-slate-900 dark:text-white">{n.title}</div>
                  <div className="text-slate-600 dark:text-slate-300 mt-0.5 line-clamp-2">{n.body}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// ======================== 2. ACCOUNTS & ROLES VIEW ========================
interface UserRow {
  id: number;
  username: string;
  full_name: string;
  title: string;
  email: string;
  primary_role_code: string;
  role_name: string;
  team_name: string | null;
  assigned_team_id: number | null;
  extraRoles: string[];
  customPermissions: Record<string, string[]>;
  assignedContestIds: number[];
  is_locked: number;
  must_change_password: number;
  activeSessions: number;
  last_login_at: string | null;
}

interface RoleRow {
  id: number;
  code: string;
  name: string;
  description: string;
  is_system: number;
  permissions: Record<string, string[]>;
}

export const AccountsRolesView: React.FC<{ user: AuthUser }> = ({ user }) => {
  const { notify } = useToast();
  const [tab, setTab] = useState<'users' | 'roles' | 'logs'>('users');
  const [users, setUsers] = useState<UserRow[]>([]);
  const [roles, setRoles] = useState<RoleRow[]>([]);
  const [teams, setTeams] = useState<Array<{ id: number; name: string }>>([]);
  const [contests, setContests] = useState<Array<{ id: number; title: string }>>([]);
  const [loginLogs, setLoginLogs] = useState<Array<{ id: number; username: string; success: number; reason: string; created_at: string }>>([]);

  // Create / Edit User modal
  const [userModalOpen, setUserModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRow | null>(null);
  const [uName, setUName] = useState('');
  const [uFull, setUFull] = useState('');
  const [uTitle, setUTitle] = useState('');
  const [uEmail, setUEmail] = useState('');
  const [uRole, setURole] = useState('gvcn');
  const [uExtraRoles, setUExtraRoles] = useState<string[]>([]);
  const [uTeamId, setUTeamId] = useState<string>('');
  const [uContestIds, setUContestIds] = useState<number[]>([]);

  // Delete confirm
  const [deleteTarget, setDeleteTarget] = useState<UserRow | null>(null);

  // Batch modal
  const [batchOpen, setBatchOpen] = useState(false);
  const [batchText, setBatchText] = useState('');

  // Role modal
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [rCode, setRCode] = useState('');
  const [rName, setRName] = useState('');
  const [rDesc, setRDesc] = useState('');
  const [rPerms, setRPerms] = useState<Record<string, PermissionAction[]>>({});
  const [editingRoleCode, setEditingRoleCode] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [uRes, rRes, tRes, lRes] = await Promise.all([
        apiFetch<{ users: UserRow[] }>('/users'),
        apiFetch<{ roles: RoleRow[] }>('/roles'),
        apiFetch<{ teams: Array<{ id: number; name: string }> }>('/teams'),
        apiFetch<{ logs: typeof loginLogs }>('/login-logs'),
      ]);
      setUsers(uRes.users);
      setRoles(rRes.roles);
      setTeams(tRes.teams);
      setLoginLogs(lRes.logs);
      if (canDo(user, 'contests', 'view')) {
        const cRes = await apiFetch<{ contests: Array<{ id: number; title: string }> }>('/contests');
        setContests(cRes.contests);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải danh sách tài khoản', 'error');
    }
  }, [notify, user]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const openCreateUser = () => {
    setEditingUser(null);
    setUName('');
    setUFull('');
    setUTitle('');
    setUEmail('');
    setURole('gvcn');
    setUExtraRoles([]);
    setUTeamId('');
    setUContestIds([]);
    setUserModalOpen(true);
  };

  const openEditUser = (row: UserRow) => {
    setEditingUser(row);
    setUName(row.username);
    setUFull(row.full_name);
    setUTitle(row.title);
    setUEmail(row.email);
    setURole(row.primary_role_code);
    setUExtraRoles(row.extraRoles || []);
    setUTeamId(row.assigned_team_id ? String(row.assigned_team_id) : '');
    setUContestIds(row.assignedContestIds || []);
    setUserModalOpen(true);
  };

  const submitUser = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        username: uName,
        fullName: uFull,
        title: uTitle,
        email: uEmail,
        primaryRoleCode: uRole,
        extraRoles: uExtraRoles,
        assignedTeamId: uTeamId ? Number(uTeamId) : null,
        assignedContestIds: uContestIds,
      };
      if (editingUser) {
        await apiFetch(`/users/${editingUser.id}`, { method: 'PUT', body: JSON.stringify(payload) });
        notify('Đã cập nhật tài khoản và phân quyền.');
      } else {
        await apiFetch('/users', { method: 'POST', body: JSON.stringify(payload) });
        notify('Đã cấp quyền đăng nhập Google cho tài khoản mới.');
      }
      setUserModalOpen(false);
      loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Thao tác thất bại', 'error');
    }
  };

  const submitBatch = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = batchText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);
    const items = lines.map((line) => {
      const [email, fullName, primaryRoleCode, teamName] = line.split(',').map((s) => s.trim());
      const team = teams.find((t) => t.name.toUpperCase() === (teamName || '').toUpperCase());
      return {
        email,
        fullName: fullName || email,
        primaryRoleCode: primaryRoleCode || 'chidoitruong',
        assignedTeamId: team?.id ?? null,
      };
    });
    try {
      const res = await apiFetch<{ created: number; skipped: string[] }>('/users/batch', {
        method: 'POST',
        body: JSON.stringify({ items }),
      });
      notify(`Đã cấp quyền ${res.created} tài khoản Google.${res.skipped.length ? ` Bỏ qua: ${res.skipped.join(', ')}` : ''}`);
      setBatchOpen(false);
      setBatchText('');
      loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tạo hàng loạt', 'error');
    }
  };

  const handleToggleLock = async (row: UserRow) => {
    try {
      await apiFetch(`/users/${row.id}/lock`, {
        method: 'POST',
        body: JSON.stringify({ locked: row.is_locked !== 1 }),
      });
      notify(row.is_locked === 1 ? `Đã mở khóa ${row.email || row.username}` : `Đã khóa ${row.email || row.username}`);
      loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể thay đổi trạng thái', 'error');
    }
  };

  const handleRevoke = async (row: UserRow) => {
    try {
      await apiFetch(`/users/${row.id}/revoke-sessions`, { method: 'POST' });
      notify(`Đã ghi nhận thu hồi phiên của ${row.email || row.username}`);
      loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi thu hồi phiên', 'error');
    }
  };

  const handleDeleteUser = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/users/${deleteTarget.id}`, { method: 'DELETE' });
      notify(`Đã xóa tài khoản ${deleteTarget.username}`);
      setDeleteTarget(null);
      loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể xóa tài khoản', 'error');
    }
  };

  const openRoleForm = (role?: RoleRow) => {
    if (role) {
      setEditingRoleCode(role.code);
      setRCode(role.code);
      setRName(role.name);
      setRDesc(role.description);
      setRPerms((role.permissions || {}) as Record<string, PermissionAction[]>);
    } else {
      setEditingRoleCode(null);
      setRCode('');
      setRName('');
      setRDesc('');
      setRPerms({ dashboard: ['view'], notifications: ['view'] });
    }
    setRoleModalOpen(true);
  };

  const toggleRolePerm = (mod: string, action: PermissionAction) => {
    setRPerms((prev) => {
      const cur = new Set(prev[mod] || []);
      if (cur.has(action)) cur.delete(action);
      else cur.add(action);
      return { ...prev, [mod]: Array.from(cur) };
    });
  };

  const saveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingRoleCode) {
        await apiFetch(`/roles/${editingRoleCode}`, {
          method: 'PUT',
          body: JSON.stringify({ name: rName, description: rDesc, permissions: rPerms }),
        });
        notify('Đã cập nhật phân quyền vai trò.');
      } else {
        await apiFetch('/roles', {
          method: 'POST',
          body: JSON.stringify({ code: rCode, name: rName, description: rDesc, permissions: rPerms }),
        });
        notify('Đã tạo vai trò mới.');
      }
      setRoleModalOpen(false);
      loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi lưu vai trò', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Tài khoản & Phân quyền RBAC</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Cấp quyền đăng nhập Google theo Email, hỗ trợ kiêm nhiệm nhiều vai trò và giới hạn phạm vi Chi đội/Hội thi
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canDo(user, 'accounts', 'create') && (
            <>
              <button
                type="button"
                onClick={openCreateUser}
                className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800"
              >
                <UserPlus className="w-4 h-4" /> Tạo tài khoản
              </button>
              <button
                type="button"
                onClick={() => setBatchOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold"
              >
                <FileSpreadsheet className="w-4 h-4" /> Tạo hàng loạt
              </button>
              <button
                type="button"
                onClick={() => openRoleForm()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-xs font-semibold"
              >
                <Shield className="w-4 h-4" /> Thêm vai trò mới
              </button>
            </>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 border-b border-slate-200 dark:border-slate-800">
        {[
          { key: 'users', label: `Danh sách tài khoản (${users.length})` },
          { key: 'roles', label: `Vai trò & Ma trận quyền (${roles.length})` },
          { key: 'logs', label: 'Nhật ký đăng nhập' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as typeof tab)}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
              tab === t.key
                ? 'border-red-700 text-red-700 dark:text-red-400'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'users' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold">
              <tr>
                <th className="px-4 py-3">Email Google / Mã</th>
                <th className="px-4 py-3">Họ tên & Chức danh</th>
                <th className="px-4 py-3">Vai trò / Kiêm nhiệm</th>
                <th className="px-4 py-3">Phạm vi</th>
                <th className="px-4 py-3">Trạng thái</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-mono font-semibold text-slate-900 dark:text-white">{u.email || u.username}</div>
                    {u.email && <div className="font-mono text-[11px] text-slate-400">{u.username}</div>}
                  </td>
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900 dark:text-white">{u.full_name}</div>
                    <div className="text-xs text-slate-500">{u.title || 'Thành viên nội bộ'}</div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <div className="font-semibold text-red-700 dark:text-red-400">{u.role_name || u.primary_role_code}</div>
                    {u.extraRoles?.length > 0 && (
                      <div className="text-slate-500">Kiêm nhiệm: {u.extraRoles.join(', ')}</div>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                    {u.team_name ? `Chi đội ${u.team_name}` : u.assignedContestIds?.length ? `${u.assignedContestIds.length} hội thi` : 'Toàn Liên đội'}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {u.is_locked === 1 ? (
                      <span className="font-semibold text-red-700 dark:text-red-400">Đang bị khóa</span>
                    ) : (
                      <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                        Hoạt động
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-right space-x-1.5 whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => openEditUser(u)}
                      className="rounded border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Sửa
                    </button>
                    {u.id !== user.id && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleToggleLock(u)}
                          className="rounded border border-amber-300 dark:border-amber-800 px-2.5 py-1 text-xs font-medium text-amber-800 dark:text-amber-300"
                        >
                          {u.is_locked === 1 ? 'Mở khóa' : 'Khóa'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRevoke(u)}
                          className="rounded border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-medium"
                        >
                          Thu hồi phiên
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(u)}
                          className="rounded border border-red-200 dark:border-red-900 px-2 py-1 text-xs text-red-700 dark:text-red-400"
                        >
                          Xóa
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === 'roles' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {roles.map((r) => (
            <div key={r.code} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">{r.name}</div>
                  <div className="font-mono text-xs text-slate-500">{r.code} {r.is_system ? '· Vai trò hệ thống' : '· Tùy chỉnh'}</div>
                </div>
                {r.code !== 'admin' && (
                  <button
                    type="button"
                    onClick={() => openRoleForm(r)}
                    className="rounded border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-semibold"
                  >
                    Cấu hình quyền
                  </button>
                )}
              </div>
              <p className="text-xs text-slate-600 dark:text-slate-300">{r.description}</p>
              <div className="text-xs text-slate-500">
                Module truy cập: {Object.keys(r.permissions || {}).length} nhóm chức năng
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === 'logs' && (
        <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full text-xs text-left">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
              <tr>
                <th className="px-4 py-2.5">Thời gian</th>
                <th className="px-4 py-2.5">Tên đăng nhập</th>
                <th className="px-4 py-2.5">Kết quả</th>
                <th className="px-4 py-2.5">Chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loginLogs.map((l) => (
                <tr key={l.id}>
                  <td className="px-4 py-2 font-mono">{l.created_at}</td>
                  <td className="px-4 py-2 font-mono font-semibold">{l.username}</td>
                  <td className={`px-4 py-2 font-semibold ${l.success ? 'text-emerald-700 dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>
                    {l.success ? 'Thành công' : 'Thất bại'}
                  </td>
                  <td className="px-4 py-2">{l.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* User Modal */}
      <Modal
        open={userModalOpen}
        title={editingUser ? `Cập nhật tài khoản: ${editingUser.username}` : 'Cấp tài khoản nội bộ mới'}
        onClose={() => setUserModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form className="space-y-4" onSubmit={submitUser}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Email Google đăng nhập *</label>
              <input
                type="email"
                required
                value={uEmail}
                onChange={(e) => setUEmail(e.target.value)}
                placeholder="VD: gvcn7a1@gmail.com"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Họ và tên *</label>
              <input
                type="text"
                required
                value={uFull}
                onChange={(e) => setUFull(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Chức danh</label>
              <input
                type="text"
                value={uTitle}
                onChange={(e) => setUTitle(e.target.value)}
                placeholder="VD: GVCN lớp 7A1"
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            {!editingUser && (
              <div>
                <label className="block text-xs font-semibold mb-1">Mã viết tắt (tùy chọn)</label>
                <input
                  type="text"
                  value={uName}
                  onChange={(e) => setUName(e.target.value)}
                  placeholder="Tự lấy theo email nếu bỏ trống"
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold mb-1">Vai trò chính</label>
              <select
                value={uRole}
                onChange={(e) => setURole(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              >
                {roles.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Phạm vi Chi đội (GVCN / Chi đội trưởng)</label>
              <select
                value={uTeamId}
                onChange={(e) => setUTeamId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              >
                <option value="">Toàn Liên đội</option>
                {teams.map((t) => (
                  <option key={t.id} value={t.id}>
                    Chi đội {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <div className="text-xs font-semibold mb-1.5">Kiêm nhiệm thêm vai trò</div>
            <div className="flex flex-wrap gap-2">
              {roles
                .filter((r) => r.code !== uRole)
                .map((r) => (
                  <label key={r.code} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs">
                    <input
                      type="checkbox"
                      checked={uExtraRoles.includes(r.code)}
                      onChange={(e) =>
                        setUExtraRoles((prev) =>
                          e.target.checked ? [...prev, r.code] : prev.filter((c) => c !== r.code),
                        )
                      }
                    />
                    {r.name}
                  </label>
                ))}
            </div>
          </div>

          {contests.length > 0 && (
            <div>
              <div className="text-xs font-semibold mb-1.5">Phân công Hội thi (cho BGK / BTC)</div>
              <div className="flex flex-wrap gap-2">
                {contests.map((c) => (
                  <label key={c.id} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1 text-xs">
                    <input
                      type="checkbox"
                      checked={uContestIds.includes(c.id)}
                      onChange={(e) =>
                        setUContestIds((prev) =>
                          e.target.checked ? [...prev, c.id] : prev.filter((id) => id !== c.id),
                        )
                      }
                    />
                    {c.title}
                  </label>
                ))}
              </div>
            </div>
          )}

          <button type="submit" className="w-full rounded-lg bg-red-700 py-2.5 text-sm font-semibold text-white hover:bg-red-800">
            {editingUser ? 'Lưu cập nhật tài khoản' : 'Tạo tài khoản'}
          </button>
        </form>
      </Modal>

      {/* Batch Create Modal */}
      <Modal open={batchOpen} title="Cấp quyền tài khoản Google hàng loạt" onClose={() => setBatchOpen(false)}>
        <form className="space-y-3" onSubmit={submitBatch}>
          <p className="text-xs text-slate-500">
            Mỗi dòng theo định dạng: <code className="font-mono">email@gmail.com,Họ tên,vai_tro,TenChiDoi</code> (VD: <code className="font-mono">cdt6a1@gmail.com,Trần Bảo An,chidoitruong,6A1</code>)
          </p>
          <textarea
            rows={6}
            required
            value={batchText}
            onChange={(e) => setBatchText(e.target.value)}
            placeholder="gvcn6a1@gmail.com,Cô Minh Châu,gvcn,6A1"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 font-mono text-xs"
          />
          <button type="submit" className="w-full rounded-lg bg-red-700 py-2.5 text-sm font-semibold text-white">
            Cấp quyền danh sách Google
          </button>
        </form>
      </Modal>

      {/* Role Config Modal */}
      <Modal open={roleModalOpen} title={editingRoleCode ? `Cấu hình quyền: ${rName}` : 'Thêm vai trò mới'} onClose={() => setRoleModalOpen(false)} maxWidth="max-w-3xl">
        <form className="space-y-4" onSubmit={saveRole}>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {!editingRoleCode && (
              <input
                type="text"
                required
                value={rCode}
                onChange={(e) => setRCode(e.target.value)}
                placeholder="Mã vai trò (VD: sao_do)"
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
            )}
            <input
              type="text"
              required
              value={rName}
              onChange={(e) => setRName(e.target.value)}
              placeholder="Tên vai trò"
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
            />
            <input
              type="text"
              value={rDesc}
              onChange={(e) => setRDesc(e.target.value)}
              placeholder="Mô tả nhiệm vụ"
              className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
            />
          </div>

          <div className="max-h-72 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-xs text-left">
              <thead className="bg-slate-50 dark:bg-slate-800 sticky top-0">
                <tr>
                  <th className="px-3 py-2">Module</th>
                  {(['view', 'create', 'edit', 'delete', 'approve', 'score', 'publish', 'export'] as PermissionAction[]).map((act) => (
                    <th key={act} className="px-2 py-2 text-center">{act}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {MODULE_LABELS.map((m) => (
                  <tr key={m.key}>
                    <td className="px-3 py-2 font-medium">{m.label}</td>
                    {(['view', 'create', 'edit', 'delete', 'approve', 'score', 'publish', 'export'] as PermissionAction[]).map((act) => (
                      <td key={act} className="px-2 py-2 text-center">
                        <input
                          type="checkbox"
                          checked={(rPerms[m.key] || []).includes(act)}
                          onChange={() => toggleRolePerm(m.key, act)}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <button type="submit" className="w-full rounded-lg bg-red-700 py-2.5 text-sm font-semibold text-white">
            Lưu cấu hình vai trò
          </button>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xác nhận xóa tài khoản"
        message={`Bạn có chắc chắn muốn xóa tài khoản "${deleteTarget?.username}"?`}
        onConfirm={handleDeleteUser}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

// ======================== 3. SCHOOL YEARS & TEAMS VIEW ========================
export const SchoolYearsTeamsView: React.FC<{ user: AuthUser }> = ({ user }) => {
  const { notify } = useToast();
  const [years, setYears] = useState<Array<{ id: number; name: string; theme: string; start_date: string; end_date: string; is_current: number }>>([]);
  const [weeks, setWeeks] = useState<Array<{ id: number; school_year_id: number; semester: number; week_number: number; name: string; start_date: string; end_date: string; is_holiday: number; is_locked: number }>>([]);
  const [teams, setTeams] = useState<Array<{ id: number; name: string; grade: number; emulation_group: string; class_type: string; gvcn_name: string; leader_name: string; target_size: number; member_count: number }>>([]);

  // New year form
  const [yName, setYName] = useState('');
  const [yTheme, setYTheme] = useState('');
  const [yStart, setYStart] = useState('2027-09-05');
  const [yEnd, setYEnd] = useState('2028-05-31');

  // New team form
  const [tName, setTName] = useState('');
  const [tGrade, setTGrade] = useState(6);
  const [tGroup, setTGroup] = useState('Đại trà');
  const [tGvcn, setTGvcn] = useState('');
  const [tLeader, setTLeader] = useState('');
  const [archiveTeam, setArchiveTeam] = useState<{ id: number; name: string } | null>(null);

  // Promote
  const [fromYear, setFromYear] = useState<number>(0);
  const [toYear, setToYear] = useState<number>(0);

  const load = useCallback(async () => {
    try {
      const [syRes, tRes] = await Promise.all([
        apiFetch<{ years: typeof years; weeks: typeof weeks }>('/school-years'),
        apiFetch<{ teams: typeof teams }>('/teams'),
      ]);
      setYears(syRes.years);
      setWeeks(syRes.weeks);
      setTeams(tRes.teams);
      if (syRes.years.length >= 2) {
        setFromYear(syRes.years[0].id);
        setToYear(syRes.years[1].id);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải năm học & Chi đội', 'error');
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  const createYear = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/school-years', {
        method: 'POST',
        body: JSON.stringify({ name: yName, theme: yTheme, startDate: yStart, endDate: yEnd, totalWeeks: 35 }),
      });
      notify('Đã tạo năm học mới và khởi tạo 35 tuần học.');
      setYName('');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tạo năm học', 'error');
    }
  };

  const createTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/teams', {
        method: 'POST',
        body: JSON.stringify({ name: tName, grade: tGrade, emulationGroup: tGroup, classType: tGroup, gvcnName: tGvcn, leaderName: tLeader }),
      });
      notify(`Đã tạo Chi đội ${tName}`);
      setTName('');
      setTGvcn('');
      setTLeader('');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tạo Chi đội', 'error');
    }
  };

  const activeYearId = years.find((y) => y.is_current === 1)?.id ?? years[0]?.id;

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Năm học, Tuần học & Chi đội</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Quản lý năm học hiện hành, danh sách 35 tuần học, phân nhóm Chi đội khối 6–9 và chuyển lớp cuối năm
        </p>
      </div>

      {/* Years */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-base font-bold">Danh sách năm học</h2>
          <div className="space-y-3">
            {years.map((y) => (
              <div key={y.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 dark:border-slate-800 p-3.5">
                <div>
                  <div className="font-bold text-slate-900 dark:text-white">
                    Năm học {y.name} {y.is_current === 1 && <span className="text-xs text-emerald-700 dark:text-emerald-400 font-semibold">· Hiện hành</span>}
                  </div>
                  <div className="text-xs text-slate-500">{y.theme} ({y.start_date} → {y.end_date})</div>
                </div>
                {y.is_current !== 1 && canDo(user, 'school_years', 'edit') && (
                  <button
                    type="button"
                    onClick={() => apiFetch(`/school-years/${y.id}/activate`, { method: 'POST' }).then(() => { notify('Đã kích hoạt năm học'); load(); })}
                    className="rounded-lg border border-red-300 px-3 py-1.5 text-xs font-semibold text-red-700"
                  >
                    Chọn làm năm hiện hành
                  </button>
                )}
              </div>
            ))}
          </div>

          {/* Weeks strip for active year */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
            <div className="text-xs font-bold mb-2">Tuần học năm hiện hành (bấm để đánh dấu Nghỉ lễ)</div>
            <div className="flex flex-wrap gap-1.5">
              {weeks
                .filter((w) => w.school_year_id === activeYearId)
                .map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() =>
                      canDo(user, 'school_years', 'edit') &&
                      apiFetch(`/school-weeks/${w.id}/toggle-holiday`, { method: 'POST' }).then(() => load())
                    }
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                      w.is_holiday
                        ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300'
                        : w.is_locked
                          ? 'border-slate-200 bg-slate-100 dark:bg-slate-800 text-slate-500'
                          : 'border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                    }`}
                  >
                    {w.name} {w.is_holiday ? '(Nghỉ)' : w.is_locked ? '(Chốt)' : ''}
                  </button>
                ))}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-6">
          {canDo(user, 'school_years', 'create') && (
            <form onSubmit={createYear} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h2 className="text-base font-bold">Mở năm học mới</h2>
              <input type="text" required value={yName} onChange={(e) => setYName(e.target.value)} placeholder="VD: 2027 - 2028" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              <input type="text" value={yTheme} onChange={(e) => setYTheme(e.target.value)} placeholder="Chủ đề năm học" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              <div className="grid grid-cols-2 gap-2">
                <input type="date" value={yStart} onChange={(e) => setYStart(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
                <input type="date" value={yEnd} onChange={(e) => setYEnd(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              </div>
              <button type="submit" className="w-full rounded-lg bg-red-700 py-2 text-sm font-semibold text-white">Tạo năm học & Tuần tự động</button>
            </form>
          )}

          {years.length >= 2 && canDo(user, 'teams', 'edit') && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <h2 className="text-base font-bold">Lên lớp cuối năm</h2>
              <div className="grid grid-cols-2 gap-2">
                <select value={fromYear} onChange={(e) => setFromYear(Number(e.target.value))} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 text-xs">
                  {years.map((y) => <option key={y.id} value={y.id}>Từ: {y.name}</option>)}
                </select>
                <select value={toYear} onChange={(e) => setToYear(Number(e.target.value))} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 text-xs">
                  {years.map((y) => <option key={y.id} value={y.id}>Sang: {y.name}</option>)}
                </select>
              </div>
              <button
                type="button"
                onClick={() =>
                  apiFetch<{ promoted: number; graduated: number }>('/teams/promote', {
                    method: 'POST',
                    body: JSON.stringify({ fromYearId: fromYear, toYearId: toYear }),
                  }).then((r) => {
                    notify(`Đã lên lớp ${r.promoted} đội viên và tốt nghiệp khối 9: ${r.graduated} em.`);
                    load();
                  })
                }
                className="w-full rounded-lg border border-red-300 py-2 text-xs font-semibold text-red-700 hover:bg-red-50"
              >
                Thực hiện lên lớp toàn trường
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Chi đội list & create */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <table className="w-full text-sm text-left">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold">
              <tr>
                <th className="px-4 py-3">Chi đội</th>
                <th className="px-4 py-3">Khối / Nhóm</th>
                <th className="px-4 py-3">GVCN</th>
                <th className="px-4 py-3">Chi đội trưởng</th>
                <th className="px-4 py-3 text-right">Sĩ số</th>
                <th className="px-4 py-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {teams.map((t) => (
                <tr key={t.id}>
                  <td className="px-4 py-3 font-bold">Chi đội {t.name}</td>
                  <td className="px-4 py-3 text-xs">Khối {t.grade} · {t.emulation_group}</td>
                  <td className="px-4 py-3 text-xs">{t.gvcn_name}</td>
                  <td className="px-4 py-3 text-xs">{t.leader_name}</td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums">{t.member_count}/{t.target_size}</td>
                  <td className="px-4 py-3 text-right">
                    {canDo(user, 'teams', 'delete') && (
                      <button
                        type="button"
                        onClick={() => setArchiveTeam({ id: t.id, name: t.name })}
                        className="text-xs font-semibold text-red-700 hover:underline"
                      >
                        Lưu trữ
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {canDo(user, 'teams', 'create') && (
          <form onSubmit={createTeam} className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 h-fit">
            <h2 className="text-base font-bold">Thêm Chi đội mới</h2>
            <input type="text" required value={tName} onChange={(e) => setTName(e.target.value)} placeholder="Tên lớp / Chi đội (VD: 6A3)" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            <div className="grid grid-cols-2 gap-2">
              <select value={tGrade} onChange={(e) => setTGrade(Number(e.target.value))} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
                <option value={6}>Khối 6</option>
                <option value={7}>Khối 7</option>
                <option value={8}>Khối 8</option>
                <option value={9}>Khối 9</option>
              </select>
              <select value={tGroup} onChange={(e) => setTGroup(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
                <option>Đại trà</option>
                <option>Tăng cường</option>
              </select>
            </div>
            <input type="text" value={tGvcn} onChange={(e) => setTGvcn(e.target.value)} placeholder="Giáo viên chủ nhiệm" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            <input type="text" value={tLeader} onChange={(e) => setTLeader(e.target.value)} placeholder="Chi đội trưởng" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            <button type="submit" className="w-full rounded-lg bg-red-700 py-2 text-sm font-semibold text-white">Thêm Chi đội</button>
          </form>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(archiveTeam)}
        title="Lưu trữ Chi đội"
        message={`Chuyển Chi đội ${archiveTeam?.name} vào Thùng rác lưu trữ? Bạn có thể khôi phục trong mục Sao lưu & Nhật ký.`}
        confirmLabel="Lưu trữ"
        onConfirm={() => {
          if (!archiveTeam) return;
          apiFetch(`/teams/${archiveTeam.id}`, { method: 'DELETE' }).then(() => {
            notify('Đã chuyển Chi đội vào lưu trữ.');
            setArchiveTeam(null);
            load();
          });
        }}
        onCancel={() => setArchiveTeam(null)}
      />
    </div>
  );
};

// ======================== 4. MEMBERS (ĐỘI VIÊN) VIEW ========================
interface MemberRow {
  id: number;
  student_code: string;
  full_name: string;
  dob: string;
  gender: string;
  team_id: number;
  team_name: string;
  grade: number;
  position: string;
  join_date: string;
  status: string;
  qr_token: string;
}

export const MembersView: React.FC<{ user: AuthUser }> = ({ user }) => {
  const { notify } = useToast();
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [teams, setTeams] = useState<Array<{ id: number; name: string }>>([]);
  const [teamFilter, setTeamFilter] = useState<string>('');
  const [searchQ, setSearchQ] = useState('');

  // Create / Edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MemberRow | null>(null);
  const [mCode, setMCode] = useState('');
  const [mName, setMName] = useState('');
  const [mDob, setMDob] = useState('2013-05-15');
  const [mGender, setMGender] = useState('Nam');
  const [mTeamId, setMTeamId] = useState<string>('');
  const [mPos, setMPos] = useState('Đội viên');

  // Profile / QR Card modal
  const [profileData, setProfileData] = useState<{
    member: MemberRow;
    goodDeeds: Array<{ title: string; bonus_points: number; recorded_date: string }>;
    certificates: Array<{ achievement_title: string; issued_date: string; verify_code: string }>;
    training: Array<{ badge_name: string; level: string; status: string; score: number }>;
    contests: Array<{ contest_title: string; sbd: string; prize: string }>;
  } | null>(null);

  const [deleteTarget, setDeleteTarget] = useState<MemberRow | null>(null);

  const load = useCallback(async () => {
    try {
      const [tRes, mRes] = await Promise.all([
        apiFetch<{ teams: Array<{ id: number; name: string }> }>('/teams'),
        apiFetch<{ members: MemberRow[] }>(`/members?teamId=${teamFilter}&q=${encodeURIComponent(searchQ)}`),
      ]);
      setTeams(tRes.teams);
      setMembers(mRes.members);
      if (!mTeamId && tRes.teams[0]) setMTeamId(String(tRes.teams[0].id));
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải danh sách đội viên', 'error');
    }
  }, [teamFilter, searchQ, notify, mTeamId]);

  useEffect(() => {
    load();
  }, [load]);

  const openCreate = () => {
    setEditing(null);
    setMCode('');
    setMName('');
    setMDob('2013-05-15');
    setMGender('Nam');
    setMTeamId(teams[0]?.id ? String(teams[0].id) : '');
    setMPos('Đội viên');
    setModalOpen(true);
  };

  const openEdit = (m: MemberRow) => {
    setEditing(m);
    setMCode(m.student_code);
    setMName(m.full_name);
    setMDob(m.dob);
    setMGender(m.gender);
    setMTeamId(String(m.team_id));
    setMPos(m.position);
    setModalOpen(true);
  };

  const submitMember = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editing) {
        await apiFetch(`/members/${editing.id}`, {
          method: 'PUT',
          body: JSON.stringify({ fullName: mName, dob: mDob, gender: mGender, teamId: Number(mTeamId), position: mPos }),
        });
        notify('Đã cập nhật hồ sơ đội viên.');
      } else {
        await apiFetch('/members', {
          method: 'POST',
          body: JSON.stringify({ studentCode: mCode, fullName: mName, dob: mDob, gender: mGender, teamId: Number(mTeamId), position: mPos }),
        });
        notify('Đã thêm đội viên mới.');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Thao tác thất bại', 'error');
    }
  };

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const rows = await readExcelRows(file);
      const items = rows.map((r) => ({
        studentCode: String(r['Mã HS'] || r['studentCode'] || ''),
        fullName: String(r['Họ tên'] || r['fullName'] || ''),
        dob: String(r['Ngày sinh'] || r['dob'] || ''),
        gender: String(r['Giới tính'] || r['gender'] || 'Nam'),
        teamName: String(r['Chi đội'] || r['teamName'] || ''),
        position: String(r['Chức vụ'] || r['position'] || 'Đội viên'),
      }));
      const res = await apiFetch<{ imported: number; duplicates: string[]; errors: string[] }>('/members/batch', {
        method: 'POST',
        body: JSON.stringify({ items }),
      });
      notify(`Nhập thành công ${res.imported} đội viên. Trùng: ${res.duplicates.length}, lỗi: ${res.errors.length}.`);
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi đọc file Excel', 'error');
    }
    e.target.value = '';
  };

  const downloadTemplate = () => {
    exportToExcel(
      [
        {
          'Mã HS': 'HG260101',
          'Họ tên': 'Nguyễn Văn An',
          'Ngày sinh': '2014-03-10',
          'Giới tính': 'Nam',
          'Chi đội': teams[0]?.name || '6A1',
          'Chức vụ': 'Đội viên',
        },
      ],
      'Mau_DoiVien',
      'mau_nhap_doi_vien.xlsx',
    );
  };

  const exportMembers = () => {
    exportToExcel(
      members.map((m) => ({
        'Mã HS': m.student_code,
        'Họ và tên': m.full_name,
        'Ngày sinh': m.dob,
        'Giới tính': m.gender,
        'Chi đội': m.team_name,
        'Chức vụ': m.position,
        'Trạng thái': m.status,
        'Mã QR': m.qr_token,
      })),
      'DanhSachDoiVien',
      'danh_sach_doi_vien_hau_giang.xlsx',
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Hồ sơ Đội viên & Thẻ QR điện tử</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Quản lý lý lịch đội viên, chuyển Chi đội, nhập/xuất Excel chuẩn và in thẻ đội viên có mã QR
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canDo(user, 'members', 'create') && (
            <>
              <button type="button" onClick={openCreate} className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white">
                <Plus className="w-4 h-4" /> Thêm đội viên
              </button>
              <button type="button" onClick={downloadTemplate} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold">
                <Download className="w-4 h-4" /> File mẫu Excel
              </button>
              <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-800">
                <FileSpreadsheet className="w-4 h-4 text-emerald-700" /> Nhập Excel
                <input type="file" accept=".xlsx,.xls,.csv" onChange={handleExcelImport} className="hidden" />
              </label>
            </>
          )}
          <button type="button" onClick={exportMembers} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold">
            <Download className="w-4 h-4" /> Xuất Excel
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={searchQ}
            onChange={(e) => setSearchQ(e.target.value)}
            placeholder="Tìm theo tên hoặc mã học sinh..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 pl-9 pr-3 py-2 text-sm"
          />
        </div>
        <select
          aria-label="Lọc theo Chi đội"
          value={teamFilter}
          onChange={(e) => setTeamFilter(e.target.value)}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm"
        >
          <option value="">Tất cả Chi đội</option>
          {teams.map((t) => (
            <option key={t.id} value={t.id}>Chi đội {t.name}</option>
          ))}
        </select>
      </div>

      {/* Members table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold">
            <tr>
              <th className="px-4 py-3">Mã HS</th>
              <th className="px-4 py-3">Họ và tên</th>
              <th className="px-4 py-3">Chi đội</th>
              <th className="px-4 py-3">Chức vụ</th>
              <th className="px-4 py-3">Giới tính</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {members.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-2.5 font-mono text-xs font-semibold">{m.student_code}</td>
                <td className="px-4 py-2.5 font-semibold text-slate-900 dark:text-white">{m.full_name}</td>
                <td className="px-4 py-2.5 text-xs">Chi đội {m.team_name}</td>
                <td className="px-4 py-2.5 text-xs">{m.position}</td>
                <td className="px-4 py-2.5 text-xs">{m.gender}</td>
                <td className="px-4 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => apiFetch<NonNullable<typeof profileData>>(`/members/${m.id}/profile`).then(setProfileData)}
                    className="rounded border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-medium"
                  >
                    Hồ sơ & Thẻ QR
                  </button>
                  {canDo(user, 'members', 'edit') && (
                    <button type="button" onClick={() => openEdit(m)} className="rounded border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-medium">
                      Sửa
                    </button>
                  )}
                  {canDo(user, 'members', 'delete') && (
                    <button type="button" onClick={() => setDeleteTarget(m)} className="rounded border border-red-200 px-2 py-1 text-xs text-red-700">
                      Xóa
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Add/Edit Modal */}
      <Modal open={modalOpen} title={editing ? `Cập nhật: ${editing.full_name}` : 'Thêm Đội viên mới'} onClose={() => setModalOpen(false)}>
        <form className="space-y-3" onSubmit={submitMember}>
          {!editing && (
            <input type="text" required value={mCode} onChange={(e) => setMCode(e.target.value)} placeholder="Mã học sinh (VD: HG260099)" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
          )}
          <input type="text" required value={mName} onChange={(e) => setMName(e.target.value)} placeholder="Họ và tên" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-2">
            <input type="date" value={mDob} onChange={(e) => setMDob(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            <select value={mGender} onChange={(e) => setMGender(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
              <option>Nam</option>
              <option>Nữ</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select value={mTeamId} onChange={(e) => setMTeamId(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
              {teams.map((t) => <option key={t.id} value={t.id}>Chi đội {t.name}</option>)}
            </select>
            <select value={mPos} onChange={(e) => setMPos(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
              <option>Đội viên</option>
              <option>Chi đội phó</option>
              <option>Chi đội trưởng</option>
              <option>Ủy viên BCH</option>
              <option>Liên đội phó</option>
              <option>Liên đội trưởng</option>
            </select>
          </div>
          <button type="submit" className="w-full rounded-lg bg-red-700 py-2.5 text-sm font-semibold text-white">
            {editing ? 'Lưu thay đổi' : 'Thêm đội viên'}
          </button>
        </form>
      </Modal>

      {/* Electronic Card & Profile Modal */}
      <Modal open={Boolean(profileData)} title={`Hồ sơ & Thẻ Đội viên: ${profileData?.member.full_name || ''}`} onClose={() => setProfileData(null)} maxWidth="max-w-2xl">
        {profileData && (
          <div className="space-y-5">
            <div className="print-card flex flex-wrap items-center justify-between gap-4 rounded-xl border-2 border-red-700 bg-white p-5 text-slate-900">
              <div className="space-y-1">
                <div className="text-xs font-bold uppercase text-red-700">Liên đội Trường THCS Hậu Giang</div>
                <div className="text-lg font-extrabold">{profileData.member.full_name}</div>
                <div className="text-xs">Mã HS: <span className="font-mono font-bold">{profileData.member.student_code}</span> · Chi đội {profileData.member.team_name}</div>
                <div className="text-xs font-semibold text-amber-700">Chức vụ: {profileData.member.position}</div>
              </div>
              <QrCodeImage value={profileData.member.qr_token} size={110} showDownload downloadName={`TheDoiVien_${profileData.member.student_code}`} />
            </div>

            <div className="flex justify-end no-print">
              <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold">
                <Printer className="w-4 h-4" /> In thẻ A4
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                <div className="font-bold mb-1">Chuyên hiệu Rèn luyện ({profileData.training.length})</div>
                {profileData.training.map((t, i) => <div key={i}>• {t.badge_name} ({t.status} - {t.score}đ)</div>)}
              </div>
              <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-3">
                <div className="font-bold mb-1">Thành tích & Việc tốt ({profileData.goodDeeds.length + profileData.certificates.length})</div>
                {profileData.certificates.map((c, i) => <div key={i}>• {c.achievement_title} ({c.verify_code})</div>)}
                {profileData.goodDeeds.map((g, i) => <div key={i}>• {g.title} (+{g.bonus_points}đ)</div>)}
              </div>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Xóa đội viên"
        message={`Chuyển hồ sơ đội viên ${deleteTarget?.full_name} (${deleteTarget?.student_code}) vào Thùng rác lưu trữ?`}
        onConfirm={() => {
          if (!deleteTarget) return;
          apiFetch(`/members/${deleteTarget.id}`, { method: 'DELETE' }).then(() => {
            notify('Đã xóa hồ sơ đội viên.');
            setDeleteTarget(null);
            load();
          });
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
