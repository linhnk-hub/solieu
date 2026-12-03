import React, { useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  FileSpreadsheet,
  KeyRound,
  Link2,
  RefreshCw,
  Upload,
} from 'lucide-react';
import { DailySldhSnapshot } from '../utils/sldhParserAndAggregator';
import { DriveSyncConfig } from '../utils/driveAppsScriptSync';

const ARCHIVE_PAGE_SIZE = 10;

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
  onImportLocalFiles: (files: File[]) => Promise<SyncDriveResult>;
}

export const SolieuSyncCenter: React.FC<SolieuSyncCenterProps> = ({
  snapshots,
  activeSnapshotId,
  driveSyncConfig,
  isAutoSyncingDrive,
  onSelectSnapshot,
  onDeleteSnapshot,
  onUpdateDriveSyncConfig,
  onSyncFromDrive,
  onImportLocalFiles,
}) => {
  const [scriptUrl, setScriptUrl] = useState<string>(driveSyncConfig.scriptUrl);
  const [apiToken, setApiToken] = useState<string>(driveSyncConfig.apiToken);
  const [showToken, setShowToken] = useState<boolean>(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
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
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setScriptUrl(driveSyncConfig.scriptUrl);
    setApiToken(driveSyncConfig.apiToken);
    setLocalTime(driveSyncConfig.autoSyncTime);
    setLocalPath(driveSyncConfig.driveFolderPath);
    setLocalAuto(driveSyncConfig.autoSyncEnabled);
  }, [driveSyncConfig]);

  const busy = isSyncing || isAutoSyncingDrive || isSavingConfig || isUploadingFiles;

  const buildCurrentFormConfig = (): DriveSyncConfig => ({
    ...driveSyncConfig,
    scriptUrl: scriptUrl.trim(),
    apiToken: apiToken.trim(),
    autoSyncEnabled: localAuto,
    autoSyncTime: localTime || '07:30',
    driveFolderPath: localPath.trim() || 'SOLIEU',
  });

  const handleConfirmDelete = async (e: React.MouseEvent, snap: DailySldhSnapshot) => {
    e.stopPropagation();
    setSyncError(null);
    setSyncMessage(null);
    setDeletingId(snap.id);
    try {
      await onDeleteSnapshot(snap.id);
      setConfirmDeleteId(null);
      setSyncMessage(`Đã xóa dữ liệu file "${snap.fileName}" (${snap.reportDate}) khỏi hệ thống.`);
    } catch {
      setSyncError(`Không thể xóa dữ liệu file "${snap.fileName}". Vui lòng thử lại.`);
    } finally {
      setDeletingId(null);
    }
  };

  const handleSaveSchedule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSyncError(null);
    setSyncMessage(null);
    setIsSavingConfig(true);
    try {
      const nextConfig = buildCurrentFormConfig();
      const result = await onUpdateDriveSyncConfig(nextConfig);
      if (result.cloudSaved) {
        setSyncMessage(
          `Đã lưu cấu hình đồng bộ (thư mục "${nextConfig.driveFolderPath}", tự đồng bộ hàng ngày lúc ${nextConfig.autoSyncTime}).`
        );
      } else {
        setSyncMessage(
          `Đã lưu cấu hình trên trình duyệt (lúc ${nextConfig.autoSyncTime}). ${result.errorMessage || ''}`
        );
      }
    } finally {
      setIsSavingConfig(false);
    }
  };

  const handleSyncDriveNow = async () => {
    setSyncError(null);
    setSyncMessage(null);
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
        parts.push(`Bỏ qua ${res.skippedFiles.length} file không đọc được (${res.skippedFiles.join(', ')}).`);
      }
      if (res.isLegacySingleFile) {
        parts.push(
          'Lưu ý: Apps Script hiện tại chỉ trả về 1 file. Để lấy toàn bộ file trong thư mục, hãy cập nhật code Google Apps Script (file google-apps-script/Code.gs).'
        );
      }
      setSyncMessage(
        parts.join(' ') || `Đã kiểm tra thư mục ${nextConfig.driveFolderPath} trên Google Drive.`
      );
    } catch (err: unknown) {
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
    setSyncMessage(null);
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
      setSyncMessage(parts.join(' ') || 'Đã kiểm tra danh sách file đã chọn.');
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

  return (
    <div className="space-y-6">
      <section className="bg-white border border-neutral-200 rounded-xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-5">
          <h2 className="text-xl font-bold text-neutral-900">Quản lý dữ liệu</h2>

          <div className="flex items-center gap-2.5">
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
              className="px-4 py-2 text-xs font-semibold text-white bg-[#A61C3C] hover:bg-[#8C1531] disabled:opacity-60 rounded-lg transition-colors inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>{isUploadingFiles ? 'Đang load file...' : 'Load file'}</span>
            </button>
          </div>
        </div>

        {syncMessage && (
          <div className="p-4 bg-[#0E7C47]/10 border border-[#0E7C47]/30 rounded-lg flex items-center gap-3 text-xs text-[#0E7C47] font-medium">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{syncMessage}</span>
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
                    <th className="py-3 px-4">Tên file</th>
                    <th className="py-3 px-4">Ngày số liệu</th>
                    <th className="py-3 px-4 text-right">Số dòng chi tiết</th>
                    <th className="py-3 px-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 text-xs">
                  {pageSnapshots.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 px-4 text-center text-neutral-500">
                        Chưa có số liệu. Hãy đồng bộ từ Google Drive.
                      </td>
                    </tr>
                  ) : (
                    pageSnapshots.map((snap) => {
                      const isCurrent = snap.id === activeSnapshotId;
                      const isConfirming = confirmDeleteId === snap.id;
                      const isDeletingThis = deletingId === snap.id;
                      return (
                        <tr
                          key={snap.id}
                          onClick={() => onSelectSnapshot(snap)}
                          className={`hover:bg-neutral-50 transition-colors cursor-pointer ${
                            isCurrent ? 'bg-[#A61C3C]/[0.05]' : ''
                          }`}
                        >
                          <td className="py-3 px-4 font-mono font-medium text-neutral-900">
                            <div className="flex items-center gap-2">
                              <FileSpreadsheet className="w-4 h-4 text-[#0E7C47] shrink-0" />
                              <span className={isCurrent ? 'font-bold text-[#A61C3C]' : ''}>
                                {snap.fileName}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-4 font-mono font-semibold text-[#A61C3C] tabular-nums">
                            {snap.reportDate}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-neutral-700">
                            {snap.detailRows.length} dòng
                          </td>
                          <td
                            className="py-3 px-4 text-right whitespace-nowrap"
                            onClick={(e) => e.stopPropagation()}
                          >
                            {isConfirming ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={isDeletingThis}
                                  onClick={(e) => void handleConfirmDelete(e, snap)}
                                  className="px-2.5 py-1 text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-60 rounded-md transition-colors cursor-pointer"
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
                                  className="px-2.5 py-1 text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-md transition-colors cursor-pointer"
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
                                className="px-2.5 py-1 text-xs font-medium text-[#DC2626] bg-[#DC2626]/10 hover:bg-[#DC2626] hover:text-white rounded-md transition-colors cursor-pointer"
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

            {/* Pagination Bar (10 rows per page) */}
            <div className="mt-auto px-5 py-3 bg-[#F8F9FA] border-t border-neutral-200 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-600">
              <div>
                Hiển thị <strong className="font-mono text-neutral-900">{startItem}–{endItem}</strong> trên tổng số{' '}
                <strong className="font-mono text-neutral-900">{snapshots.length}</strong> kỳ (10 dòng/trang)
              </div>
              <div className="flex items-center gap-1.5">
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

          {/* Right Panel: Automated Google Drive Sync */}
          <div className="lg:col-span-5 bg-[#F8F9FA] border border-neutral-200 rounded-xl overflow-hidden flex flex-col h-full">
            <div className="px-5 py-4 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-2 bg-[#F8F9FA]">
              <h3 className="text-base font-bold text-neutral-900">
                Đồng bộ dữ liệu tự động
              </h3>
              {driveSyncConfig.lastSyncedFileName && (
                <span className="font-mono text-[11px] text-[#0E7C47]">
                  Đã nạp: {driveSyncConfig.lastSyncedFileName} ({driveSyncConfig.lastSyncAt})
                </span>
              )}
            </div>

            <form
              onSubmit={(e) => void handleSaveSchedule(e)}
              className="p-6 flex-1 flex flex-col justify-between space-y-4"
            >
              <div className="space-y-4 text-xs">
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
                  <div className="sm:col-span-6">
                    <label className="block text-neutral-600 mb-1">
                      Mã kích hoạt đồng bộ
                    </label>
                    <div className="relative">
                      <KeyRound className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showToken ? 'text' : 'password'}
                        value={apiToken}
                        onChange={(e) => setApiToken(e.target.value)}
                        placeholder="Nhập mã kích hoạt đồng bộ..."
                        className="w-full pl-8 pr-9 py-1.5 bg-white border border-neutral-300 rounded-lg font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setShowToken(!showToken)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                        aria-label="Hiện hoặc ẩn mã kích hoạt đồng bộ"
                      >
                        {showToken ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-neutral-600 mb-1">Thư mục Drive</label>
                    <input
                      type="text"
                      value={localPath}
                      onChange={(e) => setLocalPath(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-neutral-300 rounded-lg font-mono text-xs"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block text-neutral-600 mb-1">Giờ tự đồng bộ</label>
                    <input
                      type="time"
                      value={localTime}
                      onChange={(e) => setLocalTime(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-neutral-300 rounded-lg font-mono text-xs"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label className="flex items-center gap-2 text-xs text-neutral-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={localAuto}
                      onChange={(e) => setLocalAuto(e.target.checked)}
                      className="accent-[#A61C3C]"
                    />
                    <span>Tự động đồng bộ toàn bộ file trong thư mục khi mở web và theo giờ hàng ngày</span>
                  </label>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-4 border-t border-neutral-200 mt-auto">
                  <button
                    type="button"
                    onClick={() => void handleSyncDriveNow()}
                    disabled={busy}
                    className="flex-1 min-w-[180px] py-2.5 px-4 text-xs font-semibold text-white bg-[#0E7C47] hover:bg-[#0B6338] disabled:opacity-60 rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                    <span>{isSyncing || isAutoSyncingDrive ? 'Đang tải từ Google Drive...' : 'Đồng bộ từ Drive ngay'}</span>
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2.5 text-xs font-medium text-neutral-800 bg-white border border-neutral-300 hover:bg-neutral-100 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                  >
                    {isSavingConfig ? 'Đang lưu...' : 'Lưu cấu hình'}
                  </button>
              </div>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
};
