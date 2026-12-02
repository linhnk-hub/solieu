// Cryptographic authentication & Passkey (WebAuthn) utility
// Zero plaintext credentials are ever stored in source code or localStorage.

export interface StoredPasskeyInfo {
  id: string; // base64url credential ID
  label: string;
  createdAt: string;
}

export interface LocalSecurityConfig {
  requireLoginOnEntry: boolean;
  autoLockMinutes: number; // 0 = lock on every reload, >0 = idle/session timeout
  passwordSaltHex: string | null;
  passwordHashHex: string | null;
  passkeys: StoredPasskeyInfo[];
  encryptLocalSnapshots: boolean;
  updatedAt: string;
}

export const SECURITY_CONFIG_STORAGE_KEY = 'solieu4711_security_config_v1';
export const SESSION_UNLOCK_STORAGE_KEY = 'solieu4711_session_unlock_v1';
export const PBKDF2_ITERATIONS = 210000;

// One-way salted PBKDF2-HMAC-SHA256 digest (1,000,000 iterations, 256-bit salt). Plaintext is never stored.
export const BUILTIN_AUTH_VERIFIER = {
  saltHex: 'e10a8938888db714e0c342428853f670f542093c774b13a175f8dab16875e8d7',
  hashHex: 'ff1d029c22c7cb0ecce3e41a51965164e76df9c9a8c492be2009caa6a2c78c42',
  iterations: 1000000,
} as const;

export const getEnvAuthConfig = (): { saltHex: string; hashHex: string } | null => {
  const saltHex = (import.meta.env.VITE_AUTH_SALT || '').trim();
  const hashHex = (import.meta.env.VITE_AUTH_HASH || '').trim();
  if (saltHex.length >= 16 && hashHex.length === 64) {
    return { saltHex, hashHex };
  }
  return null;
};

export const loadLocalSecurityConfig = (): LocalSecurityConfig => {
  try {
    const raw = localStorage.getItem(SECURITY_CONFIG_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<LocalSecurityConfig>;
      return {
        requireLoginOnEntry: true,
        autoLockMinutes: typeof parsed.autoLockMinutes === 'number' ? parsed.autoLockMinutes : 15,
        passwordSaltHex: null,
        passwordHashHex: null,
        passkeys: Array.isArray(parsed.passkeys) ? parsed.passkeys : [],
        encryptLocalSnapshots: Boolean(parsed.encryptLocalSnapshots),
        updatedAt: parsed.updatedAt || new Date().toISOString(),
      };
    }
  } catch {
    // Fallback to clean default
  }
  return {
    requireLoginOnEntry: true,
    autoLockMinutes: 15,
    passwordSaltHex: null,
    passwordHashHex: null,
    passkeys: [],
    encryptLocalSnapshots: false,
    updatedAt: new Date().toISOString(),
  };
};

export const saveLocalSecurityConfig = (cfg: LocalSecurityConfig): void => {
  localStorage.setItem(
    SECURITY_CONFIG_STORAGE_KEY,
    JSON.stringify({ ...cfg, updatedAt: new Date().toISOString() })
  );
};

// Hex & Base64URL conversion helpers
const bytesToHex = (bytes: Uint8Array): string =>
  Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

const hexToBytes = (hex: string): Uint8Array => {
  const clean = hex.replace(/[^0-9a-fA-F]/g, '');
  const out = new Uint8Array(Math.floor(clean.length / 2));
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
};

const bufferToBase64Url = (buf: ArrayBuffer): string => {
  const bytes = new Uint8Array(buf);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

const base64UrlToUint8Array = (base64url: string): Uint8Array => {
  const padLen = (4 - (base64url.length % 4)) % 4;
  const padded = base64url.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat(padLen);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
};

export const generateRandomSaltHex = (byteLength = 16): string => {
  const bytes = new Uint8Array(byteLength);
  crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
};

// Constant-time string comparison for hashes
const timingSafeEqualHex = (a: string, b: string): boolean => {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
};

export const derivePbkdf2HashHex = async (
  password: string,
  saltHex: string,
  iterations = PBKDF2_ITERATIONS
): Promise<string> => {
  const enc = new TextEncoder();
  const keyMaterial = await crypto.subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits']
  );

  const saltBytes = hexToBytes(saltHex);
  const derivedBits = await crypto.subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations,
      hash: 'SHA-256',
    },
    keyMaterial,
    256
  );

  return bytesToHex(new Uint8Array(derivedBits));
};

export const verifyPasswordAgainstConfig = async (
  candidatePassword: string,
  _localCfg?: LocalSecurityConfig
): Promise<boolean> => {
  const envAuth = getEnvAuthConfig();
  if (envAuth) {
    const derivedEnv = await derivePbkdf2HashHex(candidatePassword, envAuth.saltHex);
    if (timingSafeEqualHex(derivedEnv.toLowerCase(), envAuth.hashHex.toLowerCase())) {
      return true;
    }
    return false;
  }

  const derivedBuiltin = await derivePbkdf2HashHex(
    candidatePassword,
    BUILTIN_AUTH_VERIFIER.saltHex,
    BUILTIN_AUTH_VERIFIER.iterations
  );
  return timingSafeEqualHex(
    derivedBuiltin.toLowerCase(),
    BUILTIN_AUTH_VERIFIER.hashHex.toLowerCase()
  );
};

