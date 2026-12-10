import ExcelJS from 'exceljs';
import type { Alignment, Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';
import * as pdfMakeNs from 'pdfmake/build/pdfmake';
import * as robotoFontNs from 'pdfmake/build/fonts/Roboto';
import type { RawSldhDetailRow } from '../data/khanhSonSldhData';
import type { KhanhSonDirective } from '../components/FinancialPlanningAdvisory';
import {
  DailySldhSnapshot,
  formatSldhNumber,
  ReportingPeriodMode,
  TomTatRow,
} from './sldhParserAndAggregator';
import { formatFxLine } from './dateUtils';

const classifyDetailRow = (row: RawSldhDetailRow) => {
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
  return { isMajorHeading, isPlanRow, isSubComparison };
};

// ---------------------------------------------------------------------------
// Shared Helpers
// ---------------------------------------------------------------------------

export const buildSolieuFileName = (reportDate: string, ext: 'xlsx' | 'pdf'): string => {
  const match = reportDate.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (match) {
    const dd = match[1].padStart(2, '0');
    const mm = match[2].padStart(2, '0');
    const yyyy = match[3];
    return `solieu_${dd}${mm}${yyyy}.${ext}`;
  }
  const digits = reportDate.replace(/\D/g, '');
  return `solieu_${digits || 'baocao'}.${ext}`;
};

export const isMonthEndReportDate = (reportDate: string): boolean => {
  const match = reportDate.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (!match) return false;
  const dd = Number(match[1]);
  const mm = Number(match[2]);
  const yyyy = Number(match[3]);
  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) return false;
  const lastDayOfMonth = new Date(yyyy, mm, 0).getDate();
  return dd === lastDayOfMonth;
};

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

const calcExecPct = (actual?: number, plan?: number, fallback = 0): number => {
  if (typeof actual === 'number' && typeof plan === 'number' && plan > 0) {
    return Number(((actual / plan) * 100).toFixed(2));
  }
  return fallback;
};

