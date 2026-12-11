import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  CheckCircle2,
  Clock,
  Download,
  FileSpreadsheet,
  Maximize2,
  Minimize2,
  Play,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Shuffle,
  Trash2,
  Trophy,
  Users,
} from 'lucide-react';
import type { AuthUser } from '../../types';
import { apiFetch, exportToExcel, readExcelRows } from '../../utils/api';
import {
  drawPerformanceOrder,
  generateEliminationBracket,
  splitIntoGroups,
  type BracketMatch,
} from '../../utils/bracket';
import { ConfirmDialog, Modal, QrAttendancePanel, QrCodeImage, useToast } from '../SharedUI';
import { canDo } from './rbac';

// ======================== CONTESTS & JURY SCORING VIEW ========================
interface ContestSummary {
  id: number;
  title: string;
  category: string;
  description: string;
  mode: string;
  start_date: string;
  end_date: string;
  location: string;
  status: string;
  results_published: number;
  lookup_open: number;
  rounds: string[];
  scoring_aggregation: string;
}

interface CandidateRow {
  id: number;
  sbd: string;
  lookup_code: string;
  full_name: string;
  unit_name: string;
  group_name: string;
  room_name: string;
  qr_token: string;
  approval_status: string;
  prize: string;
  final_rank: number | null;
  final_score: number | null;
  appeal_note: string;
}

interface CriterionRow {
  id: number;
  name: string;
  max_score: number;
  weight: number;
}

interface ScoreRow {
  id: number;
  candidate_id: number;
  judge_user_id: number;
  judge_name: string;
  round_name: string;
  total_score: number;
  comment: string;
  is_submitted: number;
}

