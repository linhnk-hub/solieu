import React, { useState } from 'react';
import {
  CheckCircle2,
  Fingerprint,
  Lock,
  Shield,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  isWebAuthnSupported,
  LocalSecurityConfig,
  registerPasskeyCredential,
} from '../utils/securityCrypto';

interface SecuritySettingsPanelProps {
  config: LocalSecurityConfig;
  onUpdateConfig: (nextConfig: LocalSecurityConfig) => void;
  onLockNow: () => void;
}

export const SecuritySettingsPanel: React.FC<SecuritySettingsPanelProps> = ({
  config,
  onUpdateConfig,
  onLockNow,
}) => {
  const webAuthnReady = isWebAuthnSupported();

  // Passkey registration state
  const [passkeyLabel, setPasskeyLabel] = useState('Thiết bị cá nhân (Touch ID / Face ID)');
  const [isRegisteringPasskey, setIsRegisteringPasskey] = useState(false);

  // Feedback alerts
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleRegisterPasskey = async () => {
    setErrorMsg(null);
    setStatusMsg(null);
    setIsRegisteringPasskey(true);
    try {
      const info = await registerPasskeyCredential(passkeyLabel);
      onUpdateConfig({
        ...config,
        requireLoginOnEntry: true,
        passkeys: [...config.passkeys, info],
      });
      setStatusMsg(`Đã đăng ký thành công Passkey "${info.label}".`);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Không thể đăng ký Passkey.';
      setErrorMsg(msg);
    } finally {
      setIsRegisteringPasskey(false);
    }
  };

  const handleRemovePasskey = (id: string) => {
    const nextPasskeys = config.passkeys.filter((p) => p.id !== id);
    onUpdateConfig({
      ...config,
      passkeys: nextPasskeys,
    });
    setStatusMsg('Đã thu hồi Passkey khỏi trình duyệt.');
  };

  return (
    <div className="space-y-8">
      {/* Section 1: Overview & Entry Lock Controls */}
      <section className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200 pb-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs text-neutral-500">
              <span className="font-semibold text-[#A61C3C]">Bảo mật &amp; quyền truy cập</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">PBKDF2-SHA256 + WebAuthn Passkey</span>
            </div>
            <h2 className="text-xl font-bold text-neutral-900">
              Cài đặt đăng nhập bằng Passkey &amp; khóa phiên làm việc
            </h2>
            <p className="text-xs text-neutral-500 max-w-3xl leading-relaxed">
              Hệ thống luôn yêu cầu xác thực khi vào web bằng mật khẩu đã mã hóa một chiều{' '}
              <span className="font-mono text-neutral-800">PBKDF2-HMAC-SHA256</span> (1.000.000 vòng
              lặp kèm Salt ngẫu nhiên 256-bit) hoặc{' '}
              <span className="font-mono text-neutral-800">Passkey (FIDO2)</span>. Không lưu mật
              khẩu gốc trên mã nguồn GitHub.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onLockNow}
              className="px-3.5 py-2 text-xs font-semibold text-white bg-[#A61C3C] hover:bg-[#8C1531] rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Khóa màn hình ngay</span>
            </button>
          </div>
        </div>

        {statusMsg && (
          <div className="p-3.5 bg-[#0E7C47]/10 border border-[#0E7C47]/30 rounded-lg flex items-center gap-2.5 text-xs text-[#0E7C47] font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{statusMsg}</span>
          </div>
        )}

        {errorMsg && (
          <div className="p-3.5 bg-[#DC2626]/10 border border-[#DC2626]/30 rounded-lg flex items-center gap-2.5 text-xs text-[#DC2626] font-medium">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 bg-[#F8F9FA] border border-neutral-200 rounded-xl space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-neutral-800 flex items-center gap-1.5">
                <Shield className="w-4 h-4 text-[#A61C3C]" />
                <span>Khóa khi vào web</span>
              </span>
              <span className="font-mono font-semibold text-[#0E7C47]">Đang bật</span>
            </div>
            <p className="text-[11px] text-neutral-500 leading-relaxed">
              Mọi lượt truy cập mới đều phải mở khóa bằng mật khẩu mã hóa cố định hoặc Passkey đã
              liên kết.
            </p>
          </div>

          <div className="p-4 bg-[#F8F9FA] border border-neutral-200 rounded-xl space-y-2">
            <label className="block font-semibold text-neutral-800">
              Thời gian tự động khóa phiên
            </label>
            <select
              value={config.autoLockMinutes}
              onChange={(e) =>
                onUpdateConfig({ ...config, autoLockMinutes: Number(e.target.value) })
              }
              className="w-full px-3 py-1.5 bg-white border border-neutral-300 rounded-lg font-mono text-xs"
            >
              <option value={0}>Khóa ngay mỗi lần tải lại trang (Bảo mật cao nhất)</option>
              <option value={5}>Tự động khóa sau 5 phút</option>
              <option value={15}>Tự động khóa sau 15 phút</option>
              <option value={30}>Tự động khóa sau 30 phút</option>
              <option value={60}>Tự động khóa sau 60 phút</option>
            </select>
            <p className="text-[11px] text-neutral-500">
              Khi hết thời gian chờ, hệ thống yêu cầu Passkey hoặc mật khẩu lại.
            </p>
          </div>

          <div className="p-4 bg-[#F8F9FA] border border-neutral-200 rounded-xl space-y-2">
            <div className="font-semibold text-neutral-800">Trạng thái bảo vệ hiện tại</div>
            <div className="space-y-1 text-neutral-600">
              <div className="flex justify-between">
                <span>Mã hóa mật khẩu:</span>
                <strong className="font-mono text-[#0E7C47]">PBKDF2-SHA256 (1M)</strong>
              </div>
              <div className="flex justify-between">
                <span>Passkey thiết bị (WebAuthn):</span>
                <strong className="font-mono text-neutral-900">
                  {config.passkeys.length} thiết bị
                </strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: WebAuthn Passkey Management */}
      <section className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5">
        <div className="space-y-1 border-b border-neutral-200 pb-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#0E7C47]">
            <Fingerprint className="w-4 h-4" />
            <span>Passkey (vân tay / Face ID / Windows Hello)</span>
          </div>
          <h3 className="text-base font-bold text-neutral-900">
            Đăng ký &amp; quản lý Passkey thiết bị
          </h3>
          <p className="text-xs text-neutral-500">
            Khóa mật mã bất đối xứng được lưu an toàn trong chip bảo mật của thiết bị (TPM / Secure
            Enclave), không bao giờ gửi hoặc lưu khóa bí mật lên GitHub.
          </p>
        </div>

        <div className="space-y-4 text-xs">
          {!webAuthnReady && (
            <div className="p-3 bg-[#D97706]/10 border border-[#D97706]/30 rounded-lg text-[#D97706]">
              Trình duyệt hiện tại chưa kích hoạt WebAuthn Passkey. Hãy dùng Chrome / Safari / Edge
              trên HTTPS.
            </div>
          )}

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={passkeyLabel}
              onChange={(e) => setPasskeyLabel(e.target.value)}
              placeholder="Tên gợi nhớ thiết bị (vd: Laptop, iPhone...)"
              className="flex-1 px-3 py-2 bg-[#F8F9FA] border border-neutral-300 rounded-lg"
            />
            <button
              type="button"
              onClick={handleRegisterPasskey}
              disabled={isRegisteringPasskey || !webAuthnReady}
              className="px-4 py-2 bg-[#0E7C47] hover:bg-[#0B6338] disabled:opacity-60 text-white font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Fingerprint className="w-4 h-4" />
              <span>{isRegisteringPasskey ? 'Đang tạo...' : 'Đăng ký Passkey'}</span>
            </button>
          </div>

          <div className="border border-neutral-200 rounded-lg divide-y divide-neutral-200">
            {config.passkeys.length === 0 ? (
              <div className="p-4 text-center text-neutral-500">
                Chưa có Passkey nào được đăng ký trên trình duyệt này.
              </div>
            ) : (
              config.passkeys.map((pk) => (
                <div key={pk.id} className="p-3 flex items-center justify-between gap-3">
                  <div className="space-y-0.5 min-w-0">
                    <div className="font-semibold text-neutral-900 flex items-center gap-1.5">
                      <Fingerprint className="w-3.5 h-3.5 text-[#0E7C47] shrink-0" />
                      <span className="truncate">{pk.label}</span>
                    </div>
                    <div className="text-[11px] font-mono text-neutral-500 truncate">
                      ID: {pk.id.slice(0, 18)}... · Tạo lúc {pk.createdAt}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleRemovePasskey(pk.id)}
                    className="p-1.5 text-neutral-400 hover:text-[#DC2626] rounded cursor-pointer"
                    title="Thu hồi Passkey này"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