const getDetailVal = (snapshot: DailySldhSnapshot, code: string, fallback = 0): number => {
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

const isGoodProgress = (pct: number, threshold: number, isCostOrCeiling = false): boolean =>
  isCostOrCeiling ? pct <= 100 : pct >= threshold;

const isRowPlanGood = (
  row: TomTatRow,
  pct: number,
  expectedPct: number
): boolean => {
  if (row.inverseGood) return pct <= 0;
  if (row.stt === 10) return pct <= 100;
  return pct >= expectedPct;
};

const formatDeltaSigned = (val: number, decimals = 0, isPercent = false): string => {
  if (val === 0) return '0';
  const prefix = val > 0 ? '+' : '';
  return `${prefix}${formatSldhNumber(val, decimals, isPercent)}`;
};

const triggerBlobDownload = (blob: Blob, fileName: string) => {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

interface KpiSummaryCardData {
  codeTitle: string;
  mainValue: string;
  mainColor: 'dark' | 'green' | 'red';
  subLine: string;
  planLabel: string;
  actualLabel: string;
  pctLabel: string;
  pctGood: boolean;
}

const buildDashboardOverviewData = (snapshot: DailySldhSnapshot) => {
  const rows = snapshot.tomTatRows;
  const getRow = (stt: number) => rows.find((r) => r.stt === stt);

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

  const nplBalance = getDetailVal(snapshot, '50000', 179);
  const g2Balance = getDetailVal(snapshot, '36000', 779);
  const xlrrGoc = getDetailVal(snapshot, '60007', 35);
  const xlrrLai = getDetailVal(snapshot, '60008', 2);
  const casaPct = getDetailVal(snapshot, '11100', 31.72);
  const nnntPct = getDetailVal(snapshot, '32100', 96.56);
  const totalStaff = getDetailVal(snapshot, '93203', 11);
  const cbtdStaff = getDetailVal(snapshot, '93204', 4);

  const expectedYearPct = getExpectedYearProgressPct(snapshot.reportDate);
  const expectedQuarterPct = getExpectedQuarterProgressPct(snapshot.reportDate);

  const nvExecPct = calcExecPct(rNguonVon?.ngayHomNay, rNguonVon?.khNamNay, rNguonVon?.soKeHoachNamPct ?? 0);
  const dnExecPct = calcExecPct(rDuNo?.ngayHomNay, rDuNo?.khNamNay, rDuNo?.soKeHoachNamPct ?? 0);
  const nplExecPct = calcExecPct(rNoXau?.ngayHomNay, rNoXau?.khNamNay, 0);
  const dvExecPct = calcExecPct(rThuDichVu?.ngayHomNay, rThuDichVu?.khNamNay, rThuDichVu?.soKeHoachNamPct ?? 0);
  const dprrExecPct = calcExecPct(rDprr?.ngayHomNay, rDprr?.khNamNay, rDprr?.soKeHoachNamPct ?? 0);
  const xlrrExecPct = calcExecPct(rThuNoXlrr?.ngayHomNay, rThuNoXlrr?.khNamNay, rThuNoXlrr?.soKeHoachNamPct ?? 0);
  const cltcExecPct = calcExecPct(rCltcSauTldp?.ngayHomNay, rCltcSauTldp?.khNamNay, rCltcSauTldp?.soKeHoachNamPct ?? 0);
  const khtgExecPct = calcExecPct(rKhTienGui?.ngayHomNay, rKhTienGui?.khNamNay, rKhTienGui?.soKeHoachNamPct ?? 0);
  const khtvExecPct = calcExecPct(rKhTienVay?.ngayHomNay, rKhTienVay?.khNamNay, rKhTienVay?.soKeHoachNamPct ?? 0);

  const scaleTotal = (rNguonVon?.ngayHomNay ?? 0) + (rDuNo?.ngayHomNay ?? 0);

  const cards: KpiSummaryCardData[] = [
    {
      codeTitle: '01. Nguồn vốn',
      mainValue: `${formatSldhNumber(rNguonVon?.ngayHomNay)} trđ`,
      mainColor: 'dark',
      subLine: `${formatDeltaSigned(rNguonVon?.soHomTruoc ?? 0)} trđ hôm qua · ${formatDeltaSigned(rNguonVon?.soDauNamPct ?? 0, 2, true)} đầu năm`,
      planLabel: `${formatSldhNumber(rNguonVon?.khNamNay)} trđ`,
      actualLabel: `${formatSldhNumber(rNguonVon?.ngayHomNay)} trđ`,
      pctLabel: formatSldhNumber(nvExecPct, 2, true),
      pctGood: isGoodProgress(nvExecPct, expectedYearPct),
    },
    {
      codeTitle: '02. Dư nợ',
      mainValue: `${formatSldhNumber(rDuNo?.ngayHomNay)} trđ`,
      mainColor: 'dark',
      subLine: `${formatDeltaSigned(rDuNo?.soDauThangAbs ?? 0)} trđ đầu tháng · ${formatDeltaSigned(rDuNo?.soDauNamPct ?? 0, 2, true)} đầu năm`,
      planLabel: `${formatSldhNumber(rDuNo?.khNamNay)} trđ`,
      actualLabel: `${formatSldhNumber(rDuNo?.ngayHomNay)} trđ`,
      pctLabel: formatSldhNumber(dnExecPct, 2, true),
      pctGood: isGoodProgress(dnExecPct, expectedYearPct),
    },
    {
      codeTitle: '03. Tỷ lệ nợ xấu',
      mainValue: `${formatSldhNumber(rNoXau?.ngayHomNay, 2, true)} (${formatSldhNumber(nplBalance)} trđ)`,
      mainColor: (rNoXau?.ngayHomNay ?? 0) <= (rNoXau?.khNamNay ?? 0.3) ? 'green' : 'red',
      subLine: `Nợ nhóm 2: ${formatSldhNumber(rNoNhom2?.ngayHomNay, 2, true)} (${formatSldhNumber(g2Balance)} trđ)`,
      planLabel: `<= ${formatSldhNumber(rNoXau?.khNamNay, 2, true)}`,
      actualLabel: `${formatSldhNumber(rNoXau?.ngayHomNay, 2, true)} (${formatSldhNumber(nplBalance)} trđ)`,
      pctLabel: `${formatSldhNumber(nplExecPct, 2, true)} trần KH`,
      pctGood: isGoodProgress(nplExecPct, 100, true),
    },
    {
      codeTitle: '04. Thu dịch vụ',
      mainValue: `${formatSldhNumber(rThuDichVu?.ngayHomNay)} trđ`,
      mainColor: 'dark',
      subLine: `${formatDeltaSigned(rThuDichVu?.soDauThangAbs ?? 0)} trđ tháng · ${formatDeltaSigned(rThuDichVu?.soDauNamPct ?? 0, 2, true)} cùng kỳ`,
      planLabel: `${formatSldhNumber(rThuDichVu?.khNamNay)} trđ`,
      actualLabel: `${formatSldhNumber(rThuDichVu?.ngayHomNay)} trđ`,
      pctLabel: formatSldhNumber(dvExecPct, 2, true),
      pctGood: isGoodProgress(dvExecPct, expectedYearPct),
    },
    {
      codeTitle: '05. Trích lập dự phòng',
      mainValue: `${formatSldhNumber(rDprr?.ngayHomNay)} trđ`,
      mainColor: 'dark',
      subLine: `TH năm trước: ${formatSldhNumber(rDprr?.thNamTruoc)} trđ`,
      planLabel: `${formatSldhNumber(rDprr?.khNamNay)} trđ`,
      actualLabel: `${formatSldhNumber(rDprr?.ngayHomNay)} trđ`,
      pctLabel: formatSldhNumber(dprrExecPct, 2, true),
      pctGood: isGoodProgress(dprrExecPct, 100, true),
    },
    {
      codeTitle: '06. Thu nợ XLRR',
      mainValue: `${formatSldhNumber(rThuNoXlrr?.ngayHomNay)} trđ`,
      mainColor: 'dark',
      subLine: `Gốc: ${formatSldhNumber(xlrrGoc)} trđ · Lãi: ${formatSldhNumber(xlrrLai)} trđ`,
      planLabel: `${formatSldhNumber(rThuNoXlrr?.khNamNay)} trđ`,
      actualLabel: `${formatSldhNumber(rThuNoXlrr?.ngayHomNay)} trđ`,
      pctLabel: formatSldhNumber(xlrrExecPct, 2, true),
      pctGood: isGoodProgress(xlrrExecPct, expectedYearPct),
    },
    {
      codeTitle: '07. Chênh lệch tài chính sau TLDP',
      mainValue: `${formatSldhNumber(rCltcSauTldp?.ngayHomNay)} trđ`,
      mainColor: 'dark',
      subLine: `${formatDeltaSigned(rCltcSauTldp?.soDauNamAbs ?? 0)} trđ (${formatDeltaSigned(rCltcSauTldp?.soDauNamPct ?? 0, 2, true)} cùng kỳ)`,
      planLabel: `${formatSldhNumber(rCltcSauTldp?.khNamNay)} trđ`,
      actualLabel: `${formatSldhNumber(rCltcSauTldp?.ngayHomNay)} trđ`,
      pctLabel: formatSldhNumber(cltcExecPct, 2, true),
      pctGood: isGoodProgress(cltcExecPct, expectedYearPct),
    },
    {
      codeTitle: '08. Số liệu khách hàng',
      mainValue: `TG: ${formatSldhNumber(rKhTienGui?.ngayHomNay)} · TV: ${formatSldhNumber(rKhTienVay?.ngayHomNay)}`,
      mainColor: 'dark',
      subLine: `KH TG ${formatDeltaSigned(rKhTienGui?.soDauNamAbs ?? 0)} · KH TV ${formatDeltaSigned(rKhTienVay?.soDauNamAbs ?? 0)} (đầu năm)`,
      planLabel: `${formatSldhNumber(rKhTienGui?.khNamNay)} / ${formatSldhNumber(rKhTienVay?.khNamNay)}`,
      actualLabel: `${formatSldhNumber(rKhTienGui?.ngayHomNay)} / ${formatSldhNumber(rKhTienVay?.ngayHomNay)}`,
      pctLabel: `${formatSldhNumber(khtgExecPct, 2, true)} / ${formatSldhNumber(khtvExecPct, 2, true)}`,
      pctGood:
        isGoodProgress(khtgExecPct, expectedYearPct) &&
        isGoodProgress(khtvExecPct, expectedYearPct),
    },
  ];

  return {
    cards,
    expectedYearPct,
    expectedQuarterPct,
    scaleTotal,
    casaPct,
    nnntPct,
    totalStaff,
    cbtdStaff,
    khtg: {
      actual: rKhTienGui?.ngayHomNay ?? 0,
      plan: rKhTienGui?.khNamNay ?? 0,
      delta: rKhTienGui?.soDauNamAbs ?? 0,
      pct: khtgExecPct,
      good: isGoodProgress(khtgExecPct, expectedYearPct),
    },
    khtv: {
      actual: rKhTienVay?.ngayHomNay ?? 0,
      plan: rKhTienVay?.khNamNay ?? 0,
      delta: rKhTienVay?.soDauNamAbs ?? 0,
      pct: khtvExecPct,
      good: isGoodProgress(khtvExecPct, expectedYearPct),
    },
  };
};

// ---------------------------------------------------------------------------
// 1. STYLED EXCEL EXPORT (solieu_ddmmyyyy.xlsx)
// ---------------------------------------------------------------------------

const XL_COLORS = {
  brandRed: 'FFA61C3C',
  brandRedDark: 'FF8C1531',
  softRedTint: 'FFFDF2F4',
  softRedAlt: 'FFFFF9FA',
  surfaceGray: 'FFF8F9FA',
  sectionGray: 'FFF3F4F6',
  white: 'FFFFFFFF',
  zebraGray: 'FFFAFAFA',
  borderLight: 'FFD1D5DB',
  borderHeader: 'FF9CA3AF',
  textPrimary: 'FF111827',
  textSecondary: 'FF4B5563',
  textMuted: 'FF6B7280',
  green: 'FF166534',
  red: 'FFDC2626',
};

const THIN_GRAY_BORDER: Partial<ExcelJS.Border> = {
  style: 'thin',
  color: { argb: XL_COLORS.borderLight },
};

const MEDIUM_BRAND_BORDER: Partial<ExcelJS.Border> = {
  style: 'medium',
  color: { argb: XL_COLORS.brandRed },
};

const applyGridBorder = (cell: ExcelJS.Cell, bottom?: Partial<ExcelJS.Border>) => {
  cell.border = {
    top: THIN_GRAY_BORDER,
    left: THIN_GRAY_BORDER,
    bottom: bottom || THIN_GRAY_BORDER,
    right: THIN_GRAY_BORDER,
  };
};

export const exportStyledSldhExcel = async (
  snapshot: DailySldhSnapshot,
  _periodMode: ReportingPeriodMode,
  allSnapshots?: DailySldhSnapshot[]
): Promise<void> => {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'SO LIEU - Agribank Khánh Sơn';
  wb.created = new Date();

  const overview = buildDashboardOverviewData(snapshot);
  const fxFormatted = formatFxLine(snapshot.fxLine);

  // =========================================================================
  // SHEET 1: Tổng quan
  // =========================================================================
  const wsOverview = wb.addWorksheet('Tổng quan', {
    views: [{ showGridLines: true }],
    pageSetup: {
      paperSize: 9,
      orientation: 'landscape',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.35, right: 0.35, top: 0.4, bottom: 0.4, header: 0.2, footer: 0.2 },
    },
  });

  wsOverview.columns = [
    { width: 32 }, // A: Chỉ tiêu
    { width: 15 }, // B: Ngày số liệu
    { width: 12 }, // C: ĐT (+/-)
    { width: 10 }, // D: ĐT (%)
    { width: 12 }, // E: ĐN (+/-)
    { width: 10 }, // F: ĐN (%)
    { width: 10 }, // G: KH Quý (%)
    { width: 10 }, // H: KH Năm (%)
    { width: 13 }, // I: KH Quý này
    { width: 13 }, // J: KH Tháng này
    { width: 13 }, // K: KH năm này
    { width: 13 }, // L: TH năm trước
    { width: 13 }, // M: TH Quý trước
    { width: 13 }, // N: TH Tháng trước
  ];

  // Row 1: Main Title Banner
  wsOverview.mergeCells('A1:N1');
  const titleCell = wsOverview.getCell('A1');
  titleCell.value = snapshot.titleLine.toUpperCase();
  titleCell.font = { name: 'Arial', size: 13, bold: true, color: { argb: XL_COLORS.white } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XL_COLORS.brandRed } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  wsOverview.getRow(1).height = 30;

  // Row 2: Metadata & Macro Strip
  wsOverview.mergeCells('A2:F2');
  const metaLeft = wsOverview.getCell('A2');
  metaLeft.value = 'Đơn vị tính: Triệu đồng, %, Khách hàng';
  metaLeft.font = { name: 'Arial', size: 9, color: { argb: XL_COLORS.textSecondary } };
  metaLeft.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XL_COLORS.softRedTint } };
  metaLeft.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

  wsOverview.mergeCells('G2:N2');
  const metaRight = wsOverview.getCell('G2');
  metaRight.value = `Quy mô NV+DN: ${formatSldhNumber(overview.scaleTotal)} trđ  ·  CASA: ${formatSldhNumber(overview.casaPct, 2, true)}${fxFormatted ? `  ·  ${fxFormatted}` : ''}  ·  Nhân sự: ${formatSldhNumber(overview.totalStaff)} LĐ (${String(overview.cbtdStaff).padStart(2, '0')} CBTD)`;
  metaRight.font = { name: 'Arial', size: 9, bold: true, color: { argb: XL_COLORS.brandRedDark } };
  metaRight.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XL_COLORS.softRedTint } };
  metaRight.alignment = { vertical: 'middle', horizontal: 'right', indent: 1 };
  for (let c = 1; c <= 14; c++) {
    wsOverview.getCell(2, c).border = { bottom: MEDIUM_BRAND_BORDER };
  }
  wsOverview.getRow(2).height = 22;

  wsOverview.getRow(3).height = 8;

  // Rows 4..13: 8 KPI Summary Cards (4 columns across 14 cols: A-C, D-F, G-J, K-N)
  const cardSpans: Array<[number, number]> = [
    [1, 3],
    [4, 6],
    [7, 10],
    [11, 14],
  ];

  const renderExcelKpiCard = (startRow: number, span: [number, number], card: KpiSummaryCardData) => {
    const [c1, c2] = span;
    // Row 0: Card title
    wsOverview.mergeCells(startRow, c1, startRow, c2);
    const r0 = wsOverview.getCell(startRow, c1);
    r0.value = card.codeTitle;
    r0.font = { name: 'Arial', size: 9, bold: true, color: { argb: XL_COLORS.textSecondary } };
    r0.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XL_COLORS.surfaceGray } };
    r0.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    // Row 1: Main big value
    wsOverview.mergeCells(startRow + 1, c1, startRow + 1, c2);
    const r1 = wsOverview.getCell(startRow + 1, c1);
    r1.value = card.mainValue;
    r1.font = {
      name: 'Arial',
      size: 12,
      bold: true,
      color: {
        argb:
          card.mainColor === 'green'
            ? XL_COLORS.green
            : card.mainColor === 'red'
              ? XL_COLORS.red
              : XL_COLORS.textPrimary,
      },
    };
    r1.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XL_COLORS.white } };
    r1.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    // Row 2: Subtext delta
    wsOverview.mergeCells(startRow + 2, c1, startRow + 2, c2);
    const r2 = wsOverview.getCell(startRow + 2, c1);
    r2.value = card.subLine;
    r2.font = { name: 'Arial', size: 8.5, color: { argb: XL_COLORS.textMuted } };
    r2.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XL_COLORS.white } };
    r2.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    // Row 3: Plan / Actual / %
    wsOverview.mergeCells(startRow + 3, c1, startRow + 3, c2);
    const r3 = wsOverview.getCell(startRow + 3, c1);
    r3.value = `KH: ${card.planLabel}   |   Tỉ lệ TH: ${card.pctLabel}`;
    r3.font = {
      name: 'Arial',
      size: 8.5,
      bold: true,
      color: { argb: card.pctGood ? XL_COLORS.green : XL_COLORS.red },
    };
    r3.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XL_COLORS.surfaceGray } };
    r3.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    // Apply crisp card box border
    for (let rr = startRow; rr <= startRow + 3; rr++) {
      for (let cc = c1; cc <= c2; cc++) {
        wsOverview.getCell(rr, cc).border = {
          top: rr === startRow ? MEDIUM_BRAND_BORDER : rr === startRow + 3 ? THIN_GRAY_BORDER : undefined,
          bottom: rr === startRow + 3 ? THIN_GRAY_BORDER : rr === startRow ? THIN_GRAY_BORDER : undefined,
          left: cc === c1 ? THIN_GRAY_BORDER : undefined,
          right: cc === c2 ? THIN_GRAY_BORDER : undefined,
        };
      }
    }
  };

  for (let i = 0; i < 4; i++) {
    renderExcelKpiCard(4, cardSpans[i], overview.cards[i]);
  }
  [4, 5, 6, 7].forEach((rIdx, idx) => {
    wsOverview.getRow(rIdx).height = idx === 1 ? 22 : 18;
  });
  wsOverview.getRow(8).height = 6;

  for (let i = 0; i < 4; i++) {
    renderExcelKpiCard(9, cardSpans[i], overview.cards[i + 4]);
  }
  [9, 10, 11, 12].forEach((rIdx, idx) => {
    wsOverview.getRow(rIdx).height = idx === 1 ? 22 : 18;
  });
  wsOverview.getRow(13).height = 10;

  // Row 14: Section Title for 14-col table
  wsOverview.mergeCells('A14:N14');
  const sec1Header = wsOverview.getCell('A14');
  sec1Header.value = 'BẢNG CHỈ TIÊU CHUYÊN MÔN CHÍNH';
  sec1Header.font = { name: 'Arial', size: 10.5, bold: true, color: { argb: XL_COLORS.white } };
  sec1Header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XL_COLORS.brandRed } };
  sec1Header.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  wsOverview.getRow(14).height = 24;

  // Rows 15-16: 14-col merged headers
  const hRow1 = 15;
  const hRow2 = 16;
  wsOverview.getRow(hRow1).values = [
    'Chỉ tiêu chuyên môn chính',
    'Ngày số liệu',
    'So đầu tháng',
    '',
    'So đầu năm',
    '',
    'So kế hoạch',
    '',
    'KH Quý này',
    'KH Tháng này',
    'KH năm này',
    'TH năm trước',
    'TH Quý trước',
    'TH Tháng trước',
  ];
  wsOverview.getRow(hRow2).values = [
    '',
    '',
    '(+/-)',
    '%',
    '(+/-)',
    '%',
    'Quý',
    'Năm',
    '',
    '',
    '',
    '',
    '',
    '',
  ];

  wsOverview.mergeCells(hRow1, 1, hRow2, 1);
  wsOverview.mergeCells(hRow1, 2, hRow2, 2);
  wsOverview.mergeCells(hRow1, 3, hRow1, 4);
  wsOverview.mergeCells(hRow1, 5, hRow1, 6);
  wsOverview.mergeCells(hRow1, 7, hRow1, 8);
  for (let c = 9; c <= 14; c++) {
    wsOverview.mergeCells(hRow1, c, hRow2, c);
  }

  [hRow1, hRow2].forEach((r) => {
    wsOverview.getRow(r).height = 20;
    for (let c = 1; c <= 14; c++) {
      const cell = wsOverview.getCell(r, c);
      const isTodayCol = c === 2;
      cell.font = {
        name: 'Arial',
        size: 9,
        bold: true,
        color: { argb: isTodayCol ? XL_COLORS.brandRed : XL_COLORS.textPrimary },
      };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: isTodayCol ? XL_COLORS.softRedTint : XL_COLORS.surfaceGray },
      };
      cell.alignment = {
        vertical: 'middle',
        horizontal: c === 1 ? 'left' : c >= 3 && c <= 8 && r === hRow1 ? 'center' : 'right',
        wrapText: true,
      };
      applyGridBorder(cell, r === hRow2 ? MEDIUM_BRAND_BORDER : THIN_GRAY_BORDER);
    }
  });
  wsOverview.getCell(hRow1, 2).alignment = { vertical: 'middle', horizontal: 'right', wrapText: true };

  // Data Rows (17 rows)
  let currentRow = 17;
  snapshot.tomTatRows.forEach((row, idx) => {
    const isPct = Boolean(row.isPercentRow);
    const isHeSo = row.unit === 'Hệ số';
    const amtFmt = isPct ? '0.00"%"' : isHeSo ? '#,##0.00' : '#,##0';
    const deltaFmt = isPct ? '+0.00"%";-0.00"%";0' : '+#,##0;-#,##0;0';
    const pctFmt = '0.00"%"';
    const deltaPctFmt = '+0.00"%";-0.00"%";0';

    const rowBg = idx % 2 === 1 ? XL_COLORS.zebraGray : XL_COLORS.white;
    const xlRow = wsOverview.getRow(currentRow);
    xlRow.height = 20;

    xlRow.values = [
      row.chiTieuChuyenMon,
      row.ngayHomNay,
      row.soDauThangAbs,
      row.soDauThangPct,
      row.soDauNamAbs,
      row.soDauNamPct,
      row.soKeHoachQuyPct,
      row.soKeHoachNamPct,
      row.khQuyNay,
      row.khThangNay,
      row.khNamNay,
      row.thNamTruoc,
      row.thQuyTruoc,
      row.thThangTruoc,
    ];

    for (let c = 1; c <= 14; c++) {
      const cell = xlRow.getCell(c);
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: c === 2 ? XL_COLORS.softRedAlt : rowBg },
      };
      applyGridBorder(cell);
      cell.alignment = { vertical: 'middle', horizontal: c === 1 ? 'left' : 'right' };

      let textColor = XL_COLORS.textPrimary;
      let isBold = c === 1 || c === 2;

      if (c === 3 || c === 4 || c === 5 || c === 6) {
        const val = c === 3 ? row.soDauThangAbs : c === 4 ? row.soDauThangPct : c === 5 ? row.soDauNamAbs : row.soDauNamPct;
        if (val !== 0) {
          const good = row.inverseGood ? val < 0 : val > 0;
          textColor = good ? XL_COLORS.green : XL_COLORS.red;
        } else {
          textColor = XL_COLORS.textMuted;
        }
      } else if (c === 7) {
        isBold = true;
        textColor = isRowPlanGood(row, row.soKeHoachQuyPct, overview.expectedQuarterPct)
          ? XL_COLORS.green
          : XL_COLORS.red;
      } else if (c === 8) {
        isBold = true;
        textColor = isRowPlanGood(row, row.soKeHoachNamPct, overview.expectedYearPct)
          ? XL_COLORS.green
          : XL_COLORS.red;
      } else if (c >= 12) {
        textColor = XL_COLORS.textSecondary;
      }

      cell.font = {
        name: 'Arial',
        size: 9.5,
        bold: isBold,
        color: { argb: textColor },
      };

      if (c === 2 || c >= 9) cell.numFmt = amtFmt;
      else if (c === 3 || c === 5) cell.numFmt = deltaFmt;
      else if (c === 4 || c === 6) cell.numFmt = deltaPctFmt;
      else if (c === 7 || c === 8) cell.numFmt = pctFmt;
    }

    currentRow++;
  });

  // Multi-month summary table below
  if (allSnapshots && allSnapshots.length >= 2) {
    const snap07 = allSnapshots.find((s) => s.reportDate.includes('/07/'));
    const snap08 = allSnapshots.find((s) => s.reportDate.includes('/08/'));
    const snap09 = allSnapshots.find((s) => s.reportDate.includes('/09/'));
    const snap10 = allSnapshots.find((s) => s.reportDate.includes('/10/'));
    const snap11 = allSnapshots.find((s) => s.reportDate.includes('/11/'));

    wsOverview.getRow(currentRow).height = 12;
    currentRow++;

    wsOverview.mergeCells(currentRow, 1, currentRow, 11);
    const mTitle = wsOverview.getCell(currentRow, 1);
    mTitle.value = 'BẢNG SỐ LIỆU CUỐI THÁNG';
    mTitle.font = { name: 'Arial', size: 10.5, bold: true, color: { argb: XL_COLORS.white } };
    mTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XL_COLORS.brandRed } };
    mTitle.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
    wsOverview.getRow(currentRow).height = 24;
    currentRow++;

    const mHeaderRow = wsOverview.getRow(currentRow);
    mHeaderRow.height = 24;
    mHeaderRow.values = [
      'Chỉ tiêu chuyên môn chính',
      'Code',
      'ĐVT',
      'Đầu năm\n(31/12)',
      'Cuối T7\n(31/07)',
      'Cuối T8\n(31/08)',
      'Cuối T9\n(30/09)',
      'Cuối T10\n(31/10)',
      'Cuối T11\n(30/11)',
      'KH Năm\n2026',
      'Tiến độ\nNăm',
    ];
    for (let c = 1; c <= 11; c++) {
      const cell = mHeaderRow.getCell(c);
      cell.font = { name: 'Arial', size: 9, bold: true, color: { argb: XL_COLORS.textPrimary } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XL_COLORS.surfaceGray } };
      cell.alignment = { vertical: 'middle', horizontal: c <= 3 ? (c === 1 ? 'left' : 'center') : 'right', wrapText: true };
      applyGridBorder(cell, MEDIUM_BRAND_BORDER);
    }
    currentRow++;

    snapshot.tomTatRows.forEach((r, idx) => {
      const isPct = Boolean(r.isPercentRow);
      const isHeSo = r.unit === 'Hệ số';
      const amtFmt = isPct ? '0.00"%"' : isHeSo ? '#,##0.00' : '#,##0';
      const getVal = (s: DailySldhSnapshot | undefined) =>
        s?.tomTatRows.find((tr) => tr.stt === r.stt)?.ngayHomNay ?? null;

      const xRow = wsOverview.getRow(currentRow);
      xRow.height = 20;
      xRow.values = [
        r.chiTieuChuyenMon,
        r.codeRef,
        r.unit,
        r.thNamTruoc,
        getVal(snap07),
        getVal(snap08),
        getVal(snap09),
        getVal(snap10),
        getVal(snap11),
        r.khNamNay,
        r.soKeHoachNamPct,
      ];
      const bg = idx % 2 === 1 ? XL_COLORS.zebraGray : XL_COLORS.white;
      for (let c = 1; c <= 11; c++) {
        const cell = xRow.getCell(c);
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
        applyGridBorder(cell);
        cell.alignment = { vertical: 'middle', horizontal: c === 1 ? 'left' : c <= 3 ? 'center' : 'right' };
        let color = XL_COLORS.textPrimary;
        if (c === 11) {
          color = isRowPlanGood(r, r.soKeHoachNamPct, overview.expectedYearPct)
            ? XL_COLORS.green
            : XL_COLORS.red;
        } else if (c === 2 || c === 3) {
          color = XL_COLORS.textSecondary;
        }
        cell.font = {
          name: 'Arial',
          size: 9.5,
          bold: c === 1 || c === 11,
          color: { argb: color },
        };
        if (c >= 4 && c <= 10) cell.numFmt = amtFmt;
        if (c === 11) cell.numFmt = '0.00"%"';
      }
      currentRow++;
    });
  }

  // =========================================================================
  // SHEET 2: Chi tiết
  // =========================================================================
  const wsDetail = wb.addWorksheet('Chi tiết', {
    views: [{ state: 'frozen', ySplit: 4, showGridLines: true }],
    pageSetup: {
      paperSize: 9,
      orientation: 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0,
      margins: { left: 0.4, right: 0.4, top: 0.45, bottom: 0.45, header: 0.2, footer: 0.2 },
    },
  });

  wsDetail.columns = [
    { width: 12 }, // A: Code
    { width: 10 }, // B: TT
    { width: 52 }, // C: Chỉ tiêu
    { width: 20 }, // D: Số liệu thực hiện
    { width: 18 }, // E: Toàn Tỉnh
    { width: 15 }, // F: Ngày số liệu
  ];

  wsDetail.mergeCells('A1:F1');
  const dTitle = wsDetail.getCell('A1');
  dTitle.value = `BẢNG CHI TIẾT SỐ LIỆU ĐIỀU HÀNH NGÀY ${snapshot.reportDate}`;
  dTitle.font = { name: 'Arial', size: 13, bold: true, color: { argb: XL_COLORS.white } };
  dTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XL_COLORS.brandRed } };
  dTitle.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  wsDetail.getRow(1).height = 30;

  wsDetail.mergeCells('A2:F2');
  const dMeta = wsDetail.getCell('A2');
  dMeta.value = `${fxFormatted ? `${fxFormatted}   ·   ` : ''}Đơn vị tính: Triệu đồng, %, Khách hàng   ·   Ngày số liệu: ${snapshot.reportDate}`;
  dMeta.font = { name: 'Arial', size: 9, color: { argb: XL_COLORS.textSecondary } };
  dMeta.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: XL_COLORS.softRedTint } };
  dMeta.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  for (let c = 1; c <= 6; c++) {
    wsDetail.getCell(2, c).border = { bottom: MEDIUM_BRAND_BORDER };
  }
  wsDetail.getRow(2).height = 22;
  wsDetail.getRow(3).height = 8;

  const dHeader = wsDetail.getRow(4);
  dHeader.height = 24;
  dHeader.values = ['Code', 'TT', 'Chỉ tiêu', 'Số liệu thực hiện', 'Toàn Tỉnh', 'Ngày số liệu'];
  for (let c = 1; c <= 6; c++) {
    const cell = dHeader.getCell(c);
    const isKs = c === 4;
    cell.font = {
      name: 'Arial',
      size: 9.5,
      bold: true,
      color: { argb: isKs ? XL_COLORS.brandRed : XL_COLORS.textPrimary },
    };
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: isKs ? XL_COLORS.softRedTint : XL_COLORS.surfaceGray },
    };
    cell.alignment = {
      vertical: 'middle',
      horizontal: c === 1 || c === 2 || c === 6 ? 'center' : c === 3 ? 'left' : 'right',
    };
    applyGridBorder(cell, MEDIUM_BRAND_BORDER);
  }

  let dRowIdx = 5;
  snapshot.detailRows.forEach((row, idx) => {
    const xRow = wsDetail.getRow(dRowIdx);
    xRow.height = 19;
    const { isMajorHeading, isPlanRow, isSubComparison } = classifyDetailRow(row);
    const ksDisplay = row.isPercent ? row.khanhSonText || formatSldhNumber(row.khanhSon, 2, true) : row.khanhSon;
    const ttDisplay = row.isPercent ? row.toanTinhText || formatSldhNumber(row.toanTinh, 2, true) : row.toanTinh;

    xRow.values = [
      row.code,
      row.tt,
      row.chiTieu,
      ksDisplay,
      ttDisplay,
      snapshot.reportDate,
    ];

    const bg = isMajorHeading
      ? XL_COLORS.sectionGray
      : isPlanRow
        ? XL_COLORS.softRedTint
        : idx % 2 === 1
          ? XL_COLORS.zebraGray
          : XL_COLORS.white;

    for (let c = 1; c <= 6; c++) {
      const cell = xRow.getCell(c);
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: c === 4 && !isMajorHeading ? XL_COLORS.softRedAlt : bg },
      };
      applyGridBorder(cell);
      cell.alignment = {
        vertical: 'middle',
        horizontal: c === 1 || c === 2 || c === 6 ? 'center' : c === 3 ? 'left' : 'right',
        indent: c === 3 && isSubComparison ? 1 : 0,
        wrapText: c === 3,
      };
      cell.font = {
        name: 'Arial',
        size: 9.5,
        bold: isMajorHeading || isPlanRow || c === 4,
        italic: c === 3 && isSubComparison,
        color: {
          argb:
            isMajorHeading
              ? XL_COLORS.brandRedDark
              : isPlanRow && c === 3
                ? XL_COLORS.brandRedDark
                : c === 4 && row.khanhSon < 0
                  ? XL_COLORS.red
                  : c === 5 || c === 6 || c === 1
                    ? XL_COLORS.textSecondary
                    : XL_COLORS.textPrimary,
        },
      };
      if ((c === 4 || c === 5) && !row.isPercent && typeof cell.value === 'number') {
        cell.numFmt = Number.isInteger(cell.value) ? '#,##0' : '#,##0.00';
      }
    }
    dRowIdx++;
  });

  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  triggerBlobDownload(blob, buildSolieuFileName(snapshot.reportDate, 'xlsx'));
};

