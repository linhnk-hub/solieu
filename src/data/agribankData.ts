export type MetricCategory =
  | 'NGUON_VON'
  | 'TIN_DUNG'
  | 'CHAT_LUONG_NO'
  | 'DICH_VU'
  | 'TAI_CHINH';

export interface MetricRow {
  id: string;
  code: string;
  name: string;
  category: MetricCategory;
  unit: 'Tỷ đồng' | 'Triệu đồng' | '%' | 'Khách hàng';
  isParent?: boolean;
  parentCode?: string;
  inverseGood?: boolean; // true for NPL, CIR where lower is better
  startOfYear: number; // Đầu năm (31/12/2025)
  prevMonth: number; // Tháng trước
  prevDay: number; // Ngày hôm qua (T-1)
  currentValue: number; // Ngày báo cáo (T)
  yearPlan: number; // Kế hoạch năm 2026
  quarterPlan: number; // Kế hoạch Quý IV/2026
  unitBreakdown: {
    hoiSo: number;
    pgdTrungTam: number;
    pgdSo1: number;
    pgdSo2: number;
    pgdSo3: number;
  };
  note?: string;
}

export interface BranchUnitSummary {
  id: string;
  code: string;
  name: string;
  manager: string;
  staffCount: number;
  mobilizationCurrent: number;
  mobilizationPlan: number;
  creditCurrent: number;
  creditPlan: number;
  nplRatio: number;
  serviceRevenueCurrent: number;
  serviceRevenuePlan: number;
  profitCurrent: number;
  profitPlan: number;
}

export interface MonthlyTrendPoint {
  month: string;
  nguonVon: number;
  duNo: number;
  casa: number;
  tyLeNoXau: number;
  thuDichVu: number; // Triệu đồng
}

export interface StrategicDirective {
  id: string;
  code: string;
  pillar: MetricCategory;
  title: string;
  currentDiagnosis: string;
  quantitativeTarget: string;
  actionPlan: string;
  assignedUnit: string;
  deadline: string;
  priority: 'Trọng tâm cấp bách' | 'Ưu tiên cao' | 'Theo dõi định kỳ';
  status: 'Đang triển khai' | 'Đạt tiến độ' | 'Cần đôn đốc';
}

export interface SolieuFileRecord {
  id: string;
  fileName: string;
  reportDate: string; // DD/MM/YYYY
  syncedAt: string;
  sourcePath: string;
  rowCount: number;
  checksum: string;
  metrics: MetricRow[];
}

export const CATEGORY_LABELS: Record<MetricCategory, string> = {
  NGUON_VON: 'I. Nguồn vốn huy động',
  TIN_DUNG: 'II. Dư nợ tín dụng',
  CHAT_LUONG_NO: 'III. Chất lượng tín dụng & XLRR',
  DICH_VU: 'IV. Thu dịch vụ & Ngân hàng số',
  TAI_CHINH: 'V. Tài chính & Chênh lệch thu chi',
};

