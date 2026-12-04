import React, { useState } from 'react';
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

      <main className="flex-1 flex items-start justify-center px-6 pt-[22vh] pb-6">
        <div className="w-fit mx-auto bg-white border border-neutral-200 rounded-2xl overflow-hidden shadow-sm">
          <div className="p-2 sm:p-2 space-y-2 flex flex-col items-center">

            {activeError && (
              <div className="w-full p-3 bg-[#DC2626]/10 border border-[#DC2626]/30 rounded-lg text-xs text-[#DC2626] font-medium leading-relaxed">
                {activeError}
              </div>
            )}

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={isSigningIn || isCheckingSession}
              className="py-3 px-6 bg-[#A61C3C] hover:bg-[#8C1531] disabled:opacity-60 text-white text-xs font-semibold rounded-xl transition-colors flex flex-col items-center justify-center gap-2.5 cursor-pointer shadow-sm"
            >
              <img
                src={`${import.meta.env.BASE_URL}logo_solieu.png`}
                alt="SO LIEU"
                className="w-12 h-12 object-contain p-0 m-0 bg-white/15 rounded-lg p-1.5"
              />
              <div className="w-16 h-px bg-white/30 my-0.5" />
              <span>
                {isCheckingSession
                  ? 'Đang kiểm tra phiên đăng nhập...'
                  : isSigningIn
                    ? 'Đang đăng nhập...'
                    : 'Đăng nhập hệ thống'}
              </span>
            </button>
          </div>
        </div>
      </main>
    </div>
  );
};
