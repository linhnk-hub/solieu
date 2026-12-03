import {
  DailySldhSnapshot,
  parseDailySldhExcelBuffer,
} from './sldhParserAndAggregator';

export const DEFAULT_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbydE-4iaGB6z2nATHr2qPzO3FkVuGL6nyTTH775u1mc9rHmA8MNL4we48aVSglrAvjn/exec';

const DRIVE_SYNC_CONFIG_KEY = 'solieu4711_drive_sync_config_v1';
const DRIVE_CONFIG_PENDING_SYNC_KEY = 'solieu4711_drive_config_pending_v1';
const DRIVE_SNAPSHOTS_CACHE_KEY = 'solieu4711_drive_snapshots_v1';
const DELETED_SNAPSHOT_IDS_KEY = 'solieu4711_deleted_snapshot_ids_v1';
const MAX_CACHED_DRIVE_SNAPSHOTS = 5;
const MAX_BASE64_BYTES = 25 * 1024 * 1024; // 25 MB safety ceiling

export interface DriveSyncConfig {
  scriptUrl: string;
  apiToken: string;
  autoSyncEnabled: boolean;
  autoSyncTime: string;
  driveFolderPath: string;
  lastSyncAt: string | null;
  lastSyncedFileName: string | null;
}

export interface AppsScriptDriveResponse {
  ok: boolean;
  error?: string;
  fileName?: string;
  updatedAt?: string;
  base64?: string;
}

const getEnvScriptUrl = (): string => {
  return (import.meta.env.VITE_APPS_SCRIPT_URL || '').trim();
};

const getEnvScriptToken = (): string => {
  return (import.meta.env.VITE_APPS_SCRIPT_TOKEN || '').trim();
};

export const isValidAppsScriptUrl = (rawUrl: string): boolean => {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:') return false;
    return (
      parsed.hostname === 'script.google.com' ||
      parsed.hostname === 'script.googleusercontent.com'
    );
  } catch {
    return false;
  }
};

