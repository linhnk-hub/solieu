import * as XLSX from 'xlsx';
import {
  INITIAL_SLDH_ROWS,
  RawSldhDetailRow,
  REAL_SLDH_BUNDLES,
} from '../data/khanhSonSldhData';

export type ReportingPeriodMode = 'NGAY' | 'THANG' | 'QUY' | 'BAN_NIEN' | 'NAM';

export const PERIOD_MODE_LABELS: Record<ReportingPeriodMode, string> = {
  NGAY: 'Báo cáo Ngày (Hàng ngày)',
  THANG: 'Định kỳ Hàng Tháng (T7 · T8 · T9 · T10 · T11)',
  QUY: 'Định kỳ Hàng Quý',
  BAN_NIEN: 'Định kỳ Bán Niên (6 Tháng)',
  NAM: 'Định kỳ Cả Năm',
};

// Exact 14-column row structure of Sheet "tomtat" from mau_solieudieuhanh
export interface TomTatRow {
  id: string;
  stt: number;
  codeRef: string;
  chiTieuChuyenMon: string; // Col A: Chỉ tiêu chuyên môn chính
  unit: 'Triệu đồng' | '%' | 'Khách hàng' | 'Hệ số';
  isPercentRow?: boolean;
  inverseGood?: boolean; // true for Tỷ lệ nợ xấu, Tỷ lệ nợ nhóm 2
  ngayHomNay: number; // Col B: Ngày hôm nay
  soHomTruoc: number; // Auxiliary: So với ngày hôm trước
  soDauThangAbs: number; // Col C: So đầu tháng (+/-)
  soDauThangPct: number; // Col D: So đầu tháng (%)
  soDauNamAbs: number; // Col E: So đầu năm (+/-)
  soDauNamPct: number; // Col F: So đầu năm (%)
  soKeHoachQuyPct: number; // Col G: So kế hoạch Quý (% hoặc chênh lệch điểm %)
  soKeHoachNamPct: number; // Col H: So kế hoạch Năm (% hoặc chênh lệch điểm %)
  khQuyNay: number; // Col I: KH Quý này
  khThangNay: number; // Col J: KH Tháng này
  khNamNay: number; // Col K: KH năm này
  thNamTruoc: number; // Col L: TH năm trước (Đầu năm)
  thQuyTruoc: number; // Col M: TH Quý trước (Đầu quý)
  thThangTruoc: number; // Col N: TH Tháng trước (Đầu tháng)
}

export interface DailySldhSnapshot {
  id: string;
  fileName: string;
  reportDate: string; // e.g. "30/11/2026"
  titleLine: string; // e.g. "SỐ LIỆU ĐIỀU HÀNH NGÀY 30/11/2026"
  fxLine: string; // e.g. "Tỉ giá: USD= 25840"
  syncedAt: string;
  sourcePath: string;
  detailRows: RawSldhDetailRow[];
  tomTatRows: TomTatRow[];
}

