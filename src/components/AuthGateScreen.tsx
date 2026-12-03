import React, { useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { signInWithPopup, signOut } from 'firebase/auth';
import {
  ALLOWED_ADMIN_EMAIL,
  auth,
  googleProvider,
  isAuthorizedUser,
} from '../firebase';

interface AuthGateScreenProps {
  externalError?: string | null;
  isCheckingSession?: boolean;
  onAuthErrorClear?: () => void;
}

export const AuthGateScreen: React.FC<AuthGateScreenProps> = ({
  externalError,
  isCheckingSession = false,
  onAuthErrorClear,
}) => {
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);

  const handleGoogleSignIn = async () => {
    if (isSigningIn) return;
    setErrorMsg(null);
    onAuthErrorClear?.();
    setIsSigningIn(true);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (!isAuthorizedUser(result.user)) {
        const attemptedEmail = result.user?.email || 'không xác định';
        await signOut(auth);
        setErrorMsg(
          `Tài khoản ${attemptedEmail} không có quyền truy cập. Vui lòng đăng nhập bằng tài khoản Gmail ${ALLOWED_ADMIN_EMAIL}.`
        );
      }
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setErrorMsg('Bạn đã đóng cửa sổ đăng nhập Google. Vui lòng thử lại.');
      } else if (code === 'auth/popup-blocked') {
        setErrorMsg('Trình duyệt đang chặn cửa sổ bật lên. Vui lòng cho phép popup để đăng nhập Google.');
      } else {
        setErrorMsg('Không thể đăng nhập bằng Google. Vui lòng thử lại.');
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const activeError = errorMsg || externalError;

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col">
      <div className="h-1.5 bg-[#A61C3C]" />

      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 sm:px-8 border-b border-neutral-200">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#A61C3C]">
              <ShieldCheck className="w-4 h-4" />
              <span>Đăng nhập hệ thống</span>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-5">

            {activeError && (
              <div className="p-3 bg-[#DC2626]/10 border border-[#DC2626]/30 rounded-lg text-xs text-[#DC2626] font-medium leading-relaxed">
                {activeError}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isSigningIn || isCheckingSession}
              className="w-full py-3 px-4 bg-white hover:bg-neutral-50 border border-neutral-300 disabled:opacity-60 text-neutral-800 text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-3 cursor-pointer"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              <span>
                {isCheckingSession
                  ? 'Đang kiểm tra phiên đăng nhập...'
                  : isSigningIn
                    ? 'Đang đăng nhập...'
                    : 'Đăng nhập'}
              </span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