export const loadDriveSyncConfig = (): DriveSyncConfig => {
  const envUrl = getEnvScriptUrl();
  const envToken = getEnvScriptToken();
  const fallback: DriveSyncConfig = {
    scriptUrl: envUrl || DEFAULT_APPS_SCRIPT_URL,
    apiToken: envToken || '',
    autoSyncEnabled: true,
    autoSyncTime: '07:30',
    driveFolderPath: 'SOLIEU',
    lastSyncAt: null,
    lastSyncedFileName: null,
  };

  try {
    const raw = localStorage.getItem(DRIVE_SYNC_CONFIG_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<DriveSyncConfig>;
    return {
      scriptUrl:
        typeof parsed.scriptUrl === 'string' && parsed.scriptUrl.trim()
          ? parsed.scriptUrl.trim()
          : fallback.scriptUrl,
      apiToken:
        typeof parsed.apiToken === 'string' && parsed.apiToken.trim()
          ? parsed.apiToken.trim()
          : fallback.apiToken,
      autoSyncEnabled:
        typeof parsed.autoSyncEnabled === 'boolean'
          ? parsed.autoSyncEnabled
          : fallback.autoSyncEnabled,
      autoSyncTime:
        typeof parsed.autoSyncTime === 'string' && parsed.autoSyncTime.trim()
          ? parsed.autoSyncTime.trim()
          : fallback.autoSyncTime,
      driveFolderPath:
        typeof parsed.driveFolderPath === 'string' && parsed.driveFolderPath.trim()
          ? parsed.driveFolderPath.trim()
          : fallback.driveFolderPath,
      lastSyncAt: typeof parsed.lastSyncAt === 'string' ? parsed.lastSyncAt : null,
      lastSyncedFileName:
        typeof parsed.lastSyncedFileName === 'string' ? parsed.lastSyncedFileName : null,
    };
  } catch {
    return fallback;
  }
};

export const saveDriveSyncConfig = (config: DriveSyncConfig): void => {
  try {
    localStorage.setItem(DRIVE_SYNC_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // Ignore storage quota / private mode failures
  }
};

export const setDriveConfigPendingSync = (pending: boolean): void => {
  try {
    if (pending) {
      localStorage.setItem(DRIVE_CONFIG_PENDING_SYNC_KEY, '1');
    } else {
      localStorage.removeItem(DRIVE_CONFIG_PENDING_SYNC_KEY);
    }
  } catch {
    // Ignore storage quota / private mode failures
  }
};

export const hasDriveConfigPendingSync = (): boolean => {
  try {
    return localStorage.getItem(DRIVE_CONFIG_PENDING_SYNC_KEY) === '1';
  } catch {
    return false;
  }
};

export const loadDeletedSnapshotIds = (): Set<string> => {
  try {
    const raw = localStorage.getItem(DELETED_SNAPSHOT_IDS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? new Set(parsed.filter((v): v is string => typeof v === 'string'))
      : new Set();
  } catch {
    return new Set();
  }
};

export const markSnapshotDeletedLocally = (snapshotId: string): void => {
  try {
    const current = loadDeletedSnapshotIds();
    current.add(snapshotId);
    localStorage.setItem(DELETED_SNAPSHOT_IDS_KEY, JSON.stringify(Array.from(current)));
  } catch {
    // Ignore storage failures
  }
};

export const unmarkSnapshotDeletedLocally = (snapshotId: string): void => {
  try {
    const current = loadDeletedSnapshotIds();
    if (current.delete(snapshotId)) {
      localStorage.setItem(DELETED_SNAPSHOT_IDS_KEY, JSON.stringify(Array.from(current)));
    }
  } catch {
    // Ignore storage failures
  }
};

export const loadCachedDriveSnapshots = (): DailySldhSnapshot[] => {
  try {
    const raw = localStorage.getItem(DRIVE_SNAPSHOTS_CACHE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is DailySldhSnapshot =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.fileName === 'string' &&
        Array.isArray(item.detailRows) &&
        Array.isArray(item.tomTatRows)
    );
  } catch {
    return [];
  }
};

export const saveCachedDriveSnapshots = (allSnapshots: DailySldhSnapshot[]): void => {
  try {
    const driveOnly = allSnapshots
      .filter((snap) => snap.id.startsWith('sldh-drive-'))
      .slice(0, MAX_CACHED_DRIVE_SNAPSHOTS);
    localStorage.setItem(DRIVE_SNAPSHOTS_CACHE_KEY, JSON.stringify(driveOnly));
  } catch {
    // Ignore storage quota errors
  }
};

const base64ToArrayBuffer = (base64Input: string): ArrayBuffer => {
  const cleaned = base64Input
    .replace(/\s+/g, '')
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  const estimatedBytes = Math.floor((cleaned.length * 3) / 4);
  if (estimatedBytes > MAX_BASE64_BYTES) {
    throw new Error('Dung lượng file Excel vượt quá giới hạn cho phép (25 MB).');
  }

  const binary = atob(cleaned);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
};

export const fetchLatestSldhFromAppsScript = async (
  scriptUrl: string,
  apiToken: string,
  folderLabel = 'SOLIEU'
): Promise<{
  snapshot: DailySldhSnapshot;
  updatedAt?: string;
}> => {
  const trimmedUrl = scriptUrl.trim();
  if (!isValidAppsScriptUrl(trimmedUrl)) {
    throw new Error(
      'Đường dẫn Web App chưa hợp lệ. Đường dẫn phải bắt đầu bằng https://script.google.com/...'
    );
  }

  const trimmedToken = apiToken.trim();
  const requestUrl = new URL(trimmedUrl);
  if (trimmedToken) {
    requestUrl.searchParams.set('token', trimmedToken);
  }

  // Keep request CORS-simple (no custom headers) so Apps Script 302 redirects succeed in browsers
  let response: Response;
  try {
    response = await fetch(requestUrl.toString(), {
      method: 'GET',
      redirect: 'follow',
    });
  } catch {
    throw new Error(
      'Không thể kết nối tới Google Apps Script. Vui lòng kiểm tra kết nối mạng hoặc quyền truy cập "Bất kỳ ai" của Web App.'
    );
  }

  const rawText = await response.text();
  let payload: AppsScriptDriveResponse;
  try {
    payload = JSON.parse(rawText) as AppsScriptDriveResponse;
  } catch {
    throw new Error(
      'Phản hồi từ Google Apps Script không phải định dạng JSON. Hãy kiểm tra lại bước Triển khai Web App đã chọn "Ai có quyền truy cập: Bất kỳ ai" chưa.'
    );
  }

  if (!payload.ok) {
    if ((payload.error || '').toLowerCase().includes('unauthorized')) {
      throw new Error(
        'Mã kích hoạt đồng bộ chưa khớp với mã bạn đặt trong Google Apps Script. Vui lòng nhập đúng giá trị rồi thử lại.'
      );
    }
    throw new Error(payload.error || 'Google Apps Script trả về lỗi khi đọc thư mục SOLIEU.');
  }

  if (!payload.base64 || !payload.fileName) {
    throw new Error('Phản hồi từ Google Apps Script thiếu nội dung file Excel (base64/fileName).');
  }

  const buffer = base64ToArrayBuffer(payload.base64);
  const parsed = parseDailySldhExcelBuffer(buffer, payload.fileName);

  const normalizedKey = payload.fileName
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 88);

  const snapshot: DailySldhSnapshot = {
    ...parsed,
    id: `sldh-drive-${normalizedKey || Date.now()}`,
    sourcePath: `${folderLabel || 'SOLIEU'} / ${payload.fileName}`,
  };

  return {
    snapshot,
    updatedAt: payload.updatedAt,
  };
};