// ---------------------------------------------------------------------------
// 2. STYLED PDF REPORT EXPORT (solieu_ddmmyyyy.pdf)
// ---------------------------------------------------------------------------

type PdfMakeInstance = {
  addFontContainer?: (container: unknown) => void;
  createPdf: (docDefinition: TDocumentDefinitions) => {
    getBlob: () => Promise<Blob>;
    download: (filename?: string) => Promise<void>;
  };
};

let isRobotoRegistered = false;

const getPdfMakeInstance = (): PdfMakeInstance => {
  const pmMod = pdfMakeNs as unknown as { default?: PdfMakeInstance } & Partial<PdfMakeInstance>;
  const instance = (
    typeof pmMod.default?.createPdf === 'function' ? pmMod.default : pmMod
  ) as PdfMakeInstance;
  if (!isRobotoRegistered && typeof instance.addFontContainer === 'function') {
    const robotoMod = robotoFontNs as unknown as {
      default?: { vfs?: unknown; fonts?: unknown };
      vfs?: unknown;
      fonts?: unknown;
    };
    const fontContainer = robotoMod.default?.vfs ? robotoMod.default : robotoMod;
    instance.addFontContainer(fontContainer);
    isRobotoRegistered = true;
  }
  return instance;
};

const PDF_COLORS = {
  brandRed: '#A61C3C',
  brandRedDark: '#8C1531',
  softRedTint: '#FDF2F4',
  softRedAlt: '#FFF9FA',
  surfaceGray: '#F8F9FA',
  sectionGray: '#F3F4F6',
  borderLight: '#D1D5DB',
  borderSoft: '#E5E7EB',
  textPrimary: '#111827',
  textSecondary: '#4B5563',
  textMuted: '#6B7280',
  green: '#166534',
  amber: '#D97706',
  red: '#DC2626',
  white: '#FFFFFF',
};

