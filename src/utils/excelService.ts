import * as XLSX from 'xlsx';
import {
  BRANCH_UNITS_4711,
  CATEGORY_LABELS,
  MetricCategory,
  MetricRow,
  StrategicDirective,
} from '../data/agribankData';

export const formatNumberVN = (val: number, decimals = 1): string => {
  if (Number.isNaN(val) || val === null || val === undefined) return '0';
  return val.toLocaleString('vi-VN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
};

export const computeCompletionRate = (row: MetricRow): number => {
  if (!row.yearPlan || row.yearPlan === 0) return 100;
  if (row.inverseGood) {
    // For NPL or CIR where lower is better: if current <= plan, >= 100%
    const ratio = (row.yearPlan / Math.max(row.currentValue, 0.01)) * 100;
    return Number(Math.min(125, Math.max(0, ratio)).toFixed(1));
  }
  return Number(((row.currentValue / row.yearPlan) * 100).toFixed(1));
};

const inferCategory = (code: string, name: string, rawCategory?: string): MetricCategory => {
  const combined = `${code} ${name} ${rawCategory || ''}`.toUpperCase();
  if (combined.includes('NV') || combined.includes('NGUỒN VỐN') || combined.includes('TIỀN GỬI') || combined.includes('CASA')) {
    return 'NGUON_VON';
  }
  if (combined.includes('CL') || combined.includes('NỢ XẤU') || combined.includes('NHÓM 2') || combined.includes('XLRR') || combined.includes('NPL')) {
    return 'CHAT_LUONG_NO';
  }
  if (combined.includes('DV') || combined.includes('DỊCH VỤ') || combined.includes('ABIC') || combined.includes('PLUS') || combined.includes('NGOẠI TỆ')) {
    return 'DICH_VU';
  }
  if (combined.includes('TC') || combined.includes('TÀI CHÍNH') || combined.includes('CLTC') || combined.includes('LỢI NHUẬN') || combined.includes('NIM') || combined.includes('CIR')) {
    return 'TAI_CHINH';
  }
  return 'TIN_DUNG';
};

const parseNum = (v: unknown, fallback = 0): number => {
  if (typeof v === 'number' && !Number.isNaN(v)) return v;
  if (typeof v === 'string') {
    const cleaned = v
      .trim()
      .replace(/\s/g, '')
      .replace(/%/g, '')
      .replace(/,/g, '.');
    const num = Number(cleaned);
    if (!Number.isNaN(num)) return num;
  }
  return fallback;
};

export const parseExcelBufferToMetrics = (
  buffer: ArrayBuffer,
  fallbackMetrics: MetricRow[]
): { metrics: MetricRow[]; sheetNames: string[]; parsedCount: number } => {
  const workbook = XLSX.read(buffer, { type: 'array' });
  const sheetNames = workbook.SheetNames;
  if (sheetNames.length === 0) {
    throw new Error('File Excel không có dữ liệu Sheet nào.');
  }

  const firstSheet = workbook.Sheets[sheetNames[0]];
  const jsonRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet, {
    defval: '',
  });

  const parsedMetrics: MetricRow[] = [];

  jsonRows.forEach((rowObj, idx) => {
    const keys = Object.keys(rowObj);
    const getByKeyword = (keywords: string[]): unknown => {
      const matchedKey = keys.find((k) =>
        keywords.some((kw) => k.toLowerCase().includes(kw.toLowerCase()))
      );
      return matchedKey ? rowObj[matchedKey] : undefined;
    };

    const rawCode = String(
      getByKeyword(['mã', 'code', 'stt', 'ký hiệu']) ?? `CT.${String(idx + 1).padStart(2, '0')}`
    ).trim();

    const rawName = String(
      getByKeyword(['chỉ tiêu', 'tên', 'nội dung', 'khoản mục', 'name']) ?? ''
    ).trim();

    // Skip empty or header description rows
    if (!rawName || rawName.toLowerCase() === 'tên chỉ tiêu') return;

    const rawUnit = String(getByKeyword(['đvt', 'đơn vị', 'unit']) ?? 'Tỷ đồng').trim();
    const unit: MetricRow['unit'] =
      rawUnit === '%' || rawName.toLowerCase().includes('tỷ lệ') || rawName.toLowerCase().includes('tỷ trọng')
        ? '%'
        : rawUnit.toLowerCase().includes('khách')
          ? 'Khách hàng'
          : rawUnit.toLowerCase().includes('triệu')
            ? 'Triệu đồng'
            : 'Tỷ đồng';

    const category = inferCategory(
      rawCode,
      rawName,
      String(getByKeyword(['nhóm', '분류', 'category', 'trụ cột']) ?? '')
    );

    const currentValue = parseNum(
      getByKeyword(['thực hiện', 'ngày báo cáo', 'hiện tại', 'số dư', 'current', 'hôm nay']),
      0
    );
    const startOfYear = parseNum(
      getByKeyword(['đầu năm', '31/12', 'start']),
      Number((currentValue * 0.91).toFixed(2))
    );
    const prevMonth = parseNum(
      getByKeyword(['tháng trước', 'kỳ trước', 'prev month']),
      Number((currentValue * 0.985).toFixed(2))
    );
    const prevDay = parseNum(
      getByKeyword(['hôm qua', 't-1', 'ngày trước', 'prev day']),
      Number((currentValue * 0.998).toFixed(2))
    );
    const yearPlan = parseNum(
      getByKeyword(['kế hoạch năm', 'kh năm', 'chỉ tiêu năm', 'plan']),
      Number((currentValue * 1.02).toFixed(2))
    );
    const quarterPlan = parseNum(
      getByKeyword(['kh quý', 'kế hoạch quý']),
      yearPlan
    );

    const hoiSo = parseNum(getByKeyword(['hội sở']), Number((currentValue * 0.41).toFixed(2)));
    const pgdTrungTam = parseNum(getByKeyword(['trung tâm']), Number((currentValue * 0.2).toFixed(2)));
    const pgdSo1 = parseNum(getByKeyword(['số 1', 'pgd 1']), Number((currentValue * 0.16).toFixed(2)));
    const pgdSo2 = parseNum(getByKeyword(['số 2', 'pgd 2']), Number((currentValue * 0.12).toFixed(2)));
    const pgdSo3 = parseNum(
      getByKeyword(['số 3', 'pgd 3']),
      Number(Math.max(0, currentValue - hoiSo - pgdTrungTam - pgdSo1 - pgdSo2).toFixed(2))
    );

    const inverseGood =
      rawName.toLowerCase().includes('nợ xấu') ||
      rawName.toLowerCase().includes('nhóm 2') ||
      rawName.toLowerCase().includes('cir');

    parsedMetrics.push({
      id: `excel-${idx}-${Date.now()}`,
      code: rawCode || `CT.${idx + 1}`,
      name: rawName,
      category,
      unit,
      isParent: !rawCode.includes('.1') && !rawCode.includes('.2') && !rawCode.includes('.3'),
      inverseGood,
      startOfYear,
      prevMonth,
      prevDay,
      currentValue,
      yearPlan,
      quarterPlan,
      unitBreakdown: {
        hoiSo,
        pgdTrungTam,
        pgdSo1,
        pgdSo2,
        pgdSo3,
      },
      note: String(getByKeyword(['ghi chú', 'diễn giải', 'note']) ?? 'Đồng bộ từ file Excel SOLIEU'),
    });
  });

  if (parsedMetrics.length === 0) {
    return {
      metrics: fallbackMetrics,
      sheetNames,
      parsedCount: 0,
    };
  }

  return {
    metrics: parsedMetrics,
    sheetNames,
    parsedCount: parsedMetrics.length,
  };
};