export const INITIAL_METRICS_20261202: MetricRow[] = [
  // I. NGUỒN VỐN HUY ĐỘNG
  {
    id: 'nv-1',
    code: 'NV.01',
    name: 'Tổng nguồn vốn huy động thị trường 1',
    category: 'NGUON_VON',
    unit: 'Tỷ đồng',
    isParent: true,
    startOfYear: 14250.0,
    prevMonth: 15480.5,
    prevDay: 15612.8,
    currentValue: 15648.4,
    yearPlan: 15800.0,
    quarterPlan: 15700.0,
    unitBreakdown: {
      hoiSo: 6420.4,
      pgdTrungTam: 3120.0,
      pgdSo1: 2480.0,
      pgdSo2: 1940.0,
      pgdSo3: 1688.0,
    },
    note: 'Tăng ròng +35,6 tỷ đồng trong ngày nhờ tiền gửi KHDN cuối năm',
  },
  {
    id: 'nv-2',
    code: 'NV.01.1',
    name: 'Tiền gửi dân cư (Tiết kiệm & Kỳ phiếu)',
    category: 'NGUON_VON',
    unit: 'Tỷ đồng',
    parentCode: 'NV.01',
    startOfYear: 11120.0,
    prevMonth: 11980.0,
    prevDay: 12065.4,
    currentValue: 12082.6,
    yearPlan: 12150.0,
    quarterPlan: 12100.0,
    unitBreakdown: {
      hoiSo: 4210.6,
      pgdTrungTam: 2680.0,
      pgdSo1: 1990.0,
      pgdSo2: 1720.0,
      pgdSo3: 1482.0,
    },
    note: 'Chiếm 77,21% tổng nguồn vốn; duy trì ổn định ở kỳ hạn 6-12 tháng',
  },
  {
    id: 'nv-3',
    code: 'NV.01.2',
    name: 'Tiền gửi Tổ chức kinh tế & Định chế',
    category: 'NGUON_VON',
    unit: 'Tỷ đồng',
    parentCode: 'NV.01',
    startOfYear: 3130.0,
    prevMonth: 3500.5,
    prevDay: 3547.4,
    currentValue: 3565.8,
    yearPlan: 3650.0,
    quarterPlan: 3600.0,
    unitBreakdown: {
      hoiSo: 2209.8,
      pgdTrungTam: 440.0,
      pgdSo1: 490.0,
      pgdSo2: 220.0,
      pgdSo3: 206.0,
    },
    note: 'Tăng khá tại Hội sở và PGD Số 1 (Khu Công nghiệp)',
  },
  {
    id: 'nv-4',
    code: 'NV.02',
    name: 'Nguồn vốn không kỳ hạn (CASA)',
    category: 'NGUON_VON',
    unit: 'Tỷ đồng',
    isParent: true,
    startOfYear: 1995.0,
    prevMonth: 2384.0,
    prevDay: 2435.6,
    currentValue: 2456.8,
    yearPlan: 2528.0,
    quarterPlan: 2480.0,
    unitBreakdown: {
      hoiSo: 1150.8,
      pgdTrungTam: 486.0,
      pgdSo1: 392.0,
      pgdSo2: 230.0,
      pgdSo3: 198.0,
    },
    note: 'Gắn liền chiến dịch phát triển QR Pay & Tài khoản trả lương',
  },
  {
    id: 'nv-5',
    code: 'NV.03',
    name: 'Tỷ trọng CASA / Tổng nguồn vốn huy động',
    category: 'NGUON_VON',
    unit: '%',
    startOfYear: 14.0,
    prevMonth: 15.4,
    prevDay: 15.6,
    currentValue: 15.7,
    yearPlan: 16.0,
    quarterPlan: 15.8,
    unitBreakdown: {
      hoiSo: 17.92,
      pgdTrungTam: 15.58,
      pgdSo1: 15.81,
      pgdSo2: 11.86,
      pgdSo3: 11.73,
    },
    note: 'Cần đẩy mạnh CASA tại PGD Số 2 và PGD Số 3',
  },

  // II. DƯ NỢ TÍN DỤNG
  {
    id: 'td-1',
    code: 'TD.01',
    name: 'Tổng dư nợ cho vay nền kinh tế',
    category: 'TIN_DUNG',
    unit: 'Tỷ đồng',
    isParent: true,
    startOfYear: 12680.0,
    prevMonth: 13820.0,
    prevDay: 13945.2,
    currentValue: 13986.5,
    yearPlan: 14100.0,
    quarterPlan: 14050.0,
    unitBreakdown: {
      hoiSo: 5890.5,
      pgdTrungTam: 2640.0,
      pgdSo1: 2310.0,
      pgdSo2: 1796.0,
      pgdSo3: 1350.0,
    },
    note: 'Tăng trưởng tín dụng đạt +10,30% so với đầu năm (Room giao 11,2%)',
  },
  {
    id: 'td-2',
    code: 'TD.01.1',
    name: 'Dư nợ cho vay Ngắn hạn',
    category: 'TIN_DUNG',
    unit: 'Tỷ đồng',
    parentCode: 'TD.01',
    startOfYear: 7860.0,
    prevMonth: 8650.0,
    prevDay: 8740.2,
    currentValue: 8772.5,
    yearPlan: 8820.0,
    quarterPlan: 8800.0,
    unitBreakdown: {
      hoiSo: 3520.5,
      pgdTrungTam: 1710.0,
      pgdSo1: 1520.0,
      pgdSo2: 1142.0,
      pgdSo3: 880.0,
    },
    note: 'Giải ngân bổ sung vốn lưu động dịp cao điểm Tết',
  },
  {
    id: 'td-3',
    code: 'TD.01.2',
    name: 'Dư nợ cho vay Trung và Dài hạn',
    category: 'TIN_DUNG',
    unit: 'Tỷ đồng',
    parentCode: 'TD.01',
    startOfYear: 4820.0,
    prevMonth: 5170.0,
    prevDay: 5205.0,
    currentValue: 5214.0,
    yearPlan: 5280.0,
    quarterPlan: 5250.0,
    unitBreakdown: {
      hoiSo: 2370.0,
      pgdTrungTam: 930.0,
      pgdSo1: 790.0,
      pgdSo2: 654.0,
      pgdSo3: 470.0,
    },
    note: 'Kiểm soát chặt tỷ lệ vốn ngắn hạn cho vay trung dài hạn',
  },
  {
    id: 'td-4',
    code: 'TD.02',
    name: 'Dư nợ Nông nghiệp - Nông thôn (Tam nông)',
    category: 'TIN_DUNG',
    unit: 'Tỷ đồng',
    isParent: true,
    startOfYear: 8495.0,
    prevMonth: 9280.0,
    prevDay: 9362.0,
    currentValue: 9392.4,
    yearPlan: 9450.0,
    quarterPlan: 9400.0,
    unitBreakdown: {
      hoiSo: 3610.4,
      pgdTrungTam: 1620.0,
      pgdSo1: 1540.0,
      pgdSo2: 1582.0,
      pgdSo3: 1040.0,
    },
    note: 'Tỷ trọng Tam nông đạt 67,15% tổng dư nợ (Mục tiêu >= 65%)',
  },
  {
    id: 'td-5',
    code: 'TD.03',
    name: 'Dư nợ Khách hàng Pháp nhân (KHDN & HTX)',
    category: 'TIN_DUNG',
    unit: 'Tỷ đồng',
    startOfYear: 4120.0,
    prevMonth: 4510.0,
    prevDay: 4560.2,
    currentValue: 4582.0,
    yearPlan: 4650.0,
    quarterPlan: 4600.0,
    unitBreakdown: {
      hoiSo: 2980.0,
      pgdTrungTam: 520.0,
      pgdSo1: 742.0,
      pgdSo2: 190.0,
      pgdSo3: 150.0,
    },
    note: 'Tập trung doanh nghiệp chế biến nông sản xuất khẩu & chuỗi cung ứng',
  },
  {
    id: 'td-6',
    code: 'TD.04',
    name: 'Dư nợ Khách hàng Cá nhân & Hộ sản xuất',
    category: 'TIN_DUNG',
    unit: 'Tỷ đồng',
    startOfYear: 8560.0,
    prevMonth: 9310.0,
    prevDay: 9385.0,
    currentValue: 9404.5,
    yearPlan: 9450.0,
    quarterPlan: 9450.0,
    unitBreakdown: {
      hoiSo: 2910.5,
      pgdTrungTam: 2120.0,
      pgdSo1: 1568.0,
      pgdSo2: 1606.0,
      pgdSo3: 1200.0,
    },
    note: 'Đẩy mạnh cho vay qua Tổ vay vốn và cho vay tiêu dùng đời sống',
  },

  // III. CHẤT LƯỢNG TÍN DỤNG & THU HỒI NỢ
  {
    id: 'cl-1',
    code: 'CL.01',
    name: 'Nợ xấu nội bảng (Nhóm 3 + Nhóm 4 + Nhóm 5)',
    category: 'CHAT_LUONG_NO',
    unit: 'Tỷ đồng',
    isParent: true,
    inverseGood: true,
    startOfYear: 185.2,
    prevMonth: 179.4,
    prevDay: 174.8,
    currentValue: 173.4,
    yearPlan: 180.0,
    quarterPlan: 178.0,
    unitBreakdown: {
      hoiSo: 74.2,
      pgdTrungTam: 28.4,
      pgdSo1: 29.8,
      pgdSo2: 22.0,
      pgdSo3: 19.0,
    },
    note: 'Giảm 1,4 tỷ đồng trong ngày do khách hàng tất toán nợ quá hạn nhóm 3',
  },
  {
    id: 'cl-2',
    code: 'CL.02',
    name: 'Tỷ lệ Nợ xấu nội bảng (NPL)',
    category: 'CHAT_LUONG_NO',
    unit: '%',
    inverseGood: true,
    startOfYear: 1.46,
    prevMonth: 1.3,
    prevDay: 1.25,
    currentValue: 1.24,
    yearPlan: 1.3,
    quarterPlan: 1.28,
    unitBreakdown: {
      hoiSo: 1.26,
      pgdTrungTam: 1.08,
      pgdSo1: 1.29,
      pgdSo2: 1.22,
      pgdSo3: 1.41,
    },
    note: 'Kiểm soát thấp hơn trần pháp lệnh Trụ sở chính giao (< 1,30%)',
  },
  {
    id: 'cl-3',
    code: 'CL.03',
    name: 'Nợ Nhóm 2 (Nợ cần chú ý)',
    category: 'CHAT_LUONG_NO',
    unit: 'Tỷ đồng',
    inverseGood: true,
    startOfYear: 245.0,
    prevMonth: 218.5,
    prevDay: 212.0,
    currentValue: 209.5,
    yearPlan: 210.0,
    quarterPlan: 210.0,
    unitBreakdown: {
      hoiSo: 88.5,
      pgdTrungTam: 35.0,
      pgdSo1: 38.0,
      pgdSo2: 25.0,
      pgdSo3: 23.0,
    },
    note: 'Tỷ lệ nợ nhóm 2 ở mức 1,50%; đang đôn đốc thu lãi trước ngày 25/12',
  },
  {
    id: 'cl-4',
    code: 'CL.04',
    name: 'Thu nợ đã xử lý rủi ro (Thu nợ XLRR lũy kế)',
    category: 'CHAT_LUONG_NO',
    unit: 'Tỷ đồng',
    isParent: true,
    startOfYear: 0.0,
    prevMonth: 58.4,
    prevDay: 62.1,
    currentValue: 63.45,
    yearPlan: 68.0,
    quarterPlan: 68.0,
    unitBreakdown: {
      hoiSo: 29.85,
      pgdTrungTam: 11.2,
      pgdSo1: 9.8,
      pgdSo2: 7.4,
      pgdSo3: 5.2,
    },
    note: 'Đạt 93,31% kế hoạch năm; còn phải thu 4,55 tỷ đồng trong tháng 12',
  },

  // IV. THU DỊCH VỤ & NGÂN HÀNG SỐ
  {
    id: 'dv-1',
    code: 'DV.01',
    name: 'Tổng thu dịch vụ ròng lũy kế',
    category: 'DICH_VU',
    unit: 'Tỷ đồng',
    isParent: true,
    startOfYear: 0.0,
    prevMonth: 74.8,
    prevDay: 78.92,
    currentValue: 79.48,
    yearPlan: 82.5,
    quarterPlan: 82.5,
    unitBreakdown: {
      hoiSo: 34.68,
      pgdTrungTam: 15.4,
      pgdSo1: 12.8,
      pgdSo2: 9.1,
      pgdSo3: 7.5,
    },
    note: 'Đạt 96,34% kế hoạch năm; dự kiến cán đích trước ngày 20/12',
  },
  {
    id: 'dv-2',
    code: 'DV.01.1',
    name: 'Thu dịch vụ Thanh toán & Ngân hàng số (Agribank Plus)',
    category: 'DICH_VU',
    unit: 'Tỷ đồng',
    parentCode: 'DV.01',
    startOfYear: 0.0,
    prevMonth: 41.2,
    prevDay: 43.45,
    currentValue: 43.78,
    yearPlan: 45.0,
    quarterPlan: 45.0,
    unitBreakdown: {
      hoiSo: 18.28,
      pgdTrungTam: 8.9,
      pgdSo1: 7.4,
      pgdSo2: 5.1,
      pgdSo3: 4.1,
    },
    note: 'Tăng trưởng +18,4% YoY từ thu hộ học phí, viện phí, điện nước',
  },
  {
    id: 'dv-3',
    code: 'DV.01.2',
    name: 'Thu hoa hồng đại lý Bảo hiểm ABIC (Bancassurance)',
    category: 'DICH_VU',
    unit: 'Tỷ đồng',
    parentCode: 'DV.01',
    startOfYear: 0.0,
    prevMonth: 16.5,
    prevDay: 17.42,
    currentValue: 17.58,
    yearPlan: 18.5,
    quarterPlan: 18.5,
    unitBreakdown: {
      hoiSo: 7.18,
      pgdTrungTam: 3.4,
      pgdSo1: 2.9,
      pgdSo2: 2.3,
      pgdSo3: 1.8,
    },
    note: 'Sản phẩm Bảo an Tín dụng đạt tỷ lệ đính kèm 84% khoản vay mới',
  },
  {
    id: 'dv-4',
    code: 'DV.01.3',
    name: 'Thu từ Kinh doanh ngoại tệ & Thanh toán quốc tế',
    category: 'DICH_VU',
    unit: 'Tỷ đồng',
    parentCode: 'DV.01',
    startOfYear: 0.0,
    prevMonth: 17.1,
    prevDay: 18.05,
    currentValue: 18.12,
    yearPlan: 19.0,
    quarterPlan: 19.0,
    unitBreakdown: {
      hoiSo: 9.22,
      pgdTrungTam: 3.1,
      pgdSo1: 2.5,
      pgdSo2: 1.7,
      pgdSo3: 1.6,
    },
    note: 'Doanh số thanh toán xuất nhập khẩu qua Hội sở tăng mạnh',
  },
  {
    id: 'dv-5',
    code: 'DV.02',
    name: 'Khách hàng kích hoạt mới Agribank Plus & VietQR',
    category: 'DICH_VU',
    unit: 'Khách hàng',
    startOfYear: 0,
    prevMonth: 21450,
    prevDay: 22380,
    currentValue: 22540,
    yearPlan: 24000,
    quarterPlan: 24000,
    unitBreakdown: {
      hoiSo: 6840,
      pgdTrungTam: 5120,
      pgdSo1: 4380,
      pgdSo2: 3420,
      pgdSo3: 2780,
    },
    note: 'Phát triển 160 khách hàng/ngày; đẩy mạnh loa thông báo biến động số dư',
  },

  // V. TÀI CHÍNH & CHÊNH LỆCH THU CHI
  {
    id: 'tc-1',
    code: 'TC.01',
    name: 'Chênh lệch thu chi (CLTC) trước dự phòng rủi ro',
    category: 'TAI_CHINH',
    unit: 'Tỷ đồng',
    isParent: true,
    startOfYear: 0.0,
    prevMonth: 342.6,
    prevDay: 358.4,
    currentValue: 361.2,
    yearPlan: 375.0,
    quarterPlan: 375.0,
    unitBreakdown: {
      hoiSo: 156.2,
      pgdTrungTam: 72.4,
      pgdSo1: 58.6,
      pgdSo2: 42.8,
      pgdSo3: 31.2,
    },
    note: 'Đạt 96,32% kế hoạch tài chính năm 2026',
  },
  {
    id: 'tc-2',
    code: 'TC.02',
    name: 'Tỷ lệ thực thu lãi tiền vay / Lãi phải thu',
    category: 'TAI_CHINH',
    unit: '%',
    startOfYear: 97.8,
    prevMonth: 98.4,
    prevDay: 98.6,
    currentValue: 98.7,
    yearPlan: 99.0,
    quarterPlan: 99.0,
    unitBreakdown: {
      hoiSo: 98.9,
      pgdTrungTam: 99.1,
      pgdSo1: 98.7,
      pgdSo2: 98.5,
      pgdSo3: 98.1,
    },
    note: 'Tăng cường thu lãi thoái thu và lãi tồn đọng kỳ cuối năm',
  },
  {
    id: 'tc-3',
    code: 'TC.03',
    name: 'Biên lãi ròng (NIM) bình quân quy năm',
    category: 'TAI_CHINH',
    unit: '%',
    startOfYear: 2.75,
    prevMonth: 2.84,
    prevDay: 2.86,
    currentValue: 2.87,
    yearPlan: 2.9,
    quarterPlan: 2.9,
    unitBreakdown: {
      hoiSo: 2.92,
      pgdTrungTam: 2.88,
      pgdSo1: 2.86,
      pgdSo2: 2.82,
      pgdSo3: 2.78,
    },
    note: 'Cải thiện +12 bps so với đầu năm nhờ giảm chi phí vốn huy động',
  },
  {
    id: 'tc-4',
    code: 'TC.04',
    name: 'Hệ số Chi phí hoạt động / Tổng thu nhập thuần (CIR)',
    category: 'TAI_CHINH',
    unit: '%',
    inverseGood: true,
    startOfYear: 36.4,
    prevMonth: 34.8,
    prevDay: 34.5,
    currentValue: 34.4,
    yearPlan: 35.0,
    quarterPlan: 35.0,
    unitBreakdown: {
      hoiSo: 32.8,
      pgdTrungTam: 33.9,
      pgdSo1: 34.6,
      pgdSo2: 35.8,
      pgdSo3: 36.7,
    },
    note: 'Tiết kiệm chi phí quản lý công vụ, đảm bảo quỹ thu nhập cho CBNV',
  },
];