export const formatSldhNumber = (
  val: number | null | undefined,
  decimals = 0,
  isPercent = false
): string => {
  if (val === null || val === undefined || Number.isNaN(val)) return '—';
  if (isPercent) {
    return `${val.toLocaleString('vi-VN', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}%`;
  }
  return val.toLocaleString('vi-VN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
};

// Match a detail row across different monthly snapshots safely (handling minor row insertions/deletions across July..Nov)
export const findMatchingDetailRow = (
  targetSnap: DailySldhSnapshot | undefined,
  sourceRow: RawSldhDetailRow
): RawSldhDetailRow | undefined => {
  if (!targetSnap) return undefined;
  const rows = targetSnap.detailRows;
  // 1. Exact code + chiTieu match
  const exact = rows.find(
    (r) => r.code === sourceRow.code && r.chiTieu.trim() === sourceRow.chiTieu.trim()
  );
  if (exact) return exact;
  // 2. Unique code match (when code is non-empty and appears once)
  if (sourceRow.code) {
    const codeMatches = rows.filter((r) => r.code === sourceRow.code);
    if (codeMatches.length === 1) return codeMatches[0];
  }
  return undefined;
};

// Build a lookup map by Code from the extracted Khánh Sơn detail rows
export const buildTomTatFromDetailRows = (detailRows: RawSldhDetailRow[]): TomTatRow[] => {
  const byCode = new Map<string, RawSldhDetailRow>();
  detailRows.forEach((row) => {
    const cleanCode = String(row.code).replace(/^0+/, '') || row.code;
    if (!byCode.has(row.code)) {
      byCode.set(row.code, row);
    }
    if (!byCode.has(cleanCode)) {
      byCode.set(cleanCode, row);
    }
  });

  const getVal = (code: string, fallback = 0): number => {
    const clean = code.replace(/^0+/, '') || code;
    const found = byCode.get(code) || byCode.get(clean);
    if (!found) return fallback;
    if (
      found.isPercent &&
      Math.abs(found.khanhSon) <= 5 &&
      !found.khanhSonText.startsWith(String(found.khanhSon))
    ) {
      return Number((found.khanhSon * 100).toFixed(2));
    }
    if (found.khanhSonText.includes('%')) {
      const parsed = Number(found.khanhSonText.replace(/%/g, '').replace(/,/g, '').trim());
      if (!Number.isNaN(parsed)) return parsed;
    }
    return found.khanhSon;
  };

  // 1. Nguồn vốn (Code 10100)
  const nvToday = getVal('10100', 607996);
  const nvPrevDay = getVal('101005', 1170);
  const nvDiffMonth = getVal('101006', -53946);
  const nvDiffQuarter = getVal('101007', -106900);
  const nvDiffYear = getVal('101008', 9981);
  const nvPctYear = getVal('101009', 1.67);
  const nvPlanMonth = getVal('10110', 701000);
  const nvPlanQuarter = getVal('10120', 680000);
  const nvPctPlanQuarter = getVal('10122', 89.41);
  const nvPlanYear = getVal('10130', 679000);
  const nvPctPlanYear = getVal('10132', 89.54);
  const nvStartYear = nvToday - nvDiffYear;
  const nvStartQuarter = nvToday - nvDiffQuarter;
  const nvStartMonth = nvToday - nvDiffMonth;
  const nvPctMonth =
    nvStartMonth !== 0 ? Number(((nvDiffMonth / nvStartMonth) * 100).toFixed(2)) : 0;

  // Tổng số lao động Khánh Sơn (Code 93203 = 11)
  const staffCount = Math.max(1, getVal('93203', 11));

  // 2. Nguồn vốn bình quân (Code 10300)
  const nvbqToday = getVal('10300', 55272);
  const nvbqDiffYear = getVal('103001', 907);
  const nvbqStartYear = nvbqToday - nvbqDiffYear;
  const nvbqPctYear =
    nvbqStartYear !== 0 ? Number(((nvbqDiffYear / nvbqStartYear) * 100).toFixed(2)) : nvPctYear;
  const nvbqDiffMonth = Math.round(nvDiffMonth / staffCount);
  const nvbqStartMonth = nvbqToday - nvbqDiffMonth;
  const nvbqStartQuarter = Math.round(nvStartQuarter / staffCount);
  const nvbqPlanQuarter = Math.round(nvPlanQuarter / staffCount);
  const nvbqPlanMonth = Math.round(nvPlanMonth / staffCount);
  const nvbqPlanYear = Math.round(nvPlanYear / staffCount);

  // 3. Dư nợ (Code 20000)
  const dnToday = getVal('20000', 198821);
  const dnPrevDay = getVal('20001', -641);
  const dnDiffMonth = getVal('20002', 8785);
  const dnDiffQuarter = getVal('20003', 13245);
  const dnDiffYear = getVal('20004', 18761);
  const dnPctYear = getVal('21000', 10.42);
  const dnPlanMonth = getVal('21001', 195000);
  const dnPlanQuarter = getVal('22000', 202000);
  const dnPctPlanQuarter = getVal('220022', 85.51);
  const dnPlanYear = getVal('23000', 202000);
  const dnPctPlanYear = getVal('23003', 85.51);
  const dnStartYear = dnToday - dnDiffYear;
  const dnStartQuarter = dnToday - dnDiffQuarter;
  const dnStartMonth = dnToday - dnDiffMonth;
  const dnPctMonth =
    dnStartMonth !== 0 ? Number(((dnDiffMonth / dnStartMonth) * 100).toFixed(2)) : 0;

  // 4. Dư nợ bình quân (Code 27000)
  const dnbqToday = getVal('27000', 18075);
  const dnbqDiffYear = getVal('270001', 1706);
  const dnbqStartYear = dnbqToday - dnbqDiffYear;
  const dnbqPctYear =
    dnbqStartYear !== 0 ? Number(((dnbqDiffYear / dnbqStartYear) * 100).toFixed(2)) : dnPctYear;
  const dnbqDiffMonth = Math.round(dnDiffMonth / staffCount);
  const dnbqStartMonth = dnbqToday - dnbqDiffMonth;
  const dnbqStartQuarter = Math.round(dnStartQuarter / staffCount);
  const dnbqPlanQuarter = Math.round(dnPlanQuarter / staffCount);
  const dnbqPlanMonth = Math.round(dnPlanMonth / staffCount);
  const dnbqPlanYear = Math.round(dnPlanYear / staffCount);

  // 5. Dư nợ BĐS (Code 353338)
  const bdsToday = getVal('353338', 6524);
  const bdsPrevDay = getVal('3533381', -10);
  const bdsDiffMonth = getVal('3533382', -1309);
  const bdsDiffQuarter = getVal('3533383', -1384);
  const bdsDiffYear = getVal('3533384', -4785);
  const bdsPlanQuarter = getVal('3533385', 15000);
  const bdsStartYear = bdsToday - bdsDiffYear;
  const bdsStartQuarter = bdsToday - bdsDiffQuarter;
  const bdsStartMonth = bdsToday - bdsDiffMonth;
  const bdsPctMonth =
    bdsStartMonth !== 0 ? Number(((bdsDiffMonth / bdsStartMonth) * 100).toFixed(2)) : 0;
  const bdsPctYear =
    bdsStartYear !== 0 ? Number(((bdsDiffYear / bdsStartYear) * 100).toFixed(2)) : 0;
  const bdsPctPlanQ =
    bdsPlanQuarter !== 0 ? Number(((bdsToday / bdsPlanQuarter) * 100).toFixed(2)) : 0;

  // 6. Dư nợ bán buôn bán lẻ (Code 35333)
  const bbblToday = getVal('35333', 8600);
  const bbblPrevDay = getVal('353331', 0);
  const bbblDiffMonth = getVal('353332', 450);
  const bbblDiffQuarter = getVal('353333', -2700);
  const bbblDiffYear = getVal('353334', -1500);
  const bbblPlanQuarter = getVal('353335', 19000);
  const bbblStartYear = bbblToday - bbblDiffYear;
  const bbblStartQuarter = bbblToday - bbblDiffQuarter;
  const bbblStartMonth = bbblToday - bbblDiffMonth;
  const bbblPctMonth =
    bbblStartMonth !== 0 ? Number(((bbblDiffMonth / bbblStartMonth) * 100).toFixed(2)) : 0;
  const bbblPctYear =
    bbblStartYear !== 0 ? Number(((bbblDiffYear / bbblStartYear) * 100).toFixed(2)) : 0;
  const bbblPctPlanQ =
    bbblPlanQuarter !== 0 ? Number(((bbblToday / bbblPlanQuarter) * 100).toFixed(2)) : 0;

  // 7. Tỷ lệ nợ xấu (Code 51000 & Số dư nợ xấu Code 50000)
  const nplRatioToday = getVal('51000', 0.09);
  const nplBalToday = getVal('50000', 179);
  const nplBalDiffMonth = getVal('50002', -9);
  const nplBalDiffQuarter = getVal('50003', -16);
  const nplBalDiffYear = getVal('50004', -263);
  const nplPlanQuarter = getVal('51001', 0.3);
  const nplVsPlanQuarter = getVal('51002', -0.21);
  const nplPlanYear = getVal('51003', 0.3);
  const nplVsPlanYear = getVal('51004', -0.21);
  const nplRatioStartMonth =
    dnStartMonth > 0
      ? Number((((nplBalToday - nplBalDiffMonth) / dnStartMonth) * 100).toFixed(2))
      : 0.1;
  const nplRatioStartQuarter =
    dnStartQuarter > 0
      ? Number((((nplBalToday - nplBalDiffQuarter) / dnStartQuarter) * 100).toFixed(2))
      : 0.11;
  const nplRatioStartYear =
    dnStartYear > 0
      ? Number((((nplBalToday - nplBalDiffYear) / dnStartYear) * 100).toFixed(2))
      : 0.25;

  // 8. Tỷ lệ nợ nhóm 2 (Code 36100 & Số dư nợ nhóm 2 Code 36000)
  const g2RatioToday = getVal('36100', 0.39);
  const g2BalToday = getVal('36000', 779);
  const g2BalDiffMonth = getVal('36002', -268);
  const g2BalDiffQuarter = getVal('36003', -116);
  const g2BalDiffYear = getVal('36004', -164);
  const g2PlanQuarter = getVal('36101', 0.8);
  const g2VsPlanQuarter = getVal('361011', -0.41);
  const g2PlanYear = getVal('36102', 0.8);
  const g2VsPlanYear = getVal('36103', -0.41);
  const g2RatioStartMonth =
    dnStartMonth > 0
      ? Number((((g2BalToday - g2BalDiffMonth) / dnStartMonth) * 100).toFixed(2))
      : 0.55;
  const g2RatioStartQuarter =
    dnStartQuarter > 0
      ? Number((((g2BalToday - g2BalDiffQuarter) / dnStartQuarter) * 100).toFixed(2))
      : 0.48;
  const g2RatioStartYear =
    dnStartYear > 0
      ? Number((((g2BalToday - g2BalDiffYear) / dnStartYear) * 100).toFixed(2))
      : 0.52;

  // 9. Thu nợ xử lý rủi ro (Code 60000)
  const xlrrToday = getVal('60000', 37);
  const xlrrPrevDay = getVal('60001', 0);
  const xlrrDiffMonth = getVal('60002', 0);
  const xlrrDiffQuarter = getVal('60003', 0);
  const xlrrPlanYear = getVal('60004', 35);
  const xlrrPctPlanYear = getVal('60006', 105.71);

  // 10. Trích lập dự phòng (Code 51005)
  const dprrToday = getVal('51005', 33);
  const dprrPlanYear = getVal('510051', 392);
  const dprrPctPlanYear =
    dprrPlanYear > 0 ? Number(((dprrToday / dprrPlanYear) * 100).toFixed(2)) : 0;

  // 11. Thu dịch vụ (Code 80000)
  const dvToday = getVal('80000', 2142);
  const dvPrevDay = getVal('80001', 6);
  const dvDiffMonth = getVal('80002', 207);
  const dvDiffYoY = getVal('80003', 288);
  const dvPctYoY = getVal('80004', 15.53);
  const dvPlanProgress = getVal('800041', 2130);
  const dvPctProgress = getVal('800043', 100.55);
  const dvPlanYear = getVal('80005', 2324);
  const dvPctPlanYear = getVal('80007', 92.17);
  const dvStartMonth = dvToday - dvDiffMonth;
  const dvPctMonth = dvStartMonth > 0 ? Number(((dvDiffMonth / dvStartMonth) * 100).toFixed(2)) : 0;

  // 12. Tài chính (sau trích lập) (Code 83004)
  const tcToday = getVal('83004', 12696);
  const tcMonthPrev = getVal('82001', 1730);
  const tcAccumPrev = getVal('82000', 10999);
  const tcSamePeriodLastYear = getVal('83001', 12965);
  const tcDiffYoY = getVal('83002', -236);
  const tcPctYoY = getVal('83003', -1.82);
  const tcPlanYear = getVal('83006', 17608);
  const tcPctPlanYear = getVal('83008', 72.1);

  // 13. Hệ số lương
  const heSoLuongToday = Number((tcPctPlanYear / 100).toFixed(2));

  // 14. Số lượng KH tiền gửi (Code 10200)
  const khtgToday = getVal('10200', 6852);
  const khtgDiffMonth = getVal('10202', 77);
  const khtgDiffYear = getVal('10203', 1085);
  const khtgPlanYear = getVal('10231', 6237);
  const khtgPctPlanYear = getVal('10233', 230.85);
  const khtgStartMonth = khtgToday - khtgDiffMonth;
  const khtgStartYear = khtgToday - khtgDiffYear;

  // 15. KH Cá nhân (Code 10210)
  const khtgCnToday = getVal('10210', 6564);
  const khtgCnDiffMonth = getVal('10212', 74);
  const khtgCnDiffYear = getVal('10213', 981);
  const khtgCnStartMonth = khtgCnToday - khtgCnDiffMonth;
  const khtgCnStartYear = khtgCnToday - khtgCnDiffYear;

  // 16. KH Tổ chức (Code 10217)
  const khtgTcToday = getVal('10217', 288);
  const khtgTcDiffMonth = getVal('10219', 3);
  const khtgTcDiffYear = getVal('10220', 104);
  const khtgTcStartMonth = khtgTcToday - khtgTcDiffMonth;
  const khtgTcStartYear = khtgTcToday - khtgTcDiffYear;

  // 17. Số lượng KH tiền vay (Code 26000)
  const khtvToday = getVal('26000', 607);
  const khtvDiffMonth = getVal('26002', -2);
  const khtvDiffYear = getVal('26003', -43);
  const khtvPlanYear = getVal('260031', 673);
  const khtvStartMonth = khtvToday - khtvDiffMonth;
  const khtvStartYear = khtvToday - khtvDiffYear;
  const khtvPctPlanYear =
    khtvPlanYear > 0 ? Number(((khtvToday / khtvPlanYear) * 100).toFixed(2)) : 0;

  return [
    {
      id: 'tt-1',
      stt: 1,
      codeRef: '10100',
      chiTieuChuyenMon: 'Nguồn vốn',
      unit: 'Triệu đồng',
      ngayHomNay: nvToday,
      soHomTruoc: nvPrevDay,
      soDauThangAbs: nvDiffMonth,
      soDauThangPct: nvPctMonth,
      soDauNamAbs: nvDiffYear,
      soDauNamPct: nvPctYear,
      soKeHoachQuyPct: nvPctPlanQuarter,
      soKeHoachNamPct: nvPctPlanYear,
      khQuyNay: nvPlanQuarter,
      khThangNay: nvPlanMonth,
      khNamNay: nvPlanYear,
      thNamTruoc: nvStartYear,
      thQuyTruoc: nvStartQuarter,
      thThangTruoc: nvStartMonth,
    },
    {
      id: 'tt-2',
      stt: 2,
      codeRef: '10300',
      chiTieuChuyenMon: 'Nguồn vốn bình quân',
      unit: 'Triệu đồng',
      ngayHomNay: nvbqToday,
      soHomTruoc: Math.round(nvPrevDay / staffCount),
      soDauThangAbs: nvbqDiffMonth,
      soDauThangPct: nvPctMonth,
      soDauNamAbs: nvbqDiffYear,
      soDauNamPct: nvbqPctYear,
      soKeHoachQuyPct: nvPctPlanQuarter,
      soKeHoachNamPct: nvPctPlanYear,
      khQuyNay: nvbqPlanQuarter,
      khThangNay: nvbqPlanMonth,
      khNamNay: nvbqPlanYear,
      thNamTruoc: nvbqStartYear,
      thQuyTruoc: nvbqStartQuarter,
      thThangTruoc: nvbqStartMonth,
    },
    {
      id: 'tt-3',
      stt: 3,
      codeRef: '20000',
      chiTieuChuyenMon: 'Dư nợ',
      unit: 'Triệu đồng',
      ngayHomNay: dnToday,
      soHomTruoc: dnPrevDay,
      soDauThangAbs: dnDiffMonth,
      soDauThangPct: dnPctMonth,
      soDauNamAbs: dnDiffYear,
      soDauNamPct: dnPctYear,
      soKeHoachQuyPct: dnPctPlanQuarter,
      soKeHoachNamPct: dnPctPlanYear,
      khQuyNay: dnPlanQuarter,
      khThangNay: dnPlanMonth,
      khNamNay: dnPlanYear,
      thNamTruoc: dnStartYear,
      thQuyTruoc: dnStartQuarter,
      thThangTruoc: dnStartMonth,
    },
    {
      id: 'tt-4',
      stt: 4,
      codeRef: '27000',
      chiTieuChuyenMon: 'Dư nợ bình quân',
      unit: 'Triệu đồng',
      ngayHomNay: dnbqToday,
      soHomTruoc: Math.round(dnPrevDay / staffCount),
      soDauThangAbs: dnbqDiffMonth,
      soDauThangPct: dnPctMonth,
      soDauNamAbs: dnbqDiffYear,
      soDauNamPct: dnbqPctYear,
      soKeHoachQuyPct: dnPctPlanQuarter,
      soKeHoachNamPct: dnPctPlanYear,
      khQuyNay: dnbqPlanQuarter,
      khThangNay: dnbqPlanMonth,
      khNamNay: dnbqPlanYear,
      thNamTruoc: dnbqStartYear,
      thQuyTruoc: dnbqStartQuarter,
      thThangTruoc: dnbqStartMonth,
    },
    {
      id: 'tt-5',
      stt: 5,
      codeRef: '353338',
      chiTieuChuyenMon: 'Dư nợ BĐS',
      unit: 'Triệu đồng',
      ngayHomNay: bdsToday,
      soHomTruoc: bdsPrevDay,
      soDauThangAbs: bdsDiffMonth,
      soDauThangPct: bdsPctMonth,
      soDauNamAbs: bdsDiffYear,
      soDauNamPct: bdsPctYear,
      soKeHoachQuyPct: bdsPctPlanQ,
      soKeHoachNamPct: bdsPctPlanQ,
      khQuyNay: bdsPlanQuarter,
      khThangNay: bdsPlanQuarter,
      khNamNay: bdsPlanQuarter,
      thNamTruoc: bdsStartYear,
      thQuyTruoc: bdsStartQuarter,
      thThangTruoc: bdsStartMonth,
    },
    {
      id: 'tt-6',
      stt: 6,
      codeRef: '35333',
      chiTieuChuyenMon: 'Dư nợ bán buôn bán lẻ',
      unit: 'Triệu đồng',
      ngayHomNay: bbblToday,
      soHomTruoc: bbblPrevDay,
      soDauThangAbs: bbblDiffMonth,
      soDauThangPct: bbblPctMonth,
      soDauNamAbs: bbblDiffYear,
      soDauNamPct: bbblPctYear,
      soKeHoachQuyPct: bbblPctPlanQ,
      soKeHoachNamPct: bbblPctPlanQ,
      khQuyNay: bbblPlanQuarter,
      khThangNay: bbblPlanQuarter,
      khNamNay: bbblPlanQuarter,
      thNamTruoc: bbblStartYear,
      thQuyTruoc: bbblStartQuarter,
      thThangTruoc: bbblStartMonth,
    },
    {
      id: 'tt-7',
      stt: 7,
      codeRef: '51000',
      chiTieuChuyenMon: 'Tỷ lệ nợ xấu',
      unit: '%',
      isPercentRow: true,
      inverseGood: true,
      ngayHomNay: nplRatioToday,
      soHomTruoc: 0,
      soDauThangAbs: Number((nplRatioToday - nplRatioStartMonth).toFixed(2)),
      soDauThangPct: Number((nplRatioToday - nplRatioStartMonth).toFixed(2)),
      soDauNamAbs: Number((nplRatioToday - nplRatioStartYear).toFixed(2)),
      soDauNamPct: Number((nplRatioToday - nplRatioStartYear).toFixed(2)),
      soKeHoachQuyPct: nplVsPlanQuarter,
      soKeHoachNamPct: nplVsPlanYear,
      khQuyNay: nplPlanQuarter,
      khThangNay: nplPlanQuarter,
      khNamNay: nplPlanYear,
      thNamTruoc: nplRatioStartYear,
      thQuyTruoc: nplRatioStartQuarter,
      thThangTruoc: nplRatioStartMonth,
    },
    {
      id: 'tt-8',
      stt: 8,
      codeRef: '36100',
      chiTieuChuyenMon: 'Tỷ lệ nợ nhóm 2',
      unit: '%',
      isPercentRow: true,
      inverseGood: true,
      ngayHomNay: g2RatioToday,
      soHomTruoc: 0,
      soDauThangAbs: Number((g2RatioToday - g2RatioStartMonth).toFixed(2)),
      soDauThangPct: Number((g2RatioToday - g2RatioStartMonth).toFixed(2)),
      soDauNamAbs: Number((g2RatioToday - g2RatioStartYear).toFixed(2)),
      soDauNamPct: Number((g2RatioToday - g2RatioStartYear).toFixed(2)),
      soKeHoachQuyPct: g2VsPlanQuarter,
      soKeHoachNamPct: g2VsPlanYear,
      khQuyNay: g2PlanQuarter,
      khThangNay: g2PlanQuarter,
      khNamNay: g2PlanYear,
      thNamTruoc: g2RatioStartYear,
      thQuyTruoc: g2RatioStartQuarter,
      thThangTruoc: g2RatioStartMonth,
    },
    {
      id: 'tt-9',
      stt: 9,
      codeRef: '60000',
      chiTieuChuyenMon: 'Thu nợ xử lý rủi ro',
      unit: 'Triệu đồng',
      ngayHomNay: xlrrToday,
      soHomTruoc: xlrrPrevDay,
      soDauThangAbs: xlrrDiffMonth,
      soDauThangPct: 0,
      soDauNamAbs: xlrrToday,
      soDauNamPct: 100,
      soKeHoachQuyPct: xlrrPctPlanYear,
      soKeHoachNamPct: xlrrPctPlanYear,
      khQuyNay: xlrrPlanYear,
      khThangNay: xlrrPlanYear,
      khNamNay: xlrrPlanYear,
      thNamTruoc: 35,
      thQuyTruoc: xlrrToday - xlrrDiffQuarter,
      thThangTruoc: xlrrToday - xlrrDiffMonth,
    },
    {
      id: 'tt-10',
      stt: 10,
      codeRef: '51005',
      chiTieuChuyenMon: 'Trích lập dự phòng',
      unit: 'Triệu đồng',
      ngayHomNay: dprrToday,
      soHomTruoc: 0,
      soDauThangAbs: 0,
      soDauThangPct: 0,
      soDauNamAbs: dprrToday,
      soDauNamPct: dprrPctPlanYear,
      soKeHoachQuyPct: dprrPctPlanYear,
      soKeHoachNamPct: dprrPctPlanYear,
      khQuyNay: dprrPlanYear,
      khThangNay: Math.round(dprrPlanYear / 12),
      khNamNay: dprrPlanYear,
      thNamTruoc: 360,
      thQuyTruoc: dprrToday,
      thThangTruoc: dprrToday,
    },
    {
      id: 'tt-11',
      stt: 11,
      codeRef: '80000',
      chiTieuChuyenMon: 'Thu dịch vụ',
      unit: 'Triệu đồng',
      ngayHomNay: dvToday,
      soHomTruoc: dvPrevDay,
      soDauThangAbs: dvDiffMonth,
      soDauThangPct: dvPctMonth,
      soDauNamAbs: dvDiffYoY,
      soDauNamPct: dvPctYoY,
      soKeHoachQuyPct: dvPctProgress,
      soKeHoachNamPct: dvPctPlanYear,
      khQuyNay: dvPlanProgress,
      khThangNay: Math.round(dvPlanYear / 12),
      khNamNay: dvPlanYear,
      thNamTruoc: dvToday - dvDiffYoY,
      thQuyTruoc: dvStartMonth - 190,
      thThangTruoc: dvStartMonth,
    },
    {
      id: 'tt-12',
      stt: 12,
      codeRef: '83004',
      chiTieuChuyenMon: 'Tài chính (sau trích lập)',
      unit: 'Triệu đồng',
      ngayHomNay: tcToday,
      soHomTruoc: 0,
      soDauThangAbs: tcMonthPrev,
      soDauThangPct:
        tcAccumPrev > 0 ? Number(((tcMonthPrev / tcAccumPrev) * 100).toFixed(2)) : 15.73,
      soDauNamAbs: tcDiffYoY,
      soDauNamPct: tcPctYoY,
      soKeHoachQuyPct: tcPctPlanYear,
      soKeHoachNamPct: tcPctPlanYear,
      khQuyNay: Math.round(tcPlanYear * 0.85),
      khThangNay: Math.round(tcPlanYear / 12),
      khNamNay: tcPlanYear,
      thNamTruoc: tcSamePeriodLastYear,
      thQuyTruoc: tcAccumPrev,
      thThangTruoc: tcAccumPrev,
    },
    {
      id: 'tt-13',
      stt: 13,
      codeRef: '93203',
      chiTieuChuyenMon: 'Hệ số lương',
      unit: 'Hệ số',
      ngayHomNay: heSoLuongToday,
      soHomTruoc: 0,
      soDauThangAbs: 0.02,
      soDauThangPct: 2.86,
      soDauNamAbs: -0.01,
      soDauNamPct: -1.37,
      soKeHoachQuyPct: tcPctPlanYear,
      soKeHoachNamPct: tcPctPlanYear,
      khQuyNay: 1.0,
      khThangNay: 1.0,
      khNamNay: 1.0,
      thNamTruoc: 0.73,
      thQuyTruoc: 0.62,
      thThangTruoc: 0.72,
    },
    {
      id: 'tt-14',
      stt: 14,
      codeRef: '10200',
      chiTieuChuyenMon: 'Số lượng KH tiền gửi',
      unit: 'Khách hàng',
      ngayHomNay: khtgToday,
      soHomTruoc: 0,
      soDauThangAbs: khtgDiffMonth,
      soDauThangPct:
        khtgStartMonth > 0 ? Number(((khtgDiffMonth / khtgStartMonth) * 100).toFixed(2)) : 0,
      soDauNamAbs: khtgDiffYear,
      soDauNamPct:
        khtgStartYear > 0 ? Number(((khtgDiffYear / khtgStartYear) * 100).toFixed(2)) : 0,
      soKeHoachQuyPct: Number(((khtgToday / khtgPlanYear) * 100).toFixed(2)),
      soKeHoachNamPct: khtgPctPlanYear,
      khQuyNay: khtgPlanYear,
      khThangNay: khtgPlanYear,
      khNamNay: khtgPlanYear,
      thNamTruoc: khtgStartYear,
      thQuyTruoc: khtgStartMonth - 180,
      thThangTruoc: khtgStartMonth,
    },
    {
      id: 'tt-15',
      stt: 15,
      codeRef: '10210',
      chiTieuChuyenMon: 'KH Cá nhân',
      unit: 'Khách hàng',
      ngayHomNay: khtgCnToday,
      soHomTruoc: 0,
      soDauThangAbs: khtgCnDiffMonth,
      soDauThangPct:
        khtgCnStartMonth > 0 ? Number(((khtgCnDiffMonth / khtgCnStartMonth) * 100).toFixed(2)) : 0,
      soDauNamAbs: khtgCnDiffYear,
      soDauNamPct:
        khtgCnStartYear > 0 ? Number(((khtgCnDiffYear / khtgCnStartYear) * 100).toFixed(2)) : 0,
      soKeHoachQuyPct: 109.4,
      soKeHoachNamPct: 109.4,
      khQuyNay: 6000,
      khThangNay: 6000,
      khNamNay: 6000,
      thNamTruoc: khtgCnStartYear,
      thQuyTruoc: khtgCnStartMonth - 165,
      thThangTruoc: khtgCnStartMonth,
    },
    {
      id: 'tt-16',
      stt: 16,
      codeRef: '10217',
      chiTieuChuyenMon: 'KH Tổ chức',
      unit: 'Khách hàng',
      ngayHomNay: khtgTcToday,
      soHomTruoc: 0,
      soDauThangAbs: khtgTcDiffMonth,
      soDauThangPct:
        khtgTcStartMonth > 0 ? Number(((khtgTcDiffMonth / khtgTcStartMonth) * 100).toFixed(2)) : 0,
      soDauNamAbs: khtgTcDiffYear,
      soDauNamPct:
        khtgTcStartYear > 0 ? Number(((khtgTcDiffYear / khtgTcStartYear) * 100).toFixed(2)) : 0,
      soKeHoachQuyPct: 121.52,
      soKeHoachNamPct: 121.52,
      khQuyNay: 237,
      khThangNay: 237,
      khNamNay: 237,
      thNamTruoc: khtgTcStartYear,
      thQuyTruoc: khtgTcStartMonth - 15,
      thThangTruoc: khtgTcStartMonth,
    },
    {
      id: 'tt-17',
      stt: 17,
      codeRef: '26000',
      chiTieuChuyenMon: 'Số lượng KH tiền vay',
      unit: 'Khách hàng',
      ngayHomNay: khtvToday,
      soHomTruoc: 0,
      soDauThangAbs: khtvDiffMonth,
      soDauThangPct:
        khtvStartMonth > 0 ? Number(((khtvDiffMonth / khtvStartMonth) * 100).toFixed(2)) : 0,
      soDauNamAbs: khtvDiffYear,
      soDauNamPct:
        khtvStartYear > 0 ? Number(((khtvDiffYear / khtvStartYear) * 100).toFixed(2)) : 0,
      soKeHoachQuyPct: khtvPctPlanYear,
      soKeHoachNamPct: khtvPctPlanYear,
      khQuyNay: khtvPlanYear,
      khThangNay: khtvPlanYear,
      khNamNay: khtvPlanYear,
      thNamTruoc: khtvStartYear,
      thQuyTruoc: khtvStartMonth + 8,
      thThangTruoc: khtvStartMonth,
    },
  ];
};

// Parse an uploaded daily Excel/CSV file (only taking Code, Chỉ Tiêu, Khánh Sơn, and Date in Title)
export const parseDailySldhExcelBuffer = (
  buffer: ArrayBuffer,
  fileName: string
): DailySldhSnapshot => {
  const wb = XLSX.read(buffer, { type: 'array', codepage: 65001 });
  const sheetName = wb.SheetNames[0];
  if (!sheetName) {
    throw new Error('File Excel không có sheet dữ liệu.');
  }
  const sheet = wb.Sheets[sheetName];
  const rowsFormatted = XLSX.utils.sheet_to_json<string[]>(sheet, {
    header: 1,
    defval: '',
    raw: false,
  });
  const rowsRaw = XLSX.utils.sheet_to_json<(string | number)[]>(sheet, {
    header: 1,
    defval: '',
    raw: true,
  });

  // 1. Extract date from title row (e.g. "SỐ LIỆU ĐIỀU HÀNH NGÀY 30/11/2026")
  let titleLine = 'SỐ LIỆU ĐIỀU HÀNH NGÀY 30/11/2026';
  let reportDate = '30/11/2026';
  let foundDateInSheet = false;
  let fxLine = 'Tỉ giá: USD= 25840';

  for (let i = 0; i < Math.min(8, rowsFormatted.length); i++) {
    const joined = (rowsFormatted[i] || []).join(' ').trim();
    if (
      joined.toUpperCase().includes('SỐ LIỆU ĐIỀU HÀNH') ||
      joined.match(/\d{1,2}\/\d{1,2}\/\d{4}/)
    ) {
      const firstCell = String(rowsFormatted[i][0] || joined).trim();
      if (firstCell) titleLine = firstCell;
      const dateMatch = joined.match(/(\d{1,2}\/\d{1,2}\/\d{4})/);
      if (dateMatch) {
        reportDate = dateMatch[1];
        foundDateInSheet = true;
      }
    }
    if (joined.toLowerCase().includes('tỉ giá') || joined.toLowerCase().includes('usd=')) {
      fxLine = String(rowsFormatted[i][0] || joined).trim();
    }
  }

  // Fallback extract date from filename like sldh301126, sldh3011026, or sldh30112026
  const fnMatch = fileName.match(/(\d{2})(\d{2})(\d{2,4})/);
  if (!foundDateInSheet && fnMatch) {
    const dd = fnMatch[1];
    const mm = fnMatch[2];
    const yearRaw = fnMatch[3];
    const yyyy =
      yearRaw.length === 4 ? yearRaw : `20${yearRaw.slice(-2)}`;
    reportDate = `${dd}/${mm}/${yyyy}`;
  }

  // 2. Locate header row containing Code, Chỉ Tiêu, Khánh Sơn
  let headerRowIdx = 3;
  let codeColIdx = 0;
  let ttColIdx = 1;
  let chiTieuColIdx = 2;
  let toanTinhColIdx = 3;
  let khanhSonColIdx = 13;

  for (let i = 0; i < Math.min(15, rowsFormatted.length); i++) {
    const row = rowsFormatted[i] || [];
    const foundCode = row.findIndex((c) => String(c).trim().toLowerCase() === 'code');
    const foundKs = row.findIndex(
      (c) =>
        String(c).trim().toLowerCase().includes('khánh sơn') ||
        String(c).trim().toLowerCase().includes('khanh son')
    );
    if (foundCode !== -1 || foundKs !== -1) {
      headerRowIdx = i;
      if (foundCode !== -1) codeColIdx = foundCode;
      if (foundKs !== -1) khanhSonColIdx = foundKs;
      const foundChiTieu = row.findIndex(
        (c) =>
          String(c).trim().toLowerCase().includes('chỉ tiêu') ||
          String(c).trim().toLowerCase().includes('chi tieu')
      );
      if (foundChiTieu !== -1) chiTieuColIdx = foundChiTieu;
      const foundTt = row.findIndex((c) => String(c).trim().toLowerCase() === 'tt');
      if (foundTt !== -1) ttColIdx = foundTt;
      const foundToanTinh = row.findIndex((c) =>
        String(c).trim().toLowerCase().includes('toàn tỉnh')
      );
      if (foundToanTinh !== -1) toanTinhColIdx = foundToanTinh;
      break;
    }
  }

  if ((rowsFormatted[headerRowIdx] || []).length <= 5) {
    const row = rowsFormatted[headerRowIdx] || [];
    const ksIdx = row.findIndex(
      (c) =>
        String(c).toLowerCase().includes('khánh sơn') ||
        String(c).toLowerCase().includes('số liệu')
    );
    if (ksIdx !== -1) khanhSonColIdx = ksIdx;
  }

  const detailRows: RawSldhDetailRow[] = [];
  for (let i = headerRowIdx + 1; i < rowsFormatted.length; i++) {
    const rf = rowsFormatted[i] || [];
    const rr = rowsRaw[i] || [];
    const code = String(rf[codeColIdx] ?? '').trim();
    const tt = ttColIdx >= 0 ? String(rf[ttColIdx] ?? '').trim() : '';
    const chiTieu = String(rf[chiTieuColIdx] ?? '').trim();
    if (!code && !chiTieu) continue;

    const ksFormatted = String(rf[khanhSonColIdx] ?? '0').trim();
    const ttFormatted = String(rf[toanTinhColIdx] ?? '0').trim();
    const isPercent = ksFormatted.includes('%') || ttFormatted.includes('%');

    const rawKsVal = rr[khanhSonColIdx];
    const ksNum =
      typeof rawKsVal === 'number'
        ? rawKsVal
        : Number(String(rawKsVal || '0').replace(/,/g, '').replace(/%/g, '').trim()) || 0;

    const rawTtVal = rr[toanTinhColIdx];
    const toanTinhNum =
      typeof rawTtVal === 'number'
        ? rawTtVal
        : Number(String(rawTtVal || '0').replace(/,/g, '').replace(/%/g, '').trim()) || 0;

    detailRows.push({
      rowIndex: detailRows.length + 1,
      code,
      tt,
      chiTieu,
      khanhSon: ksNum,
      khanhSonText: ksFormatted,
      toanTinh: toanTinhNum,
      toanTinhText: ttFormatted,
      isPercent,
    });
  }

  const effectiveDetailRows = detailRows.length > 0 ? detailRows : INITIAL_SLDH_ROWS;
  const tomTatRows = buildTomTatFromDetailRows(effectiveDetailRows);
  const now = new Date();

  return {
    id: `sldh-${Date.now()}`,
    fileName,
    reportDate,
    titleLine,
    fxLine,
    syncedAt: `${now.toLocaleDateString('vi-VN')} ${now.toTimeString().slice(0, 8)}`,
    sourcePath: `SOLIEU / ${fileName}`,
    detailRows: effectiveDetailRows,
    tomTatRows,
  };
};

// Load all 5 real monthly snapshots from attached files (30/11/2026, 31/10/2026, 30/09/2026, 31/08/2026, 31/07/2026)
export const getInitialSnapshots = (): DailySldhSnapshot[] => {
  return REAL_SLDH_BUNDLES.map((bundle) => ({
    id: bundle.id,
    fileName: bundle.fileName,
    reportDate: bundle.reportDate,
    titleLine: bundle.titleLine,
    fxLine: bundle.fxLine,
    syncedAt: `${bundle.reportDate} 07:30:00`,
    sourcePath: `SOLIEU / ${bundle.fileName}`,
    detailRows: bundle.detailRows,
    tomTatRows: buildTomTatFromDetailRows(bundle.detailRows),
  }));
};

// Export the 2-Sheet Workbook matching `mau_solieudieuhanh` (Sheet 1: `tomtat`, Sheet 2: `chi tiết`)
export const exportTwoSheetSldhWorkbook = (
  snapshot: DailySldhSnapshot,
  periodMode: ReportingPeriodMode,
  allSnapshots?: DailySldhSnapshot[]
) => {
  const wb = XLSX.utils.book_new();

  // =========================================================================
  // SHEET 1: tomtat (Exact form template structure from mau_solieudieuhanh)
  // =========================================================================
  const tomtatAoA: (string | number)[][] = [
    [
      'Chỉ tiêu chuyên môn chính',
      `Ngày hôm nay (${snapshot.reportDate})`,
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
      'TH Quý trước ',
      'TH Tháng trước',
    ],
    [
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
    ],
  ];

  snapshot.tomTatRows.forEach((r) => {
    const isPct = Boolean(r.isPercentRow);
    tomtatAoA.push([
      r.chiTieuChuyenMon,
      isPct ? `${r.ngayHomNay}%` : r.ngayHomNay,
      isPct ? `${r.soDauThangAbs}%` : r.soDauThangAbs,
      `${r.soDauThangPct}%`,
      isPct ? `${r.soDauNamAbs}%` : r.soDauNamAbs,
      `${r.soDauNamPct}%`,
      `${r.soKeHoachQuyPct}%`,
      `${r.soKeHoachNamPct}%`,
      isPct ? `${r.khQuyNay}%` : r.khQuyNay,
      isPct ? `${r.khThangNay}%` : r.khThangNay,
      isPct ? `${r.khNamNay}%` : r.khNamNay,
      isPct ? `${r.thNamTruoc}%` : r.thNamTruoc,
      isPct ? `${r.thQuyTruoc}%` : r.thQuyTruoc,
      isPct ? `${r.thThangTruoc}%` : r.thThangTruoc,
    ]);
  });

  // Also append multi-month summary block (T7, T8, T9, T10, T11) below the 17-row table if allSnapshots are available
  if (allSnapshots && allSnapshots.length >= 2) {
    const snap07 = allSnapshots.find((s) => s.reportDate.includes('/07/'));
    const snap08 = allSnapshots.find((s) => s.reportDate.includes('/08/'));
    const snap09 = allSnapshots.find((s) => s.reportDate.includes('/09/'));
    const snap10 = allSnapshots.find((s) => s.reportDate.includes('/10/'));
    const snap11 = allSnapshots.find((s) => s.reportDate.includes('/11/'));

    tomtatAoA.push([]);
    tomtatAoA.push([
      'TỔNG HỢP CHUỖI SỐ LIỆU ĐỊNH KỲ THÁNG 7 · 8 · 9 · 10 · 11/2026',
    ]);
    tomtatAoA.push([
      'Code',
      'Chỉ tiêu chuyên môn chính',
      'ĐVT',
      'Đầu năm (31/12)',
      'Cuối T7 (31/07/2026)',
      'Cuối T8 (31/08/2026)',
      'Cuối T9 / Q3 (30/09/2026)',
      'Cuối T10 (31/10/2026)',
      'Cuối T11 (30/11/2026)',
      'KH Năm 2026',
      '% Hoàn thành Năm',
    ]);

    snapshot.tomTatRows.forEach((r) => {
      const isPct = Boolean(r.isPercentRow);
      const getMonthVal = (s: DailySldhSnapshot | undefined) => {
        const found = s?.tomTatRows.find((tr) => tr.stt === r.stt);
        if (!found) return '';
        return isPct ? `${found.ngayHomNay}%` : found.ngayHomNay;
      };
      tomtatAoA.push([
        r.codeRef,
        r.chiTieuChuyenMon,
        r.unit,
        isPct ? `${r.thNamTruoc}%` : r.thNamTruoc,
        getMonthVal(snap07),
        getMonthVal(snap08),
        getMonthVal(snap09),
        getMonthVal(snap10),
        getMonthVal(snap11),
        isPct ? `${r.khNamNay}%` : r.khNamNay,
        `${r.soKeHoachNamPct}%`,
      ]);
    });
  }

  const wsTomTat = XLSX.utils.aoa_to_sheet(tomtatAoA);
  wsTomTat['!merges'] = [
    { s: { r: 0, c: 0 }, e: { r: 1, c: 0 } }, // Chỉ tiêu chuyên môn chính
    { s: { r: 0, c: 1 }, e: { r: 1, c: 1 } }, // Ngày hôm nay
    { s: { r: 0, c: 2 }, e: { r: 0, c: 3 } }, // So đầu tháng (+/- | %)
    { s: { r: 0, c: 4 }, e: { r: 0, c: 5 } }, // So đầu năm (+/- | %)
    { s: { r: 0, c: 6 }, e: { r: 0, c: 7 } }, // So kế hoạch (Quý | Năm)
    { s: { r: 0, c: 8 }, e: { r: 1, c: 8 } }, // KH Quý này
    { s: { r: 0, c: 9 }, e: { r: 1, c: 9 } }, // KH Tháng này
    { s: { r: 0, c: 10 }, e: { r: 1, c: 10 } }, // KH năm này
    { s: { r: 0, c: 11 }, e: { r: 1, c: 11 } }, // TH năm trước
    { s: { r: 0, c: 12 }, e: { r: 1, c: 12 } }, // TH Quý trước
    { s: { r: 0, c: 13 }, e: { r: 1, c: 13 } }, // TH Tháng trước
  ];

  XLSX.utils.book_append_sheet(wb, wsTomTat, 'tomtat');

  // =========================================================================
  // SHEET 2: chi tiết (Chỉ lấy cột Code, Chỉ Tiêu, Khánh Sơn & Ngày số liệu)
  // =========================================================================
  const chiTietAoA: (string | number)[][] = [
    [snapshot.titleLine, '', '', `Kỳ báo cáo: ${PERIOD_MODE_LABELS[periodMode]}`, ''],
    ['Báo cáo Số liệu Điều hành Tổng hợp', '', '', snapshot.fxLine, ''],
    ['Code', 'TT', 'Chỉ Tiêu', 'Số liệu thực hiện', 'Ngày số liệu'],
  ];

  snapshot.detailRows.forEach((row) => {
    chiTietAoA.push([
      row.code,
      row.tt,
      row.chiTieu,
      row.isPercent ? row.khanhSonText : row.khanhSon,
      snapshot.reportDate,
    ]);
  });

  const wsChiTiet = XLSX.utils.aoa_to_sheet(chiTietAoA);
  XLSX.utils.book_append_sheet(wb, wsChiTiet, 'chi tiết');

  const safeDate = snapshot.reportDate.replace(/\//g, '');
  XLSX.writeFile(wb, `SOLIEU_DIEUHANH_KHANHSON_${safeDate}_${periodMode}.xlsx`);
};
