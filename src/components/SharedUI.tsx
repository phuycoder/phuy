import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Download,
  QrCode,
  X,
  XCircle,
} from 'lucide-react';
import { apiFetch } from '../utils/api';

// ---------- TOAST NOTIFICATIONS ----------
interface ToastItem {
  id: number;
  type: 'success' | 'error';
  message: string;
}

interface ToastCtx {
  notify: (message: string, type?: 'success' | 'error') => void;
}

const ToastContext = createContext<ToastCtx>({ notify: () => {} });

export const useToast = () => useContext(ToastContext);

export const ToastProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const idRef = useRef(1);

  const notify = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    const id = idRef.current++;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  }, []);

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div className="fixed bottom-4 right-4 z-[80] flex flex-col gap-2 max-w-sm no-print">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`flex items-start gap-2.5 rounded-lg border px-4 py-3 text-sm font-medium shadow-lg transition-all ${
              t.type === 'success'
                ? 'border-emerald-200 bg-white text-emerald-900 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-200'
                : 'border-red-200 bg-white text-red-900 dark:border-red-800 dark:bg-slate-900 dark:text-red-200'
            }`}
          >
            {t.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
            ) : (
              <XCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
            )}
            <span className="flex-1">{t.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

// ---------- CONFIRMATION DIALOG ----------
export const ConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}> = ({ open, title, message, confirmLabel = 'Xác nhận xóa', onConfirm, onCancel }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-xl">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-red-50 dark:bg-red-950/60 p-2 text-red-700 dark:text-red-400">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="flex-1">
            <h3 className="text-base font-bold text-slate-900 dark:text-white">{title}</h3>
            <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{message}</p>
          </div>
        </div>
        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800"
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

// ---------- MODAL ----------
export const Modal: React.FC<{
  open: boolean;
  title: string;
  onClose: () => void;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ open, title, onClose, maxWidth = 'max-w-xl', children }) => {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
      <div
        className={`w-full ${maxWidth} rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-2xl my-8`}
      >
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <h3 className="text-base font-bold text-slate-900 dark:text-white">{title}</h3>
          <button
            type="button"
            aria-label="Đóng hộp thoại"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 max-h-[80vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
};

// ---------- QR CODE RENDERER & DOWNLOAD ----------
export const QrCodeImage: React.FC<{
  value: string;
  size?: number;
  downloadName?: string;
  showDownload?: boolean;
}> = ({ value, size = 140, downloadName, showDownload = false }) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toDataURL(value, { width: size * 2, margin: 1 })
      .then((url) => {
        if (active) setDataUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className="flex items-center justify-center rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800"
      >
        <QrCode className="w-6 h-6 text-slate-400" />
      </div>
    );
  }

  return (
    <div className="inline-flex flex-col items-center gap-1.5">
      <img
        src={dataUrl}
        alt={`Mã QR ${value}`}
        width={size}
        height={size}
        className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white p-1"
      />
      {showDownload && (
        <a
          href={dataUrl}
          download={`${downloadName || value}.png`}
          className="inline-flex items-center gap-1 text-xs font-medium text-red-700 dark:text-red-400 hover:underline no-print"
        >
          <Download className="w-3.5 h-3.5" />
          Tải ảnh QR
        </a>
      )}
    </div>
  );
};

// ---------- REUSABLE QR ATTENDANCE ENGINE PANEL ----------
export interface AttendanceRosterItem {
  id: number;
  fullName: string;
  unitName: string;
  code: string;
  qrToken: string;
  category: string;
  attendanceStatus: string;
  method: string | null;
  checkedAt: string | null;
}

export interface AttendanceStats {
  total: number;
  present: number;
  late: number;
  absent: number;
  byUnit: Record<string, { total: number; present: number }>;
}