// Create snapshots for previous days in SOLIEU folder so users can inspect historical files
const createSnapshotFromBase = (
  base: MetricRow[],
  factor: number,
  dayOffset: number
): MetricRow[] => {
  return base.map((row) => {
    if (row.unit === '%') {
      const delta = row.inverseGood ? dayOffset * 0.01 : -dayOffset * 0.01;
      const cur = Number((row.currentValue + delta).toFixed(2));
      const prev = Number((row.prevDay + delta).toFixed(2));
      return { ...row, currentValue: cur, prevDay: prev };
    }
    if (row.unit === 'Khách hàng') {
      const cur = Math.max(0, Math.round(row.currentValue - dayOffset * 155));
      const prev = Math.max(0, Math.round(cur - 140));
      return { ...row, currentValue: cur, prevDay: prev };
    }
    const cur = Number((row.currentValue * factor).toFixed(2));
    const prev = Number((cur * 0.9985).toFixed(2));
    return {
      ...row,
      currentValue: cur,
      prevDay: prev,
      unitBreakdown: {
        hoiSo: Number((row.unitBreakdown.hoiSo * factor).toFixed(2)),
        pgdTrungTam: Number((row.unitBreakdown.pgdTrungTam * factor).toFixed(2)),
        pgdSo1: Number((row.unitBreakdown.pgdSo1 * factor).toFixed(2)),
        pgdSo2: Number((row.unitBreakdown.pgdSo2 * factor).toFixed(2)),
        pgdSo3: Number((row.unitBreakdown.pgdSo3 * factor).toFixed(2)),
      },
    };
  });
};