const LEGACY_ASSIGNED_UNITS_PDF = new Set([
  'Bộ phận Kế hoạch Nguồn vốn & Giao dịch viên (11 CBNV)',
  'Tổ Tín dụng (04 CBTD)',
  'Phòng Kế toán Ngân quỹ & Tổ Tín dụng',
  '04 CBTD phụ trách địa bàn xã/thị trấn',
]);

const LEGACY_DEADLINES_PDF = new Set([
  '25/12/2026',
  '24/12/2026',
  '31/12/2026',
  '28/12/2026',
]);

const getDetailRowByCode = (snapshot: DailySldhSnapshot, code: string) => {
  const clean = code.replace(/^0+/, '') || code;
  return snapshot.detailRows.find(
    (r) => r.code === code || (r.code.replace(/^0+/, '') || r.code) === clean
  );
};

const buildPdfPlanningContent = (
  snapshot: DailySldhSnapshot,
  directives: KhanhSonDirective[],
  makeBannerBlock: (title: string, pageBreak?: 'before') => Content
): Content[] => {
  const getRow = (stt: number) => snapshot.tomTatRows.find((r) => r.stt === stt);

  // Section 01: Early Warning Indicators (dynamic from snapshot)
  const dcvnbDiff = getDetailVal(snapshot, '93102', getDetailVal(snapshot, '000008', 0));
  const dcvnbActual = getDetailVal(snapshot, '93100', 0);
  const dcvnbLimit = getDetailVal(snapshot, '93101', 0);
  const dcvnbViolationDays = Math.round(getDetailVal(snapshot, '0000081', 0));
  const dcvnbIsWarning = dcvnbDiff < 0;

  const bdsOverQuarter = getDetailVal(snapshot, '000006', 0);
  const bdsKhcnBal = getDetailVal(snapshot, '353339', getRow(5)?.ngayHomNay ?? 0);
  const bdsKhcnPlanQ = Math.max(0, bdsKhcnBal - bdsOverQuarter);
  const bdsSuaChua = getDetailVal(snapshot, '3533514', 0);
  const bdsMuaNha = getDetailVal(snapshot, '3533515', 0);
  const bdsIsWarning = bdsOverQuarter > 0;

  const noNhom2PhatSinh = getDetailVal(snapshot, '000002', 0);
  const noXauPhatSinh = getDetailVal(snapshot, '000003', 0);
  const totalNoPhatSinh = Math.max(0, noNhom2PhatSinh) + Math.max(0, noXauPhatSinh);
  const noPhatSinhWarning = totalNoPhatSinh > 0;

  const casaPct = getDetailVal(snapshot, '11100', 0);
  const casaRow = getDetailRowByCode(snapshot, '11100');
  const casaProvinceText = casaRow?.toanTinhText
    ? casaRow.toanTinhText.replace('.', ',')
    : '16,84%';
  const vhdKkh = getDetailVal(snapshot, '11000', 0);

  const buildAlertCardCell = (
    label: string,
    statusText: string,
    statusColor: string,
    bigValue: string,
    description: string
  ): TableCell => ({
    stack: [
      {
        columns: [
          { text: label, fontSize: 6.8, color: PDF_COLORS.textSecondary, width: '*' },
          { text: statusText, fontSize: 6.5, bold: true, color: statusColor, alignment: 'right', width: 'auto' },
        ],
        margin: [0, 0, 0, 1.5],
      },
      { text: bigValue, fontSize: 9.5, bold: true, color: statusColor, margin: [0, 0, 0, 2] },
      {
        text: description,
        fontSize: 6.3,
        color: PDF_COLORS.textSecondary,
        alignment: 'justify',
        lineHeight: 1.15,
      },
    ],
    fillColor: PDF_COLORS.surfaceGray,
  });

  const earlyWarningTable: Content = {
    table: {
      widths: ['*', '*', '*', '*'],
      body: [
        [
          buildAlertCardCell(
            'Hạn mức ĐCVNB VNĐ',
            dcvnbIsWarning ? 'Cần lưu ý' : 'Đảm bảo HM',
            dcvnbIsWarning ? PDF_COLORS.red : PDF_COLORS.green,
            `${dcvnbDiff > 0 ? '+' : ''}${formatSldhNumber(dcvnbDiff)} triệu đ`,
            `Thực hiện ĐCVNB VNĐ đạt ${formatSldhNumber(dcvnbActual)} trđ / Hạn mức giao ${formatSldhNumber(dcvnbLimit)} trđ (Số ngày vi phạm liên tiếp: ${dcvnbViolationDays} ngày).`
          ),
          buildAlertCardCell(
            'Dư nợ BĐS KHCN',
            bdsIsWarning ? 'Vượt KH Quý' : 'Trong KH Quý',
            bdsIsWarning ? PDF_COLORS.amber : PDF_COLORS.green,
            `${bdsOverQuarter > 0 ? '+' : ''}${formatSldhNumber(bdsOverQuarter)} triệu đ`,
            `Dư nợ BĐS KHCN hiện tại ${formatSldhNumber(bdsKhcnBal)} trđ${bdsKhcnPlanQ > 0 ? ` so với KH Quý ${formatSldhNumber(bdsKhcnPlanQ)} trđ` : ''} (Sửa chữa nhà: ${formatSldhNumber(bdsSuaChua)} trđ · Mua nhà đất: ${formatSldhNumber(bdsMuaNha)} trđ).`
          ),
          buildAlertCardCell(
            'Nợ phát sinh',
            noPhatSinhWarning ? 'Cần lưu ý' : 'An toàn',
            noPhatSinhWarning ? PDF_COLORS.red : PDF_COLORS.green,
            `${formatSldhNumber(totalNoPhatSinh)} triệu đ`,
            noPhatSinhWarning
              ? `Phát sinh tăng mới nợ nhóm 2 (${formatSldhNumber(noNhom2PhatSinh)} trđ) và nợ xấu (${formatSldhNumber(noXauPhatSinh)} trđ) từ 500 triệu đồng trở lên.`
              : 'Không phát sinh nợ nhóm 2 hoặc nợ xấu tăng mới từ 500 triệu đồng trở lên trong kỳ báo cáo.'
          ),
          buildAlertCardCell(
            'Tỷ lệ CASA',
            'Top 1 Toàn Tỉnh',
            PDF_COLORS.green,
            formatSldhNumber(casaPct, 2, true),
            `VHĐ không kỳ hạn đạt ${formatSldhNumber(vhdKkh)} trđ (so với bình quân Toàn Tỉnh ${casaProvinceText}), giúp tối ưu chi phí vốn đầu vào.`
          ),
        ],
      ],
    },
    layout: {
      hLineWidth: () => 0.5,
      vLineWidth: () => 0.5,
      hLineColor: () => PDF_COLORS.borderLight,
      vLineColor: () => PDF_COLORS.borderLight,
      paddingLeft: () => 5,
      paddingRight: () => 5,
      paddingTop: () => 4,
      paddingBottom: () => 4,
    },
    margin: [0, 0, 0, 5],
  };

  // Section 02: 8-KPI Plan & Quota Table (matching FinancialPlanningAdvisory defaults: KH năm, 23 workdays)
  const workDaysLeft = 23;
  const staffCount = Math.max(1, Math.round(getDetailVal(snapshot, '93203', 11)) || 11);
  const cbtdCount = Math.max(1, Math.round(getDetailVal(snapshot, '93204', 4)) || 4);

  const nvCurrent = getRow(1)?.ngayHomNay ?? 0;
  const nvPlan = getRow(1)?.khNamNay ?? 0;
  const dnCurrent = getRow(3)?.ngayHomNay ?? 0;
  const dnPlan = getRow(3)?.khNamNay ?? 0;
  const nxlCurrent = getRow(7)?.ngayHomNay ?? 0;
  const nxlPlan = getRow(7)?.khNamNay ?? 0.3;
  const nplBalance = getDetailVal(snapshot, '50000', 0);
  const dvCurrent = getRow(11)?.ngayHomNay ?? 0;
  const dvPlan = getRow(11)?.khNamNay ?? 0;
  const dprrCurrent = getRow(10)?.ngayHomNay ?? 0;
  const dprrPlan = getRow(10)?.khNamNay ?? 0;
  const xlrrCurrent = getRow(9)?.ngayHomNay ?? 0;
  const xlrrPlan = getRow(9)?.khNamNay ?? 0;
  const tcCurrent = getRow(12)?.ngayHomNay ?? 0;
  const tcPlan = getRow(12)?.khNamNay ?? 0;
  const khtgCurrent = getRow(14)?.ngayHomNay ?? 0;
  const khtgPlan = getRow(14)?.khNamNay ?? 0;
  const khtvCurrent = getRow(17)?.ngayHomNay ?? 0;
  const khtvPlan = getRow(17)?.khNamNay ?? 0;

  const nvGap = nvPlan - nvCurrent;
  const dnGap = dnPlan - dnCurrent;
  const nxlMargin = Number((nxlPlan - nxlCurrent).toFixed(2));
  const maxNplAllowed = Math.round((Math.max(0, dnPlan) * Math.max(0, nxlPlan)) / 100);
  const dvGap = dvPlan - dvCurrent;
  const dprrGap = dprrPlan - dprrCurrent;
  const xlrrGap = xlrrPlan - xlrrCurrent;
  const tcGap = tcPlan - tcCurrent;
  const khtgGap = khtgPlan - khtgCurrent;
  const khtvGap = khtvPlan - khtvCurrent;

  const nvPerDay = Math.round(nvGap / workDaysLeft);
  const dnPerDay = Math.round(dnGap / workDaysLeft);
  const dvPerDay = Number((dvGap / workDaysLeft).toFixed(1));
  const dprrPerDay = Math.round(dprrGap / workDaysLeft);
  const tcPerDay = Math.round(tcGap / workDaysLeft);
  const projectedSalaryCoeff = Number(
    Math.min(1.3, tcPlan > 0 ? (tcPlan / tcPlan) * 1.0 : 1.0).toFixed(2)
  );

  const qHdr = (text: string, align: Alignment = 'right'): TableCell => ({
    text,
    fontSize: 6.6,
    bold: true,
    color: PDF_COLORS.textPrimary,
    fillColor: PDF_COLORS.surfaceGray,
    alignment: align,
  });

  const quotaRowsRaw: Array<{
    stt: string;
    name: string;
    actual: string;
    plan: string;
    gap: string;
    gapColor: string;
    perDay: string;
    perStaff: string;
  }> = [
    {
      stt: '01',
      name: 'Nguồn vốn (Triệu đ)',
      actual: formatSldhNumber(nvCurrent),
      plan: formatSldhNumber(nvPlan),
      gap: `${nvGap >= 0 ? '+' : ''}${formatSldhNumber(nvGap)} trđ`,
      gapColor: nvGap <= 0 ? PDF_COLORS.green : PDF_COLORS.brandRed,
      perDay: `${formatSldhNumber(Math.max(0, nvPerDay))} trđ/ngày`,
      perStaff: `${formatSldhNumber(Math.max(0, Math.round(nvGap / staffCount)))} trđ/CBNV`,
    },
    {
      stt: '02',
      name: 'Dư nợ tín dụng (Triệu đ)',
      actual: formatSldhNumber(dnCurrent),
      plan: formatSldhNumber(dnPlan),
      gap: `${dnGap >= 0 ? '+' : ''}${formatSldhNumber(dnGap)} trđ`,
      gapColor: PDF_COLORS.green,
      perDay: `${formatSldhNumber(Math.max(0, dnPerDay))} trđ/ngày`,
      perStaff: `${formatSldhNumber(Math.max(0, Math.round(dnGap / cbtdCount)))} trđ/CBTD`,
    },
    {
      stt: '03',
      name: 'Tỷ lệ nợ xấu (%)',
      actual: `${formatSldhNumber(nxlCurrent, 2, true)} (${formatSldhNumber(nplBalance)} trđ)`,
      plan: `<= ${formatSldhNumber(nxlPlan, 2, true)}`,
      gap:
        nxlMargin >= 0
          ? `An toàn (dư địa ${formatSldhNumber(nxlMargin, 2, true)})`
          : `Cần giảm ${formatSldhNumber(Math.abs(nxlMargin), 2, true)}`,
      gapColor: nxlMargin >= 0 ? PDF_COLORS.green : PDF_COLORS.red,
      perDay: `Trần tối đa: ${formatSldhNumber(maxNplAllowed)} trđ`,
      perStaff: nxlMargin >= 0 ? 'Đạt kiểm soát' : 'Cảnh báo vượt trần',
    },
    {
      stt: '04',
      name: 'Thu dịch vụ (Triệu đ)',
      actual: formatSldhNumber(dvCurrent),
      plan: formatSldhNumber(dvPlan),
      gap: `${dvGap >= 0 ? '+' : ''}${formatSldhNumber(dvGap)} trđ`,
      gapColor: dvGap <= 0 ? PDF_COLORS.green : PDF_COLORS.textPrimary,
      perDay: `${formatSldhNumber(Math.max(0, dvPerDay), 1)} trđ/ngày`,
      perStaff: `${formatSldhNumber(Math.max(0, Math.round(dvGap / staffCount)))} trđ/CBNV`,
    },
    {
      stt: '05',
      name: 'Trích lập dự phòng (Triệu đ)',
      actual: formatSldhNumber(dprrCurrent),
      plan: formatSldhNumber(dprrPlan),
      gap: `${dprrGap >= 0 ? '+' : ''}${formatSldhNumber(dprrGap)} trđ`,
      gapColor: PDF_COLORS.textPrimary,
      perDay: `${formatSldhNumber(Math.max(0, dprrPerDay))} trđ/ngày`,
      perStaff: `${dprrPlan > 0 ? formatSldhNumber((dprrCurrent / dprrPlan) * 100, 2, true) : '0,00%'} mục tiêu`,
    },
    {
      stt: '06',
      name: 'Thu nợ XLRR (Triệu đ)',
      actual: formatSldhNumber(xlrrCurrent),
      plan: formatSldhNumber(xlrrPlan),
      gap:
        xlrrGap <= 0
          ? `Vượt +${formatSldhNumber(Math.abs(xlrrGap))} trđ`
          : `Cần thu thêm +${formatSldhNumber(xlrrGap)} trđ`,
      gapColor: xlrrGap <= 0 ? PDF_COLORS.green : PDF_COLORS.brandRed,
      perDay: `${xlrrPlan > 0 ? formatSldhNumber((xlrrCurrent / xlrrPlan) * 100, 2, true) : '0,00%'} KH năm`,
      perStaff: `${formatSldhNumber(Math.max(0, Math.round(xlrrGap / cbtdCount)))} trđ/CBTD`,
    },
    {
      stt: '07',
      name: 'CLTC sau TLDP (Triệu đ)',
      actual: formatSldhNumber(tcCurrent),
      plan: formatSldhNumber(tcPlan),
      gap: `${tcGap >= 0 ? '+' : ''}${formatSldhNumber(tcGap)} trđ`,
      gapColor: PDF_COLORS.green,
      perDay: `${formatSldhNumber(Math.max(0, tcPerDay))} trđ/ngày`,
      perStaff: `Hệ số lương: ${projectedSalaryCoeff.toFixed(2).replace('.', ',')}`,
    },
    {
      stt: '08',
      name: 'Khách hàng (TG / TV)',
      actual: `${formatSldhNumber(khtgCurrent)} / ${formatSldhNumber(khtvCurrent)}`,
      plan: `${formatSldhNumber(khtgPlan)} / ${formatSldhNumber(khtvPlan)}`,
      gap: `TG: ${khtgGap >= 0 ? '+' : ''}${formatSldhNumber(khtgGap)} · TV: ${khtvGap >= 0 ? '+' : ''}${formatSldhNumber(khtvGap)}`,
      gapColor: PDF_COLORS.textPrimary,
      perDay: `${formatSldhNumber(Math.max(0, Math.round(khtgGap / staffCount)))} KH TG/CBNV`,
      perStaff: `${formatSldhNumber(Math.max(0, Math.round(khtvGap / cbtdCount)))} KH TV/CBTD`,
    },
  ];

  const quotaBody: TableCell[][] = [
    [
      qHdr('TT', 'center'),
      qHdr('Chỉ tiêu giao khoán (8 chỉ tiêu)', 'left'),
      qHdr('Thực hiện', 'right'),
      qHdr('Kế hoạch năm', 'right'),
      qHdr('Cần thực hiện / Dư địa', 'right'),
      qHdr(`Định mức (${workDaysLeft} ngày LV)`, 'right'),
      qHdr(`Bình quân (${staffCount} LĐ · ${String(cbtdCount).padStart(2, '0')} CBTD)`, 'right'),
    ],
    ...quotaRowsRaw.map((r, idx): TableCell[] => {
      const bg = idx % 2 === 1 ? '#FAFAFA' : PDF_COLORS.white;
      return [
        { text: r.stt, fontSize: 6.6, bold: true, color: PDF_COLORS.brandRed, fillColor: bg, alignment: 'center' },
        { text: r.name, fontSize: 6.7, bold: true, color: PDF_COLORS.textPrimary, fillColor: bg, alignment: 'left' },
        { text: r.actual, fontSize: 6.7, bold: true, color: PDF_COLORS.textPrimary, fillColor: PDF_COLORS.softRedAlt, alignment: 'right' },
        { text: r.plan, fontSize: 6.7, color: PDF_COLORS.textSecondary, fillColor: bg, alignment: 'right' },
        { text: r.gap, fontSize: 6.7, bold: true, color: r.gapColor, fillColor: bg, alignment: 'right' },
        { text: r.perDay, fontSize: 6.6, color: PDF_COLORS.textSecondary, fillColor: bg, alignment: 'right' },
        { text: r.perStaff, fontSize: 6.6, bold: true, color: PDF_COLORS.textPrimary, fillColor: bg, alignment: 'right' },
      ];
    }),
  ];

  const quotaTable: Content = {
    table: {
      headerRows: 1,
      dontBreakRows: true,
      widths: [20, 118, 95, 78, 128, 116, '*'],
      body: quotaBody,
    },
    layout: {
      hLineWidth: (i: number) => (i === 1 ? 1.0 : 0.5),
      vLineWidth: () => 0.5,
      hLineColor: (i: number) => (i === 1 ? PDF_COLORS.brandRed : PDF_COLORS.borderLight),
      vLineColor: () => PDF_COLORS.borderLight,
      paddingLeft: () => 3.5,
      paddingRight: () => 3.5,
      paddingTop: () => 2.2,
      paddingBottom: () => 2.2,
    },
    margin: [0, 0, 0, 3],
  };

  const quotaCallout: Content = {
    table: {
      widths: ['*'],
      body: [
        [
          {
            text: [
              { text: 'Định hướng giao khoán chỉ tiêu: ', bold: true, color: PDF_COLORS.textPrimary },
              { text: `Với quy mô nhân sự ${staffCount} lao động và ${String(cbtdCount).padStart(2, '0')} CBTD, mỗi CBTD cần giải ngân ròng thêm ` },
              {
                text: `${formatSldhNumber(Math.max(0, Math.round(dnGap / cbtdCount)))} triệu đồng`,
                bold: true,
                color: PDF_COLORS.green,
              },
              { text: ' và mỗi CBNV vận động thêm ' },
              {
                text: `${formatSldhNumber(Math.max(0, Math.round(nvGap / staffCount)))} triệu đồng`,
                bold: true,
                color: PDF_COLORS.brandRed,
              },
              { text: ' tiền gửi để Chi nhánh hoàn thành toàn diện 8/8 chỉ tiêu kế hoạch năm.' },
            ],
            fontSize: 6.5,
            color: PDF_COLORS.textSecondary,
            alignment: 'justify',
            fillColor: PDF_COLORS.surfaceGray,
          },
        ],
      ],
    },
    layout: {
      hLineWidth: () => 0.5,
      vLineWidth: () => 0.5,
      hLineColor: () => PDF_COLORS.borderLight,
      vLineColor: () => PDF_COLORS.borderLight,
      paddingLeft: () => 6,
      paddingRight: () => 6,
      paddingTop: () => 3,
      paddingBottom: () => 3,
    },
    margin: [0, 0, 0, 5],
  };

  // Section 03: Strategic Directives
  const directiveRows: TableCell[][] = [
    [
      { text: 'Định hướng & Trọng tâm điều hành', fontSize: 6.7, bold: true, color: PDF_COLORS.textPrimary, fillColor: PDF_COLORS.surfaceGray, alignment: 'left' },
      { text: 'Ghi nhận từ số liệu', fontSize: 6.7, bold: true, color: PDF_COLORS.textPrimary, fillColor: PDF_COLORS.surfaceGray, alignment: 'left' },
      { text: 'Mục tiêu định lượng', fontSize: 6.7, bold: true, color: PDF_COLORS.green, fillColor: PDF_COLORS.surfaceGray, alignment: 'left' },
      { text: 'Giải pháp điều hành', fontSize: 6.7, bold: true, color: PDF_COLORS.textPrimary, fillColor: PDF_COLORS.surfaceGray, alignment: 'left' },
    ],
  ];

  directives.forEach((dir, idx) => {
    const bg = idx % 2 === 1 ? '#FAFAFA' : PDF_COLORS.white;
    const showAssignedUnit =
      Boolean(dir.assignedUnit) && !LEGACY_ASSIGNED_UNITS_PDF.has(dir.assignedUnit);
    const showDeadline =
      Boolean(dir.deadline) &&
      !(LEGACY_ASSIGNED_UNITS_PDF.has(dir.assignedUnit) && LEGACY_DEADLINES_PDF.has(dir.deadline));

    const metaStack: Content[] = [
      {
        text: [
          { text: dir.code, bold: true, color: PDF_COLORS.brandRed },
          { text: ` · ${dir.pillar}`, bold: true, color: PDF_COLORS.textSecondary },
        ],
        fontSize: 6.3,
        margin: [0, 0, 0, 1.5],
      },
      {
        text: dir.title,
        fontSize: 6.7,
        bold: true,
        color: PDF_COLORS.textPrimary,
        alignment: 'justify',
        lineHeight: 1.15,
      },
    ];

    if (showAssignedUnit || showDeadline) {
      const parts: string[] = [];
      if (showAssignedUnit) parts.push(`Thực hiện: ${dir.assignedUnit}`);
      if (showDeadline) parts.push(`Hạn: ${dir.deadline}`);
      metaStack.push({
        text: parts.join('  ·  '),
        fontSize: 6.1,
        bold: true,
        color: PDF_COLORS.brandRedDark,
        margin: [0, 2, 0, 0],
      });
    }

    directiveRows.push([
      { stack: metaStack, fillColor: bg },
      {
        text: dir.currentDiagnosis,
        fontSize: 6.3,
        color: PDF_COLORS.textSecondary,
        alignment: 'justify',
        lineHeight: 1.15,
        fillColor: bg,
      },
      {
        text: dir.quantitativeTarget,
        fontSize: 6.3,
        bold: true,
        color: PDF_COLORS.textPrimary,
        alignment: 'justify',
        lineHeight: 1.15,
        fillColor: bg,
      },
      {
        text: dir.actionPlan,
        fontSize: 6.3,
        color: PDF_COLORS.textSecondary,
        alignment: 'justify',
        lineHeight: 1.15,
        fillColor: bg,
      },
    ]);
  });

  const directivesTable: Content = {
    table: {
      headerRows: 1,
      dontBreakRows: true,
      widths: [188, '*', '*', '*'],
      body: directiveRows,
    },
    layout: {
      hLineWidth: (i: number) => (i === 1 ? 1.0 : 0.5),
      vLineWidth: () => 0.5,
      hLineColor: (i: number) => (i === 1 ? PDF_COLORS.brandRed : PDF_COLORS.borderLight),
      vLineColor: () => PDF_COLORS.borderLight,
      paddingLeft: () => 4,
      paddingRight: () => 4,
      paddingTop: () => 3,
      paddingBottom: () => 3,
    },
  };

  const makeSubHeading = (label: string): Content => ({
    text: label,
    fontSize: 7.8,
    bold: true,
    color: PDF_COLORS.brandRedDark,
    margin: [0, 0, 0, 2.5],
  });

  return [
    makeBannerBlock('PHÂN TÍCH & KẾ HOẠCH', 'before'),
    { text: '', margin: [0, 3, 0, 0] },
    makeSubHeading('01. Nhóm chỉ tiêu cảnh báo sớm'),
    earlyWarningTable,
    makeSubHeading('02. Xây dựng kế hoạch'),
    quotaTable,
    quotaCallout,
    makeSubHeading('03. Giải pháp điều hành'),
    directivesTable,
  ];
};