export const QrAttendancePanel: React.FC<{
  entityType: 'contest' | 'congress' | 'event' | 'club';
  entityId: number;
  sessions?: string[];
  title: string;
  onFullscreenProjector?: () => void;
}> = ({ entityType, entityId, sessions = ['Phiên chính'], title, onFullscreenProjector }) => {
  const { notify } = useToast();
  const [sessionLabel, setSessionLabel] = useState(sessions[0] || 'Phiên chính');
  const [roster, setRoster] = useState<AttendanceRosterItem[]>([]);
  const [stats, setStats] = useState<AttendanceStats>({
    total: 0,
    present: 0,
    late: 0,
    absent: 0,
    byUnit: {},
  });
  const [tokenInput, setTokenInput] = useState('');
  const [cameraOn, setCameraOn] = useState(false);
  const [lastScanResult, setLastScanResult] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const scanningLockRef = useRef(false);

  const loadData = useCallback(async () => {
    try {
      const data = await apiFetch<{ roster: AttendanceRosterItem[]; stats: AttendanceStats }>(
        `/qr-attendance/${entityType}/${entityId}?session=${encodeURIComponent(sessionLabel)}`,
      );
      setRoster(data.roster);
      setStats(data.stats);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Không tải được dữ liệu điểm danh', 'error');
    }
  }, [entityType, entityId, sessionLabel, notify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraOn(false);
  }, []);

  useEffect(() => () => stopCamera(), [stopCamera]);

  const submitScan = useCallback(
    async (qrToken: string, targetId?: number, status = 'Có mặt', method = 'QR') => {
      try {
        const res = await apiFetch<{
          target: { fullName: string; code: string; unitName: string };
          status: string;
        }>(`/qr-attendance/${entityType}/${entityId}/scan`, {
          method: 'POST',
          body: JSON.stringify({ qrToken, targetId, sessionLabel, status, method }),
        });
        const msg = `${res.target.fullName} (${res.target.code} · ${res.target.unitName}) — ${res.status}`;
        setLastScanResult({ ok: true, message: msg });
        notify(`Điểm danh thành công: ${res.target.fullName}`);
        await loadData();
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Mã QR không hợp lệ';
        setLastScanResult({ ok: false, message: msg });
        notify(msg, 'error');
      }
    },
    [entityType, entityId, sessionLabel, notify, loadData],
  );

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraOn(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 100);
    } catch {
      notify('Không thể mở camera. Vui lòng dùng máy quét QR hoặc nhập mã thủ công.', 'error');
    }
  };

  useEffect(() => {
    if (!cameraOn) return;
    let rafId = 0;
    const tick = () => {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA && !scanningLockRef.current) {
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(img.data, img.width, img.height);
          if (code?.data) {
            scanningLockRef.current = true;
            submitScan(code.data, undefined, 'Có mặt', 'QR').finally(() => {
              setTimeout(() => {
                scanningLockRef.current = false;
              }, 1600);
            });
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [cameraOn, submitScan]);

  const handleManualCancel = async (targetId: number) => {
    try {
      await apiFetch(
        `/qr-attendance/${entityType}/${entityId}/${targetId}?session=${encodeURIComponent(sessionLabel)}`,
        { method: 'DELETE' },
      );
      notify('Đã hủy trạng thái điểm danh.');
      await loadData();
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Lỗi hủy điểm danh', 'error');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h4 className="text-base font-bold text-slate-900 dark:text-white">{title}</h4>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Quét bằng camera, máy quét QR hoặc điểm danh thủ công theo phiên
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {sessions.length > 1 && (
            <select
              aria-label="Chọn phiên điểm danh"
              value={sessionLabel}
              onChange={(e) => setSessionLabel(e.target.value)}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-sm"
            >
              {sessions.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          )}
          {onFullscreenProjector && (
            <button
              type="button"
              onClick={onFullscreenProjector}
              className="rounded-lg border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 px-3 py-1.5 text-xs font-semibold text-amber-800 dark:text-amber-300"
            >
              Trình chiếu hội trường
            </button>
          )}
        </div>
      </div>

      {/* Live Stats Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 p-3.5">
          <div className="text-xs text-slate-500 dark:text-slate-400">Tổng danh sách</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-slate-900 dark:text-white">
            {stats.total}
          </div>
        </div>
        <div className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/70 dark:bg-emerald-950/30 p-3.5">
          <div className="text-xs text-emerald-700 dark:text-emerald-300">Có mặt</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-emerald-800 dark:text-emerald-200">
            {stats.present}
          </div>
        </div>
        <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/70 dark:bg-amber-950/30 p-3.5">
          <div className="text-xs text-amber-700 dark:text-amber-300">Đi trễ</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-amber-800 dark:text-amber-200">
            {stats.late}
          </div>
        </div>
        <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50/70 dark:bg-red-950/30 p-3.5">
          <div className="text-xs text-red-700 dark:text-red-300">Chưa có mặt</div>
          <div className="mt-1 text-2xl font-bold tabular-nums text-red-800 dark:text-red-200">
            {stats.absent}
          </div>
        </div>
      </div>

      {/* Scanner Controls */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <form
            className="flex-1 min-w-[240px] flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!tokenInput.trim()) return;
              submitScan(tokenInput.trim(), undefined, 'Có mặt', 'QR');
              setTokenInput('');
            }}
          >
            <input
              type="text"
              value={tokenInput}
              onChange={(e) => setTokenInput(e.target.value)}
              placeholder="Quét máy quét QR hoặc nhập mã QR (VD: DH-...)"
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
            />
            <button
              type="submit"
              className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white hover:bg-red-800 whitespace-nowrap"
            >
              Xác nhận QR
            </button>
          </form>

          {!cameraOn ? (
            <button
              type="button"
              onClick={startCamera}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 dark:border-slate-700 px-3.5 py-2 text-sm font-medium hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Camera className="w-4 h-4 text-red-700" />
              Mở camera quét QR
            </button>
          ) : (
            <button
              type="button"
              onClick={stopCamera}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-800 px-3.5 py-2 text-sm font-medium text-white"
            >
              Tắt camera
            </button>
          )}
        </div>

        {cameraOn && (
          <div className="relative mx-auto max-w-sm overflow-hidden rounded-lg border border-slate-300 bg-black">
            <video ref={videoRef} className="w-full h-56 object-cover" playsInline muted />
            <canvas ref={canvasRef} className="hidden" />
          </div>
        )}

        {lastScanResult && (
          <div
            className={`rounded-lg px-3.5 py-2.5 text-sm font-medium ${
              lastScanResult.ok
                ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-200'
                : 'bg-red-50 text-red-800 dark:bg-red-950/50 dark:text-red-200'
            }`}
          >
            {lastScanResult.message}
          </div>
        )}
      </div>

      {/* Roster Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
        <table className="w-full text-sm text-left">
          <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <tr>
              <th className="px-3.5 py-2.5">Mã</th>
              <th className="px-3.5 py-2.5">Họ tên</th>
              <th className="px-3.5 py-2.5">Đơn vị / Chi đội</th>
              <th className="px-3.5 py-2.5">Mã QR</th>
              <th className="px-3.5 py-2.5">Trạng thái</th>
              <th className="px-3.5 py-2.5 text-right">Điểm danh thủ công</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {roster.map((item) => (
              <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                <td className="px-3.5 py-2.5 font-mono text-xs">{item.code}</td>
                <td className="px-3.5 py-2.5 font-medium text-slate-900 dark:text-white">
                  {item.fullName}
                </td>
                <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-300">{item.unitName}</td>
                <td className="px-3.5 py-2.5 font-mono text-xs text-slate-500">{item.qrToken}</td>
                <td className="px-3.5 py-2.5">
                  <span
                    className={`text-xs font-semibold ${
                      item.attendanceStatus === 'Có mặt'
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : item.attendanceStatus === 'Đi trễ'
                          ? 'text-amber-700 dark:text-amber-400'
                          : 'text-slate-500'
                    }`}
                  >
                    {item.attendanceStatus}
                  </span>
                </td>
                <td className="px-3.5 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => submitScan(item.qrToken, item.id, 'Có mặt', 'Thủ công')}
                    className="rounded px-2 py-1 text-xs font-medium bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    Có mặt
                  </button>
                  <button
                    type="button"
                    onClick={() => submitScan(item.qrToken, item.id, 'Đi trễ', 'Thủ công')}
                    className="rounded px-2 py-1 text-xs font-medium bg-amber-600 text-white hover:bg-amber-700"
                  >
                    Trễ
                  </button>
                  {item.attendanceStatus !== 'Chưa điểm danh' && (
                    <button
                      type="button"
                      onClick={() => handleManualCancel(item.id)}
                      className="rounded px-2 py-1 text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Hủy
                    </button>
                  )}
                </td>
              </tr>
            ))}
            {roster.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-slate-500">
                  Chưa có thành viên nào trong danh sách điểm danh.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

// ---------- CLEAN BAR CHART ----------
export const MiniBarChart: React.FC<{
  data: Array<{ label: string; value: number }>;
  colorClass?: string;
  unit?: string;
}> = ({ data, colorClass = 'bg-red-700 dark:bg-red-500', unit = '' }) => {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="space-y-2.5">
      {data.map((d) => (
        <div key={d.label} className="flex items-center gap-3 text-xs">
          <div className="w-16 font-medium text-slate-700 dark:text-slate-300 truncate">
            {d.label}
          </div>
          <div className="flex-1 h-2.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className={`h-full rounded-full transition-all ${colorClass}`}
              style={{ width: `${Math.min(100, Math.round((d.value / max) * 100))}%` }}
            />
          </div>
          <div className="w-14 text-right font-mono tabular-nums text-slate-700 dark:text-slate-300">
            {d.value}
            {unit}
          </div>
        </div>
      ))}
      {data.length === 0 && <div className="text-xs text-slate-500">Chưa có dữ liệu biểu đồ.</div>}
    </div>
  );
};