export const SOLIEU_DRIVE_HISTORY: SolieuFileRecord[] = [
  {
    id: 'solieu-20261202',
    fileName: 'SOLIEU_DIEUHANH_4711_20261202.xlsx',
    reportDate: '02/12/2026',
    syncedAt: '02/12/2026 07:30:12',
    sourcePath: 'agribank4711@gmail.com / My Drive / SOLIEU / SOLIEU_DIEUHANH_4711_20261202.xlsx',
    rowCount: 24,
    checksum: 'SHA256:8F4B...E92A',
    metrics: INITIAL_METRICS_20261202,
  },
  {
    id: 'solieu-20261201',
    fileName: 'SOLIEU_DIEUHANH_4711_20261201.xlsx',
    reportDate: '01/12/2026',
    syncedAt: '01/12/2026 07:30:05',
    sourcePath: 'agribank4711@gmail.com / My Drive / SOLIEU / SOLIEU_DIEUHANH_4711_20261201.xlsx',
    rowCount: 24,
    checksum: 'SHA256:3C19...74D1',
    metrics: createSnapshotFromBase(INITIAL_METRICS_20261202, 0.9977, 1),
  },
  {
    id: 'solieu-20261130',
    fileName: 'SOLIEU_DIEUHANH_4711_20261130.xlsx',
    reportDate: '30/11/2026',
    syncedAt: '30/11/2026 07:30:09',
    sourcePath: 'agribank4711@gmail.com / My Drive / SOLIEU / SOLIEU_DIEUHANH_4711_20261130.xlsx',
    rowCount: 24,
    checksum: 'SHA256:9A62...11B0',
    metrics: createSnapshotFromBase(INITIAL_METRICS_20261202, 0.9892, 2),
  },
  {
    id: 'solieu-20261031',
    fileName: 'SOLIEU_DIEUHANH_4711_20261031.xlsx',
    reportDate: '31/10/2026',
    syncedAt: '31/10/2026 07:30:04',
    sourcePath: 'agribank4711@gmail.com / My Drive / SOLIEU / SOLIEU_DIEUHANH_4711_20261031.xlsx',
    rowCount: 24,
    checksum: 'SHA256:5D08...F3C7',
    metrics: createSnapshotFromBase(INITIAL_METRICS_20261202, 0.9765, 5),
  },
];

