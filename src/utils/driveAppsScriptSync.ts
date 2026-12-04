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
const MAX_CACHED_DRIVE_SNAPSHOTS = 15;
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

export interface AppsScriptDriveFileEntry {
  id?: string;
  fileId?: string;
  fileName: string;
  updatedAt?: string;
  base64?: string;
}

export interface AppsScriptDriveResponse {
  ok: boolean;
  error?: string;
  files?: AppsScriptDriveFileEntry[];
  fileName?: string;
  updatedAt?: string;
  base64?: string;
}

export interface FetchAllDriveResult {
  snapshots: DailySldhSnapshot[];
  updatedAt?: string;
  isLegacySingleFile: boolean;
  skippedFiles: string[];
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
  const cachedOnly = allSnapshots
    .filter((snap) => snap.id.startsWith('sldh-drive-') || snap.id.startsWith('sldh-upload-'))
    .slice(0, MAX_CACHED_DRIVE_SNAPSHOTS);
  for (let limit = cachedOnly.length; limit >= 0; limit--) {
    try {
      localStorage.setItem(
        DRIVE_SNAPSHOTS_CACHE_KEY,
        JSON.stringify(cachedOnly.slice(0, limit))
      );
      return;
    } catch {
      // Retry with fewer cached items if localStorage quota is tight
    }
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

export const buildDriveSnapshotId = (fileName: string): string => {
  const normalizedKey = fileName
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 88);
  return `sldh-drive-${normalizedKey || Date.now()}`;
};

const throwIfAborted = (signal?: AbortSignal) => {
  if (signal?.aborted) {
    throw new DOMException('Aborted', 'AbortError');
  }
};

const DEFAULT_FETCH_TIMEOUT_MS = 25000;

const callAppsScriptJson = async (
  requestUrl: URL,
  externalSignal?: AbortSignal,
  timeoutMs = DEFAULT_FETCH_TIMEOUT_MS
): Promise<AppsScriptDriveResponse> => {
  throwIfAborted(externalSignal);

  const localController = new AbortController();
  let timedOut = false;

  const onExternalAbort = () => {
    localController.abort();
  };
  externalSignal?.addEventListener('abort', onExternalAbort, { once: true });

  const timeoutId = window.setTimeout(() => {
    timedOut = true;
    localController.abort();
  }, timeoutMs);

  // Keep request CORS-simple (no custom headers) so Apps Script 302 redirects succeed in browsers
  let response: Response;
  try {
    response = await fetch(requestUrl.toString(), {
      method: 'GET',
      redirect: 'follow',
      signal: localController.signal,
    });
  } catch (err) {
    if (externalSignal?.aborted) {
      throw new DOMException('Aborted', 'AbortError');
    }
    if (timedOut || (err instanceof Error && err.name === 'AbortError')) {
      throw new Error(
        'Kết nối Google Apps Script quá thời gian chờ (25 giây). Vui lòng thử lại hoặc kiểm tra lại Web App.'
      );
    }
    throw new Error(
      'Không thể kết nối tới Google Apps Script. Vui lòng kiểm tra kết nối mạng hoặc quyền truy cập "Bất kỳ ai" của Web App.'
    );
  } finally {
    window.clearTimeout(timeoutId);
    externalSignal?.removeEventListener('abort', onExternalAbort);
  }

  throwIfAborted(externalSignal);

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
        'Mã kích hoạt cập nhật chưa khớp với mã bạn đặt trong Google Apps Script. Vui lòng nhập đúng giá trị rồi thử lại.'
      );
    }
    throw new Error(payload.error || 'Google Apps Script trả về lỗi khi đọc thư mục SOLIEU.');
  }

  return payload;
};

const parseEntryToSnapshot = (
  fileName: string,
  base64: string,
  folderLabel: string
): DailySldhSnapshot => {
  const buffer = base64ToArrayBuffer(base64);
  const parsed = parseDailySldhExcelBuffer(buffer, fileName);
  return {
    ...parsed,
    id: buildDriveSnapshotId(fileName),
    sourcePath: `${folderLabel || 'SOLIEU'} / ${fileName}`,
  };
};

export interface FetchDriveOptions {
  signal?: AbortSignal;
  skipSnapshotIds?: Set<string>;
  skipFileNames?: Set<string>;
}