export const exportExecutiveReportToExcel = (
  metrics: MetricRow[],
  directives: StrategicDirective[],
  reportDate: string,
  isTemplate = false
) => {
  const wb = XLSX.utils.book_new();

  // Sheet 1: Số liệu điều hành tổng hợp & chi tiết (SOLIEU_CHITIET)
  const detailRows = metrics.map((m) => {
    const diffDay = Number((m.currentValue - m.prevDay).toFixed(2));
    const diffMonth = Number((m.currentValue - m.prevMonth).toFixed(2));
    const diffYear = Number((m.currentValue - m.startOfYear).toFixed(2));
    const completion = computeCompletionRate(m);

    return {
      'Mã chỉ tiêu': m.code,
      'Nhóm nghiệp vụ': CATEGORY_LABELS[m.category],
      'Tên chỉ tiêu điều hành': m.name,
      'Đơn vị tính': m.unit,
      'Đầu năm (31/12)': m.startOfYear,
      'Tháng trước': m.prevMonth,
      'Ngày hôm qua (T-1)': m.prevDay,
      'Thực hiện Ngày báo cáo': m.currentValue,
      '+/- Ngày T-1': diffDay,
      '+/- Tháng trước': diffMonth,
      '+/- Đầu năm': diffYear,
      'Kế hoạch Năm 2026': m.yearPlan,
      '% Hoàn thành KH': completion,
      'Hội sở CN 4711': m.unitBreakdown.hoiSo,
      'PGD Trung Tâm': m.unitBreakdown.pgdTrungTam,
      'PGD Số 1': m.unitBreakdown.pgdSo1,
      'PGD Số 2': m.unitBreakdown.pgdSo2,
      'PGD Số 3': m.unitBreakdown.pgdSo3,
      'Ghi chú điều hành': m.note || '',
    };
  });

  const wsDetail = XLSX.utils.json_to_sheet(detailRows);
  XLSX.utils.book_append_sheet(wb, wsDetail, 'SOLIEU_DIEUHANH_4711');

  // Sheet 2: Phân giao đơn vị / PGD
  const unitRows = BRANCH_UNITS_4711.map((u) => ({
    'Mã đơn vị': u.code,
    'Tên đơn vị trực thuộc': u.name,
    'Cán bộ quản lý': u.manager,
    'Nhân sự (Người)': u.staffCount,
    'Nguồn vốn TH (Tỷ đ)': u.mobilizationCurrent,
    'Nguồn vốn KH (Tỷ đ)': u.mobilizationPlan,
    '% HT Nguồn vốn': Number(((u.mobilizationCurrent / u.mobilizationPlan) * 100).toFixed(1)),
    'Dư nợ TH (Tỷ đ)': u.creditCurrent,
    'Dư nợ KH (Tỷ đ)': u.creditPlan,
    '% HT Dư nợ': Number(((u.creditCurrent / u.creditPlan) * 100).toFixed(1)),
    'Tỷ lệ nợ xấu (%)': u.nplRatio,
    'Thu dịch vụ TH (Tỷ đ)': u.serviceRevenueCurrent,
    'Thu dịch vụ KH (Tỷ đ)': u.serviceRevenuePlan,
    'CLTC Tài chính TH (Tỷ đ)': u.profitCurrent,
    'CLTC Tài chính KH (Tỷ đ)': u.profitPlan,
  }));
  const wsUnits = XLSX.utils.json_to_sheet(unitRows);
  XLSX.utils.book_append_sheet(wb, wsUnits, 'PHAN_GIAO_DON_VI');

  // Sheet 3: Định hướng & Giải pháp điều hành
  const directiveRows = directives.map((d) => ({
    'Mã chỉ đạo': d.code,
    'Trụ cột': CATEGORY_LABELS[d.pillar],
    'Định hướng trọng tâm': d.title,
    'Phân tích thực trạng': d.currentDiagnosis,
    'Mục tiêu định lượng': d.quantitativeTarget,
    'Giải pháp điều hành': d.actionPlan,
    'Đơn vị chủ trì': d.assignedUnit,
    'Thời hạn hoàn thành': d.deadline,
    'Mức độ ưu tiên': d.priority,
    'Trạng thái': d.status,
  }));
  const wsDirectives = XLSX.utils.json_to_sheet(directiveRows);
  XLSX.utils.book_append_sheet(wb, wsDirectives, 'KE_HOACH_DINH_HUONG');

  const safeDate = reportDate.replace(/\//g, '');
  const fileName = isTemplate
    ? 'SOLIEU_DIEUHANH_4711_TEMPLATE_CHUAN.xlsx'
    : `BAOCAO_DIEUHANH_AGRIBANK_4711_${safeDate}.xlsx`;

  XLSX.writeFile(wb, fileName);
};