export const MONTHLY_TREND_2026: MonthlyTrendPoint[] = [
  { month: 'T01/26', nguonVon: 14380, duNo: 12790, casa: 2010, tyLeNoXau: 1.45, thuDichVu: 6420 },
  { month: 'T02/26', nguonVon: 14510, duNo: 12860, casa: 2045, tyLeNoXau: 1.43, thuDichVu: 12850 },
  { month: 'T03/26', nguonVon: 14690, duNo: 13040, casa: 2095, tyLeNoXau: 1.40, thuDichVu: 19940 },
  { month: 'T04/26', nguonVon: 14820, duNo: 13180, casa: 2130, tyLeNoXau: 1.38, thuDichVu: 26810 },
  { month: 'T05/26', nguonVon: 14940, duNo: 13290, casa: 2175, tyLeNoXau: 1.37, thuDichVu: 33920 },
  { month: 'T06/26', nguonVon: 15110, duNo: 13450, casa: 2230, tyLeNoXau: 1.35, thuDichVu: 41600 },
  { month: 'T07/26', nguonVon: 15195, duNo: 13510, casa: 2260, tyLeNoXau: 1.34, thuDichVu: 48200 },
  { month: 'T08/26', nguonVon: 15280, duNo: 13605, casa: 2295, tyLeNoXau: 1.33, thuDichVu: 54950 },
  { month: 'T09/26', nguonVon: 15360, duNo: 13710, casa: 2340, tyLeNoXau: 1.31, thuDichVu: 61800 },
  { month: 'T10/26', nguonVon: 15425, duNo: 13765, casa: 2362, tyLeNoXau: 1.30, thuDichVu: 68250 },
  { month: 'T11/26', nguonVon: 15480, duNo: 13820, casa: 2384, tyLeNoXau: 1.28, thuDichVu: 74800 },
  { month: 'T12/26', nguonVon: 15648, duNo: 13986, casa: 2457, tyLeNoXau: 1.24, thuDichVu: 79480 },
];

