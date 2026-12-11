import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Lock,
  Plus,
  Send,
  ShieldCheck,
  Unlock,
} from 'lucide-react';
import type { AuthUser, EmulationRankingRow } from '../../types';
import { apiFetch, exportToExcel, readExcelRows } from '../../utils/api';
import { ConfirmDialog, MiniBarChart, Modal, useToast } from '../SharedUI';
import { canDo } from './rbac';

// ======================== VIOLATIONS VIEW ========================
export const ViolationsView: React.FC<{ user: AuthUser }> = ({ user }) => {
  const { notify } = useToast();
  const canIndividual = canDo(user, 'violations_individual', 'create') || canDo(user, 'violations_individual', 'view');
  const [weeks, setWeeks] = useState<Array<{ id: number; name: string; is_locked: number }>>([]);
  const [teams, setTeams] = useState<Array<{ id: number; name: string }>>([]);
  const [members, setMembers] = useState<Array<{ id: number; full_name: string; student_code: string; team_id: number }>>([]);
  const [vTypes, setVTypes] = useState<Array<{ id: number; code: string; name: string; category: string; deduction_points: number; target_scope: string }>>([]);
  const [violations, setViolations] = useState<Array<{
    id: number;
    week_name: string;
    team_name: string;
    violation_code: string;
    violation_name: string;
    scope: string;
    member_name: string | null;
    occurred_date: string;
    occurrences: number;
    deducted_points: number;
    recorded_by_name: string;
    note: string;
    is_cancelled: number;
  }>>([]);

  // Form state
  const [weekId, setWeekId] = useState<number>(0);
  const [teamId, setTeamId] = useState<number>(0);
  const [scope, setScope] = useState<'Tập thể' | 'Cá nhân'>(canIndividual ? 'Cá nhân' : 'Tập thể');
  const [memberId, setMemberId] = useState<string>('');
  const [vTypeId, setVTypeId] = useState<number>(0);
  const [occurredDate, setOccurredDate] = useState(new Date().toISOString().slice(0, 10));
  const [occurrences, setOccurrences] = useState(1);
  const [note, setNote] = useState('');

  // New violation type modal
  const [vTypeModal, setVTypeModal] = useState(false);
  const [newCode, setNewCode] = useState('');
  const [newName, setNewName] = useState('');
  const [newPts, setNewPts] = useState('0.5');

  const load = useCallback(async () => {
    try {
      const [syRes, tRes, vtRes, vRes] = await Promise.all([
        apiFetch<{ weeks: typeof weeks }>('/school-years'),
        apiFetch<{ teams: typeof teams }>('/teams'),
        apiFetch<{ types: typeof vTypes }>('/violation-types'),
        apiFetch<{ violations: typeof violations }>('/violations'),
      ]);
      setWeeks(syRes.weeks);
      setTeams(tRes.teams);
      setVTypes(vtRes.types);
      setViolations(vRes.violations);
      if (!weekId) {
        const openW = syRes.weeks.find((w) => w.is_locked === 0) || syRes.weeks[0];
        if (openW) setWeekId(openW.id);
      }
      if (!teamId && tRes.teams[0]) setTeamId(tRes.teams[0].id);
      if (!vTypeId && vtRes.types[0]) setVTypeId(vtRes.types[0].id);

      if (canIndividual) {
        const mRes = await apiFetch<{ members: typeof members }>('/members');
        setMembers(mRes.members);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không tải được dữ liệu vi phạm', 'error');
    }
  }, [notify, canIndividual, weekId, teamId, vTypeId]);

  useEffect(() => {
    load();
  }, [load]);

  const submitViolation = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ deductedPoints: number }>('/violations', {
        method: 'POST',
        body: JSON.stringify({
          weekId,
          teamId,
          memberId: scope === 'Cá nhân' && memberId ? Number(memberId) : null,
          violationTypeId: vTypeId,
          scope: canIndividual ? scope : 'Tập thể',
          occurredDate,
          occurrences,
          note,
        }),
      });
      notify(`Đã ghi nhận vi phạm (-${res.deductedPoints} điểm thi đua).`);
      setNote('');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể ghi nhận vi phạm', 'error');
    }
  };

  const cancelViolation = async (id: number) => {
    try {
      await apiFetch(`/violations/${id}/cancel`, { method: 'POST' });
      notify('Đã hủy bản ghi vi phạm.');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể hủy bản ghi', 'error');
    }
  };

  const createVType = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/violation-types', {
        method: 'POST',
        body: JSON.stringify({ code: newCode, name: newName, deductionPoints: Number(newPts) }),
      });
      notify('Đã thêm loại vi phạm mới.');
      setVTypeModal(false);
      setNewCode('');
      setNewName('');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi thêm loại vi phạm', 'error');
    }
  };

  const teamMembers = members.filter((m) => m.team_id === teamId);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Ghi nhận & Theo dõi vi phạm</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Tự động trừ điểm vào bảng thi đua tuần · Kiểm tra trùng lặp · Phân quyền bảo mật dữ liệu cá nhân
          </p>
        </div>
        <div className="flex gap-2">
          {canDo(user, 'violations', 'edit') && user.primaryRoleCode === 'admin' && (
            <button type="button" onClick={() => setVTypeModal(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold">
              <Plus className="w-4 h-4" /> Thêm loại vi phạm
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              exportToExcel(
                violations.map((v) => ({
                  'Tuần': v.week_name,
                  'Ngày': v.occurred_date,
                  'Chi đội': v.team_name,
                  'Phạm vi': v.scope,
                  'Học sinh': canIndividual ? v.member_name || '' : '(Ẩn)',
                  'Lỗi': `${v.violation_code} - ${v.violation_name}`,
                  'Điểm trừ': v.deducted_points,
                  'Người ghi nhận': v.recorded_by_name,
                  'Trạng thái': v.is_cancelled ? 'Đã hủy' : 'Hiệu lực',
                })),
                'NhatKyViPham',
                'nhat_ky_vi_pham.xlsx',
              )
            }
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold"
          >
            <Download className="w-4 h-4" /> Xuất Excel
          </button>
        </div>
      </div>

      {canDo(user, 'violations', 'create') && (
        <form onSubmit={submitViolation} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-base font-bold">Ghi nhận vi phạm mới</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Tuần thi đua</label>
              <select value={weekId} onChange={(e) => setWeekId(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
                {weeks.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.name} {w.is_locked ? '(Đã chốt)' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Chi đội</label>
              <select value={teamId} onChange={(e) => { setTeamId(Number(e.target.value)); setMemberId(''); }} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
                {teams.map((t) => <option key={t.id} value={t.id}>Chi đội {t.name}</option>)}
              </select>
            </div>
            {canIndividual && (
              <div>
                <label className="block text-xs font-semibold mb-1">Phạm vi</label>
                <select value={scope} onChange={(e) => setScope(e.target.value as 'Tập thể' | 'Cá nhân')} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
                  <option value="Cá nhân">Cá nhân học sinh</option>
                  <option value="Tập thể">Tập thể Chi đội</option>
                </select>
              </div>
            )}
            {canIndividual && scope === 'Cá nhân' && (
              <div>
                <label className="block text-xs font-semibold mb-1">Chọn đội viên *</label>
                <select required value={memberId} onChange={(e) => setMemberId(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
                  <option value="">-- Chọn học sinh --</option>
                  {teamMembers.map((m) => (
                    <option key={m.id} value={m.id}>{m.full_name} ({m.student_code})</option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold mb-1">Loại vi phạm</label>
              <select value={vTypeId} onChange={(e) => setVTypeId(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
                {vTypes.map((vt) => (
                  <option key={vt.id} value={vt.id}>[{vt.code}] {vt.name} (-{vt.deduction_points}đ)</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Ngày xảy ra</label>
              <input type="date" required value={occurredDate} onChange={(e) => setOccurredDate(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Số lần / lượt</label>
              <input type="number" min={1} value={occurrences} onChange={(e) => setOccurrences(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Ghi chú minh chứng</label>
              <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="VD: Tiết chào cờ thứ Hai" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            </div>
          </div>
          <button type="submit" className="rounded-lg bg-red-700 px-5 py-2 text-sm font-semibold text-white hover:bg-red-800">
            Ghi nhận vi phạm
          </button>
        </form>
      )}

      {/* Violations Log */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold">
            <tr>
              <th className="px-4 py-3">Tuần / Ngày</th>
              <th className="px-4 py-3">Chi đội</th>
              <th className="px-4 py-3">Nội dung vi phạm</th>
              <th className="px-4 py-3">Đối tượng</th>
              <th className="px-4 py-3 text-right">Trừ điểm</th>
              <th className="px-4 py-3">Người ghi nhận</th>
              <th className="px-4 py-3 text-right">Thao tác</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {violations.map((v) => (
              <tr key={v.id} className={v.is_cancelled ? 'opacity-50 line-through' : ''}>
                <td className="px-4 py-2.5 text-xs">
                  <div className="font-semibold">{v.week_name}</div>
                  <div className="text-slate-500">{v.occurred_date}</div>
                </td>
                <td className="px-4 py-2.5 font-semibold">Chi đội {v.team_name}</td>
                <td className="px-4 py-2.5 text-xs">
                  <div className="font-medium">{v.violation_code} · {v.violation_name}</div>
                  {v.note && <div className="text-slate-500">{v.note}</div>}
                </td>
                <td className="px-4 py-2.5 text-xs">
                  {v.scope === 'Cá nhân' ? `${v.member_name || 'Cá nhân'}` : 'Tập thể Chi đội'}
                </td>
                <td className="px-4 py-2.5 text-right font-mono font-bold text-red-700 dark:text-red-400">
                  -{v.deducted_points}
                </td>
                <td className="px-4 py-2.5 text-xs">{v.recorded_by_name}</td>
                <td className="px-4 py-2.5 text-right">
                  {!v.is_cancelled && canDo(user, 'violations', 'edit') && (
                    <button type="button" onClick={() => cancelViolation(v.id)} className="text-xs font-semibold text-red-700 hover:underline">
                      Hủy bản ghi
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <Modal open={vTypeModal} title="Thêm danh mục lỗi vi phạm" onClose={() => setVTypeModal(false)}>
        <form className="space-y-3" onSubmit={createVType}>
          <input type="text" required value={newCode} onChange={(e) => setNewCode(e.target.value)} placeholder="Mã lỗi (VD: VP06)" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
          <input type="text" required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Tên lỗi vi phạm" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
          <input type="number" step="0.1" required value={newPts} onChange={(e) => setNewPts(e.target.value)} placeholder="Điểm trừ mặc định" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
          <button type="submit" className="w-full rounded-lg bg-red-700 py-2.5 text-sm font-semibold text-white">Lưu danh mục</button>
        </form>
      </Modal>
    </div>
  );
};

// ======================== EMULATION & RANKINGS VIEW ========================
export const EmulationView: React.FC<{ user: AuthUser }> = ({ user }) => {
  const { notify } = useToast();
  const [weeks, setWeeks] = useState<Array<{ id: number; name: string; week_number: number; is_locked: number; is_holiday: number }>>([]);
  const [selectedWeekId, setSelectedWeekId] = useState<number>(0);
  const [weekData, setWeekData] = useState<{
    week: { id: number; name: string; is_locked: number; is_holiday: number };
    rankings: EmulationRankingRow[];
    missingEntryTeamIds: number[];
    myTeamDetails: {
      teamId: number;
      goodDeeds: Array<{ id: number; title: string; bonus_points: number }>;
      violations: Array<{ id: number; scope: string; deducted_points: number; note: string }>;
    } | null;
  } | null>(null);
  const [publications, setPublications] = useState<Array<{
    id: number;
    scope_type: string;
    scope_ref: string;
    title: string;
    status: string;
    published_at: string | null;
    rankings: EmulationRankingRow[];
  }>>([]);

  // Edit score modal
  const [editTeam, setEditTeam] = useState<EmulationRankingRow | null>(null);
  const [sdbScore, setSdbScore] = useState('10');
  const [totalPeriods, setTotalPeriods] = useState('25');
  const [manBonus, setManBonus] = useState('0');
  const [manDed, setManDed] = useState('0');

  // Unlock reason modal
  const [unlockModal, setUnlockModal] = useState(false);
  const [unlockReason, setUnlockReason] = useState('');

  // Publish modal
  const [pubOpen, setPubOpen] = useState(false);
  const [pubScopeType, setPubScopeType] = useState('Tuần');
  const [pubTitle, setPubTitle] = useState('');
  const [pubStatus, setPubStatus] = useState('Đã công bố');
  const [pubScheduledAt, setPubScheduledAt] = useState('');

  const canEdit = canDo(user, 'emulation', 'edit') || canDo(user, 'emulation', 'score');
  const canApprove = canDo(user, 'emulation', 'approve');
  const canPublish = canDo(user, 'emulation', 'publish');
  const isScopedViewer = (user.primaryRoleCode === 'gvcn' || user.primaryRoleCode === 'chidoitruong') && !user.extraRoleCodes.includes('admin');

  const loadWeeksAndPubs = useCallback(async () => {
    try {
      const [syRes, pubRes] = await Promise.all([
        apiFetch<{ weeks: typeof weeks }>('/school-years'),
        apiFetch<{ publications: typeof publications }>('/emulation/publications'),
      ]);
      setWeeks(syRes.weeks);
      setPublications(pubRes.publications);
      if (!selectedWeekId && syRes.weeks[0]) {
        const openW = syRes.weeks.find((w) => w.is_locked === 0) || syRes.weeks[0];
        setSelectedWeekId(openW.id);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải dữ liệu thi đua', 'error');
    }
  }, [notify, selectedWeekId]);

  const loadWeekDetail = useCallback(async (wId: number) => {
    if (!wId) return;
    try {
      const res = await apiFetch<NonNullable<typeof weekData>>(`/emulation/week/${wId}`);
      setWeekData(res);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải bảng điểm tuần', 'error');
    }
  }, [notify]);

  useEffect(() => {
    loadWeeksAndPubs();
  }, [loadWeeksAndPubs]);

  useEffect(() => {
    if (selectedWeekId) loadWeekDetail(selectedWeekId);
  }, [selectedWeekId, loadWeekDetail]);

  const submitScore = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTeam || !selectedWeekId) return;
    try {
      await apiFetch('/emulation/score', {
        method: 'POST',
        body: JSON.stringify({
          weekId: selectedWeekId,
          teamId: editTeam.teamId,
          soDauBaiScore: Number(sdbScore),
          totalPeriods: Number(totalPeriods),
          manualBonus: Number(manBonus),
          manualDeduction: Number(manDed),
        }),
      });
      notify(`Đã cập nhật điểm SĐB cho Chi đội ${editTeam.teamName}.`);
      setEditTeam(null);
      loadWeekDetail(selectedWeekId);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể lưu điểm', 'error');
    }
  };

  const handleImportSdbExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !weekData) return;
    try {
      const rows = await readExcelRows(file);
      let updated = 0;
      for (const r of rows) {
        const tName = String(r['Chi đội'] || r['teamName'] || '').trim().toUpperCase();
        const team = weekData.rankings.find((x) => x.teamName.toUpperCase() === tName);
        if (!team) continue;
        await apiFetch('/emulation/score', {
          method: 'POST',
          body: JSON.stringify({
            weekId: selectedWeekId,
            teamId: team.teamId,
            soDauBaiScore: Number(r['Điểm SĐB'] || r['soDauBaiScore'] || 10),
            totalPeriods: Number(r['Tổng tiết'] || r['totalPeriods'] || 25),
            manualBonus: Number(r['Cộng thêm'] || 0),
            manualDeduction: Number(r['Trừ thêm'] || 0),
          }),
        });
        updated++;
      }
      notify(`Đã nhập điểm Sổ đầu bài cho ${updated} Chi đội từ Excel.`);
      loadWeekDetail(selectedWeekId);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi nhập Excel Sổ đầu bài', 'error');
    }
    e.target.value = '';
  };

  const lockWeek = async () => {
    try {
      await apiFetch(`/emulation/week/${selectedWeekId}/lock`, { method: 'POST' });
      notify('Đã chốt tuần thi đua và gửi thông báo.');
      loadWeeksAndPubs();
      loadWeekDetail(selectedWeekId);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi chốt tuần', 'error');
    }
  };

  const unlockWeek = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch(`/emulation/week/${selectedWeekId}/unlock`, {
        method: 'POST',
        body: JSON.stringify({ reason: unlockReason }),
      });
      notify('Đã mở khóa tuần thi đua.');
      setUnlockModal(false);
      setUnlockReason('');
      loadWeeksAndPubs();
      loadWeekDetail(selectedWeekId);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể mở khóa tuần', 'error');
    }
  };

  const publishWeekRanking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!weekData) return;
    try {
      await apiFetch('/emulation/publish', {
        method: 'POST',
        body: JSON.stringify({
          scopeType: pubScopeType,
          scopeRef: weekData.week.name,
          title: pubTitle || `Bảng xếp hạng thi đua ${weekData.week.name}`,
          status: pubStatus,
          scheduledAt: pubStatus === 'Đã lên lịch' ? pubScheduledAt : null,
          rankings: weekData.rankings,
        }),
      });
      notify(`Đã lưu công bố thi đua (${pubStatus}).`);
      setPubOpen(false);
      loadWeeksAndPubs();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi công bố bảng xếp hạng', 'error');
    }
  };

  const visibleRankings = weekData?.rankings ?? [];
  const myTeamRow = isScopedViewer && user.assignedTeamId
    ? visibleRankings.find((r) => r.teamId === user.assignedTeamId)
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Thi đua, Sổ đầu bài & Xếp hạng</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Tính điểm tự động từ Sổ đầu bài, vi phạm, việc tốt và phong trào (không cộng/trừ trùng lặp)
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Chọn tuần thi đua"
            value={selectedWeekId}
            onChange={(e) => setSelectedWeekId(Number(e.target.value))}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-semibold"
          >
            {weeks.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} {w.is_locked ? '· Đã chốt' : '· Đang nhập'} {w.is_holiday ? '(Nghỉ lễ)' : ''}
              </option>
            ))}
          </select>

          {canEdit && weekData?.week.is_locked === 0 && (
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer">
              <FileSpreadsheet className="w-4 h-4 text-emerald-700" /> Nhập Excel SĐB
              <input type="file" accept=".xlsx,.xls,.csv" onChange={handleImportSdbExcel} className="hidden" />
            </label>
          )}
          {canApprove && weekData?.week.is_locked === 0 && (
            <button type="button" onClick={lockWeek} className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-3.5 py-2 text-xs font-semibold text-white">
              <Lock className="w-4 h-4" /> Chốt tuần
            </button>
          )}
          {user.primaryRoleCode === 'admin' && weekData?.week.is_locked === 1 && (
            <button type="button" onClick={() => setUnlockModal(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 px-3.5 py-2 text-xs font-semibold text-amber-700">
              <Unlock className="w-4 h-4" /> Mở lại tuần
            </button>
          )}
          {canPublish && weekData && (
            <button
              type="button"
              onClick={() => {
                setPubTitle(`Bảng xếp hạng thi đua ${weekData.week.name}`);
                setPubOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white"
            >
              <Send className="w-4 h-4" /> Công bố ra Cổng
            </button>
          )}
          {weekData && (
            <button
              type="button"
              onClick={() =>
                exportToExcel(
                  weekData.rankings.map((r) => ({
                    'Hạng': r.rank,
                    'Chi đội': r.teamName,
                    'Sổ đầu bài': r.soDauBaiScore,
                    'Trừ vi phạm': r.violationDeduction,
                    'Cộng việc tốt': r.goodDeedBonus,
                    'Cộng phong trào': r.movementBonus,
                    'Tổng điểm': r.totalScore,
                    'Xếp loại': r.classification,
                    'Cờ thi đua': r.hasFlag ? 'Đạt cờ' : '',
                  })),
                  `ThiDua_${weekData.week.name}`,
                  `bang_thi_dua_${weekData.week.name}.xlsx`,
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold"
            >
              <Download className="w-4 h-4" /> Xuất Excel
            </button>
          )}
        </div>
      </div>

      {/* Missing entry alert */}
      {canEdit && weekData && weekData.missingEntryTeamIds.length > 0 && weekData.week.is_locked === 0 && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 px-4 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          Còn {weekData.missingEntryTeamIds.length} Chi đội chưa cập nhật Sổ đầu bài tuần này (hệ thống đang tạm tính mức chuẩn 10 điểm).
        </div>
      )}

      {/* Scoped Card for GVCN / Chi đội trưởng */}
      {myTeamRow && weekData?.myTeamDetails && (
        <div className="rounded-xl border border-red-200 dark:border-red-900 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-red-700 dark:text-red-400">Chi tiết Chi đội phụ trách</div>
              <h2 className="text-xl font-extrabold">Chi đội {myTeamRow.teamName} — Hạng #{myTeamRow.rank} ({myTeamRow.totalScore.toFixed(2)}đ)</h2>
            </div>
            <div className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Xếp loại: {myTeamRow.classification} · SĐB: {myTeamRow.soDauBaiScore} · Trừ: -{myTeamRow.violationDeduction} · Cộng: +{(myTeamRow.goodDeedBonus + myTeamRow.movementBonus).toFixed(2)}
            </div>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 p-3 space-y-1">
              <div className="font-bold text-emerald-700 dark:text-emerald-400">Điểm cộng việc tốt ({weekData.myTeamDetails.goodDeeds.length})</div>
              {weekData.myTeamDetails.goodDeeds.map((g) => <div key={g.id}>• {g.title} (+{g.bonus_points}đ)</div>)}
              {weekData.myTeamDetails.goodDeeds.length === 0 && <div className="text-slate-500">Chưa có ghi nhận tuần này.</div>}
            </div>
            <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 p-3 space-y-1">
              <div className="font-bold text-red-700 dark:text-red-400">
                {user.primaryRoleCode === 'chidoitruong' ? 'Vi phạm tập thể Chi đội' : 'Chi tiết vi phạm của Chi đội'} ({weekData.myTeamDetails.violations.length})
              </div>
              {weekData.myTeamDetails.violations.map((v) => (
                <div key={v.id}>• [{v.scope}] -{v.deducted_points}đ {v.note ? `(${v.note})` : ''}</div>
              ))}
              {weekData.myTeamDetails.violations.length === 0 && <div className="text-slate-500">Không có vi phạm.</div>}
            </div>
          </div>
        </div>
      )}

      {/* Main Weekly Rankings Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold">
            <tr>
              <th className="px-4 py-3">Hạng</th>
              <th className="px-4 py-3">Chi đội</th>
              <th className="px-4 py-3 text-right">Sổ đầu bài</th>
              <th className="px-4 py-3 text-right">Trừ vi phạm</th>
              <th className="px-4 py-3 text-right">Việc tốt + PT</th>
              <th className="px-4 py-3 text-right">Tổng điểm</th>
              <th className="px-4 py-3">Xếp loại</th>
              {canEdit && <th className="px-4 py-3 text-right">Nhập điểm</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibleRankings.map((r) => (
              <tr key={r.teamId}>
                <td className="px-4 py-2.5 font-bold tabular-nums">#{r.rank}</td>
                <td className="px-4 py-2.5 font-semibold">
                  Chi đội {r.teamName} {r.hasFlag ? '· 🚩 Cờ thi đua' : ''}
                </td>
                <td className="px-4 py-2.5 text-right font-mono tabular-nums">{r.soDauBaiScore}</td>
                <td className="px-4 py-2.5 text-right font-mono tabular-nums text-red-700 dark:text-red-400">-{r.violationDeduction}</td>
                <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                  +{(r.goodDeedBonus + r.movementBonus + r.manualBonus).toFixed(2)}
                </td>
                <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums">{r.totalScore.toFixed(2)}</td>
                <td className="px-4 py-2.5 text-xs">{r.classification}</td>
                {canEdit && (
                  <td className="px-4 py-2.5 text-right">
                    {weekData?.week.is_locked === 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setEditTeam(r);
                          setSdbScore(String(r.soDauBaiScore));
                          setTotalPeriods(String(r.totalPeriods));
                          setManBonus(String(r.manualBonus));
                          setManDed(String(r.manualDeduction));
                        }}
                        className="rounded border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs font-medium"
                      >
                        Chấm SĐB
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">Đã khóa</span>
                    )}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Publications history */}
      {publications.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="text-base font-bold">Lịch sử công bố bảng xếp hạng ra Cổng thông tin</h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
            {publications.map((p) => (
              <div key={p.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-slate-900 dark:text-white">{p.title}</span>
                  <span className="text-slate-500"> · {p.scope_type} ({p.scope_ref}) · Trạng thái: <strong>{p.status}</strong></span>
                </div>
                {canPublish && (
                  <div className="flex gap-2">
                    {p.status !== 'Đã công bố' && (
                      <button
                        type="button"
                        onClick={() => apiFetch(`/emulation/publications/${p.id}`, { method: 'PUT', body: JSON.stringify({ status: 'Đã công bố' }) }).then(() => { notify('Đã công bố'); loadWeeksAndPubs(); })}
                        className="text-emerald-700 font-semibold hover:underline"
                      >
                        Công bố ngay
                      </button>
                    )}
                    {p.status === 'Đã công bố' && (
                      <button
                        type="button"
                        onClick={() => apiFetch(`/emulation/publications/${p.id}`, { method: 'PUT', body: JSON.stringify({ status: 'Đã thu hồi' }) }).then(() => { notify('Đã thu hồi công bố'); loadWeeksAndPubs(); })}
                        className="text-red-700 font-semibold hover:underline"
                      >
                        Thu hồi
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Score SĐB modal */}
      <Modal open={Boolean(editTeam)} title={`Chấm Sổ đầu bài: Chi đội ${editTeam?.teamName}`} onClose={() => setEditTeam(null)}>
        <form className="space-y-3" onSubmit={submitScore}>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Điểm Sổ đầu bài</label>
              <input type="number" step="0.1" required value={sdbScore} onChange={(e) => setSdbScore(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Tổng số tiết</label>
              <input type="number" required value={totalPeriods} onChange={(e) => setTotalPeriods(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Cộng thủ công (nếu có)</label>
              <input type="number" step="0.1" value={manBonus} onChange={(e) => setManBonus(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Trừ thủ công (nếu có)</label>
              <input type="number" step="0.1" value={manDed} onChange={(e) => setManDed(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            </div>
          </div>
          <button type="submit" className="w-full rounded-lg bg-red-700 py-2.5 text-sm font-semibold text-white">Lưu điểm thi đua</button>
        </form>
      </Modal>

      {/* Unlock Week modal */}
      <Modal open={unlockModal} title="Mở lại tuần thi đua đã chốt" onClose={() => setUnlockModal(false)}>
        <form className="space-y-3" onSubmit={unlockWeek}>
          <p className="text-xs text-slate-600 dark:text-slate-300">Hành động này sẽ được ghi vào Nhật ký hệ thống. Vui lòng nhập lý do rõ ràng:</p>
          <textarea rows={3} required value={unlockReason} onChange={(e) => setUnlockReason(e.target.value)} placeholder="VD: Bổ sung minh chứng phong trào Chi đội 7A2..." className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-sm" />
          <button type="submit" className="w-full rounded-lg bg-amber-600 py-2.5 text-sm font-semibold text-white">Xác nhận mở lại tuần</button>
        </form>
      </Modal>

      {/* Publish modal */}
      <Modal open={pubOpen} title="Công bố kết quả thi đua ra Cổng thông tin" onClose={() => setPubOpen(false)}>
        <form className="space-y-3" onSubmit={publishWeekRanking}>
          <input type="text" required value={pubTitle} onChange={(e) => setPubTitle(e.target.value)} placeholder="Tiêu đề bảng xếp hạng" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-2">
            <select value={pubScopeType} onChange={(e) => setPubScopeType(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
              <option>Tuần</option>
              <option>Tháng</option>
              <option>Học kỳ</option>
              <option>Năm học</option>
            </select>
            <select value={pubStatus} onChange={(e) => setPubStatus(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
              <option value="Đã công bố">Công bố ngay</option>
              <option value="Đã lên lịch">Hẹn giờ công bố</option>
              <option value="Bản nháp">Lưu bản nháp</option>
            </select>
          </div>
          {pubStatus === 'Đã lên lịch' && (
            <input type="datetime-local" required value={pubScheduledAt} onChange={(e) => setPubScheduledAt(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
          )}
          <button type="submit" className="w-full rounded-lg bg-red-700 py-2.5 text-sm font-semibold text-white">Xác nhận công bố</button>
        </form>
      </Modal>
    </div>
  );
};

// ======================== GOOD DEEDS, MOVEMENTS & TRAINING VIEW ========================
export const GoodDeedsTrainingView: React.FC<{ user: AuthUser; initialTab?: 'good_deeds' | 'training' }> = ({
  user,
  initialTab = 'good_deeds',
}) => {
  const { notify } = useToast();
  const [tab, setTab] = useState<'good_deeds' | 'movements' | 'training'>(initialTab);
  const [weeks, setWeeks] = useState<Array<{ id: number; name: string }>>([]);
  const [teams, setTeams] = useState<Array<{ id: number; name: string }>>([]);
  const [members, setMembers] = useState<Array<{ id: number; full_name: string; student_code: string }>>([]);
  const [categories, setCategories] = useState<Array<{ id: number; name: string; bonus_points: number }>>([]);
  const [goodDeeds, setGoodDeeds] = useState<Array<{ id: number; week_name: string; team_name: string; member_name: string | null; category_name: string; title: string; bonus_points: number; recorded_date: string }>>([]);
  const [movements, setMovements] = useState<Array<{ id: number; title: string; description: string; start_date: string; end_date: string; bonus_points: number; status: string }>>([]);
  const [participations, setParticipations] = useState<Array<{ id: number; movement_title: string; team_name: string; week_name: string | null; result_summary: string; awarded_points: number; status: string }>>([]);
  const [badges, setBadges] = useState<Array<{ id: number; name: string; level: string; criteria: string }>>([]);
  const [trainingRecords, setTrainingRecords] = useState<Array<{ id: number; member_name: string; student_code: string; team_name: string; badge_name: string; level: string; score: number; status: string }>>([]);

  // Forms
  const [gdWeekId, setGdWeekId] = useState<number>(0);
  const [gdTeamId, setGdTeamId] = useState<number>(0);
  const [gdCatId, setGdCatId] = useState<number>(0);
  const [gdTitle, setGdTitle] = useState('');

  const [mvTitle, setMvTitle] = useState('');
  const [mvStart, setMvStart] = useState(new Date().toISOString().slice(0, 10));
  const [mvEnd, setMvEnd] = useState(new Date().toISOString().slice(0, 10));
  const [mvPts, setMvPts] = useState('1.5');

  const [trMemberId, setTrMemberId] = useState<number>(0);
  const [trBadgeId, setTrBadgeId] = useState<number>(0);
  const [trScore, setTrScore] = useState('9');
  const [trStatus, setTrStatus] = useState('Hoàn thành');

  const load = useCallback(async () => {
    try {
      const [syRes, tRes] = await Promise.all([
        apiFetch<{ weeks: typeof weeks }>('/school-years'),
        apiFetch<{ teams: typeof teams }>('/teams'),
      ]);
      setWeeks(syRes.weeks);
      setTeams(tRes.teams);
      if (!gdWeekId && syRes.weeks[0]) setGdWeekId(syRes.weeks[0].id);
      if (!gdTeamId && tRes.teams[0]) setGdTeamId(tRes.teams[0].id);

      if (canDo(user, 'good_deeds', 'view')) {
        const [cRes, gRes, mRes] = await Promise.all([
          apiFetch<{ categories: typeof categories }>('/good-deed-categories'),
          apiFetch<{ goodDeeds: typeof goodDeeds }>('/good-deeds'),
          apiFetch<{ movements: typeof movements; participations: typeof participations }>('/movements'),
        ]);
        setCategories(cRes.categories);
        setGoodDeeds(gRes.goodDeeds);
        setMovements(mRes.movements);
        setParticipations(mRes.participations);
        if (!gdCatId && cRes.categories[0]) setGdCatId(cRes.categories[0].id);
      }

      if (canDo(user, 'training', 'view')) {
        const trRes = await apiFetch<{ badges: typeof badges; records: typeof trainingRecords }>('/training');
        setBadges(trRes.badges);
        setTrainingRecords(trRes.records);
        if (!trBadgeId && trRes.badges[0]) setTrBadgeId(trRes.badges[0].id);
      }

      if (canDo(user, 'members', 'view')) {
        const memRes = await apiFetch<{ members: typeof members }>('/members');
        setMembers(memRes.members);
        if (!trMemberId && memRes.members[0]) setTrMemberId(memRes.members[0].id);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải dữ liệu phong trào', 'error');
    }
  }, [notify, user, gdWeekId, gdTeamId, gdCatId, trBadgeId, trMemberId]);

  useEffect(() => {
    load();
  }, [load]);

  const submitGoodDeed = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/good-deeds', {
        method: 'POST',
        body: JSON.stringify({ weekId: gdWeekId, teamId: gdTeamId, categoryId: gdCatId, scope: 'Tập thể', title: gdTitle }),
      });
      notify('Đã ghi nhận việc tốt và cộng điểm thi đua tuần.');
      setGdTitle('');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi ghi nhận việc tốt', 'error');
    }
  };

  const submitMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/movements', {
        method: 'POST',
        body: JSON.stringify({ title: mvTitle, startDate: mvStart, endDate: mvEnd, bonusPoints: Number(mvPts) }),
      });
      notify('Đã phát động phong trào thi đua mới.');
      setMvTitle('');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tạo phong trào', 'error');
    }
  };

  const submitTraining = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/training-records', {
        method: 'POST',
        body: JSON.stringify({ memberId: trMemberId, badgeId: trBadgeId, score: Number(trScore), status: trStatus }),
      });
      notify('Đã cập nhật kết quả rèn luyện chuyên hiệu.');
      load();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi lưu chuyên hiệu', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Việc tốt, Phong trào & Rèn luyện đội viên</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Ghi nhận gương người tốt việc tốt, duyệt thành tích phong trào và cấp chuyên hiệu Rèn luyện đội viên
        </p>
      </div>

      <div className="flex gap-1 border-b border-slate-200 dark:border-slate-800">
        {canDo(user, 'good_deeds', 'view') && (
          <>
            <button type="button" onClick={() => setTab('good_deeds')} className={`px-4 py-2 text-sm font-semibold border-b-2 ${tab === 'good_deeds' ? 'border-red-700 text-red-700' : 'border-transparent text-slate-500'}`}>
              Việc tốt ({goodDeeds.length})
            </button>
            <button type="button" onClick={() => setTab('movements')} className={`px-4 py-2 text-sm font-semibold border-b-2 ${tab === 'movements' ? 'border-red-700 text-red-700' : 'border-transparent text-slate-500'}`}>
              Phong trào ({movements.length})
            </button>
          </>
        )}
        {canDo(user, 'training', 'view') && (
          <button type="button" onClick={() => setTab('training')} className={`px-4 py-2 text-sm font-semibold border-b-2 ${tab === 'training' ? 'border-red-700 text-red-700' : 'border-transparent text-slate-500'}`}>
            Chuyên hiệu Rèn luyện ({trainingRecords.length})
          </button>
        )}
      </div>

      {tab === 'good_deeds' && (
        <div className="space-y-5">
          {canDo(user, 'good_deeds', 'create') && (
            <form onSubmit={submitGoodDeed} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold mb-1">Tuần</label>
                <select value={gdWeekId} onChange={(e) => setGdWeekId(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
                  {weeks.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Chi đội</label>
                <select value={gdTeamId} onChange={(e) => setGdTeamId(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
                  {teams.map((t) => <option key={t.id} value={t.id}>Chi đội {t.name}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Loại việc tốt</label>
                <select value={gdCatId} onChange={(e) => setGdCatId(Number(e.target.value))} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
                  {categories.map((c) => <option key={c.id} value={c.id}>{c.name} (+{c.bonus_points}đ)</option>)}
                </select>
              </div>
              <div className="flex gap-2">
                <input type="text" required value={gdTitle} onChange={(e) => setGdTitle(e.target.value)} placeholder="Mô tả việc tốt" className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
                <button type="submit" className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white">Ghi nhận</button>
              </div>
            </form>
          )}
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs">
                <tr>
                  <th className="px-4 py-2.5">Tuần</th>
                  <th className="px-4 py-2.5">Chi đội</th>
                  <th className="px-4 py-2.5">Nội dung</th>
                  <th className="px-4 py-2.5 text-right">Điểm cộng</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {goodDeeds.map((g) => (
                  <tr key={g.id}>
                    <td className="px-4 py-2.5 text-xs">{g.week_name}</td>
                    <td className="px-4 py-2.5 font-semibold">Chi đội {g.team_name}</td>
                    <td className="px-4 py-2.5 text-xs">{g.title} ({g.category_name})</td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-emerald-700 dark:text-emerald-400">+{g.bonus_points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'movements' && (
        <div className="space-y-5">
          {canDo(user, 'good_deeds', 'create') && (
            <form onSubmit={submitMovement} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <input type="text" required value={mvTitle} onChange={(e) => setMvTitle(e.target.value)} placeholder="Tên phong trào (VD: Kế hoạch nhỏ)" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              <input type="date" value={mvStart} onChange={(e) => setMvStart(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              <input type="date" value={mvEnd} onChange={(e) => setMvEnd(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              <div className="flex gap-2">
                <input type="number" step="0.5" value={mvPts} onChange={(e) => setMvPts(e.target.value)} className="w-20 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
                <button type="submit" className="flex-1 rounded-lg bg-red-700 px-3 py-2 text-xs font-semibold text-white">Phát động</button>
              </div>
            </form>
          )}
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs">
                <tr>
                  <th className="px-4 py-2.5">Phong trào</th>
                  <th className="px-4 py-2.5">Chi đội tham gia</th>
                  <th className="px-4 py-2.5">Kết quả</th>
                  <th className="px-4 py-2.5">Trạng thái</th>
                  <th className="px-4 py-2.5 text-right">Duyệt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {participations.map((p) => (
                  <tr key={p.id}>
                    <td className="px-4 py-2.5 font-semibold text-xs">{p.movement_title}</td>
                    <td className="px-4 py-2.5 text-xs">Chi đội {p.team_name}</td>
                    <td className="px-4 py-2.5 text-xs">{p.result_summary} (+{p.awarded_points}đ)</td>
                    <td className="px-4 py-2.5 text-xs font-semibold">{p.status}</td>
                    <td className="px-4 py-2.5 text-right">
                      {p.status === 'Chờ duyệt' && canDo(user, 'good_deeds', 'approve') && (
                        <button
                          type="button"
                          onClick={() => apiFetch(`/movement-participations/${p.id}/approve`, { method: 'POST', body: JSON.stringify({ status: 'Đã duyệt' }) }).then(() => { notify('Đã duyệt kết quả phong trào'); load(); })}
                          className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white"
                        >
                          Duyệt
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'training' && (
        <div className="space-y-5">
          {canDo(user, 'training', 'create') && (
            <form onSubmit={submitTraining} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end">
              <select value={trMemberId} onChange={(e) => setTrMemberId(Number(e.target.value))} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
                {members.map((m) => <option key={m.id} value={m.id}>{m.full_name} ({m.student_code})</option>)}
              </select>
              <select value={trBadgeId} onChange={(e) => setTrBadgeId(Number(e.target.value))} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
                {badges.map((b) => <option key={b.id} value={b.id}>{b.name} ({b.level})</option>)}
              </select>
              <input type="number" step="0.5" value={trScore} onChange={(e) => setTrScore(e.target.value)} placeholder="Điểm đánh giá" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              <div className="flex gap-2">
                <select value={trStatus} onChange={(e) => setTrStatus(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 text-xs">
                  <option>Hoàn thành</option>
                  <option>Đang rèn luyện</option>
                </select>
                <button type="submit" className="flex-1 rounded-lg bg-red-700 px-3 py-2 text-xs font-semibold text-white">Công nhận</button>
              </div>
            </form>
          )}
          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs">
                <tr>
                  <th className="px-4 py-2.5">Đội viên</th>
                  <th className="px-4 py-2.5">Chi đội</th>
                  <th className="px-4 py-2.5">Chuyên hiệu</th>
                  <th className="px-4 py-2.5 text-right">Điểm</th>
                  <th className="px-4 py-2.5">Trạng thái</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {trainingRecords.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2.5 font-semibold">{r.member_name} ({r.student_code})</td>
                    <td className="px-4 py-2.5 text-xs">Chi đội {r.team_name}</td>
                    <td className="px-4 py-2.5 text-xs">{r.badge_name} · {r.level}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{r.score}</td>
                    <td className="px-4 py-2.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">{r.status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
