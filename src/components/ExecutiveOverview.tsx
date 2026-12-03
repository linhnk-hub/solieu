import React, { useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Calendar,
  Check,
  Edit3,
  ExternalLink,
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
}) => {
  const [editingRowId, setEditingRowId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<TomTatRow | null>(null);

  const rows = snapshot.tomTatRows;
  const getRow = (stt: number) => rows.find((r) => r.stt === stt);
  const getDetailVal = (code: string, fallback = 0): number => {
    const clean = code.replace(/^0+/, '') || code;
    const found = snapshot.detailRows.find(
      (r) => r.code === code || (r.code.replace(/^0+/, '') || r.code) === clean
    );
    if (!found) return fallback;
    if (
      found.isPercent &&
      Math.abs(found.khanhSon) <= 5 &&
      !found.khanhSonText.startsWith(String(found.khanhSon))
    ) {
      return Number((found.khanhSon * 100).toFixed(2));
    }
    return found.khanhSon;
  };

  const rNguonVon = getRow(1);
  const rDuNo = getRow(3);
  const rNoXau = getRow(7);
  const rNoNhom2 = getRow(8);
  const rThuNoXlrr = getRow(9);
  const rDprr = getRow(10);
  const rThuDichVu = getRow(11);
  const rCltcSauTldp = getRow(12);
  const rKhTienGui = getRow(14);
  const rKhTienVay = getRow(17);

  const nplBalance = getDetailVal('50000', 179);
  const g2Balance = getDetailVal('36000', 779);
  const xlrrGoc = getDetailVal('60007', 35);
  const xlrrLai = getDetailVal('60008', 2);

  // Expected progress percentage by reportDate (e.g., 30/11/2026 => ~91.51% of year)
  const getExpectedYearProgressPct = (reportDate: string): number => {
    const match = reportDate.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (!match) return 91.5;
    const dd = Number(match[1]);
    const mm = Number(match[2]);
    const yyyy = Number(match[3]);
    const current = new Date(yyyy, mm - 1, dd);
    const start = new Date(yyyy, 0, 1);
    const end = new Date(yyyy, 11, 31);
    const elapsedDays = Math.max(1, Math.round((current.getTime() - start.getTime()) / 86400000) + 1);
    const totalDays = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
    return Number(((elapsedDays / totalDays) * 100).toFixed(2));
  };

  const getExpectedQuarterProgressPct = (reportDate: string): number => {
    const match = reportDate.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
    if (!match) return 66.67;
    const dd = Number(match[1]);
    const mm = Number(match[2]);
    const yyyy = Number(match[3]);
    const qStartMonth = Math.floor((mm - 1) / 3) * 3;
    const current = new Date(yyyy, mm - 1, dd);
    const qStart = new Date(yyyy, qStartMonth, 1);
    const qEnd = new Date(yyyy, qStartMonth + 3, 0);
    const elapsedDays = Math.max(1, Math.round((current.getTime() - qStart.getTime()) / 86400000) + 1);
    const totalDays = Math.round((qEnd.getTime() - qStart.getTime()) / 86400000) + 1;
    return Number(((elapsedDays / totalDays) * 100).toFixed(2));
  };

  const expectedYearPct = getExpectedYearProgressPct(snapshot.reportDate);
  const expectedQuarterPct = getExpectedQuarterProgressPct(snapshot.reportDate);

  const calcExecPct = (actual?: number, plan?: number, fallback = 0): number => {
    if (typeof actual === 'number' && typeof plan === 'number' && plan > 0) {
      return Number(((actual / plan) * 100).toFixed(2));
    }
    return fallback;
  };

  const getProgressColorClass = (
    pct: number,
    threshold: number,
    isCostOrCeiling = false
  ): string => {
    const isGood = isCostOrCeiling ? pct <= 100 : pct >= threshold;
    return isGood ? 'text-[#166534] font-bold' : 'text-[#DC2626] font-bold';
  };

  const nvExecPct = calcExecPct(rNguonVon?.ngayHomNay, rNguonVon?.khNamNay, rNguonVon?.soKeHoachNamPct ?? 0);
  const dnExecPct = calcExecPct(rDuNo?.ngayHomNay, rDuNo?.khNamNay, rDuNo?.soKeHoachNamPct ?? 0);
  const nplExecPct = calcExecPct(rNoXau?.ngayHomNay, rNoXau?.khNamNay, 0);
  const dvExecPct = calcExecPct(rThuDichVu?.ngayHomNay, rThuDichVu?.khNamNay, rThuDichVu?.soKeHoachNamPct ?? 0);
  const dprrExecPct = calcExecPct(rDprr?.ngayHomNay, rDprr?.khNamNay, rDprr?.soKeHoachNamPct ?? 0);
  const xlrrExecPct = calcExecPct(rThuNoXlrr?.ngayHomNay, rThuNoXlrr?.khNamNay, rThuNoXlrr?.soKeHoachNamPct ?? 0);
  const cltcExecPct = calcExecPct(rCltcSauTldp?.ngayHomNay, rCltcSauTldp?.khNamNay, rCltcSauTldp?.soKeHoachNamPct ?? 0);
  const khtgExecPct = calcExecPct(rKhTienGui?.ngayHomNay, rKhTienGui?.khNamNay, rKhTienGui?.soKeHoachNamPct ?? 0);
  const khtvExecPct = calcExecPct(rKhTienVay?.ngayHomNay, rKhTienVay?.khNamNay, rKhTienVay?.soKeHoachNamPct ?? 0);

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
    const color = isGood ? 'text-[#166534] font-medium' : 'text-[#DC2626] font-medium';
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
      {/* Compact Executive Summary Strip */}
      <section className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
          <span className="font-semibold text-[#A61C3C]">
            Báo cáo số liệu điều hành
          </span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{snapshot.titleLine}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono tabular-nums">{snapshot.fxLine}</span>
        </div>

        <div className="pt-3 border-t border-neutral-200 flex flex-wrap items-center gap-4 text-xs text-neutral-600">
          <span>
            Quy mô NV + DN:{' '}
            <strong className="font-mono text-neutral-900 tabular-nums">
              {formatSldhNumber((rNguonVon?.ngayHomNay ?? 0) + (rDuNo?.ngayHomNay ?? 0))} triệu đ
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Tỷ lệ CASA:{' '}
            <strong className="font-mono text-[#0E7C47] tabular-nums">
              {formatSldhNumber(getDetailVal('11100', 31.72), 2, true)}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Tỷ trọng Dư nợ NNNT:{' '}
            <strong className="font-mono text-[#0E7C47] tabular-nums">
              {formatSldhNumber(getDetailVal('32100', 96.56), 2, true)}
            </strong>
          </span>
          <span aria-hidden="true">·</span>
          <span>
            Nhân sự:{' '}
            <strong className="font-mono tabular-nums">
              {formatSldhNumber(getDetailVal('93203', 11))} LĐ ({String(getDetailVal('93204', 4)).padStart(2, '0')} CBTD)
            </strong>
          </span>
        </div>
      </section>

      {/* 8 Key Executive Indicators */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {/* 1. Nguồn vốn */}
        <div
          onClick={() => onJumpToDetailCode('10100')}
          role="button"
          tabIndex={0}
          className="bg-white border border-neutral-200 hover:border-[#A61C3C]/60 rounded-xl p-5 flex flex-col justify-between transition-colors cursor-pointer"
        >
          <div className="space-y-2">
            <div className="text-xs font-medium text-neutral-700">01. Nguồn vốn</div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tabular-nums text-neutral-900">
                {formatSldhNumber(rNguonVon?.ngayHomNay)}
              </span>
              <span className="text-xs text-neutral-500">trđ</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {(rNguonVon?.soHomTruoc ?? 0) >= 0 ? (
                <ArrowUpRight className="w-3.5 h-3.5 text-[#166534] shrink-0" />
              ) : (
                <ArrowDownRight className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
              )}
              <span className="font-mono tabular-nums">
                {renderDelta(rNguonVon?.soHomTruoc ?? 0)} trđ hôm qua
              </span>
              <span aria-hidden="true" className="text-neutral-300">
                ·
              </span>
              <span className="font-mono tabular-nums">
                {renderDelta(rNguonVon?.soDauNamPct ?? 0, true)} so đầu năm
              </span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-neutral-100 space-y-1 text-xs">
            <div className="flex items-center justify-between text-neutral-500">
              <span>Giao kế hoạch:</span>
              <span className="font-mono font-medium text-neutral-800 tabular-nums">
                {formatSldhNumber(rNguonVon?.khNamNay)} trđ
              </span>
            </div>
            <div className="flex items-center justify-between text-neutral-500">
              <span>Thực hiện:</span>
              <span className="font-mono font-medium text-neutral-900 tabular-nums">
                {formatSldhNumber(rNguonVon?.ngayHomNay)} trđ
              </span>
            </div>
            <div className="flex items-center justify-between text-neutral-500">
              <span>Tỉ lệ thực hiện:</span>
              <span className={`font-mono tabular-nums ${getProgressColorClass(nvExecPct, expectedYearPct)}`}>
                {formatSldhNumber(nvExecPct, 2, true)}
              </span>
            </div>
          </div>
        </div>

        {/* 2. Dư nợ */}
        <div
          onClick={() => onJumpToDetailCode('20000')}
          role="button"
          tabIndex={0}
          className="bg-white border border-neutral-200 hover:border-[#A61C3C]/60 rounded-xl p-5 flex flex-col justify-between transition-colors cursor-pointer"
        >
          <div className="space-y-2">
            <div className="text-xs font-medium text-neutral-700">02. Dư nợ</div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tabular-nums text-neutral-900">
                {formatSldhNumber(rDuNo?.ngayHomNay)}
              </span>
              <span className="text-xs text-neutral-500">trđ</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {(rDuNo?.soDauThangAbs ?? 0) >= 0 ? (
                <ArrowUpRight className="w-3.5 h-3.5 text-[#166534] shrink-0" />
              ) : (
                <ArrowDownRight className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
              )}
              <span className="font-mono tabular-nums">
                {renderDelta(rDuNo?.soDauThangAbs ?? 0)} trđ đầu tháng
              </span>
              <span aria-hidden="true" className="text-neutral-300">
                ·
              </span>
              <span className="font-mono tabular-nums">
                {renderDelta(rDuNo?.soDauNamPct ?? 0, true)} so đầu năm
              </span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-neutral-100 space-y-1 text-xs">
            <div className="flex items-center justify-between text-neutral-500">
              <span>Giao kế hoạch:</span>
              <span className="font-mono font-medium text-neutral-800 tabular-nums">
                {formatSldhNumber(rDuNo?.khNamNay)} trđ
              </span>
            </div>
            <div className="flex items-center justify-between text-neutral-500">
              <span>Thực hiện:</span>
              <span className="font-mono font-medium text-neutral-900 tabular-nums">
                {formatSldhNumber(rDuNo?.ngayHomNay)} trđ
              </span>
            </div>
            <div className="flex items-center justify-between text-neutral-500">
              <span>Tỉ lệ thực hiện:</span>
              <span className={`font-mono tabular-nums ${getProgressColorClass(dnExecPct, expectedYearPct)}`}>
                {formatSldhNumber(dnExecPct, 2, true)}
              </span>
            </div>
          </div>
        </div>

        {/* 3. Tỷ lệ nợ xấu */}
        <div
          onClick={() => onJumpToDetailCode('51000')}
          role="button"
          tabIndex={0}
          className="bg-white border border-neutral-200 hover:border-[#A61C3C]/60 rounded-xl p-5 flex flex-col justify-between transition-colors cursor-pointer"
        >
          <div className="space-y-2">
            <div className="text-xs font-medium text-neutral-700">03. Tỷ lệ nợ xấu</div>
            <div className="flex items-baseline gap-1.5">
              <span
                className={`text-2xl font-bold font-mono tabular-nums ${
                  (rNoXau?.ngayHomNay ?? 0) <= (rNoXau?.khNamNay ?? 0.3)
                    ? 'text-[#166534]'
                    : 'text-[#DC2626]'
                }`}
              >
                {formatSldhNumber(rNoXau?.ngayHomNay, 2, true)}
              </span>
              <span className="text-xs text-neutral-500">
                ({formatSldhNumber(nplBalance)} trđ)
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs text-neutral-600">
              <span>
                Nợ nhóm 2: <strong className="font-mono text-neutral-900">{formatSldhNumber(rNoNhom2?.ngayHomNay, 2, true)}</strong> ({formatSldhNumber(g2Balance)} trđ)
              </span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-neutral-100 space-y-1 text-xs">
            <div className="flex items-center justify-between text-neutral-500">
              <span>Giao kế hoạch:</span>
              <span className="font-mono font-medium text-neutral-800 tabular-nums">
                &le; {formatSldhNumber(rNoXau?.khNamNay, 2, true)}
              </span>
            </div>
            <div className="flex items-center justify-between text-neutral-500">
              <span>Thực hiện:</span>
              <span className="font-mono font-medium text-neutral-900 tabular-nums">
                {formatSldhNumber(rNoXau?.ngayHomNay, 2, true)} ({formatSldhNumber(nplBalance)} trđ)
              </span>
            </div>
            <div className="flex items-center justify-between text-neutral-500">
              <span>Tỉ lệ thực hiện:</span>
              <span className={`font-mono tabular-nums ${getProgressColorClass(nplExecPct, 100, true)}`}>
                {formatSldhNumber(nplExecPct, 2, true)} trần KH
              </span>
            </div>
          </div>
        </div>

        {/* 4. Thu dịch vụ */}
        <div
          onClick={() => onJumpToDetailCode('80000')}
          role="button"
          tabIndex={0}
          className="bg-white border border-neutral-200 hover:border-[#A61C3C]/60 rounded-xl p-5 flex flex-col justify-between transition-colors cursor-pointer"
        >
          <div className="space-y-2">
            <div className="text-xs font-medium text-neutral-700">04. Thu dịch vụ</div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tabular-nums text-neutral-900">
                {formatSldhNumber(rThuDichVu?.ngayHomNay)}
              </span>
              <span className="text-xs text-neutral-500">trđ</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {(rThuDichVu?.soDauThangAbs ?? 0) >= 0 ? (
                <ArrowUpRight className="w-3.5 h-3.5 text-[#166534] shrink-0" />
              ) : (
                <ArrowDownRight className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
              )}
              <span className="font-mono tabular-nums">
                {renderDelta(rThuDichVu?.soDauThangAbs ?? 0)} trđ tháng
              </span>
              <span aria-hidden="true" className="text-neutral-300">
                ·
              </span>
              <span className="font-mono tabular-nums">
                {renderDelta(rThuDichVu?.soDauNamPct ?? 0, true)} cùng kỳ
              </span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-neutral-100 space-y-1 text-xs">
            <div className="flex items-center justify-between text-neutral-500">
              <span>Giao kế hoạch:</span>
              <span className="font-mono font-medium text-neutral-800 tabular-nums">
                {formatSldhNumber(rThuDichVu?.khNamNay)} trđ
              </span>
            </div>
            <div className="flex items-center justify-between text-neutral-500">
              <span>Thực hiện:</span>
              <span className="font-mono font-medium text-neutral-900 tabular-nums">
                {formatSldhNumber(rThuDichVu?.ngayHomNay)} trđ
              </span>
            </div>
            <div className="flex items-center justify-between text-neutral-500">
              <span>Tỉ lệ thực hiện:</span>
              <span className={`font-mono tabular-nums ${getProgressColorClass(dvExecPct, expectedYearPct)}`}>
                {formatSldhNumber(dvExecPct, 2, true)}
              </span>
            </div>
          </div>
        </div>

        {/* 5. Trích lập dự phòng */}
        <div
          onClick={() => onJumpToDetailCode('51005')}
          role="button"
          tabIndex={0}
          className="bg-white border border-neutral-200 hover:border-[#A61C3C]/60 rounded-xl p-5 flex flex-col justify-between transition-colors cursor-pointer"
        >
          <div className="space-y-2">
            <div className="text-xs font-medium text-neutral-700">05. Trích lập dự phòng</div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tabular-nums text-neutral-900">
                {formatSldhNumber(rDprr?.ngayHomNay)}
              </span>
              <span className="text-xs text-neutral-500">trđ</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-neutral-600">
              <span className="font-mono tabular-nums">
                TH năm trước: <strong className="text-neutral-900">{formatSldhNumber(rDprr?.thNamTruoc)} trđ</strong>
              </span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-neutral-100 space-y-1 text-xs">
            <div className="flex items-center justify-between text-neutral-500">
              <span>Giao kế hoạch:</span>
              <span className="font-mono font-medium text-neutral-800 tabular-nums">
                {formatSldhNumber(rDprr?.khNamNay)} trđ
              </span>
            </div>
            <div className="flex items-center justify-between text-neutral-500">
              <span>Thực hiện:</span>
              <span className="font-mono font-medium text-neutral-900 tabular-nums">
                {formatSldhNumber(rDprr?.ngayHomNay)} trđ
              </span>
            </div>
            <div className="flex items-center justify-between text-neutral-500">
              <span>Tỉ lệ thực hiện:</span>
              <span className={`font-mono tabular-nums ${getProgressColorClass(dprrExecPct, 100, true)}`}>
                {formatSldhNumber(dprrExecPct, 2, true)}
              </span>
            </div>
          </div>
        </div>

        {/* 6. Thu nợ XLRR */}
        <div
          onClick={() => onJumpToDetailCode('60000')}
          role="button"
          tabIndex={0}
          className="bg-white border border-neutral-200 hover:border-[#A61C3C]/60 rounded-xl p-5 flex flex-col justify-between transition-colors cursor-pointer"
        >
          <div className="space-y-2">
            <div className="text-xs font-medium text-neutral-700">06. Thu nợ XLRR</div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tabular-nums text-neutral-900">
                {formatSldhNumber(rThuNoXlrr?.ngayHomNay)}
              </span>
              <span className="text-xs text-neutral-500">trđ</span>
            </div>
            <div className="flex items-center gap-1.5 text-xs text-neutral-600">
              <span className="font-mono tabular-nums">
                Gốc: <strong className="text-neutral-900">{formatSldhNumber(xlrrGoc)} trđ</strong>
              </span>
              <span aria-hidden="true" className="text-neutral-300">
                ·
              </span>
              <span className="font-mono tabular-nums">
                Lãi: <strong className="text-neutral-900">{formatSldhNumber(xlrrLai)} trđ</strong>
              </span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-neutral-100 space-y-1 text-xs">
            <div className="flex items-center justify-between text-neutral-500">
              <span>Giao kế hoạch:</span>
              <span className="font-mono font-medium text-neutral-800 tabular-nums">
                {formatSldhNumber(rThuNoXlrr?.khNamNay)} trđ
              </span>
            </div>
            <div className="flex items-center justify-between text-neutral-500">
              <span>Thực hiện:</span>
              <span className="font-mono font-medium text-neutral-900 tabular-nums">
                {formatSldhNumber(rThuNoXlrr?.ngayHomNay)} trđ
              </span>
            </div>
            <div className="flex items-center justify-between text-neutral-500">
              <span>Tỉ lệ thực hiện:</span>
              <span className={`font-mono tabular-nums ${getProgressColorClass(xlrrExecPct, expectedYearPct)}`}>
                {formatSldhNumber(xlrrExecPct, 2, true)}
              </span>
            </div>
          </div>
        </div>

        {/* 7. Chênh lệch tài chính sau trích lập dự phòng */}
        <div
          onClick={() => onJumpToDetailCode('83004')}
          role="button"
          tabIndex={0}
          className="bg-white border border-neutral-200 hover:border-[#A61C3C]/60 rounded-xl p-5 flex flex-col justify-between transition-colors cursor-pointer"
        >
          <div className="space-y-2">
            <div className="text-xs font-medium text-neutral-700">
              07. Chênh lệch tài chính sau trích lập dự phòng
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-bold font-mono tabular-nums text-neutral-900">
                {formatSldhNumber(rCltcSauTldp?.ngayHomNay)}
              </span>
              <span className="text-xs text-neutral-500">trđ</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {(rCltcSauTldp?.soDauNamAbs ?? 0) >= 0 ? (
                <ArrowUpRight className="w-3.5 h-3.5 text-[#166534] shrink-0" />
              ) : (
                <ArrowDownRight className="w-3.5 h-3.5 text-[#DC2626] shrink-0" />
              )}
              <span className="font-mono tabular-nums">
                {renderDelta(rCltcSauTldp?.soDauNamAbs ?? 0)} trđ ({renderDelta(rCltcSauTldp?.soDauNamPct ?? 0, true)} cùng kỳ)
              </span>
            </div>
          </div>
          <div className="mt-4 pt-3 border-t border-neutral-100 space-y-1 text-xs">
            <div className="flex items-center justify-between text-neutral-500">
              <span>Giao kế hoạch:</span>
              <span className="font-mono font-medium text-neutral-800 tabular-nums">
                {formatSldhNumber(rCltcSauTldp?.khNamNay)} trđ
              </span>
            </div>
            <div className="flex items-center justify-between text-neutral-500">
              <span>Thực hiện:</span>
              <span className="font-mono font-medium text-neutral-900 tabular-nums">
                {formatSldhNumber(rCltcSauTldp?.ngayHomNay)} trđ
              </span>
            </div>
            <div className="flex items-center justify-between text-neutral-500">
              <span>Tỉ lệ thực hiện:</span>
              <span className={`font-mono tabular-nums ${getProgressColorClass(cltcExecPct, expectedYearPct)}`}>
                {formatSldhNumber(cltcExecPct, 2, true)}
              </span>
            </div>
          </div>
        </div>

        {/* 8. Số liệu khách hàng */}
        <div className="bg-white border border-neutral-200 hover:border-[#A61C3C]/60 rounded-xl p-5 flex flex-col justify-between transition-colors">
          <div className="space-y-3">
            <div className="text-xs font-medium text-neutral-700">08. Số liệu khách hàng</div>

            {/* KH tiền gửi */}
            <div
              onClick={() => onJumpToDetailCode('10200')}
              role="button"
              tabIndex={0}
              className="space-y-1 pb-2.5 border-b border-neutral-100 hover:text-[#A61C3C] cursor-pointer"
            >
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-semibold text-neutral-800">KH tiền gửi</span>
                <span className="font-mono text-[11px] tabular-nums">
                  {renderDelta(rKhTienGui?.soDauNamAbs ?? 0)} so đầu năm
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1 text-[11px] font-mono tabular-nums">
                <div>
                  <span className="block text-[10px] font-sans text-neutral-400">Giao KH</span>
                  <span className="text-neutral-700">{formatSldhNumber(rKhTienGui?.khNamNay)}</span>
                </div>
                <div>
                  <span className="block text-[10px] font-sans text-neutral-400">Thực hiện</span>
                  <strong className="text-neutral-900">{formatSldhNumber(rKhTienGui?.ngayHomNay)}</strong>
                </div>
                <div className="text-right">
                  <span className="block text-[10px] font-sans text-neutral-400">Tỉ lệ TH</span>
                  <span className={getProgressColorClass(khtgExecPct, expectedYearPct)}>
                    {formatSldhNumber(khtgExecPct, 2, true)}
                  </span>
                </div>
              </div>
            </div>

            {/* KH tiền vay */}
            <div
              onClick={() => onJumpToDetailCode('26000')}
              role="button"
              tabIndex={0}
              className="space-y-1 hover:text-[#A61C3C] cursor-pointer"
            >
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className="font-semibold text-neutral-800">KH tiền vay</span>
                <span className="font-mono text-[11px] tabular-nums">
                  {renderDelta(rKhTienVay?.soDauNamAbs ?? 0)} so đầu năm
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1 text-[11px] font-mono tabular-nums">
                <div>
                  <span className="block text-[10px] font-sans text-neutral-400">Giao KH</span>
                  <span className="text-neutral-700">{formatSldhNumber(rKhTienVay?.khNamNay)}</span>
                </div>
                <div>
                  <span className="block text-[10px] font-sans text-neutral-400">Thực hiện</span>
                  <strong className="text-neutral-900">{formatSldhNumber(rKhTienVay?.ngayHomNay)}</strong>
                </div>
                <div className="text-right">
                  <span className="block text-[10px] font-sans text-neutral-400">Tỉ lệ TH</span>
                  <span className={getProgressColorClass(khtvExecPct, expectedYearPct)}>
                    {formatSldhNumber(khtvExecPct, 2, true)}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Sheet "tomtat" Section matching Form Mẫu Số Liệu Điều Hành */}
      <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-xs text-neutral-500">
              <span className="font-semibold text-[#A61C3C]">TỔNG QUAN</span>
              <span aria-hidden="true">·</span>
              <span>Đơn vị tính: Triệu đồng, %, Khách hàng</span>
            </div>
            <h2 className="text-lg font-bold text-neutral-900 mt-1">
              Số liệu điều hành — kỳ số liệu {snapshot.reportDate}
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
                      <button
                        type="button"
                        onClick={() => onJumpToDetailCode(row.codeRef)}
                        className="text-left hover:text-[#A61C3C] font-semibold flex items-center gap-1.5 cursor-pointer"
                        title={`Xem chi tiết chỉ tiêu ${row.chiTieuChuyenMon}`}
                      >
                        <span>{row.chiTieuChuyenMon}</span>
                        <ExternalLink className="w-3 h-3 text-neutral-400 shrink-0" />
                      </button>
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
                              ? 'text-[#166534] font-bold'
                              : 'text-[#DC2626] font-bold'
                            : row.stt === 10
                              ? getProgressColorClass(row.soKeHoachQuyPct, 100, true)
                              : getProgressColorClass(row.soKeHoachQuyPct, expectedQuarterPct)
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
                              ? 'text-[#166534] font-bold'
                              : 'text-[#DC2626] font-bold'
                            : row.stt === 10
                              ? getProgressColorClass(row.soKeHoachNamPct, 100, true)
                              : getProgressColorClass(row.soKeHoachNamPct, expectedYearPct)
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
              Bảng theo dõi chuỗi số liệu thực tế cuối tháng 7 · 8 · 9 · 10 · 11/2026
            </h3>
            <p className="text-xs text-neutral-500">
              Tổng hợp trực tiếp từ 5 file SLDH thực tế (<span className="font-mono">sldh310726, sldh310826, sldh300926, sldh311026, sldh301126</span>) — Chế độ: {PERIOD_MODE_LABELS[periodMode]}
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
                        <td
                          className={`py-2.5 px-3 text-right font-mono tabular-nums ${
                            r.inverseGood
                              ? r.soKeHoachNamPct <= 0
                                ? 'text-[#166534] font-bold'
                                : 'text-[#DC2626] font-bold'
                              : r.stt === 10
                                ? getProgressColorClass(r.soKeHoachNamPct, 100, true)
                                : getProgressColorClass(r.soKeHoachNamPct, expectedYearPct)
                          }`}
                        >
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
