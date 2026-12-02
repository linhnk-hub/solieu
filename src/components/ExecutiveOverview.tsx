import React, { useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  Check,
  Download,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  X,
} from 'lucide-react';
import {
  DailySldhSnapshot,
  formatSldhNumber,
  PERIOD_MODE_LABELS,
  ReportingPeriodMode,
  TomTatRow,
} from '../utils/sldhParserAndAggregator';

interface ExecutiveOverviewProps {
  snapshot: DailySldhSnapshot;
  allSnapshots: DailySldhSnapshot[];
  periodMode: ReportingPeriodMode;
  onChangePeriodMode: (mode: ReportingPeriodMode) => void;
  onUpdateTomTatRow: (updatedRow: TomTatRow) => void;
  onJumpToDetailCode: (code: string) => void;
  onOpenSyncTab: () => void;
  onExportExcel: () => void;
}

export const ExecutiveOverview: React.FC<ExecutiveOverviewProps> = ({
  snapshot,
  allSnapshots,
  periodMode,
  onChangePeriodMode,
  onUpdateTomTatRow,
  onJumpToDetailCode,
  onOpenSyncTab,
  onExportExcel,
}) => {
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<TomTatRow | null>(null);

  const rows = snapshot.tomTatRows;
  const getRow = (stt: number) => rows.find((r) => r.stt === stt);

  const rNguonVon = getRow(1);
  const rDuNo = getRow(3);
  const rNoXau = getRow(7);
  const rThuDichVu = getRow(11);
  const rTaiChinh = getRow(12);
  const rKhTienGui = getRow(14);

  const startEdit = (row: TomTatRow) => {
    setEditingRowId(row.id);
    setEditDraft({ ...row });
  };

  const saveEdit = () => {
    if (editDraft) {
      onUpdateTomTatRow(editDraft);
    }
    setEditingRowId(null);
    setEditDraft(null);
  };

  const renderDelta = (val: number, isPercentCell = false, inverseGood = false) => {
    if (val === 0) {
      return <span className="font-mono text-neutral-500 tabular-nums">0</span>;
    }
    const isGood = inverseGood ? val < 0 : val > 0;
    const color = isGood ? 'text-[#0E7C47] font-medium' : 'text-[#DC2626] font-medium';
    const prefix = val > 0 ? '+' : '';
    return (
      <span className={`font-mono tabular-nums ${color}`}>
        {prefix}
        {isPercentCell
          ? `${val.toLocaleString('vi-VN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}%`
          : val.toLocaleString('vi-VN')}
      </span>
    );
  };

  return (
    <div className="space-y-8">
      {/* Executive Banner - Agribank Chi nhánh Khánh Sơn (4711) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between space-y-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
              <span className="font-semibold text-[#A61C3C]">
                Agribank Chi nhánh Khánh Sơn (Mã CN: 4711)
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{snapshot.titleLine}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{snapshot.fxLine}</span>
            </div>

            <h1
              className="text-2xl sm:text-3xl font-bold tracking-tight text-neutral-900"
              style={{ textWrap: 'balance' }}
            >
              Bảng Báo cáo Số liệu Điều hành Tổng quát (Sheet Tóm Tắt)
            </h1>

            <p className="text-sm text-neutral-600 max-w-3xl leading-relaxed">
              Tổng hợp tự động từ tệp số liệu điều hành hàng ngày{' '}
              <span className="font-mono font-medium text-neutral-900">{snapshot.fileName}</span>{' '}
              (trích xuất trực tiếp cột <strong className="text-neutral-900">Code</strong>,{' '}
              <strong className="text-neutral-900">Chỉ Tiêu</strong>,{' '}
              <strong className="text-[#A61C3C]">Khánh Sơn</strong> và{' '}
              <strong className="text-neutral-900">Ngày số liệu {snapshot.reportDate}</strong>).
              Đáp ứng theo dõi điều hành hàng ngày và tổng hợp báo cáo định kỳ Tháng, Quý, Bán niên,
              Cả năm.
            </p>
          </div>

          <div className="pt-4 border-t border-neutral-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 text-xs text-neutral-600">
              <span>
                Quy mô NV + DN Khánh Sơn:{' '}
                <strong className="font-mono text-neutral-900 tabular-nums">806.817 triệu đ</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Tỷ lệ CASA Khánh Sơn:{' '}
                <strong className="font-mono text-[#0E7C47] tabular-nums">31,72%</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Tỷ trọng Dư nợ NNNT:{' '}
                <strong className="font-mono text-[#0E7C47] tabular-nums">96,56%</strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Nhân sự: <strong className="font-mono tabular-nums">11 LĐ (04 CBTD)</strong>
              </span>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={onOpenSyncTab}
                className="px-3.5 py-2 text-xs font-medium text-neutral-700 bg-neutral-100 hover:bg-neutral-200 rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <FileSpreadsheet className="w-3.5 h-3.5 text-[#A61C3C]" />
                <span>Nạp file SLDH hàng ngày</span>
              </button>
              <button
                type="button"
                onClick={onExportExcel}
                className="px-3.5 py-2 text-xs font-medium text-white bg-[#A61C3C] hover:bg-[#8C1531] rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Xuất Excel 2 Sheet (tomtat & chi tiết)</span>
              </button>
            </div>
          </div>
        </div>

        {/* Right visual slot */}
        <div className="lg:col-span-4 relative min-h-[210px] bg-[#8C1531] overflow-hidden flex flex-col justify-end">
          <img
            src={`${import.meta.env.BASE_URL}src/assets/images/hero_agribank_tower_1796202729987.jpg`}
            alt="Agribank Chi nhánh Khánh Sơn"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
            onError={(e) => {
              e.currentTarget.style.display = 'none';
            }}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent" />
          <div className="relative z-10 p-6 text-white space-y-3">
            <div className="flex items-center gap-3">
              <img
                src={`${import.meta.env.BASE_URL}src/assets/images/avatar_branch_director_1796202734466.jpg`}
                alt="Ban Giám đốc Agribank Khánh Sơn"
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-full object-cover border border-white/30 shrink-0"
                onError={(e) => {
                  e.currentTarget.style.display = 'none';
                }}
              />
              <div>
                <div className="text-xs text-white/80">Agribank Chi nhánh Tỉnh Khánh Hòa</div>
                <div className="text-sm font-semibold">Ban Giám đốc Chi nhánh Khánh Sơn</div>
              </div>
            </div>
            <p className="text-xs text-white/85 leading-relaxed">
              Biểu mẫu số liệu điều hành tự động đồng bộ từ thư mục{' '}
              <span className="font-mono">SOLIEU (agribank4711@gmail.com)</span> sang 2 sheet chuẩn:{' '}
              <span className="font-mono">tomtat</span> và <span className="font-mono">chi tiết</span>.
            </p>
          </div>
        </div>
      </section>

      {/* 5 Key Highlight Cards from Sheet tomtat (Khánh Sơn) */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-4">
        {/* Card 1: Nguồn vốn */}
        <div
          onClick={() => onJumpToDetailCode('10100')}
          role="button"
          tabIndex={0}
          className="bg-white border border-neutral-200 hover:border-[#A61C3C]/60 rounded-xl p-5 flex flex-col justify-between transition-colors cursor-pointer"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-neutral-500">
              <span>01. Nguồn vốn (Cơ chế KH)</span>
              <span className="font-mono">Code 10100</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tabular-nums text-neutral-900">
                {formatSldhNumber(rNguonVon?.ngayHomNay)}
              </span>
              <span className="text-xs text-neutral-500">trđ</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <ArrowUpRight className="w-3.5 h-3.5 text-[#0E7C47] shrink-0" />
              <span className="font-mono text-[#0E7C47] font-medium tabular-nums">
                +1.170 trđ hôm qua
              </span>
              <span aria-hidden="true" className="text-neutral-300">
                ·
              </span>
              <span className="font-mono text-[#0E7C47] tabular-nums">+1,67% ĐN</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-neutral-100 text-xs text-neutral-500 flex items-center justify-between">
            <span>KH Năm: 679.000 trđ</span>
            <span className="font-mono font-semibold text-neutral-900 tabular-nums">
              89,54% KH
            </span>
          </div>
        </div>

        {/* Card 2: Tổng dư nợ */}
        <div
          onClick={() => onJumpToDetailCode('20000')}
          role="button"
          tabIndex={0}
          className="bg-white border border-neutral-200 hover:border-[#A61C3C]/60 rounded-xl p-5 flex flex-col justify-between transition-colors cursor-pointer"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-neutral-500">
              <span>02. Tổng dư nợ tín dụng</span>
              <span className="font-mono">Code 20000</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tabular-nums text-neutral-900">
                {formatSldhNumber(rDuNo?.ngayHomNay)}
              </span>
              <span className="text-xs text-neutral-500">trđ</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <ArrowUpRight className="w-3.5 h-3.5 text-[#0E7C47] shrink-0" />
              <span className="font-mono text-[#0E7C47] font-medium tabular-nums">
                +8.785 trđ đầu tháng
              </span>
              <span aria-hidden="true" className="text-neutral-300">
                ·
              </span>
              <span className="font-mono text-[#0E7C47] tabular-nums">+10,42% ĐN</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-neutral-100 text-xs text-neutral-500 flex items-center justify-between">
            <span>KH Năm: 202.000 trđ</span>
            <span className="font-mono font-semibold text-[#0E7C47] tabular-nums">
              125,58% KH Tháng
            </span>
          </div>
        </div>

        {/* Card 3: Tỷ lệ Nợ xấu & Nhóm 2 */}
        <div
          onClick={() => onJumpToDetailCode('50000')}
          role="button"
          tabIndex={0}
          className="bg-white border border-neutral-200 hover:border-[#A61C3C]/60 rounded-xl p-5 flex flex-col justify-between transition-colors cursor-pointer"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-neutral-500">
              <span>03. Tỷ lệ nợ xấu nội bảng</span>
              <span className="font-mono">Code 51000</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tabular-nums text-[#0E7C47]">
                {formatSldhNumber(rNoXau?.ngayHomNay, 2, true)}
              </span>
              <span className="text-xs text-neutral-500">(179 trđ)</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <ArrowDownRight className="w-3.5 h-3.5 text-[#0E7C47] shrink-0" />
              <span className="font-mono text-[#0E7C47] font-medium tabular-nums">
                -263 trđ so đầu năm
              </span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-neutral-100 text-xs text-neutral-500 flex items-center justify-between">
            <span>Nợ nhóm 2: 0,39% (779 trđ)</span>
            <span className="font-mono font-semibold text-[#0E7C47] tabular-nums">
              KH &le; 0,30%
            </span>
          </div>
        </div>

        {/* Card 4: Thu dịch vụ & XLRR */}
        <div
          onClick={() => onJumpToDetailCode('80000')}
          role="button"
          tabIndex={0}
          className="bg-white border border-neutral-200 hover:border-[#A61C3C]/60 rounded-xl p-5 flex flex-col justify-between transition-colors cursor-pointer"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-neutral-500">
              <span>04. Thu dịch vụ ròng</span>
              <span className="font-mono">Code 80000</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tabular-nums text-neutral-900">
                {formatSldhNumber(rThuDichVu?.ngayHomNay)}
              </span>
              <span className="text-xs text-neutral-500">trđ</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <ArrowUpRight className="w-3.5 h-3.5 text-[#0E7C47] shrink-0" />
              <span className="font-mono text-[#0E7C47] font-medium tabular-nums">
                +207 trđ tháng · +15,53% CK
              </span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-neutral-100 text-xs text-neutral-500 flex items-center justify-between">
            <span>Thu XLRR: 37/35 trđ (105,7%)</span>
            <span className="font-mono font-semibold text-[#0E7C47] tabular-nums">
              100,55% Tiến độ
            </span>
          </div>
        </div>

        {/* Card 5: Tài chính sau trích lập & KH */}
        <div
          onClick={() => onJumpToDetailCode('83004')}
          role="button"
          tabIndex={0}
          className="bg-white border border-neutral-200 hover:border-[#A61C3C]/60 rounded-xl p-5 flex flex-col justify-between transition-colors cursor-pointer"
        >
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-neutral-500">
              <span>05. Tài chính (Sau TLDP)</span>
              <span className="font-mono">Code 83004</span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tabular-nums text-neutral-900">
                {formatSldhNumber(rTaiChinh?.ngayHomNay)}
              </span>
              <span className="text-xs text-neutral-500">trđ</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="font-mono text-neutral-700 tabular-nums">
                KH tiền gửi: {formatSldhNumber(rKhTienGui?.ngayHomNay)} KH
              </span>
              <span aria-hidden="true" className="text-neutral-300">
                ·
              </span>
              <span className="font-mono text-[#0E7C47] tabular-nums">230,85% KH</span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-neutral-100 text-xs text-neutral-500 flex items-center justify-between">
            <span>KH Năm: 17.608 trđ</span>
            <span className="font-mono font-semibold text-neutral-900 tabular-nums">
              72,10% KH
            </span>
          </div>
        </div>
      </section>

      {/* Main Sheet "tomtat" Section matching Form Mẫu Số Liệu Điều Hành */}
      <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-neutral-500">
              <span className="font-semibold text-[#A61C3C]">SHEET 01: TOMTAT</span>
              <span aria-hidden="true">·</span>
              <span>Form Mẫu Số Liệu Điều Hành Chuẩn</span>
              <span aria-hidden="true">·</span>
              <span>Đơn vị: Chi nhánh Khánh Sơn (Triệu đồng, %, Khách hàng)</span>
            </div>
            <h2 className="text-lg font-bold text-neutral-900 mt-1">
              Bảng Tổng hợp Số liệu Điều hành (Sheet <span className="font-mono text-[#A61C3C]">tomtat</span>) — Kỳ số liệu {snapshot.reportDate}
            </h2>
          </div>

          {/* Periodic Reporting Mode Switcher (Ngày / Tháng / Quý / Bán niên / Cả năm) */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-neutral-500 flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-[#A61C3C]" />
              <span>Chế độ báo cáo định kỳ:</span>
            </span>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-neutral-100 rounded-lg">
              {(['NGAY', 'THANG', 'QUY', 'BAN_NIEN', 'NAM'] as ReportingPeriodMode[]).map(
                (m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => onChangePeriodMode(m)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      periodMode === m
                        ? 'bg-[#A61C3C] text-white shadow-xs'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    {m === 'NGAY'
                      ? 'Hàng ngày'
                      : m === 'THANG'
                        ? 'Hàng tháng'
                        : m === 'QUY'
                          ? 'Hàng quý'
                          : m === 'BAN_NIEN'
                            ? 'Bán niên'
                            : 'Cả năm'}
                  </button>
                )
              )}
            </div>
          </div>
        </div>

        {/* Exact 14-Column Table of Sheet tomtat */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              {/* Row 1 of Header */}
              <tr className="border-b border-neutral-200 bg-[#F8F9FA] text-[11px] font-bold text-neutral-700">
                <th rowSpan={2} className="py-3 px-3 border-r border-neutral-200 min-w-[195px]">
                  Chỉ tiêu chuyên môn chính
                </th>
                <th
                  rowSpan={2}
                  className="py-3 px-3 text-right border-r border-neutral-200 bg-[#A61C3C]/5 text-[#A61C3C] min-w-[110px]"
                >
                  Ngày hôm nay
                  <div className="text-[10px] font-mono font-normal text-neutral-500">
                    ({snapshot.reportDate})
                  </div>
                </th>
                <th
                  colSpan={2}
                  className="py-2 px-3 text-center border-b border-r border-neutral-200 bg-neutral-100/70"
                >
                  So đầu tháng
                </th>
                <th
                  colSpan={2}
                  className="py-2 px-3 text-center border-b border-r border-neutral-200 bg-neutral-100/70"
                >
                  So đầu năm
                </th>
                <th
                  colSpan={2}
                  className="py-2 px-3 text-center border-b border-r border-neutral-200 bg-neutral-100/70"
                >
                  So kế hoạch
                </th>
                <th rowSpan={2} className="py-3 px-3 text-right border-r border-neutral-200">
                  KH Quý này
                </th>
                <th rowSpan={2} className="py-3 px-3 text-right border-r border-neutral-200">
                  KH Tháng này
                </th>
                <th rowSpan={2} className="py-3 px-3 text-right border-r border-neutral-200">
                  KH năm này
                </th>
                <th rowSpan={2} className="py-3 px-3 text-right border-r border-neutral-200">
                  TH năm trước
                </th>
                <th rowSpan={2} className="py-3 px-3 text-right border-r border-neutral-200">
                  TH Quý trước
                </th>
                <th rowSpan={2} className="py-3 px-3 text-right border-r border-neutral-200">
                  TH Tháng trước
                </th>
                <th rowSpan={2} className="py-3 px-2.5 text-center">
                  Thao tác
                </th>
              </tr>
              {/* Row 2 of Header */}
              <tr className="border-b border-neutral-200 bg-[#F8F9FA] text-[11px] font-semibold text-neutral-600">
                <th className="py-2 px-2.5 text-right border-r border-neutral-200">(+/-)</th>
                <th className="py-2 px-2.5 text-right border-r border-neutral-200">%</th>
                <th className="py-2 px-2.5 text-right border-r border-neutral-200">(+/-)</th>
                <th className="py-2 px-2.5 text-right border-r border-neutral-200">%</th>
                <th className="py-2 px-2.5 text-right border-r border-neutral-200">Quý</th>
                <th className="py-2 px-2.5 text-right border-r border-neutral-200">Năm</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200 text-xs">
              {rows.map((row) => {
                const isPct = Boolean(row.isPercentRow);
                const isHeSo = row.unit === 'Hệ số';
                const decimals = isPct || isHeSo ? 2 : 0;
                const isEditing = editingRowId === row.id && editDraft !== null;

                return (
                  <tr
                    key={row.id}
                    className="hover:bg-neutral-50/90 transition-colors"
                  >
                    {/* Col 1: Chỉ tiêu chuyên môn chính */}
                    <td className="py-2.5 px-3 border-r border-neutral-200 font-medium text-neutral-900">
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onJumpToDetailCode(row.codeRef)}
                          className="text-left hover:text-[#A61C3C] font-semibold flex items-center gap-1.5 cursor-pointer"
                          title={`Xem dòng Code ${row.codeRef} bên Sheet chi tiết`}
                        >
                          <span>{row.chiTieuChuyenMon}</span>
                          <ExternalLink className="w-3 h-3 text-neutral-400 shrink-0" />
                        </button>
                        <span className="text-[10px] font-mono text-neutral-400">
                          {row.codeRef}
                        </span>
                      </div>
                    </td>

                    {/* Col 2: Ngày hôm nay */}
                    <td className="py-2.5 px-3 text-right border-r border-neutral-200 font-mono font-bold text-neutral-900 bg-[#A61C3C]/[0.03] tabular-nums">
                      {isEditing ? (
                        <input
                          type="number"
                          step="0.01"
                          value={editDraft.ngayHomNay}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              ngayHomNay: Number(e.target.value) || 0,
                            })
                          }
                          className="w-24 px-1.5 py-1 text-right bg-white border border-[#A61C3C] rounded font-mono text-xs"
                        />
                      ) : (
                        formatSldhNumber(row.ngayHomNay, decimals, isPct)
                      )}
                    </td>

                    {/* Col 3: So đầu tháng (+/-) */}
                    <td className="py-2.5 px-2.5 text-right border-r border-neutral-200">
                      {renderDelta(row.soDauThangAbs, isPct, row.inverseGood)}
                    </td>

                    {/* Col 4: So đầu tháng (%) */}
                    <td className="py-2.5 px-2.5 text-right border-r border-neutral-200">
                      {renderDelta(row.soDauThangPct, true, row.inverseGood)}
                    </td>

                    {/* Col 5: So đầu năm (+/-) */}
                    <td className="py-2.5 px-2.5 text-right border-r border-neutral-200">
                      {renderDelta(row.soDauNamAbs, isPct, row.inverseGood)}
                    </td>

                    {/* Col 6: So đầu năm (%) */}
                    <td className="py-2.5 px-2.5 text-right border-r border-neutral-200">
                      {renderDelta(row.soDauNamPct, true, row.inverseGood)}
                    </td>

                    {/* Col 7: So kế hoạch Quý */}
                    <td className="py-2.5 px-2.5 text-right border-r border-neutral-200 font-mono tabular-nums">
                      <span
                        className={
                          row.inverseGood
                            ? row.soKeHoachQuyPct <= 0
                              ? 'text-[#0E7C47] font-semibold'
                              : 'text-[#DC2626] font-semibold'
                            : row.soKeHoachQuyPct >= 95
                              ? 'text-[#0E7C47] font-semibold'
                              : 'text-neutral-800'
                        }
                      >
                        {formatSldhNumber(row.soKeHoachQuyPct, 2, true)}
                      </span>
                    </td>

                    {/* Col 8: So kế hoạch Năm */}
                    <td className="py-2.5 px-2.5 text-right border-r border-neutral-200 font-mono tabular-nums">
                      <span
                        className={
                          row.inverseGood
                            ? row.soKeHoachNamPct <= 0
                              ? 'text-[#0E7C47] font-semibold'
                              : 'text-[#DC2626] font-semibold'
                            : row.soKeHoachNamPct >= 95
                              ? 'text-[#0E7C47] font-semibold'
                              : 'text-neutral-800'
                        }
                      >
                        {formatSldhNumber(row.soKeHoachNamPct, 2, true)}
                      </span>
                    </td>

                    {/* Col 9: KH Quý này */}
                    <td className="py-2.5 px-3 text-right border-r border-neutral-200 font-mono text-neutral-700 tabular-nums">
                      {isEditing ? (
                        <input
                          type="number"
                          step="0.01"
                          value={editDraft.khQuyNay}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              khQuyNay: Number(e.target.value) || 0,
                            })
                          }
                          className="w-20 px-1 py-0.5 text-right bg-white border border-neutral-300 rounded font-mono text-xs"
                        />
                      ) : (
                        formatSldhNumber(row.khQuyNay, decimals, isPct)
                      )}
                    </td>

                    {/* Col 10: KH Tháng này */}
                    <td className="py-2.5 px-3 text-right border-r border-neutral-200 font-mono text-neutral-700 tabular-nums">
                      {isEditing ? (
                        <input
                          type="number"
                          step="0.01"
                          value={editDraft.khThangNay}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              khThangNay: Number(e.target.value) || 0,
                            })
                          }
                          className="w-20 px-1 py-0.5 text-right bg-white border border-neutral-300 rounded font-mono text-xs"
                        />
                      ) : (
                        formatSldhNumber(row.khThangNay, decimals, isPct)
                      )}
                    </td>

                    {/* Col 11: KH năm này */}
                    <td className="py-2.5 px-3 text-right border-r border-neutral-200 font-mono font-medium text-neutral-900 tabular-nums">
                      {isEditing ? (
                        <input
                          type="number"
                          step="0.01"
                          value={editDraft.khNamNay}
                          onChange={(e) =>
                            setEditDraft({
                              ...editDraft,
                              khNamNay: Number(e.target.value) || 0,
                            })
                          }
                          className="w-20 px-1 py-0.5 text-right bg-white border border-neutral-300 rounded font-mono text-xs"
                        />
                      ) : (
                        formatSldhNumber(row.khNamNay, decimals, isPct)
                      )}
                    </td>

                    {/* Col 12: TH năm trước */}
                    <td className="py-2.5 px-3 text-right border-r border-neutral-200 font-mono text-neutral-600 tabular-nums">
                      {formatSldhNumber(row.thNamTruoc, decimals, isPct)}
                    </td>

                    {/* Col 13: TH Quý trước */}
                    <td className="py-2.5 px-3 text-right border-r border-neutral-200 font-mono text-neutral-600 tabular-nums">
                      {formatSldhNumber(row.thQuyTruoc, decimals, isPct)}
                    </td>

                    {/* Col 14: TH Tháng trước */}
                    <td className="py-2.5 px-3 text-right border-r border-neutral-200 font-mono text-neutral-600 tabular-nums">
                      {formatSldhNumber(row.thThangTruoc, decimals, isPct)}
                    </td>

                    {/* Actions */}
                    <td className="py-2.5 px-2.5 text-center">
                      {isEditing ? (
                        <div className="flex items-center justify-center gap-1">
                          <button
                            type="button"
                            onClick={saveEdit}
                            className="p-1 text-[#0E7C47] hover:bg-neutral-100 rounded cursor-pointer"
                            title="Lưu"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRowId(null);
                              setEditDraft(null);
                            }}
                            className="p-1 text-neutral-500 hover:bg-neutral-100 rounded cursor-pointer"
                            title="Hủy"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => startEdit(row)}
                          className="p-1 text-neutral-400 hover:text-[#A61C3C] rounded transition-colors cursor-pointer"
                          title="Chỉnh sửa chỉ tiêu này"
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
      </section>

      {/* Periodic Multi-Cycle Summary Section (Theo dõi định kỳ Hàng tháng T7 · T8 · T9 · T10 · T11, Quý, Bán niên, Cả năm) */}
      <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-neutral-900">
              Bảng Theo dõi Chuỗi Số liệu Thực tế Cuối Tháng 7 · 8 · 9 · 10 · 11/2026 (Chi nhánh Khánh Sơn)
            </h3>
            <p className="text-xs text-neutral-500">
              Tổng hợp trực tiếp từ 5 tệp SLDH thực tế (<span className="font-mono">sldh310726, sldh310826, sldh300926, sldh311026, sldh301126</span>) — Chế độ: {PERIOD_MODE_LABELS[periodMode]}
            </p>
          </div>
          <span className="text-xs font-mono text-neutral-500">
            Nguồn: 5 kỳ số liệu thực tế trong thư mục SOLIEU ({allSnapshots.length} kỳ lưu trữ)
          </span>
        </div>

        <div className="overflow-x-auto">
          {(() => {
            const snap07 = allSnapshots.find((s) => s.reportDate.includes('/07/'));
            const snap08 = allSnapshots.find((s) => s.reportDate.includes('/08/'));
            const snap09 = allSnapshots.find((s) => s.reportDate.includes('/09/'));
            const snap10 = allSnapshots.find((s) => s.reportDate.includes('/10/'));
            const snap11 = allSnapshots.find((s) => s.reportDate.includes('/11/'));

            const getSnapVal = (s: DailySldhSnapshot | undefined, stt: number) =>
              s?.tomTatRows.find((tr) => tr.stt === stt)?.ngayHomNay;

            return (
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-neutral-200 bg-[#F8F9FA] text-[11px] font-semibold text-neutral-600">
                    <th className="py-3 px-3 border-r border-neutral-200">Code</th>
                    <th className="py-3 px-4 border-r border-neutral-200 min-w-[185px]">
                      Chỉ tiêu chuyên môn chính
                    </th>
                    <th className="py-3 px-3 border-r border-neutral-200">ĐVT</th>
                    <th className="py-3 px-3 text-right border-r border-neutral-200">
                      Đầu năm
                      <div className="text-[10px] font-mono font-normal text-neutral-400">
                        (31/12)
                      </div>
                    </th>
                    <th
                      className={`py-3 px-3 text-right border-r border-neutral-200 ${
                        snapshot.reportDate.includes('/07/')
                          ? 'bg-[#A61C3C]/10 text-[#A61C3C]'
                          : ''
                      }`}
                    >
                      Cuối T7
                      <div className="text-[10px] font-mono font-normal text-neutral-500">
                        (31/07/2026)
                      </div>
                    </th>
                    <th
                      className={`py-3 px-3 text-right border-r border-neutral-200 ${
                        snapshot.reportDate.includes('/08/')
                          ? 'bg-[#A61C3C]/10 text-[#A61C3C]'
                          : ''
                      }`}
                    >
                      Cuối T8
                      <div className="text-[10px] font-mono font-normal text-neutral-500">
                        (31/08/2026)
                      </div>
                    </th>
                    <th
                      className={`py-3 px-3 text-right border-r border-neutral-200 ${
                        snapshot.reportDate.includes('/09/')
                          ? 'bg-[#A61C3C]/10 text-[#A61C3C]'
                          : ''
                      }`}
                    >
                      Cuối T9 (Quý III)
                      <div className="text-[10px] font-mono font-normal text-neutral-500">
                        (30/09/2026)
                      </div>
                    </th>
                    <th
                      className={`py-3 px-3 text-right border-r border-neutral-200 ${
                        snapshot.reportDate.includes('/10/')
                          ? 'bg-[#A61C3C]/10 text-[#A61C3C]'
                          : ''
                      }`}
                    >
                      Cuối T10
                      <div className="text-[10px] font-mono font-normal text-neutral-500">
                        (31/10/2026)
                      </div>
                    </th>
                    <th
                      className={`py-3 px-3 text-right border-r border-neutral-200 ${
                        snapshot.reportDate.includes('/11/')
                          ? 'bg-[#A61C3C]/10 text-[#A61C3C]'
                          : ''
                      }`}
                    >
                      Cuối T11
                      <div className="text-[10px] font-mono font-normal text-neutral-500">
                        (30/11/2026)
                      </div>
                    </th>
                    <th className="py-3 px-3 text-right border-r border-neutral-200">
                      KH Năm 2026
                    </th>
                    <th className="py-3 px-3 text-right">Tiến độ Năm</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 text-xs">
                  {rows.map((r) => {
                    const isPct = Boolean(r.isPercentRow);
                    const isHeSo = r.unit === 'Hệ số';
                    const dec = isPct || isHeSo ? 2 : 0;

                    const val07 = getSnapVal(snap07, r.stt);
                    const val08 = getSnapVal(snap08, r.stt);
                    const val09 = getSnapVal(snap09, r.stt);
                    const val10 = getSnapVal(snap10, r.stt);
                    const val11 = getSnapVal(snap11, r.stt);

                    return (
                      <tr key={`period-${r.id}`} className="hover:bg-neutral-50/80">
                        <td className="py-2.5 px-3 border-r border-neutral-200 font-mono text-neutral-500">
                          {r.codeRef}
                        </td>
                        <td className="py-2.5 px-4 border-r border-neutral-200 font-semibold text-neutral-900">
                          {r.chiTieuChuyenMon}
                        </td>
                        <td className="py-2.5 px-3 border-r border-neutral-200 text-neutral-500">
                          {r.unit}
                        </td>
                        <td className="py-2.5 px-3 text-right border-r border-neutral-200 font-mono text-neutral-600 tabular-nums">
                          {formatSldhNumber(r.thNamTruoc, dec, isPct)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right border-r border-neutral-200 font-mono tabular-nums ${
                            snapshot.reportDate.includes('/07/')
                              ? 'font-bold text-neutral-900 bg-[#A61C3C]/[0.04]'
                              : 'text-neutral-700'
                          }`}
                        >
                          {formatSldhNumber(val07, dec, isPct)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right border-r border-neutral-200 font-mono tabular-nums ${
                            snapshot.reportDate.includes('/08/')
                              ? 'font-bold text-neutral-900 bg-[#A61C3C]/[0.04]'
                              : 'text-neutral-700'
                          }`}
                        >
                          {formatSldhNumber(val08, dec, isPct)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right border-r border-neutral-200 font-mono tabular-nums ${
                            snapshot.reportDate.includes('/09/')
                              ? 'font-bold text-neutral-900 bg-[#A61C3C]/[0.04]'
                              : 'text-neutral-700'
                          }`}
                        >
                          {formatSldhNumber(val09, dec, isPct)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right border-r border-neutral-200 font-mono tabular-nums ${
                            snapshot.reportDate.includes('/10/')
                              ? 'font-bold text-neutral-900 bg-[#A61C3C]/[0.04]'
                              : 'text-neutral-700'
                          }`}
                        >
                          {formatSldhNumber(val10, dec, isPct)}
                        </td>
                        <td
                          className={`py-2.5 px-3 text-right border-r border-neutral-200 font-mono tabular-nums ${
                            snapshot.reportDate.includes('/11/')
                              ? 'font-bold text-neutral-900 bg-[#A61C3C]/[0.04]'
                              : 'text-neutral-700'
                          }`}
                        >
                          {formatSldhNumber(val11, dec, isPct)}
                        </td>
                        <td className="py-2.5 px-3 text-right border-r border-neutral-200 font-mono text-neutral-700 tabular-nums">
                          {formatSldhNumber(r.khNamNay, dec, isPct)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono font-semibold text-[#0E7C47] tabular-nums">
                          {formatSldhNumber(r.soKeHoachNamPct, 2, true)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            );
          })()}
        </div>
      </section>
    </div>
  );
};