export const BRANCH_UNITS_4711: BranchUnitSummary[] = [
  {
    id: 'unit-hs',
    code: '4711-00',
    name: 'Hội sở Chi nhánh 4711',
    manager: 'Nguyễn Quang Minh - PGĐ Phụ trách',
    staffCount: 68,
    mobilizationCurrent: 6420.4,
    mobilizationPlan: 6450.0,
    creditCurrent: 5890.5,
    creditPlan: 5910.0,
    nplRatio: 1.26,
    serviceRevenueCurrent: 34.68,
    serviceRevenuePlan: 35.5,
    profitCurrent: 156.2,
    profitPlan: 160.0,
  },
  {
    id: 'unit-tt',
    code: '4711-01',
    name: 'PGD Trung Tâm',
    manager: 'Trần Thị Thu Hà - Giám đốc PGD',
    staffCount: 24,
    mobilizationCurrent: 3120.0,
    mobilizationPlan: 3100.0,
    creditCurrent: 2640.0,
    creditPlan: 2650.0,
    nplRatio: 1.08,
    serviceRevenueCurrent: 15.4,
    serviceRevenuePlan: 15.5,
    profitCurrent: 72.4,
    profitPlan: 73.0,
  },
  {
    id: 'unit-s1',
    code: '4711-02',
    name: 'PGD Số 1 - Khu Công Nghiệp',
    manager: 'Lê Hoàng Nam - Giám đốc PGD',
    staffCount: 21,
    mobilizationCurrent: 2480.0,
    mobilizationPlan: 2520.0,
    creditCurrent: 2310.0,
    creditPlan: 2340.0,
    nplRatio: 1.29,
    serviceRevenueCurrent: 12.8,
    serviceRevenuePlan: 13.5,
    profitCurrent: 58.6,
    profitPlan: 61.0,
  },
  {
    id: 'unit-s2',
    code: '4711-03',
    name: 'PGD Số 2 - Nông Nghiệp Công Nghệ Cao',
    manager: 'Phạm Văn Hùng - Giám đốc PGD',
    staffCount: 19,
    mobilizationCurrent: 1940.0,
    mobilizationPlan: 1980.0,
    creditCurrent: 1796.0,
    creditPlan: 1800.0,
    nplRatio: 1.22,
    serviceRevenueCurrent: 9.1,
    serviceRevenuePlan: 9.8,
    profitCurrent: 42.8,
    profitPlan: 46.0,
  },
  {
    id: 'unit-s3',
    code: '4711-04',
    name: 'PGD Số 3 - Thương Mại Dịch Vụ',
    manager: 'Đặng Ngọc Ánh - Giám đốc PGD',
    staffCount: 18,
    mobilizationCurrent: 1688.0,
    mobilizationPlan: 1750.0,
    creditCurrent: 1350.0,
    creditPlan: 1400.0,
    nplRatio: 1.41,
    serviceRevenueCurrent: 7.5,
    serviceRevenuePlan: 8.2,
    profitCurrent: 31.2,
    profitPlan: 35.0,
  },
];

