import React, { useCallback, useEffect, useState } from 'react';
import {
  Bell,
  BookOpen,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Download,
  FileText,
  FolderOpen,
  MessageSquare,
  Plus,
  Printer,
  RotateCcw,
  Save,
  Settings,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import type { AuthUser } from '../../types';
import { apiFetch, exportToExcel } from '../../utils/api';
import { triggerSampleDocumentDownload } from '../../utils/defaultPortalData';
import { ConfirmDialog, MiniBarChart, Modal, QrAttendancePanel, QrCodeImage, useToast } from '../SharedUI';
import { canDo } from './rbac';

// ======================== EVENTS, CLUBS & DUTY TASKS ========================
export const EventsClubsTasksView: React.FC<{
  user: AuthUser;
  initialTab?: 'events' | 'clubs' | 'duty_tasks';
}> = ({ user, initialTab = 'events' }) => {
  const { notify } = useToast();
  const [tab, setTab] = useState(initialTab);
  const [events, setEvents] = useState<Array<{ id: number; title: string; event_type: string; start_at: string; location: string; status: string }>>([]);
  const [participants, setParticipants] = useState<Array<{ id: number; event_id: number; full_name: string; unit_name: string; status: string }>>([]);
  const [activeEventId, setActiveEventId] = useState<number>(0);

  const [clubs, setClubs] = useState<Array<{ id: number; name: string; description: string; schedule_text: string; lead_name: string }>>([]);
  const [activeClubId, setActiveClubId] = useState<number>(0);

  const [duties, setDuties] = useState<Array<{ id: number; duty_date: string; duty_type: string; area: string; target_teams: string; assigned_to: string }>>([]);
  const [tasks, setTasks] = useState<Array<{ id: number; title: string; description: string; assigned_role_code: string; due_date: string; status: string; evidence_note: string }>>([]);

  // Quick forms
  const [evTitle, setEvTitle] = useState('');
  const [evDate, setEvDate] = useState(new Date().toISOString().slice(0, 10));
  const [evLoc, setEvLoc] = useState('Sân trường THCS Hậu Giang');

  const [clubName, setClubName] = useState('');
  const [clubSched, setClubSched] = useState('');

  const [taskTitle, setTaskTitle] = useState('');
  const [taskDue, setTaskDue] = useState(new Date().toISOString().slice(0, 10));

  const load = useCallback(async () => {
    try {
      if (canDo(user, 'events', 'view')) {
        const res = await apiFetch<{ events: typeof events; participants: typeof participants }>('/events');
        setEvents(res.events);
        setParticipants(res.participants);
        if (!activeEventId && res.events[0]) setActiveEventId(res.events[0].id);
      }
      if (canDo(user, 'clubs', 'view')) {
        const res = await apiFetch<{ clubs: typeof clubs }>('/clubs');
        setClubs(res.clubs);
        if (!activeClubId && res.clubs[0]) setActiveClubId(res.clubs[0].id);
      }
      if (canDo(user, 'duty_tasks', 'view')) {
        const res = await apiFetch<{ duties: typeof duties; tasks: typeof tasks }>('/duty-tasks');
        setDuties(res.duties);
        setTasks(res.tasks);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải hoạt động Đội', 'error');
    }
  }, [notify, user, activeEventId, activeClubId]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Sự kiện, Câu lạc bộ & Lịch trực</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Điều phối sự kiện trường, điểm danh QR Câu lạc bộ và giao nhiệm vụ trực tuần cho BCH Liên đội
        </p>
      </div>

      <div className="flex gap-1 border-b border-slate-200 dark:border-slate-800">
        {canDo(user, 'events', 'view') && (
          <button type="button" onClick={() => setTab('events')} className={`px-4 py-2 text-sm font-semibold border-b-2 ${tab === 'events' ? 'border-red-700 text-red-700' : 'border-transparent text-slate-500'}`}>
            Sự kiện ({events.length})
          </button>
        )}
        {canDo(user, 'clubs', 'view') && (
          <button type="button" onClick={() => setTab('clubs')} className={`px-4 py-2 text-sm font-semibold border-b-2 ${tab === 'clubs' ? 'border-red-700 text-red-700' : 'border-transparent text-slate-500'}`}>
            Câu lạc bộ ({clubs.length})
          </button>
        )}
        {canDo(user, 'duty_tasks', 'view') && (
          <button type="button" onClick={() => setTab('duty_tasks')} className={`px-4 py-2 text-sm font-semibold border-b-2 ${tab === 'duty_tasks' ? 'border-red-700 text-red-700' : 'border-transparent text-slate-500'}`}>
            Lịch trực & Nhiệm vụ ({tasks.length})
          </button>
        )}
      </div>

      {tab === 'events' && (
        <div className="space-y-5">
          {canDo(user, 'events', 'create') && (
            <form
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-4 gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                apiFetch('/events', { method: 'POST', body: JSON.stringify({ title: evTitle, startAt: `${evDate}T07:30`, location: evLoc }) }).then(() => {
                  notify('Đã thêm sự kiện.');
                  setEvTitle('');
                  load();
                });
              }}
            >
              <input type="text" required value={evTitle} onChange={(e) => setEvTitle(e.target.value)} placeholder="Tên sự kiện *" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              <input type="date" value={evDate} onChange={(e) => setEvDate(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              <input type="text" value={evLoc} onChange={(e) => setEvLoc(e.target.value)} placeholder="Địa điểm" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              <button type="submit" className="rounded-lg bg-red-700 text-white text-xs font-semibold py-2">Tạo sự kiện</button>
            </form>
          )}

          {events.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center gap-3">
                <select value={activeEventId} onChange={(e) => setActiveEventId(Number(e.target.value))} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-semibold">
                  {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
                </select>
              </div>
              {activeEventId > 0 && (
                <QrAttendancePanel entityType="event" entityId={activeEventId} title="Điểm danh QR Sự kiện" />
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'clubs' && (
        <div className="space-y-5">
          {canDo(user, 'clubs', 'create') && (
            <form
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-3 gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                apiFetch('/clubs', { method: 'POST', body: JSON.stringify({ name: clubName, scheduleText: clubSched }) }).then(() => {
                  notify('Đã tạo câu lạc bộ.');
                  setClubName('');
                  load();
                });
              }}
            >
              <input type="text" required value={clubName} onChange={(e) => setClubName(e.target.value)} placeholder="Tên CLB *" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              <input type="text" value={clubSched} onChange={(e) => setClubSched(e.target.value)} placeholder="Lịch sinh hoạt" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              <button type="submit" className="rounded-lg bg-red-700 text-white text-xs font-semibold py-2">Thêm CLB</button>
            </form>
          )}
          {clubs.length > 0 && (
            <div className="space-y-4">
              <select value={activeClubId} onChange={(e) => setActiveClubId(Number(e.target.value))} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-sm font-semibold">
                {clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              {activeClubId > 0 && (
                <QrAttendancePanel entityType="club" entityId={activeClubId} sessions={['Buổi sinh hoạt tuần']} title="Điểm danh Câu lạc bộ" />
              )}
            </div>
          )}
        </div>
      )}

      {tab === 'duty_tasks' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="text-base font-bold">Lịch trực Sao đỏ & Cờ đỏ</h2>
            {duties.map((d) => (
              <div key={d.id} className="rounded-lg border border-slate-100 dark:border-slate-800 p-3 text-xs">
                <div className="font-bold">{d.duty_date} · {d.duty_type}</div>
                <div className="text-slate-600 dark:text-slate-300">{d.area} · Phụ trách: {d.assigned_to} ({d.target_teams})</div>
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h2 className="text-base font-bold">Nhiệm vụ được giao</h2>
            {canDo(user, 'duty_tasks', 'create') && (
              <form
                className="flex gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  apiFetch('/tasks', { method: 'POST', body: JSON.stringify({ title: taskTitle, dueDate: taskDue }) }).then(() => {
                    notify('Đã giao nhiệm vụ mới.');
                    setTaskTitle('');
                    load();
                  });
                }}
              >
                <input type="text" required value={taskTitle} onChange={(e) => setTaskTitle(e.target.value)} placeholder="Tên nhiệm vụ..." className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs" />
                <input type="date" value={taskDue} onChange={(e) => setTaskDue(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-2 py-1.5 text-xs" />
                <button type="submit" className="rounded-lg bg-red-700 px-3 py-1.5 text-xs font-semibold text-white">Giao việc</button>
              </form>
            )}
            {tasks.map((t) => (
              <div key={t.id} className="rounded-lg border border-slate-100 dark:border-slate-800 p-3 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold">{t.title}</div>
                  <div className="text-slate-500">Hạn: {t.due_date} · Trạng thái: <strong>{t.status}</strong></div>
                </div>
                {t.status !== 'Hoàn thành' && canDo(user, 'duty_tasks', 'edit') && (
                  <button
                    type="button"
                    onClick={() => apiFetch(`/tasks/${t.id}`, { method: 'PUT', body: JSON.stringify({ status: 'Hoàn thành' }) }).then(() => { notify('Đã cập nhật hoàn thành nhiệm vụ'); load(); })}
                    className="rounded bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white"
                  >
                    Hoàn thành
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ======================== FORMS & ONLINE TESTS VIEW ========================
export const FormsTestsView: React.FC<{
  user: AuthUser;
  initialTab?: 'forms' | 'tests';
}> = ({ user, initialTab = 'forms' }) => {
  const { notify } = useToast();
  const [tab, setTab] = useState(initialTab);
  const [forms, setForms] = useState<Array<{ id: number; title: string; form_type: string; share_code: string; description: string }>>([]);
  const [responses, setResponses] = useState<Array<{ id: number; form_id: number; respondent_name: string; respondent_unit: string; approval_status: string; answers: Record<string, unknown> }>>([]);
  const [tests, setTests] = useState<Array<{ id: number; title: string; topic: string; test_code: string; duration_minutes: number }>>([]);
  const [attempts, setAttempts] = useState<Array<{ id: number; test_id: number; student_name: string; student_code: string; unit_name: string; auto_score: number; manual_score: number; total_score: number; max_score: number; status: string }>>([]);

  // Quick form builder
  const [fTitle, setFTitle] = useState('');
  const [fType, setFType] = useState('Khảo sát');
  const [fQ1, setFQ1] = useState('Ý kiến đóng góp của bạn');

  // Quick test builder
  const [tTitle, setTTitle] = useState('');
  const [tPrompt, setTPrompt] = useState('Đội TNTP Hồ Chí Minh thành lập ngày nào?');
  const [tOptA, setTOptA] = useState('15/5/1941');
  const [tOptB, setTOptB] = useState('26/3/1931');
  const [gradeAttempt, setGradeAttempt] = useState<{ id: number; student_name: string } | null>(null);
  const [gradeVal, setGradeVal] = useState('5');

  const load = useCallback(async () => {
    try {
      if (canDo(user, 'forms', 'view')) {
        const res = await apiFetch<{ forms: typeof forms; responses: typeof responses }>('/forms');
        setForms(res.forms);
        setResponses(res.responses);
      }
      if (canDo(user, 'tests', 'view')) {
        const res = await apiFetch<{ tests: typeof tests; attempts: typeof attempts }>('/tests');
        setTests(res.tests);
        setAttempts(res.attempts);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải biểu mẫu & kiểm tra', 'error');
    }
  }, [notify, user]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Biểu mẫu khảo sát & Kiểm tra trực tuyến</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Thiết kế biểu mẫu thu thập đăng ký, tạo đề thi tìm hiểu kiến thức Đội chấm tự động và đồng bộ chuyên hiệu
        </p>
      </div>

      <div className="flex gap-1 border-b border-slate-200 dark:border-slate-800">
        {canDo(user, 'forms', 'view') && (
          <button type="button" onClick={() => setTab('forms')} className={`px-4 py-2 text-sm font-semibold border-b-2 ${tab === 'forms' ? 'border-red-700 text-red-700' : 'border-transparent text-slate-500'}`}>
            Biểu mẫu & Phản hồi ({responses.length})
          </button>
        )}
        {canDo(user, 'tests', 'view') && (
          <button type="button" onClick={() => setTab('tests')} className={`px-4 py-2 text-sm font-semibold border-b-2 ${tab === 'tests' ? 'border-red-700 text-red-700' : 'border-transparent text-slate-500'}`}>
            Bài kiểm tra & Bài làm ({attempts.length})
          </button>
        )}
      </div>

      {tab === 'forms' && (
        <div className="space-y-5">
          {canDo(user, 'forms', 'create') && (
            <form
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-4 gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                apiFetch('/forms', {
                  method: 'POST',
                  body: JSON.stringify({
                    title: fTitle,
                    formType: fType,
                    fields: [{ id: 'q1', label: fQ1, type: 'long_text', required: true }],
                  }),
                }).then(() => {
                  notify('Đã tạo biểu mẫu mới.');
                  setFTitle('');
                  load();
                });
              }}
            >
              <input type="text" required value={fTitle} onChange={(e) => setFTitle(e.target.value)} placeholder="Tiêu đề biểu mẫu *" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              <select value={fType} onChange={(e) => setFType(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
                <option>Khảo sát</option>
                <option>Đăng ký tham gia</option>
                <option>Thu thập minh chứng</option>
              </select>
              <input type="text" value={fQ1} onChange={(e) => setFQ1(e.target.value)} placeholder="Câu hỏi chính" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              <button type="submit" className="rounded-lg bg-red-700 text-white text-xs font-semibold py-2">Tạo biểu mẫu</button>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {forms.map((f) => (
              <div key={f.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-3">
                <div>
                  <div className="font-bold">{f.title}</div>
                  <div className="text-xs text-slate-500">{f.form_type} · Mã chia sẻ: <span className="font-mono font-bold">{f.share_code}</span></div>
                </div>
                <QrCodeImage value={`${window.location.origin}/?form=${f.share_code}`} size={72} />
              </div>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold">Phản hồi đã nhận ({responses.length})</h3>
              <button type="button" onClick={() => exportToExcel(responses.map((r) => ({ 'Người gửi': r.respondent_name, 'Chi đội': r.respondent_unit, 'Trạng thái': r.approval_status, 'Trả lời': JSON.stringify(r.answers) })), 'PhanHoiBieuMau', 'phan_hoi_bieu_mau.xlsx')} className="text-xs font-semibold text-red-700 hover:underline">
                Xuất Excel
              </button>
            </div>
            {responses.map((r) => (
              <div key={r.id} className="rounded-lg border border-slate-100 dark:border-slate-800 p-3 flex items-center justify-between gap-2 text-xs">
                <div>
                  <strong>{r.respondent_name}</strong> ({r.respondent_unit}) · {r.approval_status}
                  <div className="text-slate-500 mt-0.5">{JSON.stringify(r.answers)}</div>
                </div>
                {r.approval_status !== 'Đã duyệt' && canDo(user, 'forms', 'approve') && (
                  <button
                    type="button"
                    onClick={() => apiFetch(`/form-responses/${r.id}`, { method: 'PUT', body: JSON.stringify({ approvalStatus: 'Đã duyệt' }) }).then(() => load())}
                    className="rounded bg-emerald-600 px-2.5 py-1 text-white font-semibold"
                  >
                    Duyệt
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'tests' && (
        <div className="space-y-5">
          {canDo(user, 'tests', 'create') && (
            <form
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-4 gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                apiFetch('/tests', {
                  method: 'POST',
                  body: JSON.stringify({
                    title: tTitle,
                    questions: [{ id: 'q1', type: 'mcq', prompt: tPrompt, options: [tOptA, tOptB], answer: tOptA, points: 10 }],
                  }),
                }).then(() => {
                  notify('Đã tạo đề kiểm tra trực tuyến.');
                  setTTitle('');
                  load();
                });
              }}
            >
              <input type="text" required value={tTitle} onChange={(e) => setTTitle(e.target.value)} placeholder="Tên bài kiểm tra *" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              <input type="text" value={tPrompt} onChange={(e) => setTPrompt(e.target.value)} placeholder="Câu hỏi trắc nghiệm" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              <input type="text" value={tOptA} onChange={(e) => setTOptA(e.target.value)} placeholder="Đáp án đúng" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              <button type="submit" className="rounded-lg bg-red-700 text-white text-xs font-semibold py-2">Tạo đề thi</button>
            </form>
          )}

          <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            <table className="w-full text-sm text-left">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs">
                <tr>
                  <th className="px-4 py-2.5">Học sinh</th>
                  <th className="px-4 py-2.5">Chi đội</th>
                  <th className="px-4 py-2.5 text-right">Điểm tự động / Tổng</th>
                  <th className="px-4 py-2.5">Trạng thái</th>
                  <th className="px-4 py-2.5 text-right">Chấm tự luận</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {attempts.map((a) => (
                  <tr key={a.id}>
                    <td className="px-4 py-2.5 font-semibold">{a.student_name} {a.student_code && `(${a.student_code})`}</td>
                    <td className="px-4 py-2.5 text-xs">{a.unit_name}</td>
                    <td className="px-4 py-2.5 text-right font-mono">{a.total_score}/{a.max_score}</td>
                    <td className="px-4 py-2.5 text-xs">{a.status}</td>
                    <td className="px-4 py-2.5 text-right">
                      {a.status === 'Chờ chấm tự luận' && canDo(user, 'tests', 'score') && (
                        <button
                          type="button"
                          onClick={() => {
                            setGradeAttempt({ id: a.id, student_name: a.student_name });
                            setGradeVal('5');
                          }}
                          className="rounded bg-red-700 px-2.5 py-1 text-xs font-semibold text-white"
                        >
                          Chấm điểm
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

      <Modal open={Boolean(gradeAttempt)} title={`Chấm điểm tự luận: ${gradeAttempt?.student_name || ''}`} onClose={() => setGradeAttempt(null)}>
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (!gradeAttempt) return;
            apiFetch(`/test-attempts/${gradeAttempt.id}/grade`, {
              method: 'PUT',
              body: JSON.stringify({ manualScore: Number(gradeVal) }),
            }).then(() => {
              notify('Đã cập nhật điểm tự luận.');
              setGradeAttempt(null);
              load();
            });
          }}
        >
          <input
            type="number"
            step="0.5"
            required
            value={gradeVal}
            onChange={(e) => setGradeVal(e.target.value)}
            placeholder="Điểm phần tự luận"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
          />
          <button type="submit" className="w-full rounded-lg bg-red-700 py-2.5 text-sm font-semibold text-white">
            Lưu điểm bài thi
          </button>
        </form>
      </Modal>
    </div>
  );
};

// ======================== CMS, PUBLISHING, DOCUMENTS & NOTIFICATIONS ========================
export const CmsAndPublishingView: React.FC<{
  user: AuthUser;
  initialTab?: 'cms_publish' | 'documents' | 'notifications';
}> = ({ user, initialTab = 'cms_publish' }) => {
  const { notify } = useToast();
  const [tab, setTab] = useState(initialTab);
  const [posts, setPosts] = useState<Array<{ id: number; post_type: string; category: string; title: string; summary: string; status: string; is_pinned: number; views: number }>>([]);
  const [docs, setDocs] = useState<Array<{ id: number; folder: string; title: string; doc_type: string; visibility: string; file_url: string }>>([]);
  const [notifs, setNotifs] = useState<Array<{ id: number; title: string; body: string; target_scope: string; isRead: boolean; created_at: string }>>([]);

  // Post form
  const [pType, setPType] = useState('Tin tức');
  const [pTitle, setPTitle] = useState('');
  const [pSum, setPSum] = useState('');
  const [pContent, setPContent] = useState('');
  const [pStatus, setPStatus] = useState('Đã công bố');

  // Doc form
  const [dTitle, setDTitle] = useState('');
  const [dFolder, setDFolder] = useState('Văn bản Liên đội');
  const [dUrl, setDUrl] = useState('/api/documents/sample/ke-hoach-doi');

  // Notif form
  const [nTitle, setNTitle] = useState('');
  const [nBody, setNBody] = useState('');

  const load = useCallback(async () => {
    try {
      if (canDo(user, 'cms_publish', 'view')) {
        const res = await apiFetch<{ posts: typeof posts }>('/posts');
        setPosts(res.posts);
      }
      if (canDo(user, 'documents', 'view')) {
        const res = await apiFetch<{ documents: typeof docs }>('/documents');
        setDocs(res.documents);
      }
      const nRes = await apiFetch<{ notifications: typeof notifs }>('/notifications');
      setNotifs(nRes.notifications);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải nội dung xuất bản', 'error');
    }
  }, [notify, user]);

  useEffect(() => {
    load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white">Nội dung, Kho tài liệu & Thông báo</h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Trung tâm xuất bản tin tức/thông báo theo quy trình duyệt bài, quản lý văn bản và gửi thông báo nội bộ
        </p>
      </div>

      <div className="flex gap-1 border-b border-slate-200 dark:border-slate-800">
        {canDo(user, 'cms_publish', 'view') && (
          <button type="button" onClick={() => setTab('cms_publish')} className={`px-4 py-2 text-sm font-semibold border-b-2 ${tab === 'cms_publish' ? 'border-red-700 text-red-700' : 'border-transparent text-slate-500'}`}>
            Tin tức & Xuất bản ({posts.length})
          </button>
        )}
        {canDo(user, 'documents', 'view') && (
          <button type="button" onClick={() => setTab('documents')} className={`px-4 py-2 text-sm font-semibold border-b-2 ${tab === 'documents' ? 'border-red-700 text-red-700' : 'border-transparent text-slate-500'}`}>
            Kho tài liệu ({docs.length})
          </button>
        )}
        <button type="button" onClick={() => setTab('notifications')} className={`px-4 py-2 text-sm font-semibold border-b-2 ${tab === 'notifications' ? 'border-red-700 text-red-700' : 'border-transparent text-slate-500'}`}>
          Thông báo nội bộ ({notifs.length})
        </button>
      </div>

      {tab === 'cms_publish' && (
        <div className="space-y-5">
          {canDo(user, 'cms_publish', 'create') && (
            <form
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                apiFetch('/posts', {
                  method: 'POST',
                  body: JSON.stringify({ postType: pType, title: pTitle, summary: pSum, content: pContent, status: pStatus }),
                }).then(() => {
                  notify('Đã lưu bài viết.');
                  setPTitle('');
                  setPSum('');
                  setPContent('');
                  load();
                });
              }}
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select value={pType} onChange={(e) => setPType(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
                  <option>Tin tức</option>
                  <option>Thông báo</option>
                </select>
                <input type="text" required value={pTitle} onChange={(e) => setPTitle(e.target.value)} placeholder="Tiêu đề bài viết *" className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              </div>
              <input type="text" value={pSum} onChange={(e) => setPSum(e.target.value)} placeholder="Tóm tắt ngắn" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              <textarea rows={3} required value={pContent} onChange={(e) => setPContent(e.target.value)} placeholder="Nội dung chi tiết..." className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              <div className="flex items-center justify-between">
                <select value={pStatus} onChange={(e) => setPStatus(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs">
                  <option>Đã công bố</option>
                  <option>Chờ duyệt</option>
                  <option>Bản nháp</option>
                </select>
                <button type="submit" className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white">Lưu & Xuất bản</button>
              </div>
            </form>
          )}

          <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {posts.map((p) => (
              <div key={p.id} className="p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-bold text-sm">{p.title}</div>
                  <div className="text-slate-500">{p.post_type} · {p.category} · Trạng thái: <strong>{p.status}</strong> · {p.views} lượt xem</div>
                </div>
                {canDo(user, 'cms_publish', 'edit') && (
                  <div className="flex gap-2">
                    {p.status !== 'Đã công bố' && (
                      <button type="button" onClick={() => apiFetch(`/posts/${p.id}`, { method: 'PUT', body: JSON.stringify({ status: 'Đã công bố' }) }).then(() => load())} className="text-emerald-700 font-semibold hover:underline">
                        Công bố
                      </button>
                    )}
                    {p.status === 'Đã công bố' && (
                      <button type="button" onClick={() => apiFetch(`/posts/${p.id}`, { method: 'PUT', body: JSON.stringify({ status: 'Đã thu hồi' }) }).then(() => load())} className="text-amber-700 font-semibold hover:underline">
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

      {tab === 'documents' && (
        <div className="space-y-4">
          {canDo(user, 'documents', 'create') && (
            <form
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-4 gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                apiFetch('/documents', { method: 'POST', body: JSON.stringify({ title: dTitle, folder: dFolder, fileUrl: dUrl }) }).then(() => {
                  notify('Đã thêm tài liệu mới.');
                  setDTitle('');
                  load();
                });
              }}
            >
              <input type="text" required value={dTitle} onChange={(e) => setDTitle(e.target.value)} placeholder="Tên tài liệu *" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              <input type="text" value={dFolder} onChange={(e) => setDFolder(e.target.value)} placeholder="Thư mục" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              <input type="text" value={dUrl} onChange={(e) => setDUrl(e.target.value)} placeholder="Đường dẫn tải" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              <button type="submit" className="rounded-lg bg-red-700 text-white text-xs font-semibold py-2">Thêm tài liệu</button>
            </form>
          )}
          <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
            {docs.map((d) => (
              <div key={d.id} className="p-4 flex items-center justify-between text-xs">
                <div>
                  <div className="font-bold text-sm">{d.title}</div>
                  <div className="text-slate-500">{d.folder} · {d.doc_type} · {d.visibility}</div>
                </div>
                <a
                  href={d.file_url}
                  target="_blank"
                  rel="noreferrer"
                  onClick={(e) => {
                    if (triggerSampleDocumentDownload(d.file_url, d.title)) {
                      e.preventDefault();
                    }
                  }}
                  className="text-red-700 font-semibold hover:underline"
                >
                  Tải xuống
                </a>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'notifications' && (
        <div className="space-y-4">
          {canDo(user, 'notifications', 'create') && (
            <form
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2"
              onSubmit={(e) => {
                e.preventDefault();
                apiFetch('/notifications', { method: 'POST', body: JSON.stringify({ title: nTitle, body: nBody, isImportant: true }) }).then(() => {
                  notify('Đã gửi thông báo nội bộ.');
                  setNTitle('');
                  setNBody('');
                  load();
                });
              }}
            >
              <input type="text" required value={nTitle} onChange={(e) => setNTitle(e.target.value)} placeholder="Tiêu đề thông báo nội bộ *" className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
              <div className="flex gap-2">
                <input type="text" required value={nBody} onChange={(e) => setNBody(e.target.value)} placeholder="Nội dung thông báo..." className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
                <button type="submit" className="rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white">Gửi toàn hệ thống</button>
              </div>
            </form>
          )}
          <div className="space-y-2">
            {notifs.map((n) => (
              <div key={n.id} className={`rounded-xl border p-4 text-xs flex items-center justify-between gap-3 ${n.isRead ? 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900' : 'border-red-300 bg-red-50/40 dark:bg-red-950/20'}`}>
                <div>
                  <div className="font-bold text-sm">{n.title}</div>
                  <div className="text-slate-600 dark:text-slate-300 mt-0.5">{n.body}</div>
                </div>
                {!n.isRead && (
                  <button type="button" onClick={() => apiFetch(`/notifications/${n.id}/read`, { method: 'POST' }).then(() => load())} className="rounded border border-slate-300 px-2.5 py-1 font-semibold">
                    Đánh dấu đã đọc
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// ======================== ADMIN TOOLS (PLANS, CERTS, EQUIPMENT, FINANCE, SUGGESTIONS, CONFIG, BACKUP) ========================
export const AdminToolsView: React.FC<{
  user: AuthUser;
  section: 'plans_reports' | 'achievements' | 'equipment' | 'finance' | 'suggestions' | 'reports_stats' | 'system_config' | 'backup_logs';
  onSettingsUpdated?: () => void;
}> = ({ user, section, onSettingsUpdated }) => {
  const { notify } = useToast();
  const [plans, setPlans] = useState<Array<{ id: number; plan_type: string; title: string; target_value: string; progress_pct: number; status: string }>>([]);
  const [certs, setCerts] = useState<Array<{ id: number; cert_type: string; recipient_name: string; recipient_unit: string; achievement_title: string; issued_date: string; verify_code: string; is_revoked: number }>>([]);
  const [equip, setEquip] = useState<Array<{ id: number; name: string; category: string; quantity: number; condition_status: string; borrow_status: string; borrowed_by: string }>>([]);
  const [finance, setFinance] = useState<{ entries: Array<{ id: number; entry_type: string; title: string; amount: number; entry_date: string }>; summary: { totalIn: number; totalOut: number; balance: number } }>({ entries: [], summary: { totalIn: 0, totalOut: 0, balance: 0 } });
  const [suggestions, setSuggestions] = useState<Array<{ id: number; category: string; sender_name: string; content: string; reply_text: string; status: string }>>([]);
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [auditLogs, setAuditLogs] = useState<Array<{ id: number; username: string; action: string; module: string; detail: string; created_at: string }>>([]);
  const [trash, setTrash] = useState<Array<{ id: number; table_name: string; label: string; deleted_by: string; deleted_at: string }>>([]);

  // Create fields
  const [certRecipient, setCertRecipient] = useState('');
  const [certUnit, setCertUnit] = useState('');
  const [certTitle, setCertTitle] = useState('');
  const [printCert, setPrintCert] = useState<(typeof certs)[0] | null>(null);

  const [finType, setFinType] = useState('Thu');
  const [finTitle, setFinTitle] = useState('');
  const [finAmt, setFinAmt] = useState('');

  const [eqName, setEqName] = useState('');
  const [eqQty, setEqQty] = useState('5');

  const [planTitle, setPlanTitle] = useState('');
  const [planTarget, setPlanTarget] = useState('');
  const [replyTarget, setReplyTarget] = useState<{ id: number; sender_name: string } | null>(null);
  const [replyInput, setReplyInput] = useState('');

  const load = useCallback(async () => {
    try {
      if (section === 'plans_reports' || section === 'reports_stats') {
        const res = await apiFetch<{ plans: typeof plans }>('/plans');
        setPlans(res.plans);
      }
      if (section === 'achievements' || section === 'reports_stats') {
        const res = await apiFetch<{ certificates: typeof certs }>('/certificates');
        setCerts(res.certificates);
      }
      if (section === 'equipment') {
        const res = await apiFetch<{ equipment: typeof equip }>('/equipment');
        setEquip(res.equipment);
      }
      if (section === 'finance') {
        const res = await apiFetch<typeof finance>('/finance');
        setFinance(res);
      }
      if (section === 'suggestions') {
        const res = await apiFetch<{ suggestions: typeof suggestions }>('/suggestions');
        setSuggestions(res.suggestions);
      }
      if (section === 'system_config') {
        const res = await apiFetch<{ settings: Record<string, string> }>('/settings');
        setSettings(res.settings);
      }
      if (section === 'backup_logs') {
        const [aRes, tRes] = await Promise.all([
          apiFetch<{ logs: typeof auditLogs }>('/audit-logs'),
          apiFetch<{ items: typeof trash }>('/trash'),
        ]);
        setAuditLogs(aRes.logs);
        setTrash(tRes.items);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi tải dữ liệu chức năng', 'error');
    }
  }, [notify, section]);

  useEffect(() => {
    load();
  }, [load]);

  if (section === 'achievements') {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-extrabold">Khen thưởng & Giấy chứng nhận QR</h1>
        {canDo(user, 'achievements', 'create') && (
          <form
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-4 gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              apiFetch('/certificates', {
                method: 'POST',
                body: JSON.stringify({ recipientName: certRecipient, recipientUnit: certUnit, achievementTitle: certTitle }),
              }).then(() => {
                notify('Đã cấp giấy chứng nhận và sinh mã xác minh QR.');
                setCertRecipient('');
                setCertTitle('');
                load();
              });
            }}
          >
            <input type="text" required value={certRecipient} onChange={(e) => setCertRecipient(e.target.value)} placeholder="Tên người nhận / Tập thể *" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            <input type="text" value={certUnit} onChange={(e) => setCertUnit(e.target.value)} placeholder="Chi đội" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            <input type="text" required value={certTitle} onChange={(e) => setCertTitle(e.target.value)} placeholder="Danh hiệu / Thành tích *" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            <button type="submit" className="rounded-lg bg-red-700 text-white text-xs font-semibold py-2">Cấp giấy chứng nhận</button>
          </form>
        )}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {certs.map((c) => (
            <div key={c.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-3">
              <div>
                <div className="font-bold">{c.recipient_name} · {c.recipient_unit}</div>
                <div className="text-xs text-slate-600 dark:text-slate-300">{c.achievement_title}</div>
                <div className="text-xs font-mono text-slate-500 mt-1">Mã QR: {c.verify_code} {c.is_revoked ? '(Đã thu hồi)' : ''}</div>
              </div>
              <div className="flex flex-col gap-1.5">
                <button type="button" onClick={() => setPrintCert(c)} className="rounded border border-slate-300 px-2.5 py-1 text-xs">In / QR</button>
                {!c.is_revoked && canDo(user, 'achievements', 'edit') && (
                  <button type="button" onClick={() => apiFetch(`/certificates/${c.id}/revoke`, { method: 'POST' }).then(() => load())} className="rounded border border-red-200 px-2.5 py-1 text-xs text-red-700">Thu hồi</button>
                )}
              </div>
            </div>
          ))}
        </div>
        <Modal open={Boolean(printCert)} title="Giấy chứng nhận điện tử" onClose={() => setPrintCert(null)}>
          {printCert && (
            <div className="space-y-4">
              <div className="print-card rounded-xl border-4 border-amber-500 bg-white p-6 text-center text-slate-900 space-y-2">
                <div className="text-xs font-bold uppercase text-red-700">Liên đội Trường THCS Hậu Giang</div>
                <div className="text-xl font-extrabold uppercase text-amber-700">{printCert.cert_type}</div>
                <div className="text-base font-bold">Trao tặng: {printCert.recipient_name} ({printCert.recipient_unit})</div>
                <div className="text-sm">{printCert.achievement_title}</div>
                <div className="pt-2 flex justify-center">
                  <QrCodeImage value={printCert.verify_code} size={96} />
                </div>
                <div className="text-xs font-mono">Mã xác minh: {printCert.verify_code}</div>
              </div>
              <button type="button" onClick={() => window.print()} className="no-print w-full rounded-lg bg-red-700 py-2 text-xs font-semibold text-white">In A4</button>
            </div>
          )}
        </Modal>
      </div>
    );
  }

  if (section === 'plans_reports' || section === 'reports_stats') {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-extrabold">
          {section === 'reports_stats' ? 'Báo cáo & Thống kê tổng hợp' : 'Kế hoạch & Chỉ tiêu công tác Đội'}
        </h1>
        {canDo(user, 'plans_reports', 'create') && (
          <form
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-3 gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              apiFetch('/plans', { method: 'POST', body: JSON.stringify({ title: planTitle, targetValue: planTarget }) }).then(() => {
                notify('Đã thêm kế hoạch.');
                setPlanTitle('');
                load();
              });
            }}
          >
            <input type="text" required value={planTitle} onChange={(e) => setPlanTitle(e.target.value)} placeholder="Tên kế hoạch / chỉ tiêu *" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            <input type="text" value={planTarget} onChange={(e) => setPlanTarget(e.target.value)} placeholder="Chỉ tiêu cần đạt" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            <button type="submit" className="rounded-lg bg-red-700 text-white text-xs font-semibold py-2">Thêm kế hoạch</button>
          </form>
        )}
        <div className="space-y-3">
          {plans.map((p) => (
            <div key={p.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex items-center justify-between gap-4">
              <div>
                <div className="font-bold">{p.title}</div>
                <div className="text-xs text-slate-500">{p.plan_type} · Mục tiêu: {p.target_value} · Tiến độ: <strong>{p.progress_pct}%</strong></div>
              </div>
              {canDo(user, 'plans_reports', 'edit') && (
                <button
                  type="button"
                  onClick={() => apiFetch(`/plans/${p.id}`, { method: 'PUT', body: JSON.stringify({ progressPct: 100, status: 'Hoàn thành' }) }).then(() => load())}
                  className="rounded border border-emerald-300 px-3 py-1 text-xs font-semibold text-emerald-700"
                >
                  Đánh dấu 100%
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'equipment') {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-extrabold">Thiết bị & Cơ sở vật chất Đội</h1>
        {canDo(user, 'equipment', 'create') && (
          <form
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-3 gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              apiFetch('/equipment', { method: 'POST', body: JSON.stringify({ name: eqName, quantity: Number(eqQty) }) }).then(() => {
                notify('Đã thêm thiết bị.');
                setEqName('');
                load();
              });
            }}
          >
            <input type="text" required value={eqName} onChange={(e) => setEqName(e.target.value)} placeholder="Tên thiết bị / trống / cờ *" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            <input type="number" value={eqQty} onChange={(e) => setEqQty(e.target.value)} placeholder="Số lượng" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            <button type="submit" className="rounded-lg bg-red-700 text-white text-xs font-semibold py-2">Thêm thiết bị</button>
          </form>
        )}
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          {equip.map((eq) => (
            <div key={eq.id} className="p-4 flex items-center justify-between text-xs">
              <div>
                <div className="font-bold text-sm">{eq.name} (SL: {eq.quantity})</div>
                <div className="text-slate-500">{eq.category} · Tình trạng: {eq.condition_status} · <strong>{eq.borrow_status}</strong> {eq.borrowed_by && `(${eq.borrowed_by})`}</div>
              </div>
              {canDo(user, 'equipment', 'edit') && (
                <button
                  type="button"
                  onClick={() =>
                    apiFetch(`/equipment/${eq.id}`, {
                      method: 'PUT',
                      body: JSON.stringify({ borrowStatus: eq.borrow_status === 'Sẵn sàng' ? 'Đang mượn' : 'Sẵn sàng', borrowedBy: eq.borrow_status === 'Sẵn sàng' ? 'BCH Liên đội' : '' }),
                    }).then(() => load())
                  }
                  className="rounded border border-slate-300 px-3 py-1 font-semibold"
                >
                  {eq.borrow_status === 'Sẵn sàng' ? 'Cho mượn' : 'Đã trả'}
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'finance') {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-extrabold">Quỹ hoạt động Đội (Ghi chép Thu / Chi nội bộ)</h1>
        <div className="grid grid-cols-3 gap-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500">Tổng Thu</div>
            <div className="text-xl font-bold font-mono tabular-nums text-emerald-700">{finance.summary.totalIn.toLocaleString('vi-VN')} đ</div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500">Tổng Chi</div>
            <div className="text-xl font-bold font-mono tabular-nums text-red-700">{finance.summary.totalOut.toLocaleString('vi-VN')} đ</div>
          </div>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
            <div className="text-xs text-slate-500">Tồn quỹ</div>
            <div className="text-xl font-bold font-mono tabular-nums">{finance.summary.balance.toLocaleString('vi-VN')} đ</div>
          </div>
        </div>
        {canDo(user, 'finance', 'create') && (
          <form
            className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 grid grid-cols-1 sm:grid-cols-4 gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              apiFetch('/finance', { method: 'POST', body: JSON.stringify({ entryType: finType, title: finTitle, amount: Number(finAmt) }) }).then(() => {
                notify('Đã ghi nhận phiếu thu/chi.');
                setFinTitle('');
                setFinAmt('');
                load();
              });
            }}
          >
            <select value={finType} onChange={(e) => setFinType(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm">
              <option>Thu</option>
              <option>Chi</option>
            </select>
            <input type="text" required value={finTitle} onChange={(e) => setFinTitle(e.target.value)} placeholder="Nội dung khoản thu/chi *" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            <input type="number" required value={finAmt} onChange={(e) => setFinAmt(e.target.value)} placeholder="Số tiền (VNĐ)" className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm" />
            <button type="submit" className="rounded-lg bg-red-700 text-white text-xs font-semibold py-2">Ghi sổ quỹ</button>
          </form>
        )}
        <div className="divide-y divide-slate-100 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          {finance.entries.map((e) => (
            <div key={e.id} className="p-3.5 flex items-center justify-between text-xs">
              <div>
                <div className="font-bold">{e.title}</div>
                <div className="text-slate-500">{e.entry_date} · {e.entry_type}</div>
              </div>
              <div className={`font-mono font-bold ${e.entry_type === 'Thu' ? 'text-emerald-700' : 'text-red-700'}`}>
                {e.entry_type === 'Thu' ? '+' : '-'}{e.amount.toLocaleString('vi-VN')} đ
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (section === 'suggestions') {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-extrabold">Hộp thư góp ý & Đề xuất học sinh</h1>
        {suggestions.map((s) => (
          <div key={s.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2 text-sm">
            <div className="text-xs font-bold text-red-700">{s.category} · {s.sender_name} · {s.status}</div>
            <p>{s.content}</p>
            {s.reply_text && <div className="rounded bg-slate-50 dark:bg-slate-800 p-2.5 text-xs">Phản hồi: {s.reply_text}</div>}
            {canDo(user, 'suggestions', 'edit') && (
              <button
                type="button"
                onClick={() => {
                  setReplyTarget({ id: s.id, sender_name: s.sender_name });
                  setReplyInput(s.reply_text || '');
                }}
                className="rounded border border-slate-300 px-3 py-1 text-xs font-semibold"
              >
                Phản hồi & Đánh dấu đã xử lý
              </button>
            )}
          </div>
        ))}
        <Modal open={Boolean(replyTarget)} title={`Phản hồi góp ý: ${replyTarget?.sender_name || ''}`} onClose={() => setReplyTarget(null)}>
          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (!replyTarget) return;
              apiFetch(`/suggestions/${replyTarget.id}`, {
                method: 'PUT',
                body: JSON.stringify({ replyText: replyInput, status: 'Đã xử lý' }),
              }).then(() => {
                notify('Đã lưu phản hồi góp ý.');
                setReplyTarget(null);
                load();
              });
            }}
          >
            <textarea
              rows={3}
              required
              value={replyInput}
              onChange={(e) => setReplyInput(e.target.value)}
              placeholder="Nhập nội dung phản hồi..."
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-sm"
            />
            <button type="submit" className="w-full rounded-lg bg-red-700 py-2.5 text-sm font-semibold text-white">
              Lưu phản hồi
            </button>
          </form>
        </Modal>
      </div>
    );
  }

  if (section === 'system_config') {
    return (
      <div className="space-y-6 max-w-2xl">
        <h1 className="text-2xl font-extrabold">Cấu hình hệ thống & Giao diện Cổng thông tin</h1>
        <form
          className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            apiFetch('/settings', { method: 'PUT', body: JSON.stringify({ settings }) }).then(() => {
              notify('Đã lưu cấu hình hệ thống.');
              onSettingsUpdated?.();
            });
          }}
        >
          {[
            { k: 'site_name', label: 'Tên hệ thống' },
            { k: 'unit_name', label: 'Tên đơn vị hiển thị đầu trang' },
            { k: 'school_year_theme', label: 'Chủ đề năm học' },
            { k: 'address', label: 'Địa chỉ trường' },
            { k: 'email', label: 'Email liên hệ' },
            { k: 'phone', label: 'Điện thoại' },
            { k: 'banner_url', label: 'Ảnh bìa trang chủ' },
          ].map((f) => (
            <div key={f.k}>
              <label className="block text-xs font-semibold mb-1">{f.label}</label>
              <input
                type="text"
                value={settings[f.k] || ''}
                onChange={(e) => setSettings((p) => ({ ...p, [f.k]: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
          ))}
          <button type="submit" className="inline-flex items-center gap-2 rounded-lg bg-red-700 px-5 py-2.5 text-sm font-semibold text-white">
            <Save className="w-4 h-4" /> Lưu cấu hình
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-extrabold">Sao lưu dữ liệu, Thùng rác & Nhật ký hệ thống</h1>
        <button
          type="button"
          onClick={() =>
            apiFetch('/backup').then((snap) => {
              const blob = new Blob([JSON.stringify(snap, null, 2)], { type: 'application/json' });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `backup_liendoi_haugiang_${new Date().toISOString().slice(0, 10)}.json`;
              a.click();
              URL.revokeObjectURL(url);
            })
          }
          className="inline-flex items-center gap-1.5 rounded-lg bg-red-700 px-4 py-2 text-xs font-semibold text-white"
        >
          <Download className="w-4 h-4" /> Tải bản sao lưu JSON
        </button>
      </div>

      {trash.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <h2 className="text-sm font-bold">Thùng rác khôi phục ({trash.length})</h2>
          {trash.map((t) => (
            <div key={t.id} className="flex items-center justify-between text-xs border-t border-slate-100 dark:border-slate-800 pt-2">
              <span>[{t.table_name}] {t.label} · Xóa bởi {t.deleted_by}</span>
              <button
                type="button"
                onClick={() => apiFetch(`/trash/${t.id}/restore`, { method: 'POST' }).then(() => { notify('Đã khôi phục dữ liệu.'); load(); })}
                className="text-emerald-700 font-semibold hover:underline"
              >
                Khôi phục
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="w-full text-xs text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60">
            <tr>
              <th className="px-4 py-2.5">Thời gian</th>
              <th className="px-4 py-2.5">Tài khoản</th>
              <th className="px-4 py-2.5">Hành động</th>
              <th className="px-4 py-2.5">Chi tiết</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {auditLogs.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-2 font-mono">{l.created_at}</td>
                <td className="px-4 py-2 font-mono font-bold">{l.username}</td>
                <td className="px-4 py-2 font-semibold">{l.action}</td>
                <td className="px-4 py-2">{l.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