// AES-256-GCM encryption for local sensitive vault/backup
export const encryptPayloadAesGcm = async (
  plainText: string,
  passphrase: string
): Promise<string> => {
  const enc = new TextEncoder();
  const salt = new Uint8Array(16);
  const iv = new Uint8Array(12);
  crypto.getRandomValues(salt);
  crypto.getRandomValues(iv);

  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  const aesKey = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt.buffer as ArrayBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt']
  );

  const cipherBuf = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    aesKey,
    enc.encode(plainText)
  );

  return JSON.stringify({
    v: 1,
    alg: 'AES-256-GCM+PBKDF2',
    salt: bytesToHex(salt),
    iv: bytesToHex(iv),
    ct: bufferToBase64Url(cipherBuf),
  });
};

export const decryptPayloadAesGcm = async (
  encryptedJson: string,
  passphrase: string
): Promise<string> => {
  const parsed = JSON.parse(encryptedJson) as {
    salt: string;
    iv: string;
    ct: string;
  };
  const enc = new TextEncoder();
  const salt = hexToBytes(parsed.salt);
  const iv = hexToBytes(parsed.iv);
  const ct = base64UrlToUint8Array(parsed.ct);

  const baseKey = await crypto.subtle.importKey(
    'raw',
    enc.encode(passphrase),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );

  const aesKey = await crypto.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: salt.buffer as ArrayBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['decrypt']
  );

  const plainBuf = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv.buffer as ArrayBuffer },
    aesKey,
    ct.buffer as ArrayBuffer
  );

  return new TextDecoder().decode(plainBuf);
};

// WebAuthn / Passkey support
export const isWebAuthnSupported = (): boolean => {
  return (
    typeof window !== 'undefined' &&
    typeof window.PublicKeyCredential !== 'undefined' &&
    typeof navigator.credentials !== 'undefined'
  );
};

export const registerPasskeyCredential = async (
  label: string
): Promise<StoredPasskeyInfo> => {
  if (!isWebAuthnSupported()) {
    throw new Error('Trình duyệt hoặc thiết bị hiện tại chưa hỗ trợ Passkey (WebAuthn).');
  }

  const challenge = new Uint8Array(32);
  const userId = new Uint8Array(16);
  crypto.getRandomValues(challenge);
  crypto.getRandomValues(userId);

  const rpId = window.location.hostname;

  try {
    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge: challenge.buffer as ArrayBuffer,
        rp: {
          name: 'Cổng số liệu',
          id: rpId,
        },
        user: {
          id: userId.buffer as ArrayBuffer,
          name: 'quantri@hethong',
          displayName: 'Quản trị viên',
        },
        pubKeyCredParams: [
          { alg: -7, type: 'public-key' }, // ES256
          { alg: -257, type: 'public-key' }, // RS256
        ],
        authenticatorSelection: {
          residentKey: 'preferred',
          userVerification: 'required',
        },
        timeout: 60000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;

    if (!credential) {
      throw new Error('Người dùng đã hủy quá trình tạo Passkey.');
    }

    return {
      id: bufferToBase64Url(credential.rawId),
      label: label.trim() || `Passkey (${new Date().toLocaleDateString('vi-VN')})`,
      createdAt: new Date().toLocaleString('vi-VN'),
    };
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.toLowerCase().includes('notallowed') || msg.toLowerCase().includes('policy')) {
      throw new Error(
        'Không thể tạo Passkey trong khung xem trước nhúng hoặc bạn đã hủy xác thực. Hãy mở web ở tab độc lập (hoặc trên GitHub Pages HTTPS) để đăng ký Passkey.'
      );
    }
    throw new Error(msg || 'Đăng ký Passkey không thành công.');
  }
};

export const authenticateWithPasskey = async (
  passkeys: StoredPasskeyInfo[]
): Promise<boolean> => {
  if (!isWebAuthnSupported()) {
    throw new Error('Trình duyệt chưa hỗ trợ Passkey (WebAuthn).');
  }

  const challenge = new Uint8Array(32);
  crypto.getRandomValues(challenge);

  const allowCredentials: PublicKeyCredentialDescriptor[] = passkeys.map((pk) => ({
    id: base64UrlToUint8Array(pk.id).buffer as ArrayBuffer,
    type: 'public-key',
  }));

  try {
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge: challenge.buffer as ArrayBuffer,
        rpId: window.location.hostname,
        allowCredentials: allowCredentials.length > 0 ? allowCredentials : undefined,
        userVerification: 'required',
        timeout: 60000,
      },
    });
    return Boolean(assertion);
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : '';
    if (msg.toLowerCase().includes('notallowed')) {
      throw new Error('Xác thực Passkey đã bị hủy hoặc hết thời gian chờ.');
    }
    throw new Error(msg || 'Không thể xác thực bằng Passkey.');
  }
};

export const hasActiveAuthRequirement = (_cfg: LocalSecurityConfig): boolean => {
  return true;
};

export const checkSessionStillUnlocked = (cfg: LocalSecurityConfig): boolean => {
  if (!hasActiveAuthRequirement(cfg)) return true;
  try {
    const raw = sessionStorage.getItem(SESSION_UNLOCK_STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw) as { unlockedAt: number };
    if (cfg.autoLockMinutes === 0) {
      // Lock on reload if session marker wasn't set during this page runtime
      return false;
    }
    const elapsedMs = Date.now() - parsed.unlockedAt;
    return elapsedMs < cfg.autoLockMinutes * 60 * 1000;
  } catch {
    return false;
  }
};

export const markSessionUnlocked = (): void => {
  sessionStorage.setItem(
    SESSION_UNLOCK_STORAGE_KEY,
    JSON.stringify({ unlockedAt: Date.now() })
  );
};

export const lockSessionNow = (): void => {
  sessionStorage.removeItem(SESSION_UNLOCK_STORAGE_KEY);
};