export const ContestsView: React.FC<{ user: AuthUser; initialJuryOnly?: boolean }> = ({
  user,
  initialJuryOnly = false,
}) => {
  const { notify } = useToast();
  const [contests, setContests] = useState<ContestSummary[]>([]);
  const [selectedId, setSelectedId] = useState<number>(0);
  const [detail, setDetail] = useState<{
    contest: ContestSummary;
    candidates: CandidateRow[];
    criteria: CriterionRow[];
    scores: ScoreRow[];
  } | null>(null);
  const [subTab, setSubTab] = useState<'candidates' | 'jury' | 'attendance' | 'publish'>(
    initialJuryOnly ? 'jury' : 'candidates',
  );

  // Create contest modal
  const [createOpen, setCreateOpen] = useState(false);
  const [cTitle, setCTitle] = useState('');
  const [cCat, setCCat] = useState('Kỹ năng Đội');
  const [cMode, setCMode] = useState<'Cá nhân' | 'Tập thể'>('Cá nhân');
  const [cStart, setCStart] = useState(new Date().toISOString().slice(0, 10));
  const [cEnd, setCEnd] = useState(new Date().toISOString().slice(0, 10));
  const [cLoc, setCLoc] = useState('Sân trường THCS Hậu Giang');

  // Add candidate form
  const [candSbd, setCandSbd] = useState('');
  const [candName, setCandName] = useState('');
  const [candUnit, setCandUnit] = useState('');
  const [deleteCand, setDeleteCand] = useState<CandidateRow | null>(null);
  const [cardCand, setCardCand] = useState<CandidateRow | null>(null);

  // New criterion
  const [critName, setCritName] = useState('');
  const [critMax, setCritMax] = useState('10');
  const [critWeight, setCritWeight] = useState('1');

  // Jury scoring state
  const [scoringCand, setScoringCand] = useState<CandidateRow | null>(null);
  const [roundName, setRoundName] = useState('Vòng 1');
  const [critScores, setCritScores] = useState<Record<string, string>>({});
  const [judgeComment, setJudgeComment] = useState('');
  const [prizeCand, setPrizeCand] = useState<CandidateRow | null>(null);
  const [prizeText, setPrizeText] = useState('');

  const canManage = canDo(user, 'contests', 'edit') || canDo(user, 'contests', 'create');
  const canScore = canDo(user, 'jury_scoring', 'score') || canDo(user, 'contests', 'score');
  const canPublish = canDo(user, 'contests', 'publish');

  const loadContests = useCallback(async () => {
    try {
      const res = await apiFetch<{ contests: ContestSummary[] }>('/contests');
      setContests(res.contests);
      if (!selectedId && res.contests[0]) setSelectedId(res.contests[0].id);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải danh sách hội thi', 'error');
    }
  }, [notify, selectedId]);

  const loadDetail = useCallback(async (cid: number) => {
    if (!cid) return;
    try {
      const res = await apiFetch<NonNullable<typeof detail>>(`/contests/${cid}/detail`);
      setDetail(res);
      if (res.contest.rounds[0]) setRoundName(res.contest.rounds[0]);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không tải được chi tiết hội thi', 'error');
    }
  }, [notify]);

  useEffect(() => {
    loadContests();
  }, [loadContests]);

  useEffect(() => {
    if (selectedId) loadDetail(selectedId);
  }, [selectedId, loadDetail]);

  const createContest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ id: number }>('/contests', {
        method: 'POST',
        body: JSON.stringify({
          title: cTitle,
          category: cCat,
          mode: cMode,
          startDate: cStart,
          endDate: cEnd,
          location: cLoc,
          rounds: ['Vòng Sơ khảo', 'Vòng Chung kết'],
        }),
      });
      notify('Đã tạo hội thi mới.');
      setCreateOpen(false);
      setCTitle('');
      setSelectedId(res.id);
      loadContests();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không thể tạo hội thi', 'error');
    }
  };

  const addCandidate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    try {
      const res = await apiFetch<{ sbd: string; lookupCode: string }>(`/contests/${selectedId}/candidates`, {
        method: 'POST',
        body: JSON.stringify({ sbd: candSbd, fullName: candName, unitName: candUnit }),
      });
      notify(`Đã thêm thí sinh SBD ${res.sbd} (Mã tra cứu: ${res.lookupCode}).`);
      setCandSbd('');
      setCandName('');
      setCandUnit('');
      loadDetail(selectedId);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi thêm thí sinh', 'error');
    }
  };

  const handleImportCandidatesExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedId) return;
    try {
      const rows = await readExcelRows(file);
      const items = rows.map((r) => ({
        sbd: String(r['SBD'] || r['sbd'] || ''),
        fullName: String(r['Họ tên'] || r['Tên thí sinh'] || r['fullName'] || ''),
        unitName: String(r['Chi đội'] || r['Đơn vị'] || r['unitName'] || ''),
        groupName: String(r['Bảng'] || 'Bảng A'),
        roomName: String(r['Phòng'] || 'Phòng 1'),
      }));
      const res = await apiFetch<{ added: number }>(`/contests/${selectedId}/candidates/batch`, {
        method: 'POST',
        body: JSON.stringify({ items }),
      });
      notify(`Đã nhập ${res.added} thí sinh từ Excel.`);
      loadDetail(selectedId);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi đọc file Excel', 'error');
    }
    e.target.value = '';
  };

  const openScoringModal = (cand: CandidateRow) => {
    setScoringCand(cand);
    const initial: Record<string, string> = {};
    for (const cr of detail?.criteria ?? []) {
      initial[String(cr.id)] = String(cr.max_score);
    }
    setCritScores(initial);
    setJudgeComment('');
  };

  const submitJuryScore = async (submitLock: boolean) => {
    if (!scoringCand || !selectedId) return;
    try {
      const parsed: Record<string, number> = {};
      for (const [k, v] of Object.entries(critScores)) {
        parsed[k] = Number(v) || 0;
      }
      const res = await apiFetch<{ totalScore: number }>(`/contests/${selectedId}/scores`, {
        method: 'POST',
        body: JSON.stringify({
          candidateId: scoringCand.id,
          roundName,
          criteriaScores: parsed,
          comment: judgeComment,
          submit: submitLock,
        }),
      });
      notify(
        submitLock
          ? `Đã nộp & khóa phiếu chấm (${res.totalScore}đ) cho ${scoringCand.sbd}.`
          : `Đã lưu nháp điểm (${res.totalScore}đ).`,
      );
      setScoringCand(null);
      loadDetail(selectedId);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi lưu điểm chấm thi', 'error');
    }
  };

  const togglePublishResults = async (published: boolean, lookupOpen: boolean) => {
    if (!selectedId) return;
    try {
      await apiFetch(`/contests/${selectedId}/publish-results`, {
        method: 'POST',
        body: JSON.stringify({ published, lookupOpen }),
      });
      notify(published ? 'Đã công bố kết quả hội thi ra cổng tra cứu.' : 'Đã đóng/thu hồi công bố kết quả.');
      loadDetail(selectedId);
      loadContests();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi cập nhật công bố', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">
            {initialJuryOnly ? 'Ban Giám khảo chấm điểm Hội thi' : 'Quản lý Hội thi & Chấm điểm'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Quản lý danh sách thí sinh, thẻ SBD mã QR, chấm điểm theo tiêu chí BGK và công bố tra cứu bảo mật
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            aria-label="Chọn hội thi"
            value={selectedId}
            onChange={(e) => setSelectedId(Number(e.target.value))}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-semibold"
          >
            {contests.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} ({c.status})
              </option>
            ))}
          </select>
          {canDo(user, 'contests', 'create') && !initialJuryOnly && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white"
            >
              <Plus className="w-4 h-4" /> Tạo hội thi
            </button>
          )}
        </div>
      </div>

      {detail && (
        <>
          {/* Sub-tabs */}
          <div className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800">
            {!initialJuryOnly && (
              <button
                type="button"
                onClick={() => setSubTab('candidates')}
                className={`px-4 py-2 text-sm font-semibold border-b-2 ${
                  subTab === 'candidates' ? 'border-red-700 text-red-700' : 'border-transparent text-slate-500'
                }`}
              >
                Thí sinh & SBD ({detail.candidates.length})
              </button>
            )}
            {(canScore || canManage) && (
              <button
                type="button"
                onClick={() => setSubTab('jury')}
                className={`px-4 py-2 text-sm font-semibold border-b-2 ${
                  subTab === 'jury' ? 'border-red-700 text-red-700' : 'border-transparent text-slate-500'
                }`}
              >
                Chấm điểm & Tiêu chí ({detail.criteria.length})
              </button>
            )}
            {canManage && !initialJuryOnly && (
              <>
                <button
                  type="button"
                  onClick={() => setSubTab('attendance')}
                  className={`px-4 py-2 text-sm font-semibold border-b-2 ${
                    subTab === 'attendance' ? 'border-red-700 text-red-700' : 'border-transparent text-slate-500'
                  }`}
                >
                  Điểm danh QR thí sinh
                </button>
                <button
                  type="button"
                  onClick={() => setSubTab('publish')}
                  className={`px-4 py-2 text-sm font-semibold border-b-2 ${
                    subTab === 'publish' ? 'border-red-700 text-red-700' : 'border-transparent text-slate-500'
                  }`}
                >
                  Công bố & Tra cứu
                </button>
              </>
            )}
          </div>

          {subTab === 'candidates' && (
            <div className="space-y-4">
              {canManage && (
                <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                  <form className="flex-1 flex flex-wrap gap-2 items-end" onSubmit={addCandidate}>
                    <input type="text" value={candSbd} onChange={(e) => setCandSbd(e.target.value)} placeholder="SBD (tự sinh nếu trống)" className="w-40 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
                    <input type="text" required value={candName} onChange={(e) => setCandName(e.target.value)} placeholder="Họ tên thí sinh / Đội thi *" className="flex-1 min-w-[180px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
                    <input type="text" value={candUnit} onChange={(e) => setCandUnit(e.target.value)} placeholder="Chi đội (VD: Chi đội 7A1)" className="w-44 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
                    <button type="submit" className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white">Thêm thí sinh</button>
                  </form>
                  <div className="flex gap-2">
                    <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer">
                      <FileSpreadsheet className="w-4 h-4 text-emerald-700" /> Nhập Excel
                      <input type="file" accept=".xlsx,.xls,.csv" onChange={handleImportCandidatesExcel} className="hidden" />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        exportToExcel(
                          detail.candidates.map((c) => ({
                            SBD: c.sbd,
                            'Mã tra cứu': c.lookup_code,
                            'Họ tên': c.full_name,
                            'Chi đội': c.unit_name,
                            'Trạng thái': c.approval_status,
                            'Điểm': c.final_score ?? '',
                            'Hạng': c.final_rank ?? '',
                            'Giải': c.prize,
                          })),
                          'ThiSinh',
                          `danh_sach_thi_sinh_${detail.contest.id}.xlsx`,
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold"
                    >
                      <Download className="w-4 h-4" /> Xuất Excel
                    </button>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold">
                    <tr>
                      <th className="px-4 py-3">SBD / Mã tra cứu</th>
                      <th className="px-4 py-3">Thí sinh / Đội</th>
                      <th className="px-4 py-3">Chi đội</th>
                      <th className="px-4 py-3">Duyệt</th>
                      <th className="px-4 py-3 text-right">Điểm / Hạng</th>
                      <th className="px-4 py-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {detail.candidates.map((c) => (
                      <tr key={c.id}>
                        <td className="px-4 py-2.5 text-xs">
                          <div className="font-mono font-bold text-red-700 dark:text-red-400">{c.sbd}</div>
                          <div className="font-mono text-slate-500">Tra cứu: {c.lookup_code}</div>
                        </td>
                        <td className="px-4 py-2.5 font-semibold">{c.full_name}</td>
                        <td className="px-4 py-2.5 text-xs">{c.unit_name}</td>
                        <td className="px-4 py-2.5 text-xs">
                          {c.approval_status === 'Chờ duyệt' && canManage ? (
                            <button
                              type="button"
                              onClick={() =>
                                apiFetch(`/contests/${selectedId}/candidates/${c.id}`, {
                                  method: 'PUT',
                                  body: JSON.stringify({ approvalStatus: 'Đã duyệt' }),
                                }).then(() => {
                                  notify('Đã duyệt thí sinh.');
                                  loadDetail(selectedId);
                                })
                              }
                              className="rounded bg-emerald-600 px-2 py-1 text-xs font-semibold text-white"
                            >
                              Duyệt ngay
                            </button>
                          ) : (
                            <span className="font-medium">{c.approval_status}</span>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono text-xs tabular-nums">
                          {c.final_score !== null ? `${c.final_score}đ (Hạng #${c.final_rank ?? '-'})` : 'Chưa chấm'}
                          {c.prize && <div className="text-amber-700 font-semibold">{c.prize}</div>}
                        </td>
                        <td className="px-4 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                          <button type="button" onClick={() => setCardCand(c)} className="rounded border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs">
                            Thẻ QR
                          </button>
                          {canDo(user, 'contests', 'delete') && (
                            <button type="button" onClick={() => setDeleteCand(c)} className="rounded border border-red-200 px-2 py-1 text-xs text-red-700">
                              Xóa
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

          {subTab === 'jury' && (
            <div className="space-y-5">
              {canManage && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
                  <div className="text-sm font-bold">Tiêu chí chấm điểm hội thi</div>
                  <div className="flex flex-wrap gap-2">
                    {detail.criteria.map((cr) => (
                      <div key={cr.id} className="rounded-lg border border-slate-200 dark:border-slate-700 px-3 py-1.5 text-xs">
                        <strong>{cr.name}</strong> · Tối đa {cr.max_score}đ · Hệ số {cr.weight}
                      </div>
                    ))}
                  </div>
                  <form
                    className="flex flex-wrap gap-2"
                    onSubmit={(e) => {
                      e.preventDefault();
                      apiFetch(`/contests/${selectedId}/criteria`, {
                        method: 'POST',
                        body: JSON.stringify({ name: critName, maxScore: Number(critMax), weight: Number(critWeight) }),
                      }).then(() => {
                        notify('Đã thêm tiêu chí chấm.');
                        setCritName('');
                        loadDetail(selectedId);
                      });
                    }}
                  >
                    <input type="text" required value={critName} onChange={(e) => setCritName(e.target.value)} placeholder="Tên tiêu chí mới" className="flex-1 min-w-[200px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs" />
                    <input type="number" value={critMax} onChange={(e) => setCritMax(e.target.value)} placeholder="Max" className="w-20 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs" />
                    <input type="number" step="0.5" value={critWeight} onChange={(e) => setCritWeight(e.target.value)} placeholder="Hệ số" className="w-20 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs" />
                    <button type="submit" className="rounded-lg bg-slate-800 text-white px-3 py-1.5 text-xs font-semibold">Thêm tiêu chí</button>
                  </form>
                </div>
              )}

              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold">
                    <tr>
                      <th className="px-4 py-3">SBD</th>
                      <th className="px-4 py-3">Thí sinh / Đội</th>
                      <th className="px-4 py-3">Phiếu chấm đã nhập</th>
                      <th className="px-4 py-3 text-right">Điểm tổng hợp</th>
                      <th className="px-4 py-3 text-right">Chấm thi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {detail.candidates.map((c) => {
                      const cScores = detail.scores.filter((s) => s.candidate_id === c.id);
                      const myScore = cScores.find((s) => s.judge_user_id === user.id);
                      return (
                        <tr key={c.id}>
                          <td className="px-4 py-2.5 font-mono font-bold">{c.sbd}</td>
                          <td className="px-4 py-2.5">
                            <div className="font-semibold">{c.full_name}</div>
                            <div className="text-xs text-slate-500">{c.unit_name}</div>
                          </td>
                          <td className="px-4 py-2.5 text-xs space-y-1">
                            {cScores.map((s) => (
                              <div key={s.id}>
                                {s.judge_name} ({s.round_name}): <strong>{s.total_score}đ</strong> {s.is_submitted ? '· Đã nộp' : '· Nháp'}
                              </div>
                            ))}
                            {cScores.length === 0 && <span className="text-slate-400">Chưa có phiếu chấm</span>}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono font-bold text-red-700 dark:text-red-400">
                            {c.final_score !== null ? `${c.final_score}đ` : '—'}
                          </td>
                          <td className="px-4 py-2.5 text-right space-x-1.5">
                            {canScore && (!myScore?.is_submitted || user.primaryRoleCode === 'admin') && (
                              <button
                                type="button"
                                onClick={() => openScoringModal(c)}
                                className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white"
                              >
                                Chấm điểm
                              </button>
                            )}
                            {canManage && (
                              <button
                                type="button"
                                onClick={() => {
                                  setPrizeCand(c);
                                  setPrizeText(c.prize || '');
                                }}
                                className="rounded border border-slate-300 dark:border-slate-700 px-2.5 py-1.5 text-xs"
                              >
                                Gán giải
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {subTab === 'attendance' && (
            <QrAttendancePanel
              entityType="contest"
              entityId={selectedId}
              sessions={detail.contest.rounds}
              title={`Điểm danh thí sinh: ${detail.contest.title}`}
            />
          )}

          {subTab === 'publish' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 max-w-xl">
              <h2 className="text-base font-bold">Điều khiển công bố & Cổng tra cứu thí sinh</h2>
              <p className="text-xs text-slate-500">
                Khi mở công bố, thí sinh chỉ có thể tra cứu điểm cá nhân khi nhập đúng đồng thời Hội thi + SBD + Mã tra cứu riêng.
              </p>
              <div className="text-sm">
                Trạng thái hiện tại:{' '}
                <strong>
                  {detail.contest.results_published ? 'Đang công bố' : 'Đang ẩn'} ·{' '}
                  {detail.contest.lookup_open ? 'Mở cổng tra cứu' : 'Đóng cổng tra cứu'}
                </strong>
              </div>
              {canPublish && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => togglePublishResults(true, true)}
                    className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white"
                  >
                    Công bố kết quả & Mở tra cứu
                  </button>
                  <button
                    type="button"
                    onClick={() => togglePublishResults(false, false)}
                    className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-xs font-semibold"
                  >
                    Thu hồi công bố / Đóng tra cứu
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* Create Contest Modal */}
      <Modal open={createOpen} title="Tạo hội thi mới" onClose={() => setCreateOpen(false)}>
        <form className="space-y-3" onSubmit={createContest}>
          <input type="text" required value={cTitle} onChange={(e) => setCTitle(e.target.value)} placeholder="Tên hội thi *" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
          <div className="grid grid-cols-2 gap-2">
            <input type="text" value={cCat} onChange={(e) => setCCat(e.target.value)} placeholder="Nhóm hội thi" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            <select value={cMode} onChange={(e) => setCMode(e.target.value as 'Cá nhân' | 'Tập thể')} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
              <option value="Cá nhân">Thi Cá nhân</option>
              <option value="Tập thể">Thi Tập thể</option>
            </select>
            <input type="date" value={cStart} onChange={(e) => setCStart(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            <input type="date" value={cEnd} onChange={(e) => setCEnd(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
          </div>
          <input type="text" value={cLoc} onChange={(e) => setCLoc(e.target.value)} placeholder="Địa điểm tổ chức" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
          <button type="submit" className="w-full rounded-lg bg-red-700 py-2.5 text-sm font-semibold text-white">Tạo hội thi</button>
        </form>
      </Modal>

      {/* Jury Scoring Modal */}
      <Modal open={Boolean(scoringCand)} title={`Chấm điểm: ${scoringCand?.full_name} (${scoringCand?.sbd})`} onClose={() => setScoringCand(null)}>
        {scoringCand && detail && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1">Vòng thi</label>
              <select value={roundName} onChange={(e) => setRoundName(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
                {detail.contest.rounds.map((r) => <option key={r} value={r}>{r}</option>)}
              </select>
            </div>
            {detail.criteria.map((cr) => (
              <div key={cr.id} className="flex items-center justify-between gap-3">
                <div className="text-xs">
                  <div className="font-semibold">{cr.name}</div>
                  <div className="text-slate-500">Tối đa {cr.max_score}đ · Hệ số {cr.weight}</div>
                </div>
                <input
                  type="number"
                  step="0.25"
                  min={0}
                  max={cr.max_score}
                  value={critScores[String(cr.id)] ?? ''}
                  onChange={(e) => setCritScores((p) => ({ ...p, [String(cr.id)]: e.target.value }))}
                  className="w-24 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm font-mono text-right"
                />
              </div>
            ))}
            <textarea rows={2} value={judgeComment} onChange={(e) => setJudgeComment(e.target.value)} placeholder="Nhận xét chuyên môn của giám khảo..." className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            <div className="flex gap-2">
              <button type="button" onClick={() => submitJuryScore(false)} className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 py-2 text-xs font-semibold">
                Lưu nháp
              </button>
              <button type="button" onClick={() => submitJuryScore(true)} className="flex-1 rounded-lg bg-red-700 py-2 text-xs font-semibold text-white">
                Nộp & Khóa bảng điểm
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Candidate Card Modal */}
      <Modal open={Boolean(cardCand)} title={`Thẻ dự thi: ${cardCand?.sbd}`} onClose={() => setCardCand(null)}>
        {cardCand && detail && (
          <div className="space-y-4">
            <div className="print-card rounded-xl border-2 border-red-700 bg-white p-5 text-slate-900 flex items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-bold uppercase text-red-700">{detail.contest.title}</div>
                <div className="text-lg font-extrabold">{cardCand.full_name}</div>
                <div className="text-xs">Chi đội: {cardCand.unit_name}</div>
                <div className="text-xs font-mono">SBD: <strong>{cardCand.sbd}</strong> · Mã tra cứu: <strong>{cardCand.lookup_code}</strong></div>
              </div>
              <QrCodeImage value={cardCand.qr_token} size={110} showDownload downloadName={`SBD_${cardCand.sbd}`} />
            </div>
            <button type="button" onClick={() => window.print()} className="no-print w-full rounded-lg border border-slate-300 py-2 text-xs font-semibold">
              In thẻ thí sinh A4
            </button>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(prizeCand)} title={`Gán giải thưởng: ${prizeCand?.full_name || ''}`} onClose={() => setPrizeCand(null)}>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!prizeCand) return;
            apiFetch(`/contests/${selectedId}/candidates/${prizeCand.id}`, {
              method: 'PUT',
              body: JSON.stringify({ prize: prizeText }),
            }).then(() => {
              notify('Đã cập nhật giải thưởng thí sinh.');
              setPrizeCand(null);
              loadDetail(selectedId);
            });
          }}
        >
          <input
            type="text"
            value={prizeText}
            onChange={(e) => setPrizeText(e.target.value)}
            placeholder="VD: Giải Nhất / Giải Khuyến khích"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
          />
          <button type="submit" className="w-full rounded-lg bg-red-700 py-2.5 text-sm font-semibold text-white">
            Lưu giải thưởng
          </button>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteCand)}
        title="Xóa thí sinh & Vô hiệu hóa mã QR"
        message={`Xóa thí sinh ${deleteCand?.full_name} (${deleteCand?.sbd})? Mã QR dự thi sẽ bị vô hiệu hóa ngay lập tức.`}
        onConfirm={() => {
          if (!deleteCand) return;
          apiFetch(`/contests/${selectedId}/candidates/${deleteCand.id}`, { method: 'DELETE' }).then(() => {
            notify('Đã xóa thí sinh và vô hiệu hóa QR.');
            setDeleteCand(null);
            loadDetail(selectedId);
          });
        }}
        onCancel={() => setDeleteCand(null)}
      />
    </div>
  );
};

// ======================== DRAW & BRACKET TOOLS VIEW ========================
export const DrawToolsView: React.FC = () => {
  const { notify } = useToast();
  const [rawInput, setRawInput] = useState(
    'Chi đội 6A1\nChi đội 6A2\nChi đội 7A1\nChi đội 7A2\nChi đội 8A1\nChi đội 8A2\nChi đội 9A1',
  );
  const [mode, setMode] = useState<'order' | 'groups' | 'bracket'>('order');
  const [groupCount, setGroupCount] = useState(2);
  const [orderResult, setOrderResult] = useState<Array<{ name: string; order: number; sbd: string }>>([]);
  const [groupsResult, setGroupsResult] = useState<Array<{ groupName: string; members: Array<{ name: string }> }>>([]);
  const [bracketResult, setBracketResult] = useState<BracketMatch[]>([]);
  const [wheelWinner, setWheelWinner] = useState<string | null>(null);
  const [spinning, setSpinning] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(180);
  const [timerRunning, setTimerRunning] = useState(false);
  const [projectorMode, setProjectorMode] = useState(false);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setSecondsLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  const participants = useMemo(
    () =>
      rawInput
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean)
        .map((name, idx) => ({ id: String(idx + 1), name })),
    [rawInput],
  );

  const runDraw = () => {
    if (participants.length < 2) {
      notify('Cần ít nhất 2 đơn vị/thí sinh để bốc thăm.', 'error');
      return;
    }
    if (mode === 'order') {
      setOrderResult(drawPerformanceOrder(participants, 'HG'));
    } else if (mode === 'groups') {
      setGroupsResult(splitIntoGroups(participants, groupCount));
    } else {
      setBracketResult(generateEliminationBracket(participants).matches);
    }
    notify('Đã bốc thăm ngẫu nhiên thành công!');
  };

  const spinWheel = () => {
    if (participants.length === 0 || spinning) return;
    setSpinning(true);
    let ticks = 0;
    const interval = setInterval(() => {
      const pick = participants[Math.floor(Math.random() * participants.length)];
      setWheelWinner(pick.name);
      ticks++;
      if (ticks >= 16) {
        clearInterval(interval);
        setSpinning(false);
        notify(`Kết quả vòng quay gọi tên: ${pick.name}`);
      }
    }, 90);
  };

  const formatTime = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  return (
    <div className={projectorMode ? 'fixed inset-0 z-50 overflow-y-auto bg-slate-950 text-white p-8 space-y-6' : 'space-y-6'}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold">Công cụ Bốc thăm, Chia bảng & Thi đấu</h1>
          <p className={`text-sm ${projectorMode ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'}`}>
            Bốc thăm thứ tự thi, chia bảng, nhánh đấu loại trực tiếp (kể cả số đội lẻ), vòng quay & đồng hồ đếm ngược sân khấu
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setProjectorMode((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400 px-3.5 py-2 text-xs font-semibold text-amber-600 dark:text-amber-300"
          >
            {projectorMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            {projectorMode ? 'Thoát màn hình trình chiếu' : 'Màn hình trình chiếu khán giả'}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {!projectorMode && (
          <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <label className="block text-xs font-bold">Danh sách đội / thí sinh (mỗi dòng 1 tên)</label>
            <textarea
              rows={8}
              value={rawInput}
              onChange={(e) => setRawInput(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-sm"
            />
            <div className="flex gap-2">
              <select value={mode} onChange={(e) => setMode(e.target.value as typeof mode)} className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
                <option value="order">Bốc thăm SBD & Thứ tự</option>
                <option value="groups">Chia bảng thi đấu</option>
                <option value="bracket">Sơ đồ loại trực tiếp</option>
              </select>
              {mode === 'groups' && (
                <input type="number" min={2} max={8} value={groupCount} onChange={(e) => setGroupCount(Number(e.target.value))} className="w-20 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-2 text-sm" />
              )}
            </div>
            <button type="button" onClick={runDraw} className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-red-700 py-2.5 text-sm font-semibold text-white">
              <Shuffle className="w-4 h-4" /> Thực hiện bốc thăm
            </button>

            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs font-bold">
                <span>Đồng hồ sân khấu</span>
                <span className="font-mono text-lg text-red-700 dark:text-red-400">{formatTime(secondsLeft)}</span>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setTimerRunning((v) => !v)} className="flex-1 rounded bg-slate-800 text-white py-1.5 text-xs font-semibold">
                  {timerRunning ? 'Tạm dừng' : 'Bắt đầu'}
                </button>
                <button type="button" onClick={() => { setTimerRunning(false); setSecondsLeft(180); }} className="rounded border border-slate-300 dark:border-slate-700 px-3 py-1.5 text-xs">
                  Đặt 3 phút
                </button>
              </div>
            </div>
          </div>
        )}

        <div className={`${projectorMode ? 'lg:col-span-12' : 'lg:col-span-8'} space-y-6`}>
          {/* Wheel Spotlight */}
          <div className={`rounded-xl border p-6 flex flex-wrap items-center justify-between gap-4 ${projectorMode ? 'border-slate-700 bg-slate-900' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'}`}>
            <div>
              <div className="text-xs font-semibold text-amber-600">Vòng quay may mắn ngẫu nhiên</div>
              <div className="mt-1 text-2xl font-extrabold">{wheelWinner || 'Sẵn sàng quay chọn đội'}</div>
            </div>
            <div className="flex items-center gap-3">
              {projectorMode && <div className="font-mono text-3xl font-extrabold text-amber-400">{formatTime(secondsLeft)}</div>}
              <button type="button" onClick={spinWheel} disabled={spinning} className="rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white">
                {spinning ? 'Đang quay...' : 'Quay gọi tên'}
              </button>
            </div>
          </div>

          {/* Results */}
          {mode === 'order' && orderResult.length > 0 && (
            <div className={`rounded-xl border p-5 space-y-3 ${projectorMode ? 'border-slate-700 bg-slate-900' : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'}`}>
              <div className="flex items-center justify-between">
                <h2 className="text-base font-bold">Kết quả thứ tự dự thi</h2>
                <button type="button" onClick={() => exportToExcel(orderResult, 'BocThamThuTu', 'ket_qua_boc_tham.xlsx')} className="text-xs font-semibold text-red-600 hover:underline">
                  Xuất Excel
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {orderResult.map((r) => (
                  <div key={r.sbd} className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 text-sm">
                    <span className="font-semibold">Lượt {r.order}: {r.name}</span>
                    <span className="font-mono text-xs font-bold text-red-700 dark:text-red-400">{r.sbd}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {mode === 'groups' && groupsResult.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {groupsResult.map((g) => (
                <div key={g.groupName} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2 text-slate-900 dark:text-white">
                  <div className="font-bold text-red-700 dark:text-red-400">{g.groupName}</div>
                  {g.members.map((m, idx) => <div key={idx} className="text-sm">• {m.name}</div>)}
                </div>
              ))}
            </div>
          )}

          {mode === 'bracket' && bracketResult.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {bracketResult.map((m) => (
                <div key={m.matchId} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-sm text-slate-900 dark:text-white">
                  <div className="text-xs font-bold text-slate-500">{m.roundName} · Trận {m.slot}</div>
                  <div className="mt-1 font-semibold">
                    {m.teamA?.name || 'Chờ thắng nhánh'} vs {m.teamB?.name || (m.isBye ? 'Miễn đấu (Vào thẳng)' : 'Chờ thắng nhánh')}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// ======================== CONGRESS (ĐẠI HỘI LIÊN ĐỘI) VIEW ========================
export const CongressView: React.FC<{ user: AuthUser }> = ({ user }) => {
  const { notify } = useToast();
  const [congresses, setCongresses] = useState<Array<{ id: number; title: string; term: string; theme: string; event_date: string; location: string; program_text: string; summary_report: string; resolution_text: string; election_results_json: string }>>([]);
  const [selectedId, setSelectedId] = useState<number>(0);
  const [detail, setDetail] = useState<{
    congress: (typeof congresses)[0];
    delegates: Array<{ id: number; delegate_code: string; full_name: string; unit_name: string; category: string; position: string; qr_token: string }>;
    wishes: Array<{ id: number; sender_name: string; sender_unit: string; message: string; status: string }>;
  } | null>(null);
  const [tab, setTab] = useState<'delegates' | 'attendance' | 'wishes' | 'docs'>('delegates');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [projectorMode, setProjectorMode] = useState(false);
  const [liveHallStats, setLiveHallStats] = useState<{
    total: number;
    present: number;
    late: number;
    absent: number;
    byUnit: Record<string, { total: number; present: number }>;
  } | null>(null);

  // Add delegate
  const [dCode, setDCode] = useState('');
  const [dName, setDName] = useState('');
  const [dUnit, setDUnit] = useState('');
  const [dCat, setDCat] = useState('Đại biểu chính thức');
  const [badgeDel, setBadgeDel] = useState<(NonNullable<typeof detail>['delegates'])[0] | null>(null);
  const [deleteDel, setDeleteDel] = useState<(NonNullable<typeof detail>['delegates'])[0] | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await apiFetch<{ congresses: typeof congresses }>('/congresses');
      setCongresses(res.congresses);
      if (!selectedId && res.congresses[0]) setSelectedId(res.congresses[0].id);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải danh sách Đại hội', 'error');
    }
  }, [notify, selectedId]);

  const loadDetail = useCallback(async (cid: number) => {
    if (!cid) return;
    try {
      const res = await apiFetch<NonNullable<typeof detail>>(`/congresses/${cid}/detail`);
      setDetail(res);
      const att = await apiFetch<{ stats: NonNullable<typeof liveHallStats> }>(`/qr-attendance/congress/${cid}?session=${encodeURIComponent('Phiên chính')}`);
      setLiveHallStats(att.stats);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải chi tiết Đại hội', 'error');
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (selectedId) loadDetail(selectedId);
  }, [selectedId, loadDetail]);

  const addDelegate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) return;
    try {
      await apiFetch(`/congresses/${selectedId}/delegates`, {
        method: 'POST',
        body: JSON.stringify({ delegateCode: dCode, fullName: dName, unitName: dUnit, category: dCat }),
      });
      notify('Đã thêm đại biểu và cấp mã QR.');
      setDCode('');
      setDName('');
      setDUnit('');
      loadDetail(selectedId);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi thêm đại biểu', 'error');
    }
  };

  const handleImportDelegatesExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedId) return;
    try {
      const rows = await readExcelRows(file);
      const items = rows.map((r) => ({
        delegateCode: String(r['Mã ĐB'] || r['delegateCode'] || ''),
        fullName: String(r['Họ tên'] || r['fullName'] || ''),
        unitName: String(r['Chi đội'] || r['Đơn vị'] || r['unitName'] || ''),
        category: String(r['Thành phần'] || 'Đại biểu chính thức'),
        position: String(r['Chức vụ'] || 'Đại biểu'),
      }));
      const res = await apiFetch<{ added: number }>(`/congresses/${selectedId}/delegates/batch`, {
        method: 'POST',
        body: JSON.stringify({ items }),
      });
      notify(`Đã nhập ${res.added} đại biểu từ Excel.`);
      loadDetail(selectedId);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi đọc file Excel đại biểu', 'error');
    }
    e.target.value = '';
  };

  if (projectorMode && detail && liveHallStats) {
    return (
      <div className="fixed inset-0 z-50 overflow-y-auto bg-red-950 text-white p-8 space-y-8">
        <div className="flex items-center justify-between border-b border-red-800 pb-4">
          <div>
            <div className="text-xs font-bold uppercase tracking-wider text-amber-300">
              {detail.congress.term} · Trình chiếu Hội trường Đại hội
            </div>
            <h1 className="text-3xl font-extrabold mt-1">{detail.congress.title}</h1>
          </div>
          <button type="button" onClick={() => setProjectorMode(false)} className="rounded-lg border border-red-700 px-4 py-2 text-xs font-semibold">
            Đóng trình chiếu
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="rounded-xl bg-red-900/70 p-5">
            <div className="text-xs text-red-200">Tổng đại biểu triệu tập</div>
            <div className="mt-1 text-4xl font-extrabold tabular-nums">{liveHallStats.total}</div>
          </div>
          <div className="rounded-xl bg-emerald-900/70 p-5">
            <div className="text-xs text-emerald-200">Đã có mặt (QR)</div>
            <div className="mt-1 text-4xl font-extrabold tabular-nums">{liveHallStats.present}</div>
          </div>
          <div className="rounded-xl bg-amber-900/70 p-5">
            <div className="text-xs text-amber-200">Đi trễ</div>
            <div className="mt-1 text-4xl font-extrabold tabular-nums">{liveHallStats.late}</div>
          </div>
          <div className="rounded-xl bg-slate-900/80 p-5">
            <div className="text-xs text-slate-300">Chưa có mặt</div>
            <div className="mt-1 text-4xl font-extrabold tabular-nums">{liveHallStats.absent}</div>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl bg-red-900/40 p-5 space-y-3">
            <h2 className="text-lg font-bold text-amber-300">Tỷ lệ có mặt theo Chi đội</h2>
            <div className="grid grid-cols-2 gap-2 text-sm">
              {Object.entries(liveHallStats.byUnit).map(([unit, v]) => (
                <div key={unit} className="flex justify-between rounded bg-red-950/60 px-3 py-2">
                  <span>{unit}</span>
                  <span className="font-mono font-bold">{v.present}/{v.total}</span>
                </div>
              ))}
            </div>
          </div>
          <div className="rounded-xl bg-red-900/40 p-5 space-y-3">
            <h2 className="text-lg font-bold text-amber-300">Lời chúc gửi Đại hội</h2>
            <div className="space-y-2 max-h-72 overflow-y-auto">
              {detail.wishes
                .filter((w) => w.status === 'Đã duyệt')
                .map((w) => (
                  <div key={w.id} className="rounded-lg bg-red-950/70 p-3 text-sm">
                    <div className="text-amber-300 font-bold text-xs">{w.sender_name} · {w.sender_unit}</div>
                    <div className="mt-1">{w.message}</div>
                  </div>
                ))}
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Tổ chức Đại hội Liên đội</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Quản lý Đại biểu, thẻ QR Đại biểu (vô hiệu hóa ngay khi xóa/tạo lại), điểm danh hội trường & duyệt lời chúc
          </p>
        </div>
        <select
          aria-label="Chọn kỳ Đại hội"
          value={selectedId}
          onChange={(e) => setSelectedId(Number(e.target.value))}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-semibold"
        >
          {congresses.map((c) => <option key={c.id} value={c.id}>{c.title} ({c.term})</option>)}
        </select>
      </div>

      {detail && (
        <>
          <div className="flex flex-wrap gap-1 border-b border-slate-200 dark:border-slate-800">
            {[
              { key: 'delegates', label: `Đại biểu (${detail.delegates.length})` },
              { key: 'attendance', label: 'Điểm danh QR Hội trường' },
              { key: 'wishes', label: `Lời chúc Đại hội (${detail.wishes.length})` },
              { key: 'docs', label: 'Văn kiện & Bầu cử BCH' },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key as typeof tab)}
                className={`px-4 py-2 text-sm font-semibold border-b-2 ${tab === t.key ? 'border-red-700 text-red-700' : 'border-transparent text-slate-500'}`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'delegates' && (
            <div className="space-y-4">
              {canDo(user, 'congress', 'edit') && (
                <div className="flex flex-wrap items-end justify-between gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                  <form className="flex-1 flex flex-wrap gap-2 items-end" onSubmit={addDelegate}>
                    <input type="text" value={dCode} onChange={(e) => setDCode(e.target.value)} placeholder="Mã ĐB (tự sinh)" className="w-32 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
                    <input type="text" required value={dName} onChange={(e) => setDName(e.target.value)} placeholder="Họ tên đại biểu *" className="flex-1 min-w-[160px] rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
                    <input type="text" value={dUnit} onChange={(e) => setDUnit(e.target.value)} placeholder="Chi đội (VD: Chi đội 8A1)" className="w-40 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
                    <select value={dCat} onChange={(e) => setDCat(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
                      <option>Đại biểu chính thức</option>
                      <option>Đại biểu đương nhiên</option>
                      <option>Khách mời</option>
                    </select>
                    <button type="submit" className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white">Thêm đại biểu</button>
                  </form>

                  <div className="flex gap-2">
                    {selectedIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          apiFetch(`/congresses/${selectedId}/delegates/bulk-delete`, {
                            method: 'POST',
                            body: JSON.stringify({ ids: selectedIds }),
                          }).then(() => {
                            notify(`Đã xóa ${selectedIds.length} đại biểu và vô hiệu hóa QR.`);
                            setSelectedIds([]);
                            loadDetail(selectedId);
                          })
                        }
                        className="rounded-lg bg-red-700 px-3 py-2 text-xs font-semibold text-white"
                      >
                        Xóa đã chọn ({selectedIds.length})
                      </button>
                    )}
                    <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold cursor-pointer">
                      <FileSpreadsheet className="w-4 h-4 text-emerald-700" /> Nhập Excel
                      <input type="file" accept=".xlsx,.xls,.csv" onChange={handleImportDelegatesExcel} className="hidden" />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        exportToExcel(
                          detail.delegates.map((d) => ({
                            'Mã ĐB': d.delegate_code,
                            'Họ tên': d.full_name,
                            'Chi đội': d.unit_name,
                            'Thành phần': d.category,
                            'Mã QR': d.qr_token,
                          })),
                          'DaiBieuDaiHoi',
                          'danh_sach_dai_bieu_dai_hoi.xlsx',
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 dark:border-slate-700 px-3 py-2 text-xs font-semibold"
                    >
                      <Download className="w-4 h-4" /> Xuất Excel
                    </button>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <table className="w-full text-sm text-left">
                  <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold">
                    <tr>
                      <th className="px-3 py-3 w-8">
                        <input
                          type="checkbox"
                          checked={selectedIds.length > 0 && selectedIds.length === detail.delegates.length}
                          onChange={(e) => setSelectedIds(e.target.checked ? detail.delegates.map((d) => d.id) : [])}
                        />
                      </th>
                      <th className="px-4 py-3">Mã ĐB</th>
                      <th className="px-4 py-3">Họ tên</th>
                      <th className="px-4 py-3">Đơn vị / Thành phần</th>
                      <th className="px-4 py-3">Mã QR</th>
                      <th className="px-4 py-3 text-right">Thao tác</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {detail.delegates.map((d) => (
                      <tr key={d.id}>
                        <td className="px-3 py-2.5">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(d.id)}
                            onChange={(e) =>
                              setSelectedIds((prev) =>
                                e.target.checked ? [...prev, d.id] : prev.filter((id) => id !== d.id),
                              )
                            }
                          />
                        </td>
                        <td className="px-4 py-2.5 font-mono font-bold text-xs">{d.delegate_code}</td>
                        <td className="px-4 py-2.5 font-semibold">{d.full_name}</td>
                        <td className="px-4 py-2.5 text-xs">{d.unit_name} · {d.category}</td>
                        <td className="px-4 py-2.5 font-mono text-xs text-slate-500">{d.qr_token}</td>
                        <td className="px-4 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                          <button type="button" onClick={() => setBadgeDel(d)} className="rounded border border-slate-300 dark:border-slate-700 px-2.5 py-1 text-xs">
                            Thẻ QR
                          </button>
                          {canDo(user, 'congress', 'edit') && (
                            <>
                              <button
                                type="button"
                                onClick={() =>
                                  apiFetch(`/congresses/${selectedId}/delegates/${d.id}/regenerate-qr`, { method: 'POST' }).then(() => {
                                    notify('Đã cấp lại mã QR mới (mã cũ đã vô hiệu).');
                                    loadDetail(selectedId);
                                  })
                                }
                                className="rounded border border-amber-300 px-2 py-1 text-xs text-amber-800"
                              >
                                Đổi QR
                              </button>
                              <button type="button" onClick={() => setDeleteDel(d)} className="rounded border border-red-200 px-2 py-1 text-xs text-red-700">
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
            </div>
          )}

          {tab === 'attendance' && (
            <QrAttendancePanel
              entityType="congress"
              entityId={selectedId}
              sessions={['Phiên chính', 'Phiên trù bị']}
              title={`Điểm danh Đại biểu: ${detail.congress.title}`}
              onFullscreenProjector={() => {
                loadDetail(selectedId);
                setProjectorMode(true);
              }}
            />
          )}

          {tab === 'wishes' && (
            <div className="space-y-3">
              {detail.wishes.map((w) => (
                <div key={w.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold text-red-700 dark:text-red-400">
                      {w.sender_name} {w.sender_unit ? `· ${w.sender_unit}` : ''} · <span>{w.status}</span>
                    </div>
                    <p className="mt-1 text-sm">{w.message}</p>
                  </div>
                  {canDo(user, 'congress', 'approve') && (
                    <div className="flex gap-2">
                      {w.status !== 'Đã duyệt' && (
                        <button
                          type="button"
                          onClick={() => apiFetch(`/congresses/${selectedId}/wishes/${w.id}`, { method: 'PUT', body: JSON.stringify({ status: 'Đã duyệt' }) }).then(() => loadDetail(selectedId))}
                          className="rounded bg-emerald-600 px-3 py-1 text-xs font-semibold text-white"
                        >
                          Duyệt hiển thị
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => apiFetch(`/congresses/${selectedId}/wishes/${w.id}`, { method: 'DELETE' }).then(() => loadDetail(selectedId))}
                        className="rounded border border-red-200 px-3 py-1 text-xs text-red-700"
                      >
                        Xóa
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}

          {tab === 'docs' && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <h2 className="text-base font-bold">Văn kiện, Chương trình & Kết quả bầu cử BCH</h2>
              <p className="text-sm whitespace-pre-line">{detail.congress.program_text}</p>
              <div className="text-sm"><strong>Báo cáo tổng kết:</strong> {detail.congress.summary_report || 'Đang cập nhật'}</div>
              <div className="text-sm"><strong>Nghị quyết Đại hội:</strong> {detail.congress.resolution_text || 'Đang cập nhật'}</div>
            </div>
          )}
        </>
      )}

      {/* Delegate Badge Modal */}
      <Modal open={Boolean(badgeDel)} title={`Thẻ Đại biểu: ${badgeDel?.delegate_code}`} onClose={() => setBadgeDel(null)}>
        {badgeDel && detail && (
          <div className="space-y-4">
            <div className="print-card rounded-xl border-2 border-red-700 bg-white p-5 text-slate-900 flex items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="text-xs font-bold uppercase text-red-700">{detail.congress.title}</div>
                <div className="text-lg font-extrabold">{badgeDel.full_name}</div>
                <div className="text-xs">{badgeDel.unit_name} · {badgeDel.category}</div>
                <div className="text-xs font-mono font-bold">Mã ĐB: {badgeDel.delegate_code}</div>
              </div>
              <QrCodeImage value={badgeDel.qr_token} size={110} showDownload downloadName={`DaiBieu_${badgeDel.delegate_code}`} />
            </div>
            <button type="button" onClick={() => window.print()} className="no-print w-full rounded-lg border border-slate-300 py-2 text-xs font-semibold">
              In thẻ Đại biểu A4
            </button>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteDel)}
        title="Xóa Đại biểu & Vô hiệu hóa QR"
        message={`Xóa đại biểu ${deleteDel?.full_name} (${deleteDel?.delegate_code})? Mã QR của đại biểu sẽ không còn điểm danh được nữa.`}
        onConfirm={() => {
          if (!deleteDel) return;
          apiFetch(`/congresses/${selectedId}/delegates/${deleteDel.id}`, { method: 'DELETE' }).then(() => {
            notify('Đã xóa đại biểu và cập nhật lại số liệu điểm danh.');
            setDeleteDel(null);
            loadDetail(selectedId);
          });
        }}
        onCancel={() => setDeleteDel(null)}
      />
    </div>
  );
};
