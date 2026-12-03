import React, { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { DailySldhSnapshot } from '../utils/sldhParserAndAggregator';

export interface IncomingFlaggedItem {
  snapshot: DailySldhSnapshot;
  isDuplicateDate: boolean;
  duplicateFiles: string[];
  isWeekend: boolean;
  dayLabel: string;
  duplicateIdsToReplace: string[];
}

export interface IncomingConfirmationState {
  items: IncomingFlaggedItem[];
  isSaving: boolean;
}

interface IncomingDataConfirmModalProps {
  pending: IncomingConfirmationState | null;
  onConfirmSelected: (selectedSnapshotIds: string[]) => void;
  onCancel: () => void;
}

export const IncomingDataConfirmModal: React.FC<IncomingDataConfirmModalProps> = ({
  pending,
  onConfirmSelected,
  onCancel,
}) => {
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!pending) {
      setSelectedIds(new Set());
      return;
    }
    setSelectedIds(new Set(pending.items.map((item) => item.snapshot.id)));
  }, [pending]);

  if (!pending || pending.items.length === 0) return null;

  const { items, isSaving } = pending;
  const isSingle = items.length === 1;
  const firstItem = items[0];

  const toggleItem = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="incoming-confirm-title"
    >
      <div className="w-full max-w-2xl bg-white border border-neutral-200 rounded-xl shadow-xl overflow-hidden">
        <div className="px-6 py-4 bg-[#D97706]/10 border-b border-[#D97706]/25 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0" />
            <h3 id="incoming-confirm-title" className="text-sm font-bold text-neutral-900">
              {isSingle
                ? 'Đề nghị xác nhận dữ liệu đầu vào'
                : `Đề nghị xác nhận ${items.length} file dữ liệu đầu vào`}
            </h3>
          </div>
          <button
            type="button"
            disabled={isSaving}
            onClick={onCancel}
            className="text-neutral-500 hover:text-neutral-800 disabled:opacity-50 cursor-pointer"
            aria-label="Đóng"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-xs text-neutral-700">
          {isSingle ? (
            <>
              <div className="p-3.5 bg-[#F8F9FA] border border-neutral-200 rounded-lg space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-neutral-500">Tên file:</span>
                  <span className="font-mono font-semibold text-neutral-900">
                    {firstItem.snapshot.fileName}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-neutral-500">Ngày số liệu:</span>
                  <span className="font-mono font-bold text-[#A61C3C]">
                    {firstItem.snapshot.reportDate} ({firstItem.dayLabel})
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-neutral-500">Số dòng chi tiết:</span>
                  <span className="font-mono text-neutral-900">
                    {firstItem.snapshot.detailRows.length} dòng
                  </span>
                </div>
              </div>

              <div className="space-y-2.5">
                {firstItem.isWeekend && (
                  <div className="p-3 bg-[#D97706]/10 border border-[#D97706]/30 rounded-lg text-[#92400E] leading-relaxed">
                    <strong>Ngày cuối tuần ({firstItem.dayLabel}):</strong> Hệ thống theo dõi số
                    liệu hàng ngày từ Thứ 2 đến Thứ 6 (trừ Thứ 7, Chủ nhật). File đầu vào này đang
                    ghi nhận ngày{' '}
                    <strong className="font-mono">{firstItem.snapshot.reportDate}</strong> (
                    {firstItem.dayLabel}).
                  </div>
                )}

                {firstItem.isDuplicateDate && (
                  <div className="p-3 bg-[#DC2626]/10 border border-[#DC2626]/30 rounded-lg text-[#991B1B] leading-relaxed">
                    <strong>Trùng dữ liệu ngày:</strong> Ngày số liệu{' '}
                    <strong className="font-mono">{firstItem.snapshot.reportDate}</strong> đã tồn
                    tại trong nhật ký dữ liệu ({firstItem.duplicateFiles.join(', ')}). Nếu xác
                    nhận, dữ liệu mới sẽ cập nhật/ghi đè dữ liệu của ngày này.
                  </div>
                )}
              </div>

              <p className="text-neutral-600 leading-relaxed">
                Bạn có chắc chắn muốn nạp file số liệu này vào hệ thống không?
              </p>
            </>
          ) : (
            <>
              <p className="text-neutral-600 leading-relaxed">
                Các file sau bị trùng ngày số liệu đã có hoặc rơi vào Thứ 7 / Chủ nhật. Chọn các
                file bạn muốn xác nhận nạp vào hệ thống:
              </p>

              <div className="max-h-72 overflow-y-auto border border-neutral-200 rounded-lg divide-y divide-neutral-200">
                {items.map((item) => {
                  const checked = selectedIds.has(item.snapshot.id);
                  return (
                    <label
                      key={item.snapshot.id}
                      className="flex items-start gap-3 p-3 hover:bg-neutral-50 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={isSaving}
                        onChange={() => toggleItem(item.snapshot.id)}
                        className="mt-0.5 accent-[#A61C3C]"
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-neutral-900 truncate">
                            {item.snapshot.fileName}
                          </span>
                          <span className="font-mono font-bold text-[#A61C3C]">
                            {item.snapshot.reportDate} ({item.dayLabel})
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-1.5 text-[11px]">
                          {item.isWeekend && (
                            <span className="px-2 py-0.5 rounded bg-[#D97706]/15 text-[#92400E] font-medium">
                              Cuối tuần ({item.dayLabel})
                            </span>
                          )}
                          {item.isDuplicateDate && (
                            <span className="px-2 py-0.5 rounded bg-[#DC2626]/10 text-[#991B1B] font-medium">
                              Trùng ngày với: {item.duplicateFiles.join(', ')}
                            </span>
                          )}
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className="px-6 py-4 bg-[#F8F9FA] border-t border-neutral-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isSaving}
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium text-neutral-700 bg-white border border-neutral-300 hover:bg-neutral-100 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
          >
            {isSingle ? 'Hủy bỏ' : 'Bỏ qua'}
          </button>
          <button
            type="button"
            disabled={isSaving || (!isSingle && selectedIds.size === 0)}
            onClick={() =>
              onConfirmSelected(
                isSingle ? [firstItem.snapshot.id] : Array.from(selectedIds)
              )
            }
            className="px-4 py-2 text-xs font-semibold text-white bg-[#A61C3C] hover:bg-[#8C1531] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {isSaving
              ? 'Đang nạp dữ liệu...'
              : isSingle
                ? 'Xác nhận nạp dữ liệu'
                : `Xác nhận nạp (${selectedIds.size} file)`}
          </button>
        </div>
      </div>
    </div>
  );
};