export const INITIAL_STRATEGIC_DIRECTIVES: StrategicDirective[] = [
  {
    id: 'dir-1',
    code: 'ĐH-01/4711',
    pillar: 'NGUON_VON',
    title: 'Tăng tốc huy động CASA & Tiền gửi KHDN hoàn thành 100% kế hoạch năm',
    currentDiagnosis:
      'Nguồn vốn đạt 15.648,4 tỷ đồng (99,04% KH năm), còn thiếu 151,6 tỷ đồng. Tỷ trọng CASA tại PGD Số 2 (11,86%) và PGD Số 3 (11,73%) còn thấp so với bình quân Chi nhánh (15,70%).',
    quantitativeTarget:
      'Huy động tăng ròng tối thiểu +160 tỷ đồng trước 25/12/2026; nâng tỷ trọng CASA toàn chi nhánh lên >= 16,0%.',
    actionPlan:
      'Triển khai gói combo tài khoản thanh toán KHDN + trả lương tự động + miễn phí VietQR/Loa thần tài Agribank tại các chợ đầu mối thuộc địa bàn PGD Số 2 và PGD Số 3.',
    assignedUnit: 'Phòng Kế hoạch Kinh doanh & PGD Số 2, Số 3',
    deadline: '25/12/2026',
    priority: 'Trọng tâm cấp bách',
    status: 'Đang triển khai',
  },
  {
    id: 'dir-2',
    code: 'ĐH-02/4711',
    pillar: 'TIN_DUNG',
    title: 'Giải ngân có chọn lọc 113,5 tỷ đồng Room tín dụng còn lại vào Tam nông & Chuỗi cung ứng',
    currentDiagnosis:
      'Dư nợ đạt 13.986,5 tỷ đồng (99,20% KH năm). Nhu cầu vốn lưu động phục vụ thu mua, chế biến nông sản và hàng hóa dịp Tết đang tăng cao.',
    quantitativeTarget:
      'Giải ngân 115 - 130 tỷ đồng dư nợ ngắn hạn có tài sản bảo đảm tốt; giữ vững tỷ trọng dư nợ Tam nông > 67%.',
    actionPlan:
      'Rà soát danh mục hồ sơ chờ giải ngân tại Hội sở và PGD Số 1; ưu tiên khách hàng có dòng tiền thanh toán qua tài khoản Agribank và sử dụng dịch vụ bảo hiểm ABIC/FX.',
    assignedUnit: 'Phòng KHDN, Phòng KHCN & các PGD',
    deadline: '28/12/2026',
    priority: 'Ưu tiên cao',
    status: 'Đạt tiến độ',
  },
  {
    id: 'dir-3',
    code: 'ĐH-03/4711',
    pillar: 'CHAT_LUONG_NO',
    title: 'Chiến dịch 20 ngày cao điểm thu nợ XLRR & Kiểm soát nợ Nhóm 2 tại PGD Số 3',
    currentDiagnosis:
      'Thu nợ XLRR lũy kế đạt 63,45/68,0 tỷ đồng (93,31% KH), còn thiếu 4,55 tỷ đồng. PGD Số 3 có tỷ lệ nợ xấu 1,41% (vượt ngưỡng cảnh báo 1,30%).',
    quantitativeTarget:
      'Thu hồi tối thiểu 4,80 tỷ đồng nợ XLRR; kéo giảm tỷ lệ nợ xấu PGD Số 3 xuống dưới 1,28% và nợ nhóm 2 toàn chi nhánh dưới 200 tỷ đồng.',
    actionPlan:
      'Thành lập 3 Tổ công tác xử lý nợ trực tiếp làm việc với khách hàng có nguồn thu cuối vụ; phối hợp Chi cục THADS xử lý dứt điểm 4 hồ sơ tài sản bảo đảm tại PGD Số 3.',
    assignedUnit: 'Tổ Xử lý nợ, Phòng KHCN & PGD Số 3',
    deadline: '22/12/2026',
    priority: 'Trọng tâm cấp bách',
    status: 'Cần đôn đốc',
  },
  {
    id: 'dir-4',
    code: 'ĐH-04/4711',
    pillar: 'DICH_VU',
    title: 'Bứt phá Thu dịch vụ Ngân hàng số Agribank Plus & Bảo hiểm ABIC',
    currentDiagnosis:
      'Tổng thu dịch vụ đạt 79,48/82,50 tỷ đồng (96,34% KH). Cần bổ sung 3,02 tỷ đồng trong tháng 12 để hoàn thành 100% chỉ tiêu Trụ sở chính giao.',
    quantitativeTarget:
      'Thu dịch vụ tháng 12 đạt tối thiểu 4,5 tỷ đồng (lũy kế cả năm đạt 84,0 tỷ đồng, vượt 1,8% KH).',
    actionPlan:
      'Tích hợp thu hộ học phí/viện phí không dùng tiền mặt cho 12 trường học và 2 bệnh viện tuyến huyện; đẩy mạnh tái tục hợp đồng Bảo an Tín dụng (ABIC) cho các khoản vay đáo hạn.',
    assignedUnit: 'Phòng Dịch vụ & Marketing, Phòng Kế toán Ngân quỹ',
    deadline: '26/12/2026',
    priority: 'Ưu tiên cao',
    status: 'Đạt tiến độ',
  },
  {
    id: 'dir-5',
    code: 'ĐH-05/4711',
    pillar: 'TAI_CHINH',
    title: 'Tối ưu hóa Chênh lệch thu chi (CLTC) & Đảm bảo tỷ lệ thực thu lãi >= 99%',
    currentDiagnosis:
      'CLTC trước dự phòng đạt 361,2/375,0 tỷ đồng (96,32% KH). Tỷ lệ thực thu lãi đạt 98,7%, còn dư địa thu hồi lãi treo trước khóa sổ năm.',
    quantitativeTarget:
      'Đạt CLTC >= 376,5 tỷ đồng; tỷ lệ thực thu lãi đạt >= 99,0%; kiểm soát CIR dưới 34,5%.',
    actionPlan:
      'Giao chỉ tiêu thu lãi tồn đọng đến từng CBTD hàng ngày; rà soát tiết giảm chi phí hoạt động thường xuyên và cơ cấu lại nguồn vốn huy động lãi suất cao đáo hạn.',
    assignedUnit: 'Phòng Kế toán & Ngân quỹ, Phòng KHKD',
    deadline: '31/12/2026',
    priority: 'Ưu tiên cao',
    status: 'Đang triển khai',
  },
];
