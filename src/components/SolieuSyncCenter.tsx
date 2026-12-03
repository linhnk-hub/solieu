import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  EyeOff,
  FileSpreadsheet,
  FolderSync,
  KeyRound,
  Link2,
  RefreshCw,
  Trash2,
} from 'lucide-react';
import {
  DailySldhSnapshot,
  getInitialSnapshots,
} from '../utils/sldhParserAndAggregator';
import { DriveSyncConfig } from '../utils/driveAppsScriptSync';

const ARCHIVE_PAGE_SIZE = 10;

interface SolieuSyncCenterProps {
  snapshots: DailySldhSnapshot[];
  activeSnapshotId: string;
  driveSyncConfig: DriveSyncConfig;
  isAutoSyncingDrive: boolean;
  onSelectSnapshot: (snap: DailySldhSnapshot) => void;
  onDeleteSnapshot: (snapshotId: string) => Promise<void>;
  onRestoreInitialSnapshots: (initialList: DailySldhSnapshot[]) => Promise<void>;
  onUpdateDriveSyncConfig: (nextConfig: DriveSyncConfig) => void;
  onSyncFromDrive: (overrideConfig?: DriveSyncConfig) => Promise<DailySldhSnapshot>;
}

export const SolieuSyncCenter: React.FC<SolieuSyncCenterProps> = ({
  snapshots,
  activeSnapshotId,
  driveSyncConfig,
  isAutoSyncingDrive,
  onSelectSnapshot,
  onDeleteSnapshot,
  onRestoreInitialSnapshots,
  onUpdateDriveSyncConfig,
  onSyncFromDrive,
}) => {
  const [scriptUrl, setScriptUrl] = useState<string>(driveSyncConfig.scriptUrl);
  const [apiToken, setApiToken] = useState<string>(driveSyncConfig.apiToken);
  const [showToken, setShowToken] = useState<boolean>(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [localTime, setLocalTime] = useState<string>(driveSyncConfig.autoSyncTime);
  const [localPath, setLocalPath] = useState<string>(driveSyncConfig.driveFolderPath);
  const [localAuto, setLocalAuto] = useState<boolean>(driveSyncConfig.autoSyncEnabled);
  const [archivePage, setArchivePage] = useState<number>(1);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    setScriptUrl(driveSyncConfig.scriptUrl);
    setApiToken(driveSyncConfig.apiToken);
    setLocalTime(driveSyncConfig.autoSyncTime);
    setLocalPath(driveSyncConfig.driveFolderPath);
    setLocalAuto(driveSyncConfig.autoSyncEnabled);
  }, [driveSyncConfig]);

  const busy = isSyncing || isAutoSyncingDrive;

  const buildCurrentFormConfig = (): DriveSyncConfig => ({
    ...driveSyncConfig,
    scriptUrl: scriptUrl.trim(),
    apiToken: apiToken.trim(),
    autoSyncEnabled: localAuto,
    autoSyncTime: localTime,
    driveFolderPath: localPath.trim() || 'SOLIEU',
  });

  const handleReloadAttachedFiles = async () => {
    setSyncError(null);
    setSyncMessage(null);
    setIsSyncing(true);
    try {
      const initial = getInitialSnapshots();
      await onRestoreInitialSnapshots(initial);
      setSyncMessage(
        'Đã nạp đồng bộ 5 file số liệu (T7 · T8 · T9 · T10 · T11) vào cơ sở dữ liệu solieu4711.'
      );
    } catch {
      setSyncError('Không thể khôi phục 5 file số liệu đính kèm. Vui lòng thử lại.');
    } finally {
      setIsSyncing(false);
    }
  };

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

  const handleSaveSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    setSyncError(null);
    const nextConfig = buildCurrentFormConfig();
    onUpdateDriveSyncConfig(nextConfig);
    setSyncMessage(
      `Đã lưu cấu hình kết nối Google Drive (thư mục "${nextConfig.driveFolderPath}", đồng bộ hàng ngày lúc ${nextConfig.autoSyncTime}).`
    );
  };

  const handleSyncDriveNow = async () => {
    setSyncError(null);
    setSyncMessage(null);
    setIsSyncing(true);

    try {
      const nextConfig = buildCurrentFormConfig();
      onUpdateDriveSyncConfig(nextConfig);
      const snap = await onSyncFromDrive(nextConfig);
      setSyncMessage(
        `Đã tải tự động file "${snap.fileName}" (Ngày số liệu: ${snap.reportDate}, ${snap.detailRows.length} dòng) từ thư mục ${nextConfig.driveFolderPath} trên Google Drive và cập nhật vào bảng báo cáo.`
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

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleReloadAttachedFiles}
              disabled={busy}
              className="px-3.5 py-2 text-xs font-medium text-neutral-800 bg-neutral-100 hover:bg-neutral-200 disabled:opacity-60 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#0E7C47]" />
              <span>Đồng bộ 5 file đính kèm (T7 · T8 · T9 · T10 · T11)</span>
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

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Panel: Archive Table (replaces old Phương thức 01 card) */}
          <div className="lg:col-span-7 bg-white border border-neutral-200 rounded-xl overflow-hidden flex flex-col">
            <div className="p-5 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-3 bg-[#F8F9FA]">
              <div className="flex items-center gap-2.5">
                <FolderSync className="w-5 h-5 text-[#A61C3C] shrink-0" />
                <div>
                  <h3 className="text-sm font-bold text-neutral-900">
                    Kho lưu trữ các kỳ số liệu điều hành (ngày · tháng · quý · bán niên · năm)
                  </h3>
                  <p className="text-xs text-neutral-500">
                    Chọn bất kỳ file nào bên dưới để xem và kết xuất Sheet{' '}
                    <span className="font-mono">tomtat</span> &amp; Sheet{' '}
                    <span className="font-mono">chi tiết</span> của kỳ đó
                  </p>
                </div>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 bg-[#F8F9FA] text-[11px] font-semibold text-neutral-600">
                    <th className="py-3 px-4">Tên file Excel (SOLIEU)</th>
                    <th className="py-3 px-4">Ngày số liệu</th>
                    <th className="py-3 px-4 text-right">Số dòng chi tiết</th>
                    <th className="py-3 px-4 text-right">Thao tác</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 text-xs">
                  {pageSnapshots.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 px-4 text-center text-neutral-500">
                        Chưa có kỳ số liệu nào trong kho lưu trữ. Hãy đồng bộ từ Google Drive hoặc
                        khôi phục 5 file đính kèm.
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
                                className="px-2.5 py-1 text-xs font-medium text-[#DC2626] bg-[#DC2626]/10 hover:bg-[#DC2626] hover:text-white rounded-md transition-colors inline-flex items-center gap-1 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Xóa dữ liệu</span>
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
            <div className="px-5 py-3 bg-[#F8F9FA] border-t border-neutral-200 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-600">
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
          <div className="lg:col-span-5 bg-[#F8F9FA] border border-neutral-200 rounded-xl p-6 flex flex-col justify-between space-y-4">
            <form onSubmit={handleSaveSchedule} className="space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500">
                <span className="font-semibold text-[#0E7C47]">
                  Kết nối tự động Google Drive (Apps Script)
                </span>
                {driveSyncConfig.lastSyncedFileName && (
                  <span className="font-mono text-[11px] text-[#0E7C47]">
                    Đã nạp: {driveSyncConfig.lastSyncedFileName} ({driveSyncConfig.lastSyncAt})
                  </span>
                )}
              </div>
              <h3 className="text-base font-bold text-neutral-900">
                Đồng bộ dữ liệu tự động
              </h3>

              <div className="space-y-3 text-xs">
                <div className="max-w-sm">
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
                      Mã bí mật (<span className="font-mono">API_TOKEN</span> trong Apps Script)
                    </label>
                    <div className="relative">
                      <KeyRound className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type={showToken ? 'text' : 'password'}
                        value={apiToken}
                        onChange={(e) => setApiToken(e.target.value)}
                        placeholder="Nhập API_TOKEN..."
                        className="w-full pl-8 pr-9 py-1.5 bg-white border border-neutral-300 rounded-lg font-mono text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => setShowToken(!showToken)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                        aria-label="Hiện hoặc ẩn mã bí mật"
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
                    <div className="flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-neutral-400 shrink-0" />
                      <input
                        type="time"
                        value={localTime}
                        onChange={(e) => setLocalTime(e.target.value)}
                        className="w-full px-2 py-1.5 bg-white border border-neutral-300 rounded-lg font-mono text-xs"
                      />
                    </div>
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
                    <span>Tự động tải file mới nhất khi mở web và theo giờ hàng ngày</span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 pt-2 border-t border-neutral-200">
                  <button
                    type="button"
                    onClick={handleSyncDriveNow}
                    disabled={busy}
                    className="flex-1 min-w-[180px] py-2.5 px-4 text-xs font-semibold text-white bg-[#0E7C47] hover:bg-[#0B6338] disabled:opacity-60 rounded-lg flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
                    <span>{busy ? 'Đang tải từ Google Drive...' : 'Đồng bộ từ Drive ngay'}</span>
                  </button>
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2.5 text-xs font-medium text-neutral-800 bg-white border border-neutral-300 hover:bg-neutral-100 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                  >
                    Lưu cấu hình
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      </section>
    </div>
  );
};
