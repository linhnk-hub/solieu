import React, { useEffect, useState } from 'react';
import { Eye, EyeOff, Fingerprint, KeyRound, ShieldCheck } from 'lucide-react';
import {
  authenticateWithPasskey,
  isWebAuthnSupported,
  LocalSecurityConfig,
  verifyPasswordAgainstConfig,
} from '../utils/securityCrypto';

interface AuthGateScreenProps {
  config: LocalSecurityConfig;
  onUnlockSuccess: () => void;
}

export const AuthGateScreen: React.FC<AuthGateScreenProps> = ({
  config,
  onUnlockSuccess,
}) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [cooldownSeconds, setCooldownSeconds] = useState(0);

  const hasPasswordMethod = true;
  const hasPasskeyMethod = config.passkeys.length > 0 && isWebAuthnSupported();

  useEffect(() => {
    if (cooldownSeconds <= 0) return;
    const timer = window.setInterval(() => {
      setCooldownSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldownSeconds]);

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cooldownSeconds > 0 || isVerifying) return;
    if (!password) {
      setErrorMsg('Vui lòng nhập mật khẩu để mở khóa hệ thống.');
      return;
    }

    setErrorMsg(null);
    setIsVerifying(true);
    try {
      const valid = await verifyPasswordAgainstConfig(password, config);
      if (valid) {
        setPassword('');
        setFailedAttempts(0);
        onUnlockSuccess();
      } else {
        const nextFails = failedAttempts + 1;
        setFailedAttempts(nextFails);
        if (nextFails >= 5) {
          setCooldownSeconds(30);
          setErrorMsg('Nhập sai quá 5 lần. Vui lòng chờ 30 giây trước khi thử lại.');
        } else {
          setErrorMsg(`Mật khẩu không đúng (${nextFails}/5 lần thử).`);
        }
      }
    } catch {
      setErrorMsg('Không thể xác thực mật khẩu. Vui lòng thử lại.');
    } finally {
      setIsVerifying(false);
    }
  };

  const handlePasskeyUnlock = async () => {
    if (cooldownSeconds > 0 || isVerifying) return;
    setErrorMsg(null);
    setIsVerifying(true);
    try {
      const ok = await authenticateWithPasskey(config.passkeys);
      if (ok) {
        setFailedAttempts(0);
        onUnlockSuccess();
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Xác thực Passkey không thành công.';
      setErrorMsg(msg);
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F8F9FA] flex flex-col">
      {/* Top thin brand accent stripe */}
      <div className="h-1.5 bg-[#A61C3C]" />

      {/* Center Authentication Card */}
      <main className="flex-1 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white border border-neutral-200 rounded-xl overflow-hidden">
          <div className="px-6 py-4 sm:px-8 border-b border-neutral-200">
            <div className="flex items-center gap-2 text-xs font-semibold text-[#A61C3C]">
              <ShieldCheck className="w-4 h-4" />
              <span>Xác thực truy cập hệ thống</span>
            </div>
          </div>

          <div className="p-6 sm:p-8 space-y-5">
            {errorMsg && (
              <div className="p-3 bg-[#DC2626]/10 border border-[#DC2626]/30 rounded-lg text-xs text-[#DC2626] font-medium">
                {errorMsg}
              </div>
            )}

            {/* Passkey Authentication Button */}
            {hasPasskeyMethod && (
              <div className="space-y-2">
                <button
                  type="button"
                  onClick={handlePasskeyUnlock}
                  disabled={isVerifying || cooldownSeconds > 0}
                  className="w-full py-3 px-4 bg-[#0E7C47] hover:bg-[#0B6338] disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Fingerprint className="w-4 h-4" />
                  <span>
                    {isVerifying
                      ? 'Đang chờ xác thực thiết bị...'
                      : 'Đăng nhập nhanh bằng Passkey (Vân tay / Face ID / PIN)'}
                  </span>
                </button>
                <div className="text-[11px] text-neutral-500 text-center">
                  Đã liên kết {config.passkeys.length} Passkey ({config.passkeys[0]?.label})
                </div>
              </div>
            )}

            {hasPasskeyMethod && hasPasswordMethod && (
              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-neutral-200" />
                <span className="shrink-0 px-3 text-[11px] text-neutral-400">
                  hoặc đăng nhập bằng mật khẩu
                </span>
                <div className="flex-grow border-t border-neutral-200" />
              </div>
            )}

            {/* Password Authentication Form */}
            {hasPasswordMethod && (
              <form onSubmit={handlePasswordSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1.5">
                    Mật khẩu truy cập
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      autoComplete="current-password"
                      placeholder="Nhập mật khẩu..."
                      className="w-full pl-9 pr-10 py-2.5 text-sm bg-[#F8F9FA] border border-neutral-300 rounded-lg focus:outline-none focus:border-[#A61C3C]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                      aria-label="Hiện hoặc ẩn mật khẩu"
                    >
                      {showPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={isVerifying || cooldownSeconds > 0}
                  className="w-full py-3 px-4 bg-[#A61C3C] hover:bg-[#8C1531] disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors cursor-pointer"
                >
                  {cooldownSeconds > 0
                    ? `Tạm khóa (${cooldownSeconds}s)`
                    : isVerifying
                      ? 'Đang xác thực...'
                      : 'Mở khóa'}
                </button>
              </form>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
