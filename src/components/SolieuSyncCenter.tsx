import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Link2,
  RefreshCw,
  Square,
  Upload,
  X,
} from 'lucide-react';
import {
  DailySldhSnapshot,
  formatSldhNumber,
  TomTatRow,
} from '../utils/sldhParserAndAggregator';
import { DriveSyncConfig } from '../utils/driveAppsScriptSync';
import {
  formatVnDate,
  normalizeVnDate,
  parseVnDate,
} from '../utils/dateUtils';

const ARCHIVE_PAGE_SIZE = 15;

const normalizeTimeInput = (raw: string, fallback = '07:30'): string => {
  const cleaned = raw.trim().replace(/[^\d:]/g, '');
  if (!cleaned) return fallback;
  let hh = 0;
  let mm = 0;
  if (cleaned.includes(':')) {
    const [hStr, mStr] = cleaned.split(':');
    hh = Number(hStr || '0');
    mm = Number((mStr || '0').slice(0, 2));
  } else if (cleaned.length <= 2) {
    hh = Number(cleaned);
    mm = 0;
  } else if (cleaned.length === 3) {
    hh = Number(cleaned.slice(0, 1));
    mm = Number(cleaned.slice(1, 3));
  } else {
    hh = Number(cleaned.slice(0, 2));
    mm = Number(cleaned.slice(2, 4));
  }
  if (Number.isNaN(hh) || Number.isNaN(mm)) return fallback;
  const clampedH = Math.max(0, Math.min(23, hh));
  const clampedM = Math.max(0, Math.min(59, mm));
  return `${String(clampedH).padStart(2, '0')}:${String(clampedM).padStart(2, '0')}`;
};

export interface SaveConfigResult {
  cloudSaved: boolean;
  errorMessage?: string;
}

export interface SyncDriveResult {
  totalFetched: number;
  appliedCount: number;
  appliedSnapshots: DailySldhSnapshot[];
  flaggedCount: number;
  isLegacySingleFile: boolean;
  skippedFiles: string[];
}

interface SolieuSyncCenterProps {
  snapshots: DailySldhSnapshot[];
  activeSnapshotId: string;
  driveSyncConfig: DriveSyncConfig;
  isAutoSyncingDrive: boolean;
  onSelectSnapshot: (snap: DailySldhSnapshot) => void;
  onDeleteSnapshot: (snapshotId: string) => Promise<void>;
  onUpdateDriveSyncConfig: (nextConfig: DriveSyncConfig) => Promise<SaveConfigResult>;
  onSyncFromDrive: (
    overrideConfig?: DriveSyncConfig,
    source?: 'manual' | 'auto'
  ) => Promise<SyncDriveResult>;
  onCancelDriveSync: () => void;
  onImportLocalFiles: (files: File[]) => Promise<SyncDriveResult>;
}

interface QuickIndicatorConfig {
  stt: number;
  label: string;
  isPercent?: boolean;
  isCeiling?: boolean;
}

const QUICK_VIEW_INDICATORS: QuickIndicatorConfig[] = [
  { stt: 1, label: '01. Nguồn vốn' },
  { stt: 3, label: '02. Dư nợ' },
  { stt: 7, label: '03. Tỷ lệ nợ xấu', isPercent: true, isCeiling: true },
  { stt: 11, label: '04. Thu dịch vụ' },
  { stt: 10, label: '05. Trích lập dự phòng', isCeiling: true },
  { stt: 9, label: '06. Thu nợ XLRR' },
  { stt: 12, label: '07. Chênh lệch tài chính sau trích lập dự phòng' },
];