const buildPdfKpiCardCell = (card: KpiSummaryCardData): TableCell => {
  const mainColor =
    card.mainColor === 'green'
      ? PDF_COLORS.green
      : card.mainColor === 'red'
        ? PDF_COLORS.red
        : PDF_COLORS.textPrimary;

  return {
    table: {
      widths: ['*'],
      body: [
        [
          {
            stack: [
              {
                text: card.codeTitle,
                fontSize: 7.5,
                bold: true,
                color: PDF_COLORS.textSecondary,
                margin: [0, 0, 0, 1.5],
              },
              {
                text: card.mainValue,
                fontSize: 10,
                bold: true,
                color: mainColor,
                margin: [0, 0, 0, 1.5],
              },
              {
                text: card.subLine,
                fontSize: 6.5,
                color: PDF_COLORS.textMuted,
              },
            ],
            margin: [0, 0, 0, 3],
          },
        ],
        [
          {
            stack: [
              {
                columns: [
                  { text: 'Giao kế hoạch:', fontSize: 6.6, color: PDF_COLORS.textMuted, width: '*' },
                  {
                    text: card.planLabel,
                    fontSize: 6.6,
                    bold: true,
                    color: PDF_COLORS.textPrimary,
                    alignment: 'right',
                    width: 'auto',
                  },
                ],
                margin: [0, 2.5, 0, 1],
              },
              {
                columns: [
                  { text: 'Thực hiện:', fontSize: 6.6, color: PDF_COLORS.textMuted, width: '*' },
                  {
                    text: card.actualLabel,
                    fontSize: 6.6,
                    bold: true,
                    color: PDF_COLORS.textPrimary,
                    alignment: 'right',
                    width: 'auto',
                  },
                ],
                margin: [0, 0, 0, 1],
              },
              {
                columns: [
                  { text: 'Tỉ lệ thực hiện:', fontSize: 6.6, color: PDF_COLORS.textMuted, width: '*' },
                  {
                    text: card.pctLabel,
                    fontSize: 6.6,
                    bold: true,
                    color: card.pctGood ? PDF_COLORS.green : PDF_COLORS.red,
                    alignment: 'right',
                    width: 'auto',
                  },
                ],
              },
            ],
          },
        ],
      ],
    },
    layout: {
      hLineWidth: (i: number) => (i === 1 ? 0.5 : 0),
      vLineWidth: () => 0,
      hLineColor: () => PDF_COLORS.borderSoft,
      paddingLeft: () => 0,
      paddingRight: () => 0,
      paddingTop: () => 0,
      paddingBottom: () => 0,
    },
    fillColor: PDF_COLORS.white,
    margin: [0, 0, 0, 0],
  };
};

