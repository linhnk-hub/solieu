import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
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
  ReportingPeriodMode,
} from '../utils/sldhParserAndAggregator';
import { formatFxLine } from '../utils/dateUtils';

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
}

export const DetailedOperationsTable: React.FC<DetailedOperationsTableProps> = ({
  snapshot,
  allSnapshots,
  highlightedCode,
  onClearHighlight,
  onUpdateDetailRow,
}) => {
  const [sectionFilter, setSectionFilter] = useState<DetailSectionFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [hideZeroRows, setHideZeroRows] = useState<boolean>(false);
  const [showPeriodicColumns, setShowPeriodicColumns] = useState<boolean>(false);
  const [editingRowIdx, setEditingRowIdx] = useState<number | null>(null);
  const [editValueStr, setEditValueStr] = useState<string>('');
  const tableScrollRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (tableScrollRef.current) {
      tableScrollRef.current.scrollTop = 0;
    }
  }, [sectionFilter, showPeriodicColumns, snapshot.id]);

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
    if (/^(36|4[01]|5[01]|6[02]|70)/.test(code)) return 'NO_XAU_XLRR';
    if (/^8\d{4}/.test(code) && code !== '830081') return 'DICH_VU_TAI_CHINH';
    return 'KH_TONQUY_NS';
  };

  const sectionTabs: { key: DetailSectionFilter; label: string }[] = [
    { key: 'ALL', label: `Tất cả (${snapshot.detailRows.length} dòng)` },
    { key: 'CANH_BAO', label: 'Cảnh báo & Quy mô' },
    { key: 'NGUON_VON', label: 'Nguồn vốn' },
    { key: 'DU_NO', label: 'Dư nợ' },
    { key: 'NO_XAU_XLRR', label: 'Nợ xấu - XLRR' },
    { key: 'DICH_VU_TAI_CHINH', label: 'Dịch vụ - Tài chính' },
    { key: 'KH_TONQUY_NS', label: 'Khách hàng - Chỉ tiêu khác' },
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
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg sm:text-xl font-bold text-[#A61C3C] tabular-nums">
              BẢNG CHI TIẾT{' '}
              {snapshot.titleLine?.toUpperCase().includes('SỐ LIỆU ĐIỀU HÀNH')
                ? snapshot.titleLine
                : `SỐ LIỆU ĐIỀU HÀNH NGÀY ${snapshot.reportDate}`}
            </h2>
            <div className="flex flex-col gap-0.5 text-xs text-neutral-500">
              <span className="font-mono tabular-nums">
                {formatFxLine(snapshot.fxLine)}
              </span>
              <span>Đơn vị tính: Triệu đồng, %, Khách hàng</span>
            </div>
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
                  <span>Ẩn dòng = 0</span>
                </>
              )}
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
                Theo ngày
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
                Theo tháng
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
            <span className="font-mono">{snapshot.detailRows.length}</span> dòng chỉ tiêu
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
          <div ref={tableScrollRef} className="overflow-x-auto max-h-[720px]">
            <table className="w-full text-left border-separate border-spacing-0">
              <thead className="sticky top-0 z-10">
                <tr className="text-[11px] font-bold text-neutral-700">
                  <th
                    className={`py-3 px-3 bg-[#F8F9FA] border-b border-r border-neutral-200 w-20 min-w-[72px] text-center whitespace-nowrap ${
                      showPeriodicColumns ? 'table-cell' : 'hidden sm:table-cell'
                    }`}
                  >
                    TT
                  </th>
                  <th
                    className={`py-3 px-3 text-center bg-[#F8F9FA] border-b border-r border-neutral-200 ${
                      showPeriodicColumns
                        ? 'min-w-[260px] sm:min-w-[300px]'
                        : 'w-[65%] sm:min-w-[290px] sm:w-auto'
                    }`}
                  >
                    Chỉ tiêu
                  </th>
                  <th
                    className={`py-3 px-2.5 sm:px-4 text-center border-b border-r border-neutral-200 bg-[#F5E6EA] text-[#A61C3C] whitespace-nowrap ${
                      showPeriodicColumns
                        ? 'min-w-[135px] sm:w-40'
                        : 'w-[35%] sm:w-40'
                    }`}
                  >
                    Số liệu thực hiện
                  </th>
                  <th
                    className={`py-3 px-4 text-center bg-[#F8F9FA] border-b border-r border-neutral-200 w-32 min-w-[112px] whitespace-nowrap ${
                      showPeriodicColumns ? 'table-cell' : 'hidden sm:table-cell'
                    }`}
                  >
                    Ngày số liệu
                  </th>
                  {showPeriodicColumns && (
                    <>
                      <th className="py-2.5 px-3 text-center bg-[#F8F9FA] border-b border-r border-neutral-200 min-w-[112px] whitespace-nowrap">
                        <div>Cuối T7</div>
                        <div className="text-[10px] font-mono font-normal text-neutral-500">
                          (31/07)
                        </div>
                      </th>
                      <th className="py-2.5 px-3 text-center bg-[#F8F9FA] border-b border-r border-neutral-200 min-w-[112px] whitespace-nowrap">
                        <div>Cuối T8</div>
                        <div className="text-[10px] font-mono font-normal text-neutral-500">
                          (31/08)
                        </div>
                      </th>
                      <th className="py-2.5 px-3 text-center bg-[#F8F9FA] border-b border-r border-neutral-200 min-w-[112px] whitespace-nowrap">
                        <div>Cuối T9</div>
                        <div className="text-[10px] font-mono font-normal text-neutral-500">
                          (30/09)
                        </div>
                      </th>
                      <th className="py-2.5 px-3 text-center bg-[#F8F9FA] border-b border-r border-neutral-200 min-w-[112px] whitespace-nowrap">
                        <div>Cuối T10</div>
                        <div className="text-[10px] font-mono font-normal text-neutral-500">
                          (31/10)
                        </div>
                      </th>
                      <th className="py-2.5 px-3 text-center bg-[#F8F9FA] border-b border-r border-neutral-200 min-w-[112px] whitespace-nowrap">
                        <div>Cuối T11</div>
                        <div className="text-[10px] font-mono font-normal text-neutral-500">
                          (30/11)
                        </div>
                      </th>
                      <th className="py-2.5 px-3 text-center bg-[#F8F9FA] border-b border-r border-neutral-200 text-neutral-600 min-w-[120px] whitespace-nowrap">
                        <div>Toàn Tỉnh</div>
                        <div className="text-[10px] font-mono font-normal text-neutral-500">
                          ({snapshot.reportDate.slice(0, 5)})
                        </div>
                      </th>
                    </>
                  )}
                  <th
                    className={`py-3 px-3 text-center bg-[#F8F9FA] border-b border-neutral-200 w-20 min-w-[72px] whitespace-nowrap ${
                      showPeriodicColumns ? 'table-cell' : 'hidden sm:table-cell'
                    }`}
                  >
                    Sửa
                  </th>
                </tr>
              </thead>
              <tbody className="text-xs">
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

                  const rowBg = isMajorHeading
                    ? 'bg-[#F3F4F6] font-bold text-neutral-900'
                    : isPlanRow
                      ? 'bg-[#FCF8EE] text-neutral-800'
                      : 'bg-white hover:bg-neutral-50';

                  const ksCellBg = isMajorHeading
                    ? 'bg-[#EDE3E7]'
                    : isPlanRow
                      ? 'bg-[#F8EFEA]'
                      : 'bg-[#FDF7F8]';

                  return (
                    <tr
                      key={`${row.rowIndex}-${row.code}`}
                      className={`transition-colors ${rowBg}`}
                    >
                      {/* Col 1: TT */}
                      <td
                        className={`py-2 px-3 border-b border-r border-neutral-200 font-mono text-center text-[#A61C3C] whitespace-nowrap ${
                          showPeriodicColumns ? 'table-cell' : 'hidden sm:table-cell'
                        }`}
                      >
                        {row.tt}
                      </td>

                      {/* Col 2: Chỉ Tiêu */}
                      <td
                        className={`py-2 px-3 border-b border-r border-neutral-200 ${
                          showPeriodicColumns
                            ? 'min-w-[260px] sm:min-w-[300px]'
                            : 'w-[65%] sm:w-auto'
                        }`}
                      >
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

                      {/* Col 3: Số liệu thực hiện */}
                      <td
                        className={`py-2 px-2.5 sm:px-4 text-right border-b border-r border-neutral-200 font-mono tabular-nums whitespace-nowrap ${ksCellBg} ${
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

                      {/* Col 4: Ngày số liệu */}
                      <td
                        className={`py-2 px-4 text-center border-b border-r border-neutral-200 font-mono text-neutral-500 tabular-nums whitespace-nowrap ${
                          showPeriodicColumns ? 'table-cell' : 'hidden sm:table-cell'
                        }`}
                      >
                        {snapshot.reportDate}
                      </td>

                      {/* Optional Real Periodic (T7, T8, T9, T10, T11) & Provincial Columns */}
                      {showPeriodicColumns && (
                        <>
                          <td className="py-2 px-3 text-right border-b border-r border-neutral-200 font-mono text-neutral-600 tabular-nums whitespace-nowrap">
                            {formatRowCell(m07Row)}
                          </td>
                          <td className="py-2 px-3 text-right border-b border-r border-neutral-200 font-mono text-neutral-600 tabular-nums whitespace-nowrap">
                            {formatRowCell(m08Row)}
                          </td>
                          <td className="py-2 px-3 text-right border-b border-r border-neutral-200 font-mono text-neutral-600 tabular-nums whitespace-nowrap">
                            {formatRowCell(m09Row)}
                          </td>
                          <td className="py-2 px-3 text-right border-b border-r border-neutral-200 font-mono text-neutral-600 tabular-nums whitespace-nowrap">
                            {formatRowCell(m10Row)}
                          </td>
                          <td className="py-2 px-3 text-right border-b border-r border-neutral-200 font-mono text-neutral-600 tabular-nums whitespace-nowrap">
                            {formatRowCell(m11Row)}
                          </td>
                          <td className="py-2 px-3 text-right border-b border-r border-neutral-200 font-mono text-neutral-500 tabular-nums whitespace-nowrap">
                            {row.isPercent
                              ? row.toanTinhText
                              : row.toanTinh.toLocaleString('vi-VN')}
                          </td>
                        </>
                      )}

                      {/* Edit Action */}
                      <td
                        className={`py-2 px-3 text-center border-b border-neutral-200 whitespace-nowrap ${
                          showPeriodicColumns ? 'table-cell' : 'hidden sm:table-cell'
                        }`}
                      >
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