export const fetchAllSldhFromAppsScript = async (
  scriptUrl: string,
  apiToken: string,
  folderLabel = 'SOLIEU',
  options?: FetchDriveOptions
): Promise<FetchAllDriveResult> => {
  const signal = options?.signal;
  throwIfAborted(signal);

  const trimmedUrl = scriptUrl.trim();
  if (!isValidAppsScriptUrl(trimmedUrl)) {
    throw new Error(
      'Đường dẫn Web App chưa hợp lệ. Đường dẫn phải bắt đầu bằng https://script.google.com/...'
    );
  }

  const trimmedToken = apiToken.trim();
  const folderName = folderLabel.trim() || 'SOLIEU';

  const listUrl = new URL(trimmedUrl);
  listUrl.searchParams.set('mode', 'all');
  listUrl.searchParams.set('folder', folderName);
  listUrl.searchParams.set('_ts', String(Date.now()));
  if (trimmedToken) {
    listUrl.searchParams.set('token', trimmedToken);
  }

  const payload = await callAppsScriptJson(listUrl, signal);
  throwIfAborted(signal);

  // Case 1: Multi-file list returned by Apps Script
  if (Array.isArray(payload.files)) {
    if (payload.files.length === 0) {
      throw new Error(
        `Không tìm thấy file Excel nào trong thư mục "${folderName}" trên Google Drive.`
      );
    }

    const entriesToFetch = payload.files.filter((entry) => {
      const name = (entry.fileName || '').trim();
      if (!name) return true;
      if (options?.skipFileNames?.has(name)) {
        return false;
      }
      if (options?.skipSnapshotIds?.has(buildDriveSnapshotId(name))) {
        return false;
      }
      return true;
    });

    if (entriesToFetch.length === 0) {
      return {
        snapshots: [],
        updatedAt: payload.updatedAt,
        isLegacySingleFile: false,
        skippedFiles: [],
      };
    }

    const snapshots: DailySldhSnapshot[] = [];
    const skippedFiles: string[] = [];

    // Fetch missing base64 content in concurrency batches of 3 to stay well within browser/Apps Script limits
    const BATCH_SIZE = 3;
    for (let i = 0; i < entriesToFetch.length; i += BATCH_SIZE) {
      throwIfAborted(signal);
      const batch = entriesToFetch.slice(i, i + BATCH_SIZE);
      const batchResults = await Promise.all(
        batch.map(async (entry) => {
          const entryFileName = entry.fileName || '';
          try {
            throwIfAborted(signal);
            if (entry.base64 && entryFileName) {
              return {
                snapshot: parseEntryToSnapshot(entryFileName, entry.base64, folderName),
                skipped: null,
              };
            }

            const remoteFileId = entry.id || entry.fileId;
            if (!remoteFileId) {
              return { snapshot: null, skipped: entryFileName || 'unknown' };
            }

            const fileUrl = new URL(trimmedUrl);
            fileUrl.searchParams.set('mode', 'file');
            fileUrl.searchParams.set('fileId', remoteFileId);
            fileUrl.searchParams.set('folder', folderName);
            fileUrl.searchParams.set('_ts', String(Date.now()));
            if (trimmedToken) {
              fileUrl.searchParams.set('token', trimmedToken);
            }

            const filePayload = await callAppsScriptJson(fileUrl, signal);
            const resolvedName = filePayload.fileName || entryFileName;
            if (!filePayload.base64 || !resolvedName) {
              return { snapshot: null, skipped: resolvedName || remoteFileId };
            }

            return {
              snapshot: parseEntryToSnapshot(resolvedName, filePayload.base64, folderName),
              skipped: null,
            };
          } catch (err) {
            if (err instanceof Error && err.name === 'AbortError') {
              throw err;
            }
            return { snapshot: null, skipped: entryFileName || 'unknown' };
          }
        })
      );

      for (const item of batchResults) {
        if (item.snapshot) {
          snapshots.push(item.snapshot);
        } else if (item.skipped) {
          skippedFiles.push(item.skipped);
        }
      }
    }

    throwIfAborted(signal);

    if (snapshots.length === 0) {
      throw new Error(
        `Không đọc được nội dung file Excel nào trong thư mục "${folderName}".`
      );
    }

    return {
      snapshots,
      updatedAt: payload.updatedAt,
      isLegacySingleFile: false,
      skippedFiles,
    };
  }

  // Case 2: Legacy single-file response ({ ok: true, fileName, base64 })
  if (!payload.base64 || !payload.fileName) {
    throw new Error('Phản hồi từ Google Apps Script thiếu nội dung file Excel (files/base64).');
  }

  const snapshot = parseEntryToSnapshot(payload.fileName, payload.base64, folderName);
  return {
    snapshots: [snapshot],
    updatedAt: payload.updatedAt,
    isLegacySingleFile: true,
    skippedFiles: [],
  };
};

export const fetchLatestSldhFromAppsScript = async (
  scriptUrl: string,
  apiToken: string,
  folderLabel = 'SOLIEU'
): Promise<{
  snapshot: DailySldhSnapshot;
  updatedAt?: string;
}> => {
  const result = await fetchAllSldhFromAppsScript(scriptUrl, apiToken, folderLabel);
  return {
    snapshot: result.snapshots[0],
    updatedAt: result.updatedAt,
  };
};