const MINI_CALENDAR_WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export const SolieuSyncCenter: React.FC<SolieuSyncCenterProps> = ({
  snapshots,
  activeSnapshotId,
  driveSyncConfig,
  isAutoSyncingDrive,
  onSelectSnapshot,
  onDeleteSnapshot,
  onUpdateDriveSyncConfig,
  onSyncFromDrive,
  onCancelDriveSync,
  onImportLocalFiles,
}) => {
  const [scriptUrl, setScriptUrl] = useState<string>(driveSyncConfig.scriptUrl);
  const [apiToken, setApiToken] = useState<string>(driveSyncConfig.apiToken);
  const [showToken, setShowToken] = useState<boolean>(false);
  const [syncNotice, setSyncNotice] = useState<{ id: number; text: string } | null>(null);
  const [syncCountdown, setSyncCountdown] = useState<number>(0);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [isUploadingFiles, setIsUploadingFiles] = useState<boolean>(false);
  const [isSavingConfig, setIsSavingConfig] = useState<boolean>(false);
  const [localTime, setLocalTime] = useState<string>(driveSyncConfig.autoSyncTime);
  const [localPath, setLocalPath] = useState<string>(driveSyncConfig.driveFolderPath);
  const [localAuto, setLocalAuto] = useState<boolean>(driveSyncConfig.autoSyncEnabled);
  const [archivePage, setArchivePage] = useState<number>(1);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const [isCalendarOpen, setIsCalendarOpen] = useState<boolean>(false);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => {
    const active = snapshots.find((s) => s.id === activeSnapshotId) || snapshots[0];
    const parsed = active ? parseVnDate(active.reportDate) : null;
    const base = parsed || new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const calendarPopoverRef = useRef<HTMLDivElement | null>(null);

  const isConfigChanged = useMemo(() => {
    return (
      scriptUrl.trim() !== driveSyncConfig.scriptUrl.trim() ||
      apiToken.trim() !== driveSyncConfig.apiToken.trim() ||
      localTime.trim() !== driveSyncConfig.autoSyncTime.trim() ||
      localPath.trim() !== driveSyncConfig.driveFolderPath.trim() ||
      localAuto !== driveSyncConfig.autoSyncEnabled
    );
  }, [scriptUrl, apiToken, localTime, localPath, localAuto, driveSyncConfig]);

  useEffect(() => {
    setScriptUrl(driveSyncConfig.scriptUrl);
    setApiToken(driveSyncConfig.apiToken);
    setLocalTime(driveSyncConfig.autoSyncTime);
    setLocalPath(driveSyncConfig.driveFolderPath);
    setLocalAuto(driveSyncConfig.autoSyncEnabled);
  }, [driveSyncConfig]);

  // Close calendar popover when clicking outside
  useEffect(() => {
    if (!isCalendarOpen) return;
    const handleOutsideClick = (ev: MouseEvent) => {
      if (
        calendarPopoverRef.current &&
        !calendarPopoverRef.current.contains(ev.target as Node)
      ) {
        setIsCalendarOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isCalendarOpen]);

  // Auto-dismiss sync notice after 10s with live countdown
  useEffect(() => {
    if (!syncNotice) {
      setSyncCountdown(0);
      return;
    }
    setSyncCountdown(10);
    let remaining = 10;
    const intervalId = window.setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        window.clearInterval(intervalId);
        setSyncNotice(null);
        setSyncCountdown(0);
      } else {
        setSyncCountdown(remaining);
      }
    }, 1000);
    return () => window.clearInterval(intervalId);
  }, [syncNotice?.id]);

  const selectedSnapshot = useMemo(
    () => snapshots.find((s) => s.id === activeSnapshotId) || snapshots[0] || null,
    [snapshots, activeSnapshotId]
  );

  useEffect(() => {
    if (!selectedSnapshot) return;
    const parsed = parseVnDate(selectedSnapshot.reportDate);
    if (parsed) {
      setCalendarMonth(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
    }
  }, [selectedSnapshot?.id, selectedSnapshot?.reportDate]);

  const snapshotsByDate = useMemo(() => {
    const map = new Map<string, DailySldhSnapshot>();
    for (const snap of snapshots) {
      const key = normalizeVnDate(snap.reportDate);
      if (!map.has(key)) {
        map.set(key, snap);
      }
    }
    return map;
  }, [snapshots]);

  const calendarCells = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    // Monday-first offset: Mon=0..Sun=6
    const startOffset = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1;
    const cells: (Date | null)[] = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push(new Date(year, month, day));
    }
    return cells;
  }, [calendarMonth]);

  const busy = isSyncing || isAutoSyncingDrive || isSavingConfig || isUploadingFiles;

  const buildCurrentFormConfig = (): DriveSyncConfig => ({
    ...driveSyncConfig,
    scriptUrl: scriptUrl.trim(),
    apiToken: apiToken.trim(),
    autoSyncEnabled: localAuto,
    autoSyncTime: normalizeTimeInput(localTime, '07:30'),
    driveFolderPath: localPath.trim() || 'SOLIEU',
  });

  const handleSelectSnapshotAndJumpPage = (snap: DailySldhSnapshot) => {
    onSelectSnapshot(snap);
    const idx = snapshots.findIndex((s) => s.id === snap.id);
    if (idx >= 0) {
      setArchivePage(Math.floor(idx / ARCHIVE_PAGE_SIZE) + 1);
    }
  };

  const showSyncMessage = (text: string) => {
    setSyncNotice({ id: Date.now(), text });
  };

  const handleConfirmDelete = async (e: React.MouseEvent, snap: DailySldhSnapshot) => {
    e.stopPropagation();
    setSyncError(null);
    setSyncNotice(null);
    setDeletingId(snap.id);
    try {
      await onDeleteSnapshot(snap.id);
      setConfirmDeleteId(null);
      showSyncMessage(`Đã xóa dữ liệu file "${snap.fileName}" (${snap.reportDate}) khỏi hệ thống.`);
    } catch {
      setSyncError(`Không thể xóa dữ liệu file "${snap.fileName}". Vui lòng thử lại.`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSyncError(null);
    setSyncNotice(null);
    setIsSavingConfig(true);
    try {
      const nextConfig = buildCurrentFormConfig();
      const result = await onUpdateDriveSyncConfig(nextConfig);
      if (result.cloudSaved) {
        showSyncMessage(
          `Đã lưu cấu hình đồng bộ (thư mục "${nextConfig.driveFolderPath}", tự đồng bộ hàng ngày lúc ${nextConfig.autoSyncTime}).`
        );
      } else {
        showSyncMessage(
          `Đã lưu cấu hình trên trình duyệt (lúc ${nextConfig.autoSyncTime}). ${result.errorMessage || ''}`
        );
      }
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleSyncDriveNow = async () => {
    setSyncError(null);
    setSyncNotice(null);
    setIsSyncing(true);

    try {
      const nextConfig = buildCurrentFormConfig();
      await onUpdateDriveSyncConfig(nextConfig);
      const res = await onSyncFromDrive(nextConfig, 'manual');
      const parts: string[] = [];
      if (res.appliedCount > 0) {
        parts.push(
          `Đã đồng bộ ${res.appliedCount}/${res.totalFetched} file từ thư mục ${nextConfig.driveFolderPath} trên Google Drive.`
        );
      }
      if (res.flaggedCount > 0) {
        parts.push(
          `${res.flaggedCount} file bị trùng ngày hoặc rơi vào Thứ 7/CN đang chờ xác nhận.`
        );
      }
      if (res.skippedFiles.length > 0) {
        parts.push(
          `Bỏ qua ${res.skippedFiles.length} file không đọc được (${res.skippedFiles.join(', ')}).`
        );
      }
      if (res.isLegacySingleFile) {
        parts.push(
          'Lưu ý: Apps Script hiện tại chỉ trả về 1 file. Để lấy toàn bộ file trong thư mục, hãy cập nhật code Google Apps Script (file google-apps-script/Code.gs).'
        );
      }
      showSyncMessage(
        parts.join(' ') || `Đã kiểm tra thư mục ${nextConfig.driveFolderPath} trên Google Drive.`
      );
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') {
        showSyncMessage('Đã dừng đồng bộ dữ liệu từ Google Drive.');
        return;
      }
      const msg =
        err instanceof Error
          ? err.message
          : 'Không thể kết nối Google Apps Script. Vui lòng kiểm tra lại cấu hình.';
      setSyncError(msg);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = e.target.files;
    if (!fileList || fileList.length === 0) return;
    const files = Array.from(fileList);
    e.target.value = '';

    setSyncError(null);
    setSyncNotice(null);
    setIsUploadingFiles(true);
    try {
      const res = await onImportLocalFiles(files);
      const parts: string[] = [];
      if (res.appliedCount > 0) {
        parts.push(`Đã load và nạp thành công ${res.appliedCount}/${res.totalFetched} file Excel.`);
      }
      if (res.flaggedCount > 0) {
        parts.push(
          `${res.flaggedCount} file bị trùng ngày hoặc rơi vào Thứ 7/CN đang chờ xác nhận.`
        );
      }
      if (res.skippedFiles.length > 0) {
        parts.push(`Bỏ qua ${res.skippedFiles.length} file lỗi (${res.skippedFiles.join(', ')}).`);
      }
      showSyncMessage(parts.join(' ') || 'Đã kiểm tra danh sách file đã chọn.');
    } catch (err: unknown) {
      setSyncError(
        err instanceof Error ? err.message : 'Không thể đọc file Excel đã chọn. Vui lòng thử lại.'
      );
    } finally {
      setIsUploadingFiles(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(snapshots.length / ARCHIVE_PAGE_SIZE));
  const safePage = Math.min(archivePage, totalPages);
  const pageSnapshots = snapshots.slice(
    (safePage - 1) * ARCHIVE_PAGE_SIZE,
    safePage * ARCHIVE_PAGE_SIZE
  );
  const startItem = snapshots.length === 0 ? 0 : (safePage - 1) * ARCHIVE_PAGE_SIZE + 1;
  const endItem = Math.min(safePage * ARCHIVE_PAGE_SIZE, snapshots.length);

  const quickViewRows = useMemo(() => {
    if (!selectedSnapshot) return [];
    const byStt = new Map<number, TomTatRow>();
    for (const r of selectedSnapshot.tomTatRows) {
      byStt.set(r.stt, r);
    }
    return QUICK_VIEW_INDICATORS.map((cfg) => {
      const row = byStt.get(cfg.stt);
      const val = row?.ngayHomNay ?? 0;
      const plan = row?.khNamNay ?? 0;
      const execPct =
        plan > 0
          ? Number(((val / plan) * 100).toFixed(2))
          : (row?.soKeHoachNamPct ?? 0);
      return {
        ...cfg,
        row,
        val,
        plan,
        execPct,
      };
    });
  }, [selectedSnapshot]);

  return (
    <div className="space-y-6">
      <section className="bg-white border border-neutral-200 rounded-xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-5">
          <h2 className="text-lg sm:text-xl font-bold text-[#A61C3C] uppercase tabular-nums">
            QUẢN LÝ DỮ LIỆU
          </h2>
        </div>

        {syncNotice && (
          <div className="p-4 bg-[#0E7C47]/10 border border-[#0E7C47]/30 rounded-lg flex flex-wrap items-center justify-between gap-3 text-xs text-[#0E7C47] font-medium">
            <div className="flex items-center gap-3 min-w-0">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{syncNotice.text}</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span className="px-2 py-0.5 rounded bg-[#0E7C47]/15 font-mono text-[11px] font-semibold tabular-nums">
                Tự tắt sau {syncCountdown}s
              </span>
              <button
                type="button"
                onClick={() => setSyncNotice(null)}
                className="p-1 rounded hover:bg-[#0E7C47]/15 transition-colors cursor-pointer"
                aria-label="Đóng thông báo"
                title="Đóng thông báo"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {syncError && (
          <div className="p-4 bg-[#DC2626]/10 border border-[#DC2626]/30 rounded-lg text-xs text-[#DC2626] font-medium">
            {syncError}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Panel: Nhật ký dữ liệu */}
          <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col h-full">
            <div className="px-5 py-4 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3 bg-[#F8F9FA]">
              <h3 className="text-base font-bold text-neutral-900">
                Nhật ký dữ liệu
              </h3>
            </div>

            <div className="overflow-x-auto flex-1">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 bg-[#F8F9FA] text-[11px] font-semibold text-neutral-600">
                    <th className="py-2 px-3">Tên file</th>
                    <th className="py-2 px-3">Ngày số liệu</th>
                    <th className="py-2 px-3">Ngày cập nhật</th>
                    <th className="py-2 px-3 text-right">Số dòng chi tiết</th>
                    <th className="py-2 px-3 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 text-xs">
                  {pageSnapshots.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-8 px-3 text-center text-neutral-500">
                        Chưa có số liệu. Hãy đồng bộ từ Google Drive hoặc bấm Load file.
                      </td>
                    </tr>
                  ) : (
                    pageSnapshots.map((snap) => {
                      const isCurrent = snap.id === selectedSnapshot?.id;
                      const isConfirming = confirmDeleteId === snap.id;
                      const isDeletingThis = deletingId === snap.id;
                      return (
                        <tr
                          key={snap.id}
                          onClick={() => onSelectSnapshot(snap)}
                          className={`hover:bg-neutral-50 transition-colors cursor-pointer ${
                            isCurrent ? 'bg-[#A61C3C]/[0.06]' : ''
                          }`}
                        >
                          <td className="py-1.5 px-3 font-mono font-medium text-neutral-900">
                            <div className="flex items-center gap-1.5">
                              <FileSpreadsheet className="w-3.5 h-3.5 text-[#0E7C47] shrink-0" />
                              <span className={isCurrent ? 'font-bold text-[#A61C3C]' : ''}>
                                {snap.fileName}
                              </span>
                            </div>
                          </td>
                          <td className="py-1.5 px-3 font-mono font-semibold text-[#A61C3C] tabular-nums whitespace-nowrap">
                            {snap.reportDate}
                          </td>
                          <td className="py-1.5 px-3 font-mono text-neutral-600 tabular-nums whitespace-nowrap">
                            {snap.syncedAt || '—'}
                          </td>
                          <td className="py-1.5 px-3 text-right font-mono tabular-nums text-neutral-700 whitespace-nowrap">
                            {snap.detailRows.length} dòng
                          </td>
                          <td
                            className="py-1.5 px-3 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {isConfirming ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isDeletingThis}
                                  onClick={(e) => void handleConfirmDelete(e, snap)}
                                  className="px-2 py-0.5 text-[11px] font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 rounded transition-colors cursor-pointer"
                                >
                                  {isDeletingThis ? 'Đang xóa...' : 'Xác nhận'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isDeletingThis}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setConfirmDeleteId(null);
                                  }}
                                  className="px-2 py-0.5 text-[11px] font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded transition-colors cursor-pointer"
                                >
                                  Hủy
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setConfirmDeleteId(snap.id);
                                }}
                                className="px-2.5 py-0.5 text-[11px] font-medium text-[#DC2626] bg-[#DC2626]/10 hover:bg-[#DC2626] hover:text-white rounded transition-colors cursor-pointer"
                              >
                                Xóa
                              </button>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination Bar (10 rows per page) + Quick Calendar Button next to Trước */}
            <div className="mt-auto px-5 py-3 bg-[#F8F9FA] border-t border-neutral-200 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-600 relative">
              <div>
                Hiển thị <strong className="font-mono text-neutral-900">{startItem}–{endItem}</strong> trên tổng số{' '}
                <strong className="font-mono text-neutral-900">{snapshots.length}</strong> kỳ
              </div>

              <div className="flex items-center gap-1.5" ref={calendarPopoverRef}>
                {/* Quick Calendar Picker Button */}
                <div className="relative">
                  <button
                    type="button"
                    disabled={snapshots.length === 0}
                    onClick={() => setIsCalendarOpen((prev) => !prev)}
                    className={`px-2.5 py-1 border rounded-md flex items-center gap-1 cursor-pointer disabled:opacity-40 transition-colors ${
                      isCalendarOpen
                        ? 'bg-[#A61C3C] text-white border-[#A61C3C]'
                        : 'bg-white border-neutral-300 text-neutral-700 hover:bg-neutral-100'
                    }`}
                    title="Chọn nhanh ngày số liệu trên lịch"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Lịch</span>
                  </button>

                  {isCalendarOpen && (
                    <div className="absolute right-0 bottom-full mb-2 w-72 bg-white border border-neutral-200 rounded-xl shadow-xl p-3.5 z-40 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setCalendarMonth(
                              (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                            )
                          }
                          className="p-1 rounded hover:bg-neutral-100 text-neutral-700 cursor-pointer"
                          aria-label="Tháng trước"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <span className="text-xs font-bold text-neutral-900">
                          Tháng {String(calendarMonth.getMonth() + 1).padStart(2, '0')}/
                          {calendarMonth.getFullYear()}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setCalendarMonth(
                              (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                            )
                          }
                          className="p-1 rounded hover:bg-neutral-100 text-neutral-700 cursor-pointer"
                          aria-label="Tháng sau"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-neutral-500">
                        {MINI_CALENDAR_WEEKDAYS.map((wd) => (
                          <div key={wd} className="py-1">
                            {wd}
                          </div>
                        ))}
                      </div>

                      <div className="grid grid-cols-7 gap-1 text-center text-[11px]">
                        {calendarCells.map((cellDate, idx) => {
                          if (!cellDate) {
                            return <div key={`empty-${idx}`} className="h-7" />;
                          }
                          const key = formatVnDate(cellDate);
                          const snap = snapshotsByDate.get(key);
                          const isSelected = Boolean(
                            selectedSnapshot &&
                              normalizeVnDate(selectedSnapshot.reportDate) === key
                          );
                          return (
                            <button
                              key={key}
                              type="button"
                              disabled={!snap}
                              onClick={() => {
                                if (!snap) return;
                                handleSelectSnapshotAndJumpPage(snap);
                                setIsCalendarOpen(false);
                              }}
                              title={snap ? `${key} — ${snap.fileName}` : `${key} (Chưa có dữ liệu)`}
                              className={`h-7 rounded-md font-mono tabular-nums flex flex-col items-center justify-center relative transition-colors ${
                                isSelected
                                  ? 'bg-[#A61C3C] text-white font-bold cursor-pointer'
                                  : snap
                                  ? 'bg-[#0E7C47]/10 text-[#0E7C47] font-semibold hover:bg-[#A61C3C] hover:text-white cursor-pointer'
                                  : 'text-neutral-300 cursor-default'
                              }`}
                            >
                              <span>{cellDate.getDate()}</span>
                            </button>
                          );
                        })}
                      </div>

                      <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-[10px] text-neutral-500">
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2 h-2 rounded-sm bg-[#0E7C47]/30 inline-block" />
                          Ngày có số liệu
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <span className="w-2 h-2 rounded-sm bg-[#A61C3C] inline-block" />
                          Đang chọn
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setArchivePage(Math.max(1, safePage - 1))}
                  className="px-2.5 py-1 bg-white border border-neutral-300 rounded-md hover:bg-neutral-100 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>Trước</span>
                </button>
                {Array.from({ length: totalPages }, (_, idx) => idx + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setArchivePage(pageNum)}
                    className={`px-2.5 py-1 rounded-md font-mono cursor-pointer ${
                      pageNum === safePage
                        ? 'bg-[#A61C3C] text-white font-semibold'
                        : 'bg-white border border-neutral-300 text-neutral-700 hover:bg-neutral-100'
                    }`}
                  >
                    {pageNum}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setArchivePage(Math.min(totalPages, safePage + 1))}
                  className="px-2.5 py-1 bg-white border border-neutral-300 rounded-md hover:bg-neutral-100 disabled:opacity-40 flex items-center gap-1 cursor-pointer"
                >
                  <span>Sau</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Column: Cập nhật dữ liệu tự động + Xem nhanh (total height matches Nhật ký dữ liệu) */}
          <div className="lg:col-span-5 flex flex-col gap-5 h-full">
            {/* Top Card: Cập nhật dữ liệu tự động */}
            <div className="bg-[#F8F9FA] border border-neutral-200 rounded-xl overflow-hidden flex flex-col">
              <div className="px-5 py-4 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-2 bg-[#F8F9FA]">
                <h3 className="text-base font-bold text-neutral-900">
                  Cập nhật dữ liệu tự động
                </h3>

                <div className="flex items-center gap-2">
                  <input
                    ref={fileInputRef}
                    type="file"
                    multiple
                    accept=".xlsx,.xls,.csv"
                    onChange={(e) => void handleFilesSelected(e)}
                    className="hidden"
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 text-xs font-semibold text-white bg-[#A61C3C] hover:bg-[#8C1531] disabled:opacity-60 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>{isUploadingFiles ? 'Đang load...' : 'Load dữ liệu thủ công'}</span>
                  </button>
                </div>
              </div>

              <form
                onSubmit={(e) => void handleSaveSchedule(e)}
                className="p-5 flex flex-col space-y-3.5"
              >
                <div className="space-y-3 text-xs">
                  <div>
                    <label className="block text-neutral-600 mb-1">
                      Đường dẫn Google Apps Script Web App
                    </label>
                    <div className="relative">
                      <Link2 className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="url"
                        value={scriptUrl}
                        onChange={(e) => setScriptUrl(e.target.value)}
                        placeholder="https://script.google.com/macros/s/.../exec"
                        className="w-full pl-8 pr-3 py-1.5 bg-white border border-neutral-300 rounded-lg font-mono text-xs"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                    <div className="sm:col-span-6 min-w-0">
                      <label className="block text-neutral-600 mb-1">
                        Mã kích hoạt cập nhật
                      </label>
                      <div className="relative">
                        <KeyRound className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type={showToken ? 'text' : 'password'}
                          value={apiToken}
                          onChange={(e) => setApiToken(e.target.value)}
                          placeholder="Nhập mã kích hoạt cập nhật..."
                          className="w-full min-w-0 pl-8 pr-9 py-1.5 bg-white border border-neutral-300 rounded-lg font-mono text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => setShowToken(!showToken)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                          aria-label="Hiện hoặc ẩn mã kích hoạt cập nhật"
                        >
                          {showToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    <div className="sm:col-span-3 min-w-0">
                      <label className="block text-neutral-600 mb-1">Thư mục Drive</label>
                      <input
                        type="text"
                        value={localPath}
                        onChange={(e) => setLocalPath(e.target.value)}
                        className="w-full min-w-0 px-3 py-1.5 bg-white border border-neutral-300 rounded-lg font-mono text-xs"
                      />
                    </div>

                    <div className="sm:col-span-3 min-w-0">
                      <label className="block text-neutral-600 mb-1">Giờ thực hiện</label>
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={5}
                        placeholder="07:30"
                        value={localTime}
                        onChange={(e) =>
                          setLocalTime(e.target.value.replace(/[^\d:]/g, '').slice(0, 5))
                        }
                        onBlur={() => setLocalTime((prev) => normalizeTimeInput(prev, '07:30'))}
                        className="w-full min-w-0 px-3 py-1.5 bg-white border border-neutral-300 rounded-lg font-mono text-xs tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-0.5">
                    <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={localAuto}
                        onChange={(e) => setLocalAuto(e.target.checked)}
                        className="accent-[#A61C3C]"
                      />
                      <span>Tự cập nhật dữ liệu khi mở trang và theo giờ</span>
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-3 border-t border-neutral-200">
                  {isSyncing || isAutoSyncingDrive ? (
                    <>
                      <div className="flex-1 min-w-[180px] py-2 px-4 text-xs font-semibold text-white bg-[#0E7C47]/85 rounded-lg flex items-center justify-center gap-2">
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        <span>Đang tải từ Google Drive...</span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onCancelDriveSync();
                          setIsSyncing(false);
                          setSyncError(null);
                          showSyncMessage('Đã dừng đồng bộ dữ liệu từ Google Drive.');
                        }}
                        className="px-4 py-2 text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <Square className="w-3 h-3 fill-current" />
                        <span>Dừng</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleSyncDriveNow()}
                      disabled={busy}
                      className="flex-1 min-w-[180px] py-2 px-4 text-xs font-semibold text-white bg-[#0E7C47] hover:bg-[#0B6338] disabled:opacity-60 rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Cập nhật từ Drive</span>
                    </button>
                  )}
                  {(isConfigChanged || isSavingConfig) && (
                    <button
                      type="submit"
                      disabled={isSavingConfig || isUploadingFiles}
                      className="px-4 py-2 text-xs font-medium text-neutral-800 bg-white border border-neutral-300 hover:bg-neutral-100 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      {isSavingConfig ? 'Đang lưu...' : 'Lưu cấu hình'}
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* Bottom Card: Xem nhanh (7 key indicators from Tổng quan) */}
            <div className="bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col flex-1">
              <div className="px-5 py-3.5 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-2 bg-[#F8F9FA]">
                <h3 className="text-base font-bold text-neutral-900">
                  Xem nhanh
                </h3>
                {selectedSnapshot && (
                  <span className="font-mono text-xs font-semibold text-[#A61C3C] tabular-nums">
                    Ngày {selectedSnapshot.reportDate}
                  </span>
                )}
              </div>

              <div className="flex-1 flex flex-col justify-center">
                {!selectedSnapshot ? (
                  <div className="p-6 text-center text-xs text-neutral-500">
                    Chưa có số liệu để xem nhanh.
                  </div>
                ) : (
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-neutral-200 bg-[#F8F9FA]/60 text-[11px] font-semibold text-neutral-600">
                        <th className="py-1.5 px-4">Chỉ tiêu tổng quan</th>
                        <th className="py-1.5 px-3 text-right">Thực hiện</th>
                        <th className="py-1.5 px-4 text-right">% KH năm</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100 text-xs">
                      {quickViewRows.map((item) => (
                        <tr key={item.stt} className="hover:bg-neutral-50/70">
                          <td className="py-1.5 px-4 font-medium text-neutral-800">
                            {item.label}
                          </td>
                          <td className="py-1.5 px-3 text-right font-mono font-semibold text-neutral-900 tabular-nums whitespace-nowrap">
                            {item.isPercent
                              ? formatSldhNumber(item.val, 2, true)
                              : `${formatSldhNumber(item.val)} trđ`}
                          </td>
                          <td
                            className={`py-1.5 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                              item.isCeiling
                                ? item.execPct <= 100
                                  ? 'text-[#0E7C47]'
                                  : 'text-[#DC2626]'
                                : item.execPct >= 85
                                  ? 'text-[#0E7C47]'
                                  : 'text-[#A61C3C]'
                            }`}
                          >
                            {formatSldhNumber(item.execPct, 2, true)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