export const buildStyledSldhPdfDocDefinition = (
  snapshot: DailySldhSnapshot,
  _periodMode: ReportingPeriodMode,
  allSnapshots?: DailySldhSnapshot[],
  directives: KhanhSonDirective[] = []
): TDocumentDefinitions => {
  const overview = buildDashboardOverviewData(snapshot);
  const fxFormatted = formatFxLine(snapshot.fxLine);
  const fxParts = (() => {
    const colonIdx = fxFormatted.indexOf(':');
    if (colonIdx > 0) {
      return {
        label: fxFormatted.slice(0, colonIdx + 1),
        value: fxFormatted.slice(colonIdx + 1).trim(),
      };
    }
    return { label: '', value: fxFormatted };
  })();

  // Build 14-column summary table body
  const hdrStyle = (align: Alignment = 'right', isToday = false) => ({
    bold: true,
    fontSize: 6.8,
    color: isToday ? PDF_COLORS.brandRed : PDF_COLORS.textPrimary,
    fillColor: isToday ? PDF_COLORS.softRedTint : PDF_COLORS.surfaceGray,
    alignment: align,
    margin: [1, 1.5, 1, 1.5] as [number, number, number, number],
  });

  const tomTatBody: TableCell[][] = [
    [
      { text: 'Chỉ tiêu chuyên môn chính', rowSpan: 2, ...hdrStyle('center') },
      { text: 'Ngày số liệu', rowSpan: 2, ...hdrStyle('center', true) },
      { text: 'So đầu tháng', colSpan: 2, ...hdrStyle('center') },
      {},
      { text: 'So đầu năm', colSpan: 2, ...hdrStyle('center') },
      {},
      { text: 'So kế hoạch', colSpan: 2, ...hdrStyle('center') },
      {},
      { text: 'KH Quý này', rowSpan: 2, ...hdrStyle('center') },
      { text: 'KH Tháng này', rowSpan: 2, ...hdrStyle('center') },
      { text: 'KH năm này', rowSpan: 2, ...hdrStyle('center') },
      { text: 'TH năm trước', rowSpan: 2, ...hdrStyle('center') },
      { text: 'TH Quý trước', rowSpan: 2, ...hdrStyle('center') },
      { text: 'TH Tháng trước', rowSpan: 2, ...hdrStyle('center') },
    ],
    [
      {},
      {},
      { text: '(+/-)', ...hdrStyle('center') },
      { text: '%', ...hdrStyle('center') },
      { text: '(+/-)', ...hdrStyle('center') },
      { text: '%', ...hdrStyle('center') },
      { text: 'Quý', ...hdrStyle('center') },
      { text: 'Năm', ...hdrStyle('center') },
      {},
      {},
      {},
      {},
      {},
      {},
    ],
  ];

  snapshot.tomTatRows.forEach((row, idx) => {
    const isPct = Boolean(row.isPercentRow);
    const isHeSo = row.unit === 'Hệ số';
    const dec = isPct || isHeSo ? 2 : 0;
    const bg = idx % 2 === 1 ? '#FAFAFA' : PDF_COLORS.white;

    const deltaColor = (val: number) =>
      val === 0 ? PDF_COLORS.textMuted : (row.inverseGood ? val < 0 : val > 0) ? PDF_COLORS.green : PDF_COLORS.red;

    const qGood = isRowPlanGood(row, row.soKeHoachQuyPct, overview.expectedQuarterPct);
    const yGood = isRowPlanGood(row, row.soKeHoachNamPct, overview.expectedYearPct);

    tomTatBody.push([
      { text: row.chiTieuChuyenMon, bold: true, fontSize: 7, color: PDF_COLORS.textPrimary, fillColor: bg, alignment: 'left' },
      { text: formatSldhNumber(row.ngayHomNay, dec, isPct), bold: true, fontSize: 7, color: PDF_COLORS.textPrimary, fillColor: PDF_COLORS.softRedAlt, alignment: 'right' },
      { text: formatDeltaSigned(row.soDauThangAbs, isPct ? 2 : 0, isPct), fontSize: 6.8, color: deltaColor(row.soDauThangAbs), fillColor: bg, alignment: 'right' },
      { text: formatDeltaSigned(row.soDauThangPct, 2, true), fontSize: 6.8, color: deltaColor(row.soDauThangPct), fillColor: bg, alignment: 'right' },
      { text: formatDeltaSigned(row.soDauNamAbs, isPct ? 2 : 0, isPct), fontSize: 6.8, color: deltaColor(row.soDauNamAbs), fillColor: bg, alignment: 'right' },
      { text: formatDeltaSigned(row.soDauNamPct, 2, true), fontSize: 6.8, color: deltaColor(row.soDauNamPct), fillColor: bg, alignment: 'right' },
      { text: formatSldhNumber(row.soKeHoachQuyPct, 2, true), bold: true, fontSize: 6.8, color: qGood ? PDF_COLORS.green : PDF_COLORS.red, fillColor: bg, alignment: 'right' },
      { text: formatSldhNumber(row.soKeHoachNamPct, 2, true), bold: true, fontSize: 6.8, color: yGood ? PDF_COLORS.green : PDF_COLORS.red, fillColor: bg, alignment: 'right' },
      { text: formatSldhNumber(row.khQuyNay, dec, isPct), fontSize: 6.8, color: PDF_COLORS.textSecondary, fillColor: bg, alignment: 'right' },
      { text: formatSldhNumber(row.khThangNay, dec, isPct), fontSize: 6.8, color: PDF_COLORS.textSecondary, fillColor: bg, alignment: 'right' },
      { text: formatSldhNumber(row.khNamNay, dec, isPct), fontSize: 6.8, bold: true, color: PDF_COLORS.textPrimary, fillColor: bg, alignment: 'right' },
      { text: formatSldhNumber(row.thNamTruoc, dec, isPct), fontSize: 6.8, color: PDF_COLORS.textMuted, fillColor: bg, alignment: 'right' },
      { text: formatSldhNumber(row.thQuyTruoc, dec, isPct), fontSize: 6.8, color: PDF_COLORS.textMuted, fillColor: bg, alignment: 'right' },
      { text: formatSldhNumber(row.thThangTruoc, dec, isPct), fontSize: 6.8, color: PDF_COLORS.textMuted, fillColor: bg, alignment: 'right' },
    ]);
  });

  const makeBannerBlock = (title: string, pageBreak?: 'before'): Content => ({
    ...(pageBreak ? { pageBreak } : {}),
    table: {
      widths: ['*'],
      body: [
        [
          {
            text: title,
            fontSize: 8.5,
            bold: true,
            color: PDF_COLORS.white,
            fillColor: PDF_COLORS.brandRed,
          },
        ],
      ],
    },
    layout: {
      hLineWidth: () => 0,
      vLineWidth: () => 0,
      paddingLeft: () => 8,
      paddingRight: () => 8,
      paddingTop: () => 3.5,
      paddingBottom: () => 3.5,
    },
    margin: [0, 0, 0, 0],
  });

  const content: Content[] = [
    // Unified Overview Header Box (2-row table so divider and outer borders stay 100% flush with all tables below)
    {
      table: {
        widths: ['*'],
        body: [
          [
            {
              columns: [
                {
                  text: snapshot.titleLine,
                  fontSize: 12.5,
                  bold: true,
                  color: PDF_COLORS.brandRed,
                  width: '*',
                },
                {
                  text: 'Đơn vị tính: Triệu đồng, %, Khách hàng',
                  fontSize: 7.2,
                  color: PDF_COLORS.textMuted,
                  alignment: 'right',
                  width: 'auto',
                },
              ],
              fillColor: PDF_COLORS.white,
            },
          ],
          [
            {
              text: [
                { text: 'Quy mô NV + DN: ', color: PDF_COLORS.textSecondary },
                { text: `${formatSldhNumber(overview.scaleTotal)} triệu đ`, bold: true, color: PDF_COLORS.textPrimary },
                { text: '   ·   Tỷ lệ CASA: ', color: PDF_COLORS.textSecondary },
                { text: formatSldhNumber(overview.casaPct, 2, true), bold: true, color: PDF_COLORS.green },
                ...(fxParts.value
                  ? [
                      { text: `   ·   ${fxParts.label ? `${fxParts.label} ` : ''}`, color: PDF_COLORS.textSecondary },
                      { text: fxParts.value, bold: true, color: PDF_COLORS.textPrimary },
                    ]
                  : []),
                { text: '   ·   Nhân sự: ', color: PDF_COLORS.textSecondary },
                {
                  text: `${formatSldhNumber(overview.totalStaff)} LĐ (${String(overview.cbtdStaff).padStart(2, '0')} CBTD)`,
                  bold: true,
                  color: PDF_COLORS.textPrimary,
                },
              ],
              fontSize: 7.6,
              fillColor: PDF_COLORS.surfaceGray,
            },
          ],
        ],
      },
      layout: {
        hLineWidth: (i: number) => (i === 0 ? 2.2 : 0.5),
        vLineWidth: () => 0.5,
        hLineColor: (i: number) =>
          i === 0 ? PDF_COLORS.brandRed : i === 1 ? PDF_COLORS.borderSoft : PDF_COLORS.borderLight,
        vLineColor: () => PDF_COLORS.borderLight,
        paddingLeft: () => 8,
        paddingRight: () => 8,
        paddingTop: (i: number) => (i === 0 ? 5 : 3.5),
        paddingBottom: (i: number) => (i === 0 ? 4.5 : 3.5),
      },
      margin: [0, 0, 0, 6],
    },

    // 8 Executive KPI Cards (2 rows x 4 columns)
    {
      table: {
        widths: ['*', '*', '*', '*'],
        body: [
          [
            buildPdfKpiCardCell(overview.cards[0]),
            buildPdfKpiCardCell(overview.cards[1]),
            buildPdfKpiCardCell(overview.cards[2]),
            buildPdfKpiCardCell(overview.cards[3]),
          ],
          [
            buildPdfKpiCardCell(overview.cards[4]),
            buildPdfKpiCardCell(overview.cards[5]),
            buildPdfKpiCardCell(overview.cards[6]),
            buildPdfKpiCardCell(overview.cards[7]),
          ],
        ],
      },
      layout: {
        hLineWidth: () => 0.5,
        vLineWidth: () => 0.5,
        hLineColor: () => PDF_COLORS.borderLight,
        vLineColor: () => PDF_COLORS.borderLight,
        paddingLeft: () => 6,
        paddingRight: () => 6,
        paddingTop: () => 5.5,
        paddingBottom: () => 5.5,
      },
      margin: [0, 0, 0, 8],
    },

    // 14-Column Main Table Section Banner + Table (fits completely on Page 1)
    makeBannerBlock('BẢNG CHỈ TIÊU CHUYÊN MÔN CHÍNH'),
    {
      table: {
        headerRows: 2,
        dontBreakRows: true,
        widths: ['*', 54, 42, 36, 42, 36, 36, 36, 46, 46, 46, 46, 46, 46],
        body: tomTatBody,
      },
      layout: {
        hLineWidth: (i: number) => (i === 2 ? 1.0 : 0.5),
        vLineWidth: () => 0.5,
        hLineColor: (i: number) => (i === 2 ? PDF_COLORS.brandRed : PDF_COLORS.borderLight),
        vLineColor: () => PDF_COLORS.borderLight,
        paddingLeft: () => 2.5,
        paddingRight: () => 2.5,
        paddingTop: () => 3.2,
        paddingBottom: () => 3.2,
      },
    },
  ];

  // Page 2: Bảng số liệu cuối tháng (Monthly History)
  if (allSnapshots && allSnapshots.length >= 2) {
    const snap07 = allSnapshots.find((s) => s.reportDate.includes('/07/'));
    const snap08 = allSnapshots.find((s) => s.reportDate.includes('/08/'));
    const snap09 = allSnapshots.find((s) => s.reportDate.includes('/09/'));
    const snap10 = allSnapshots.find((s) => s.reportDate.includes('/10/'));
    const snap11 = allSnapshots.find((s) => s.reportDate.includes('/11/'));

    const monthBody: TableCell[][] = [
      [
        { text: 'Chỉ tiêu chuyên môn chính', ...hdrStyle('center') },
        { text: 'Đầu năm\n(31/12)', ...hdrStyle('center') },
        { text: 'Cuối T7\n(31/07/2026)', ...hdrStyle('center', snapshot.reportDate.includes('/07/')) },
        { text: 'Cuối T8\n(31/08/2026)', ...hdrStyle('center', snapshot.reportDate.includes('/08/')) },
        { text: 'Cuối T9 (Q3)\n(30/09/2026)', ...hdrStyle('center', snapshot.reportDate.includes('/09/')) },
        { text: 'Cuối T10\n(31/10/2026)', ...hdrStyle('center', snapshot.reportDate.includes('/10/')) },
        { text: 'Cuối T11\n(30/11/2026)', ...hdrStyle('center', snapshot.reportDate.includes('/11/')) },
        { text: 'KH Năm\n2026', ...hdrStyle('center') },
        { text: 'Tiến độ\nNăm', ...hdrStyle('center') },
      ],
    ];

    snapshot.tomTatRows.forEach((r, idx) => {
      const isPct = Boolean(r.isPercentRow);
      const isHeSo = r.unit === 'Hệ số';
      const dec = isPct || isHeSo ? 2 : 0;
      const bg = idx % 2 === 1 ? '#FAFAFA' : PDF_COLORS.white;
      const getVal = (s: DailySldhSnapshot | undefined) =>
        s?.tomTatRows.find((tr) => tr.stt === r.stt)?.ngayHomNay;
      const good = isRowPlanGood(r, r.soKeHoachNamPct, overview.expectedYearPct);

      monthBody.push([
        { text: r.chiTieuChuyenMon, bold: true, fontSize: 7.6, color: PDF_COLORS.textPrimary, fillColor: bg },
        { text: formatSldhNumber(r.thNamTruoc, dec, isPct), fontSize: 7.5, color: PDF_COLORS.textSecondary, fillColor: bg, alignment: 'right' },
        { text: formatSldhNumber(getVal(snap07), dec, isPct), fontSize: 7.5, bold: snapshot.reportDate.includes('/07/'), fillColor: snapshot.reportDate.includes('/07/') ? PDF_COLORS.softRedAlt : bg, alignment: 'right' },
        { text: formatSldhNumber(getVal(snap08), dec, isPct), fontSize: 7.5, bold: snapshot.reportDate.includes('/08/'), fillColor: snapshot.reportDate.includes('/08/') ? PDF_COLORS.softRedAlt : bg, alignment: 'right' },
        { text: formatSldhNumber(getVal(snap09), dec, isPct), fontSize: 7.5, bold: snapshot.reportDate.includes('/09/'), fillColor: snapshot.reportDate.includes('/09/') ? PDF_COLORS.softRedAlt : bg, alignment: 'right' },
        { text: formatSldhNumber(getVal(snap10), dec, isPct), fontSize: 7.5, bold: snapshot.reportDate.includes('/10/'), fillColor: snapshot.reportDate.includes('/10/') ? PDF_COLORS.softRedAlt : bg, alignment: 'right' },
        { text: formatSldhNumber(getVal(snap11), dec, isPct), fontSize: 7.5, bold: snapshot.reportDate.includes('/11/'), fillColor: snapshot.reportDate.includes('/11/') ? PDF_COLORS.softRedAlt : bg, alignment: 'right' },
        { text: formatSldhNumber(r.khNamNay, dec, isPct), fontSize: 7.5, bold: true, color: PDF_COLORS.textPrimary, fillColor: bg, alignment: 'right' },
        { text: formatSldhNumber(r.soKeHoachNamPct, 2, true), fontSize: 7.5, bold: true, color: good ? PDF_COLORS.green : PDF_COLORS.red, fillColor: bg, alignment: 'right' },
      ]);
    });

    content.push(
      makeBannerBlock('BẢNG SỐ LIỆU CUỐI THÁNG', 'before'),
      {
        table: {
          headerRows: 1,
          dontBreakRows: true,
          widths: ['*', 65, 65, 65, 68, 65, 65, 65, 58],
          body: monthBody,
        },
        layout: {
          hLineWidth: (i: number) => (i === 1 ? 1.1 : 0.5),
          vLineWidth: () => 0.5,
          hLineColor: (i: number) => (i === 1 ? PDF_COLORS.brandRed : PDF_COLORS.borderLight),
          vLineColor: () => PDF_COLORS.borderLight,
          paddingLeft: () => 4,
          paddingRight: () => 4,
          paddingTop: () => 4,
          paddingBottom: () => 4,
        },
      }
    );
  }

  // Page 3 (Month-End Only): Phân tích & kế hoạch (before Bảng chi tiết)
  if (isMonthEndReportDate(snapshot.reportDate)) {
    content.push(...buildPdfPlanningContent(snapshot, directives, makeBannerBlock));
  }

  // Page 3+ (or Page 4+ on month-end): Bảng chi tiết số liệu điều hành
  const detailBody: TableCell[][] = [
    [
      { text: 'Code', ...hdrStyle('center') },
      { text: 'TT', ...hdrStyle('center') },
      { text: 'Chỉ tiêu', ...hdrStyle('center') },
      { text: 'Số liệu thực hiện', ...hdrStyle('center', true) },
      { text: `Toàn Tỉnh (${snapshot.reportDate.slice(0, 5)})`, ...hdrStyle('center') },
      { text: 'Ngày số liệu', ...hdrStyle('center') },
    ],
  ];

  snapshot.detailRows.forEach((row, idx) => {
    const { isMajorHeading, isPlanRow, isSubComparison } = classifyDetailRow(row);
    const bg = isMajorHeading
      ? PDF_COLORS.sectionGray
      : isPlanRow
        ? PDF_COLORS.softRedTint
        : idx % 2 === 1
          ? '#FAFAFA'
          : PDF_COLORS.white;

    const ksVal = row.isPercent
      ? row.khanhSonText || formatSldhNumber(row.khanhSon, 2, true)
      : formatSldhNumber(row.khanhSon, Number.isInteger(row.khanhSon) ? 0 : 2);
    const ttVal = row.isPercent
      ? row.toanTinhText || formatSldhNumber(row.toanTinh, 2, true)
      : formatSldhNumber(row.toanTinh, Number.isInteger(row.toanTinh) ? 0 : 2);

    detailBody.push([
      { text: row.code || '', fontSize: 7.5, color: PDF_COLORS.textMuted, fillColor: bg, alignment: 'center' },
      { text: row.tt || '', fontSize: 7.5, color: PDF_COLORS.brandRed, fillColor: bg, alignment: 'center' },
      {
        text: row.chiTieu,
        fontSize: 7.8,
        bold: isMajorHeading || isPlanRow,
        italics: isSubComparison,
        color: isMajorHeading || isPlanRow ? PDF_COLORS.brandRedDark : isSubComparison ? PDF_COLORS.textSecondary : PDF_COLORS.textPrimary,
        fillColor: bg,
        alignment: 'left',
        margin: isSubComparison ? [10, 0, 0, 0] : [0, 0, 0, 0],
      },
      {
        text: ksVal,
        fontSize: 7.8,
        bold: true,
        color: row.khanhSon < 0 ? PDF_COLORS.red : PDF_COLORS.textPrimary,
        fillColor: isMajorHeading ? bg : PDF_COLORS.softRedAlt,
        alignment: 'right',
      },
      {
        text: ttVal,
        fontSize: 7.5,
        bold: isMajorHeading || isPlanRow,
        color: PDF_COLORS.textSecondary,
        fillColor: bg,
        alignment: 'right',
      },
      {
        text: snapshot.reportDate,
        fontSize: 7.5,
        color: PDF_COLORS.textMuted,
        fillColor: bg,
        alignment: 'center',
      },
    ]);
  });

  content.push(
    makeBannerBlock(`BẢNG CHI TIẾT SỐ LIỆU ĐIỀU HÀNH NGÀY ${snapshot.reportDate}`, 'before'),
    {
      table: {
        headerRows: 1,
        dontBreakRows: true,
        widths: [55, 42, '*', 105, 95, 72],
        body: detailBody,
      },
      layout: {
        hLineWidth: (i: number) => (i === 1 ? 1.1 : 0.5),
        vLineWidth: () => 0.5,
        hLineColor: (i: number) => (i === 1 ? PDF_COLORS.brandRed : PDF_COLORS.borderLight),
        vLineColor: () => PDF_COLORS.borderLight,
        paddingLeft: () => 4,
        paddingRight: () => 4,
        paddingTop: () => 2.5,
        paddingBottom: () => 2.5,
      },
    }
  );

  return {
    pageSize: 'A4',
    pageOrientation: 'landscape',
    pageMargins: [22, 24, 22, 22],
    defaultStyle: {
      font: 'Roboto',
      fontSize: 8,
      color: PDF_COLORS.textPrimary,
    },
    header: (currentPage: number) => {
      if (currentPage === 1) return { text: '' };
      return {
        margin: [22, 7, 22, 0],
        text: 'Đơn vị tính: Triệu đồng, %, Khách hàng',
        fontSize: 7.2,
        color: PDF_COLORS.textMuted,
        alignment: 'right',
      };
    },
    footer: (currentPage: number, pageCount: number) => ({
      margin: [22, 5, 22, 0],
      columns: [
        {
          text: `© 2026 solieu.online — Báo cáo số liệu điều hành ngày ${snapshot.reportDate}`,
          fontSize: 7.2,
          color: PDF_COLORS.textMuted,
        },
        {
          text: `Trang ${currentPage} / ${pageCount}`,
          fontSize: 7.2,
          bold: true,
          color: PDF_COLORS.textSecondary,
          alignment: 'right',
        },
      ],
    }),
    content,
  };
};

export const exportStyledSldhPdf = async (
  snapshot: DailySldhSnapshot,
  periodMode: ReportingPeriodMode,
  allSnapshots?: DailySldhSnapshot[],
  directives: KhanhSonDirective[] = []
): Promise<void> => {
  const pdfMake = getPdfMakeInstance();
  const docDefinition = buildStyledSldhPdfDocDefinition(
    snapshot,
    periodMode,
    allSnapshots,
    directives
  );
  const pdfDoc = pdfMake.createPdf(docDefinition);
  const blob = await pdfDoc.getBlob();
  triggerBlobDownload(blob, buildSolieuFileName(snapshot.reportDate, 'pdf'));
};
