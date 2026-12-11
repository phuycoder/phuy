import React, { useEffect, useState } from 'react';
import { signInWithPopup, signOut } from 'firebase/auth';
import { AlertCircle, LogIn, ShieldCheck, X } from 'lucide-react';
import type { AuthUser } from '../types';
import { BOOTSTRAP_ADMIN_EMAIL, auth, googleProvider } from '../utils/firebase';
import { RouterApiError, resolveFirebaseAuthUser } from '../utils/firebaseRouter';
import { useToast } from './SharedUI';

export const LoginModal: React.FC<{
  open: boolean;
  initialError?: string;
  onClose: () => void;
  onAuthenticated: (user: AuthUser) => void;
}> = ({ open, initialError = '', onClose, onAuthenticated }) => {
  const { notify } = useToast();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(initialError);
  const [unauthorizedDomainHost, setUnauthorizedDomainHost] = useState('');

  useEffect(() => {
    if (open) {
      setErrorMsg(initialError);
      setUnauthorizedDomainHost('');
    }
  }, [open, initialError]);

  if (!open) return null;

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setUnauthorizedDomainHost('');
    setLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      const resolved = await resolveFirebaseAuthUser(cred.user);
      if (!resolved) {
        throw new Error('Không lấy được thông tin tài khoản Google.');
      }
      notify(`Xin chào ${resolved.fullName}`);
      onAuthenticated(resolved);
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMsg('Bạn đã đóng cửa sổ chọn tài khoản Google.');
      } else if (code === 'auth/unauthorized-domain') {
        const host = window.location.hostname;
        setUnauthorizedDomainHost(host);
        setErrorMsg(`Tên miền "${host}" chưa được cấp quyền đăng nhập Google trong Firebase.`);
      } else if (err instanceof RouterApiError && err.status === 403) {
        await signOut(auth).catch(() => {});
        setErrorMsg(err.message);
      } else {
        await signOut(auth).catch(() => {});
        const msg = err instanceof Error ? err.message : 'Đăng nhập Google thất bại';
        setErrorMsg(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-2xl">
        <div className="flex items-center justify-between pb-4 border-b border-slate-200 dark:border-slate-800">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900 dark:text-white">
              Đăng nhập hệ thống quản trị
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Liên đội Trường THCS Hậu Giang · Xác thực bằng tài khoản Google nội bộ
            </p>
          </div>
          <button
            type="button"
            aria-label="Đóng cửa sổ đăng nhập"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="mt-5 space-y-4">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 p-4 text-xs leading-relaxed text-slate-600 dark:text-slate-300 space-y-1.5">
            <div className="flex items-center gap-1.5 font-bold text-slate-900 dark:text-white">
              <ShieldCheck className="w-4 h-4 text-red-700" />
              <span>Quyền truy cập quản trị</span>
            </div>
            <p>
              Sử dụng Email Google đã được Tổng phụ trách Đội cấp quyền trong hệ thống (Quản trị khởi tạo: <span className="font-mono font-semibold text-slate-900 dark:text-white">{BOOTSTRAP_ADMIN_EMAIL}</span>).
            </p>
          </div>

          {errorMsg && (
            <div className="rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 px-3.5 py-3 text-xs font-medium text-red-700 dark:text-red-300 space-y-2">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
              {unauthorizedDomainHost && (
                <div className="rounded bg-white/80 dark:bg-slate-900/70 p-2.5 text-[11px] text-slate-700 dark:text-slate-200 space-y-1.5">
                  <div className="font-bold">Cách khắc phục (chỉ làm 1 lần trong 10 giây):</div>
                  <div>
                    1. Bấm mở trực tiếp:{' '}
                    <a
                      href="https://console.firebase.google.com/project/gen-lang-client-0407954915/authentication/settings"
                      target="_blank"
                      rel="noreferrer"
                      className="font-bold text-red-700 dark:text-red-400 underline"
                    >
                      Cài đặt tên miền Firebase
                    </a>
                  </div>
                  <div>2. Chọn mục <strong>Authorized domains</strong> → bấm <strong>Add domain</strong> và dán: <code className="font-mono font-bold text-red-700 dark:text-red-400">{unauthorizedDomainHost}</code></div>
                  <div>3. Lưu lại rồi bấm nút đăng nhập Google bên dưới.</div>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            disabled={loading}
            onClick={handleGoogleSignIn}
            className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl bg-red-700 py-3 text-sm font-bold text-white hover:bg-red-800 disabled:opacity-60 shadow-sm transition-colors"
          >
            <LogIn className="w-4 h-4" />
            <span>{loading ? 'Đang kết nối Google...' : 'Đăng nhập bằng tài khoản Google'}</span>
          </button>
        </div>

        <div className="mt-4 rounded-lg bg-slate-50 dark:bg-slate-800/60 p-3 text-xs text-slate-500 dark:text-slate-400">
          Cổng thông tin, tra cứu điểm thi, xác minh chứng nhận, biểu mẫu và bài kiểm tra trực tuyến của Đội viên không cần đăng nhập.
        </div>
      </div>
    </div>
  );
};
