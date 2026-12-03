import React from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { DailySldhSnapshot } from '../utils/sldhParserAndAggregator';

export interface IncomingConfirmationState {
  snapshot: DailySldhSnapshot;
  isDuplicateDate: boolean;
  duplicateFiles: string[];
  isWeekend: boolean;
  dayLabel: string;
  isSaving: boolean;
}

interface IncomingDataConfirmModalProps {
  pending: IncomingConfirmationState | null;
  onConfirm: () => void;
  onCancel: () => void;
}

export const IncomingDataConfirmModal: React.FC<IncomingDataConfirmModalProps> = ({
  pending,
  onConfirm,
  onCancel,
}) => {
  if (!pending) return null;

  const { snapshot, isDuplicateDate, duplicateFiles, isWeekend, dayLabel, isSaving } = pending;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="incoming-confirm-title"
    >
      <div className="w-full max-w-lg bg-white border border-neutral-200 rounded-xl shadow-xl overflow-hidden">
        <div className="px-6 py-4 bg-[#D97706]/10 border-b border-[#D97706]/25 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-[#D97706] shrink-0" />
            <h3 id="incoming-confirm-title" className="text-sm font-bold text-neutral-900">
              Đề nghị xác nhận dữ liệu đầu vào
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
          <div className="p-3.5 bg-[#F8F9FA] border border-neutral-200 rounded-lg space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-neutral-500">Tên file:</span>
              <span className="font-mono font-semibold text-neutral-900">{snapshot.fileName}</span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-neutral-500">Ngày số liệu:</span>
              <span className="font-mono font-bold text-[#A61C3C]">
                {snapshot.reportDate} ({dayLabel})
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-neutral-500">Số dòng chi tiết:</span>
              <span className="font-mono text-neutral-900">{snapshot.detailRows.length} dòng</span>
            </div>
          </div>

          <div className="space-y-2.5">
            {isWeekend && (
              <div className="p-3 bg-[#D97706]/10 border border-[#D97706]/30 rounded-lg text-[#92400E] leading-relaxed">
                <strong>Ngày cuối tuần ({dayLabel}):</strong> Hệ thống theo dõi số liệu hàng ngày
                từ Thứ 2 đến Thứ 6 (trừ Thứ 7, Chủ nhật). File đầu vào này đang ghi nhận ngày{' '}
                <strong className="font-mono">{snapshot.reportDate}</strong> ({dayLabel}).
              </div>
            )}

            {isDuplicateDate && (
              <div className="p-3 bg-[#DC2626]/10 border border-[#DC2626]/30 rounded-lg text-[#991B1B] leading-relaxed">
                <strong>Trùng dữ liệu ngày:</strong> Ngày số liệu{' '}
                <strong className="font-mono">{snapshot.reportDate}</strong> đã tồn tại trong nhật
                ký dữ liệu ({duplicateFiles.join(', ')}). Nếu xác nhận, dữ liệu mới sẽ cập nhật/ghi
                đè dữ liệu của ngày này.
              </div>
            )}
          </div>

          <p className="text-neutral-600 leading-relaxed">
            Bạn có chắc chắn muốn nạp file số liệu này vào hệ thống không?
          </p>
        </div>

        <div className="px-6 py-4 bg-[#F8F9FA] border-t border-neutral-200 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={isSaving}
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium text-neutral-700 bg-white border border-neutral-300 hover:bg-neutral-100 disabled:opacity-50 rounded-lg transition-colors cursor-pointer"
          >
            Hủy bỏ
          </button>
          <button
            type="button"
            disabled={isSaving}
            onClick={onConfirm}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#A61C3C] hover:bg-[#8C1531] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
          >
            {isSaving ? 'Đang nạp dữ liệu...' : 'Xác nhận nạp dữ liệu'}
          </button>
        </div>
      </div>
    </div>
  );
};
