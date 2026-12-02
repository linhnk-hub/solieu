import React, { useEffect, useState } from 'react';
import {
  Check,
  Download,
  Edit3,
  Eye,
  EyeOff,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { RawSldhDetailRow } from '../data/khanhSonSldhData';
import {
  DailySldhSnapshot,
  findMatchingDetailRow,
  PERIOD_MODE_LABELS,
  ReportingPeriodMode,
} from '../utils/sldhParserAndAggregator';

export type DetailSectionFilter =
  | 'ALL'
  | 'CANH_BAO'
  | 'NGUON_VON'
  | 'DU_NO'
  | 'NO_XAU_XLRR'
  | 'DICH_VU_TAI_CHINH'
  | 'KH_TONQUY_NS';

interface DetailedOperationsTableProps {
  snapshot: DailySldhSnapshot;
  allSnapshots: DailySldhSnapshot[];
  periodMode: ReportingPeriodMode;
  highlightedCode: string | null;
  onClearHighlight: () => void;
  onUpdateDetailRow: (rowIndex: number, newKsValue: number, newKsText: string) => void;
  onExportExcel: () => void;
}

export const DetailedOperationsTable: React.FC<DetailedOperationsTableProps> = ({
  snapshot,
  allSnapshots,
  periodMode,
  highlightedCode,
  onClearHighlight,
  onUpdateDetailRow,
  onExportExcel,
}) => {
  const [sectionFilter, setSectionFilter] = useState<DetailSectionFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [hideZeroRows, setHideZeroRows] = useState<boolean>(false);
  const [showPeriodicColumns, setShowPeriodicColumns] = useState<boolean>(false);
  const [editingRowIdx, setEditingRowIdx] = useState<number | null>(null);
  const [editValueStr, setEditValueStr] = useState<string>('');

  useEffect(() => {
    if (highlightedCode) {
      setSearchQuery('');
      setSectionFilter('ALL');
      setHideZeroRows(false);
    }
  }, [highlightedCode]);

  const classifyRowSection = (row: RawSldhDetailRow): DetailSectionFilter => {
    const code = row.code.trim();
    if (code.startsWith('0000') || code === '1') return 'CANH_BAO';
    if (/^1\d{4}/.test(code) && !code.startsWith('102')) return 'NGUON_VON';
    if (/^(2|31|32|33|34|35)/.test(code) && !code.startsWith('260')) return 'DU_NO';
    if (/^(36|50|51|60|70)/.test(code)) return 'NO_XAU_XLRR';
    if (/^8\d{4}/.test(code)) return 'DICH_VU_TAI_CHINH';
    return 'KH_TONQUY_NS';
  };

  const sectionTabs: { key: DetailSectionFilter; label: string }[] = [
    { key: 'ALL', label: `Tất cả (${snapshot.detailRows.length} dòng)` },
    { key: 'CANH_BAO', label: 'Cảnh báo & Quy mô' },
    { key: 'NGUON_VON', label: 'A. Nguồn vốn' },
    { key: 'DU_NO', label: 'B. Dư nợ' },
    { key: 'NO_XAU_XLRR', label: 'C-H. Nợ xấu & XLRR' },
    { key: 'DICH_VU_TAI_CHINH', label: 'I-J. Dịch vụ & Tài chính' },
    { key: 'KH_TONQUY_NS', label: 'K-N. Khách hàng, Quỹ & LĐ' },
  ];

  const filteredRows = snapshot.detailRows.filter((row) => {
    if (highlightedCode) {
      const cleanTarget = highlightedCode.replace(/^0+/, '') || highlightedCode;
      const cleanRow = row.code.replace(/^0+/, '') || row.code;
      return row.code === highlightedCode || cleanRow === cleanTarget;
    }
    if (sectionFilter !== 'ALL' && classifyRowSection(row) !== sectionFilter) {
      return false;
    }
    if (hideZeroRows && row.khanhSon === 0 && !row.tt && !row.chiTieu.startsWith('***')) {
      return false;
    }
    const q = searchQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      row.tt.toLowerCase().includes(q) ||
      row.chiTieu.toLowerCase().includes(q)
    );
  });

  // Real monthly snapshots lookup (31/07, 31/08, 30/09, 31/10, 30/11)
  const snap07 = allSnapshots.find((s) => s.reportDate.includes('/07/'));
  const snap08 = allSnapshots.find((s) => s.reportDate.includes('/08/'));
  const snap09 = allSnapshots.find((s) => s.reportDate.includes('/09/'));
  const snap10 = allSnapshots.find((s) => s.reportDate.includes('/10/'));
  const snap11 = allSnapshots.find((s) => s.reportDate.includes('/11/'));

  const formatRowCell = (r: RawSldhDetailRow | undefined) => {
    if (!r) return '—';
    return r.isPercent ? r.khanhSonText : r.khanhSon.toLocaleString('vi-VN');
  };

  const startEdit = (row: RawSldhDetailRow) => {
    setEditingRowIdx(row.rowIndex);
    setEditValueStr(row.isPercent ? row.khanhSonText.replace('%', '') : String(row.khanhSon));
  };

  const saveEdit = (row: RawSldhDetailRow) => {
    const parsed = Number(editValueStr.replace(/,/g, '').trim());
    if (!Number.isNaN(parsed)) {
      if (row.isPercent) {
        onUpdateDetailRow(row.rowIndex, parsed / 100, `${parsed.toFixed(2)}%`);
      } else {
        onUpdateDetailRow(row.rowIndex, parsed, parsed.toLocaleString('en-US'));
      }
    }
    setEditingRowIdx(null);
  };

  return (
    <div className="space-y-6">
      {/* Header Card for Sheet "chi tiết" */}
      <section className="bg-white border border-neutral-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
              <span className="font-semibold text-[#A61C3C]">CHI TIẾT</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono font-semibold text-neutral-800">
                {snapshot.titleLine}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{snapshot.fxLine}</span>
            </div>
            <h2 className="text-xl font-bold text-neutral-900">
              Bảng số liệu điều hành chi tiết — <span className="text-[#A61C3C]">Chỉ tiêu, Số liệu thực hiện</span> &amp; ngày số liệu ({snapshot.reportDate})
            </h2>
            <p className="text-xs text-neutral-500">
              Trích xuất trực tiếp từ tệp Excel hàng ngày{' '}
              <span className="font-mono text-neutral-800">{snapshot.fileName}</span>. Khi chỉnh sửa
              số liệu thực hiện tại đây, bảng TỔNG QUAN sẽ tự động cập nhật theo.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setHideZeroRows(!hideZeroRows)}
              className="px-3 py-2 text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              {hideZeroRows ? (
                <>
                  <Eye className="w-3.5 h-3.5 text-[#A61C3C]" />
                  <span>Hiện cả dòng = 0</span>
                </>
              ) : (
                <>
                  <EyeOff className="w-3.5 h-3.5 text-neutral-500" />
                  <span>Ẩn dòng không phát sinh (= 0)</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={onExportExcel}
              className="px-3.5 py-2 text-xs font-medium text-white bg-[#A61C3C] hover:bg-[#8C1531] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Xuất Excel (Sheet tomtat & chi tiết)</span>
            </button>
          </div>
        </div>

        {/* Section Filter Bar & Search */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-neutral-100">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-neutral-100 rounded-lg">
            {sectionTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setSectionFilter(tab.key);
                  if (highlightedCode) onClearHighlight();
                }}
                className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  sectionFilter === tab.key
                    ? 'bg-white text-[#A61C3C] shadow-xs font-semibold'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (highlightedCode) onClearHighlight();
                }}
                placeholder="Tìm theo tên chỉ tiêu..."
                className="pl-8 pr-7 py-1.5 text-xs bg-[#F8F9FA] border border-neutral-200 rounded-lg focus:outline-none focus:border-[#A61C3C] w-72"
              />
              {(searchQuery || highlightedCode) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    onClearHighlight();
                  }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {highlightedCode && (
              <button
                type="button"
                onClick={onClearHighlight}
                className="px-2.5 py-1.5 text-xs font-medium text-[#A61C3C] bg-[#A61C3C]/10 hover:bg-[#A61C3C]/15 rounded-lg flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Hiện tất cả dòng</span>
              </button>
            )}

            <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-lg">
              <button
                type="button"
                onClick={() => setShowPeriodicColumns(false)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  !showPeriodicColumns
                    ? 'bg-white text-neutral-900 shadow-xs'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Chuẩn 3 cột (Chỉ tiêu · Thực hiện · Ngày)
              </button>
              <button
                type="button"
                onClick={() => setShowPeriodicColumns(true)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  showPeriodicColumns
                    ? 'bg-white text-neutral-900 shadow-xs'
                    : 'text-neutral-600 hover:text-neutral-900'
                }`}
              >
                Mở rộng So sánh T7 · T8 · T9 · T10 · T11 & Toàn Tỉnh
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Sheet "chi tiết" Table */}
      <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="px-6 py-3 bg-[#F8F9FA] border-b border-neutral-200 flex flex-wrap items-center justify-between gap-4 text-xs text-neutral-600">
          <div>
            Hiển thị <strong className="font-mono text-neutral-900">{filteredRows.length}</strong> /{' '}
            <span className="font-mono">{snapshot.detailRows.length}</span> dòng chỉ tiêu · Chế độ:{' '}
            <strong className="text-[#A61C3C]">{PERIOD_MODE_LABELS[periodMode]}</strong>
          </div>
          <div className="font-mono text-neutral-500">
            Tiêu đề gốc: {snapshot.titleLine}
          </div>
        </div>

        {filteredRows.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="text-sm font-semibold text-neutral-800">
              Không tìm thấy dòng chỉ tiêu nào khớp với bộ lọc
            </div>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setSectionFilter('ALL');
                setHideZeroRows(false);
                onClearHighlight();
              }}
              className="px-3.5 py-2 text-xs font-medium text-white bg-[#A61C3C] rounded-lg inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Khôi phục toàn bộ {snapshot.detailRows.length} dòng</span>
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto max-h-[720px]">
            <table className="w-full text-left border-collapse">
              <thead className="sticky top-0 z-10">
                <tr className="border-b border-neutral-200 bg-[#F8F9FA] text-[11px] font-bold text-neutral-700 shadow-2xs">
                  <th className="py-3 px-3 border-r border-neutral-200 w-20 text-center">TT</th>
                  <th className="py-3 px-4 border-r border-neutral-200 min-w-[290px]">
                    Chỉ Tiêu
                  </th>
                  <th className="py-3 px-4 text-right border-r border-neutral-200 bg-[#A61C3C]/10 text-[#A61C3C] w-40">
                    Số liệu thực hiện
                  </th>
                  <th className="py-3 px-4 text-center border-r border-neutral-200 w-32">
                    Ngày số liệu
                  </th>
                  {showPeriodicColumns && (
                    <>
                      <th className="py-3 px-3 text-right border-r border-neutral-200">
                        Cuối T7 (31/07)
                      </th>
                      <th className="py-3 px-3 text-right border-r border-neutral-200">
                        Cuối T8 (31/08)
                      </th>
                      <th className="py-3 px-3 text-right border-r border-neutral-200">
                        Cuối T9 (30/09)
                      </th>
                      <th className="py-3 px-3 text-right border-r border-neutral-200">
                        Cuối T10 (31/10)
                      </th>
                      <th className="py-3 px-3 text-right border-r border-neutral-200">
                        Cuối T11 (30/11)
                      </th>
                      <th className="py-3 px-3 text-right border-r border-neutral-200 text-neutral-500">
                        Toàn Tỉnh ({snapshot.reportDate.slice(0, 5)})
                      </th>
                    </>
                  )}
                  <th className="py-3 px-3 text-center w-20">Sửa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200 text-xs">
                {filteredRows.map((row) => {
                  const isMajorHeading =
                    row.tt === '*' ||
                    /^[A-Z]\d*$/.test(row.tt) ||
                    row.code === '10100' ||
                    row.code === '20000' ||
                    row.code === '50000' ||
                    row.code === '60000' ||
                    row.code === '80000' ||
                    row.code === '83004';
                  const isPlanRow = row.chiTieu.startsWith('***');
                  const isSubComparison =
                    row.chiTieu.startsWith('So ') || row.chiTieu.startsWith('So với');
                  const isEditing = editingRowIdx === row.rowIndex;

                  const formattedKs = row.isPercent
                    ? row.khanhSonText
                    : row.khanhSon.toLocaleString('vi-VN');

                  const m07Row = showPeriodicColumns ? findMatchingDetailRow(snap07, row) : undefined;
                  const m08Row = showPeriodicColumns ? findMatchingDetailRow(snap08, row) : undefined;
                  const m09Row = showPeriodicColumns ? findMatchingDetailRow(snap09, row) : undefined;
                  const m10Row = showPeriodicColumns ? findMatchingDetailRow(snap10, row) : undefined;
                  const m11Row = showPeriodicColumns ? findMatchingDetailRow(snap11, row) : undefined;

                  return (
                    <tr
                      key={`${row.rowIndex}-${row.code}`}
                      className={`hover:bg-neutral-50 transition-colors ${
                        isMajorHeading
                          ? 'bg-neutral-100/70 font-bold text-neutral-900'
                          : isPlanRow
                            ? 'bg-[#C69C2C]/[0.05] text-neutral-800'
                            : ''
                      }`}
                    >
                      {/* Col 1: TT */}
                      <td className="py-2 px-3 border-r border-neutral-200 font-mono text-center text-[#A61C3C]">
                        {row.tt}
                      </td>

                      {/* Col 3: Chỉ Tiêu */}
                      <td className="py-2 px-4 border-r border-neutral-200">
                        <span
                          className={
                            isMajorHeading
                              ? 'font-bold text-neutral-900'
                              : isPlanRow
                                ? 'font-semibold text-[#8C1531]'
                                : isSubComparison
                                  ? 'pl-4 text-neutral-500 italic'
                                  : 'text-neutral-800'
                          }
                        >
                          {row.chiTieu}
                        </span>
                      </td>

                      {/* Col 4: Khánh Sơn */}
                      <td
                        className={`py-2 px-4 text-right border-r border-neutral-200 font-mono tabular-nums bg-[#A61C3C]/[0.03] ${
                          row.khanhSon < 0
                            ? 'text-[#DC2626] font-semibold'
                            : isMajorHeading
                              ? 'text-neutral-950 font-bold'
                              : 'text-neutral-900 font-medium'
                        }`}
                      >
                        {isEditing ? (
                          <input
                            type="number"
                            step="0.01"
                            value={editValueStr}
                            onChange={(e) => setEditValueStr(e.target.value)}
                            className="w-28 px-1.5 py-0.5 text-right bg-white border border-[#A61C3C] rounded font-mono text-xs"
                          />
                        ) : (
                          formattedKs
                        )}
                      </td>

                      {/* Col 5: Ngày số liệu */}
                      <td className="py-2 px-4 text-center border-r border-neutral-200 font-mono text-neutral-500 tabular-nums">
                        {snapshot.reportDate}
                      </td>

                      {/* Optional Real Periodic (T7, T8, T9, T10, T11) & Provincial Columns */}
                      {showPeriodicColumns && (
                        <>
                          <td className="py-2 px-3 text-right border-r border-neutral-200 font-mono text-neutral-600 tabular-nums">
                            {formatRowCell(m07Row)}
                          </td>
                          <td className="py-2 px-3 text-right border-r border-neutral-200 font-mono text-neutral-600 tabular-nums">
                            {formatRowCell(m08Row)}
                          </td>
                          <td className="py-2 px-3 text-right border-r border-neutral-200 font-mono text-neutral-600 tabular-nums">
                            {formatRowCell(m09Row)}
                          </td>
                          <td className="py-2 px-3 text-right border-r border-neutral-200 font-mono text-neutral-600 tabular-nums">
                            {formatRowCell(m10Row)}
                          </td>
                          <td className="py-2 px-3 text-right border-r border-neutral-200 font-mono text-neutral-600 tabular-nums">
                            {formatRowCell(m11Row)}
                          </td>
                          <td className="py-2 px-3 text-right border-r border-neutral-200 font-mono text-neutral-500 tabular-nums">
                            {row.isPercent
                              ? row.toanTinhText
                              : row.toanTinh.toLocaleString('vi-VN')}
                          </td>
                        </>
                      )}

                      {/* Edit Action */}
                      <td className="py-2 px-3 text-center">
                        {isEditing ? (
                          <div className="flex items-center justify-center gap-1">
                            <button
                              type="button"
                              onClick={() => saveEdit(row)}
                              className="p-1 text-[#0E7C47] hover:bg-neutral-100 rounded cursor-pointer"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingRowIdx(null)}
                              className="p-1 text-neutral-500 hover:bg-neutral-100 rounded cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEdit(row)}
                            className="p-1 text-neutral-400 hover:text-[#A61C3C] rounded cursor-pointer"
                            title="Sửa giá trị thực hiện"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
