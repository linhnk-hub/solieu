import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Compass,
  Edit3,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  DailySldhSnapshot,
  formatSldhNumber,
} from '../utils/sldhParserAndAggregator';
import { formatVnDate, parseVnDate } from '../utils/dateUtils';

export interface KhanhSonDirective {
  id: string;
  code: string;
  codeRef: string;
  pillar: string;
  title: string;
  currentDiagnosis: string;
  quantitativeTarget: string;
  actionPlan: string;
  assignedUnit: string;
  deadline: string;
  priority: 'Trọng tâm cấp bách' | 'Ưu tiên cao' | 'Theo dõi định kỳ';
  status: 'Đang triển khai' | 'Đạt tiến độ' | 'Cần đôn đốc';
}

export const DEPARTMENT_OPTIONS = [
  'BGĐ',
  'Phòng KH',
  'Phòng KTNQ',
  'Chi bộ',
  'Đảng viên',
  'Đoàn TN',
  'Công đoàn BP',
  'Toàn thể CBNV',
] as const;

const LEGACY_ASSIGNED_UNITS = new Set([
  'Bộ phận Kế hoạch Nguồn vốn & Giao dịch viên (11 CBNV)',
  'Tổ Tín dụng (04 CBTD)',
  'Phòng Kế toán Ngân quỹ & Tổ Tín dụng',
  '04 CBTD phụ trách địa bàn xã/thị trấn',
]);

const LEGACY_DEADLINES = new Set([
  '25/12/2026',
  '24/12/2026',
  '31/12/2026',
  '28/12/2026',
]);

const MINI_CALENDAR_WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

interface CalendarDateInputProps {
  value: string;
  onChange: (nextDate: string) => void;
}

const CalendarDateInput: React.FC<CalendarDateInputProps> = ({ value, onChange }) => {
  const [isOpen, setIsOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState<Date>(() => {
    const parsed = parseVnDate(value);
    const base = parsed || new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const parsed = parseVnDate(value);
    if (parsed) {
      setViewMonth(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
    }
  }, [value]);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (ev: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(ev.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen]);

  const cells = useMemo(() => {
    const year = viewMonth.getFullYear();
    const month = viewMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startOffset = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1;
    const list: (Date | null)[] = [];
    for (let i = 0; i < startOffset; i++) {
      list.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      list.push(new Date(year, month, day));
    }
    return list;
  }, [viewMonth]);

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className="w-full px-3 py-2 bg-white border border-neutral-300 hover:border-[#A61C3C] rounded-lg flex items-center justify-between gap-2 text-xs font-mono text-neutral-900 cursor-pointer transition-colors"
      >
        <span>{value || 'Chọn ngày...'}</span>
        <Calendar className="w-3.5 h-3.5 text-[#A61C3C] shrink-0" />
      </button>

      {isOpen && (
        <div className="absolute right-0 top-full mt-1.5 w-68 bg-white border border-neutral-200 rounded-xl shadow-xl p-3.5 z-50 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() =>
                setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1))
              }
              className="p-1 rounded hover:bg-neutral-100 text-neutral-700 cursor-pointer"
              aria-label="Tháng trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="text-xs font-bold text-neutral-900">
              Tháng {String(viewMonth.getMonth() + 1).padStart(2, '0')}/{viewMonth.getFullYear()}
            </span>
            <button
              type="button"
              onClick={() =>
                setViewMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1))
              }
              className="p-1 rounded hover:bg-neutral-100 text-neutral-700 cursor-pointer"
              aria-label="Tháng sau"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-neutral-500">
            {MINI_CALENDAR_WEEKDAYS.map((wd) => (
              <div key={wd} className="py-1">
                {wd}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-[11px]">
            {cells.map((cellDate, idx) => {
              if (!cellDate) {
                return <div key={`empty-${idx}`} className="h-7" />;
              }
              const formatted = formatVnDate(cellDate);
              const isSelected = value === formatted;
              return (
                <button
                  key={formatted}
                  type="button"
                  onClick={() => {
                    onChange(formatted);
                    setIsOpen(false);
                  }}
                  className={`h-7 rounded-md font-mono tabular-nums flex items-center justify-center transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#A61C3C] text-white font-bold'
                      : 'text-neutral-800 hover:bg-[#A61C3C]/10 hover:text-[#A61C3C]'
                  }`}
                >
                  {cellDate.getDate()}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

interface FormattedNumberInputProps {
  value: number;
  onChange: (nextVal: number) => void;
  decimals?: number;
  ariaLabel?: string;
  className?: string;
}

const formatViNumberInput = (val: number, decimals: number): string => {
  if (!Number.isFinite(val)) return '0';
  return val.toLocaleString('vi-VN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
};

const parseViNumberInput = (raw: string, decimals: number): number => {
  const trimmed = raw.trim().replace(/\s+/g, '');
  if (!trimmed) return 0;

  if (decimals > 0) {
    if (trimmed.includes(',')) {
      const normalized = trimmed.replace(/\./g, '').replace(',', '.');
      const n = Number(normalized);
      return Number.isFinite(n) ? Number(n.toFixed(decimals)) : 0;
    }
    // Allow user typing e.g. "0.3" or "0.30" when decimal input
    const singleDotMatch = trimmed.match(/^-?\d*\.\d{1,2}$/);
    if (singleDotMatch) {
      const n = Number(trimmed);
      return Number.isFinite(n) ? Number(n.toFixed(decimals)) : 0;
    }
    const n = Number(trimmed.replace(/\./g, ''));
    return Number.isFinite(n) ? Number(n.toFixed(decimals)) : 0;
  }

  const normalized = trimmed.replace(/\./g, '').replace(',', '.');
  const n = Number(normalized);
  return Number.isFinite(n) ? Math.round(n) : 0;
};

const FormattedNumberInput: React.FC<FormattedNumberInputProps> = ({
  value,
  onChange,
  decimals = 0,
  ariaLabel,
  className = '',
}) => {
  const [isFocused, setIsFocused] = useState(false);
  const [text, setText] = useState<string>(() => formatViNumberInput(value, decimals));

  useEffect(() => {
    if (!isFocused) {
      setText(formatViNumberInput(value, decimals));
    }
  }, [value, decimals, isFocused]);

  return (
    <input
      type="text"
      inputMode={decimals > 0 ? 'decimal' : 'numeric'}
      aria-label={ariaLabel}
      value={text}
      onFocus={() => {
        setIsFocused(true);
        setText(formatViNumberInput(value, decimals));
      }}
      onChange={(e) => {
        const nextText = e.target.value;
        setText(nextText);
        const parsed = parseViNumberInput(nextText, decimals);
        onChange(parsed);
      }}
      onBlur={() => {
        setIsFocused(false);
        const parsed = parseViNumberInput(text, decimals);
        onChange(parsed);
        setText(formatViNumberInput(parsed, decimals));
      }}
      className={className}
    />
  );
};

export const INITIAL_KHANHSON_DIRECTIVES: KhanhSonDirective[] = [
  {
    id: 'ks-dir-1',
    code: 'ĐH-01',
    codeRef: '10100 & 93102',
    pillar: 'Nguồn vốn & Hạn mức ĐCVNB',
    title: 'Khôi phục nguồn vốn huy động & xử lý thiếu hụt hạn mức ĐCV nội bộ VNĐ (-28.324 trđ)',
    currentDiagnosis:
      'Nguồn vốn theo cơ chế KH tại 30/11/2026 đạt 607.996 trđ (89,54% KH năm 679.000 trđ), giảm 53.946 trđ so với đầu tháng. Thực hiện ĐCVNB VNĐ đạt 409.176 trđ, thấp hơn hạn mức được giao (437.500 trđ) là -28.324 trđ.',
    quantitativeTarget:
      'Huy động tăng ròng tối thiểu +28.500 trđ trong nửa đầu tháng 12 để vượt hạn mức ĐCVNB và phấn đấu tiệm cận mốc 679.000 trđ cuối năm.',
    actionPlan:
      'Làm việc trực tiếp với các đơn vị sự nghiệp, Ban QLDA và khách hàng tổ chức trên địa bàn để giữ nguồn tiền gửi thanh toán; đẩy mạnh tiết kiệm dân cư kỳ hạn 6-12 tháng và tiền gửi trực tuyến (hiện đạt 54.309 trđ).',
    assignedUnit: '',
    deadline: '',
    priority: 'Trọng tâm cấp bách',
    status: 'Cần đôn đốc',
  },
  {
    id: 'ks-dir-2',
    code: 'ĐH-02',
    codeRef: '20000 & 000006',
    pillar: 'Dư nợ tín dụng & Cơ cấu BĐS',
    title: 'Giải ngân hoàn thành 100% kế hoạch dư nợ năm (còn 3.179 trđ) & rà soát chỉ tiêu dư nợ BĐS KHCN',
    currentDiagnosis:
      'Tổng dư nợ đạt 198.821 trđ (vượt KH tháng +3.821 trđ, đạt 125,58% KHTT tháng), chỉ còn thiếu 3.179 trđ so với KH Quý & Năm (202.000 trđ). Tuy nhiên mục cảnh báo ghi nhận Dư nợ BĐS KHCN (6.524 trđ) vượt KH quý (3.000 trđ) là +3.524 trđ.',
    quantitativeTarget:
      'Giải ngân ròng +3.200 đến +3.500 trđ vào lĩnh vực Nông nghiệp nông thôn (hiện chiếm 96,56%); không phát sinh tăng thêm dư nợ phân nhóm BĐS KHCN.',
    actionPlan:
      'Giao 04 CBTD tập trung giải ngân vốn chăm sóc sầu riêng, nông sản chủ lực địa bàn; rà soát chuẩn hóa lại mã ngành/mục đích vay đối với các khoản vay sửa chữa nhà ở nông thôn (4.047 trđ).',
    assignedUnit: '',
    deadline: '',
    priority: 'Ưu tiên cao',
    status: 'Đạt tiến độ',
  },
  {
    id: 'ks-dir-3',
    code: 'ĐH-03',
    codeRef: '80000 & 83004',
    pillar: 'Thu dịch vụ & Tài chính CLTC',
    title: 'Về đích sớm kế hoạch thu dịch vụ năm (còn 182 trđ) & đẩy mạnh thu lãi hoàn thành CLTC tài chính',
    currentDiagnosis:
      'Thu dịch vụ đạt 2.142 trđ (100,55% tiến độ, đạt 92,17% KH năm 2.324 trđ). CLTC chưa lương sau TLDP lũy kế 10T đạt 12.696 trđ / KH năm 17.608 trđ (72,10% KH năm, còn thiếu 4.912 trđ của 2 tháng 11-12).',
    quantitativeTarget:
      'Thu dịch vụ tháng 12 đạt >= 200 trđ (lũy kế cả năm >= 2.340 trđ, vượt KH năm); CLTC cả năm sau TLDP đạt >= 17.610 trđ, đảm bảo hệ số lương 1,00 cho 11 CBNV.',
    actionPlan:
      'Đôn đốc thu lãi tiền vay định kỳ tháng 11 và tháng 12 đạt tỷ lệ thực thu > 99,5%; đẩy mạnh thu dịch vụ bảo hiểm ABIC (Bảo an tín dụng) gắn với đợt giải ngân cuối năm.',
    assignedUnit: '',
    deadline: '',
    priority: 'Trọng tâm cấp bách',
    status: 'Đang triển khai',
  },
  {
    id: 'ks-dir-4',
    code: 'ĐH-04',
    codeRef: '51000 & 36000',
    pillar: 'Chất lượng tín dụng & Thu XLRR',
    title: 'Giữ vững tỷ lệ nợ xấu 0,09% & kiểm soát nợ nhóm 2 (779 trđ) không để chuyển nhóm cuối năm',
    currentDiagnosis:
      'Đơn vị kiểm soát chất lượng nợ rất tốt: Nợ xấu chỉ 179 trđ (0,09%, thấp hơn nhiều so với trần 0,30%), Thu nợ XLRR đạt 37/35 trđ (105,71% KH năm). Nợ nhóm 2 hiện ở mức 779 trđ (0,39%, đã giảm 268 trđ so với đầu tháng).',
    quantitativeTarget:
      'Kéo giảm Nợ nhóm 2 xuống dưới 500 trđ (< 0,25%); giữ tỷ lệ nợ xấu nội bảng dưới 0,10% và thu thêm 5-10 trđ nợ XLRR.',
    actionPlan:
      'Theo dõi sát lịch trả nợ gốc/lãi của các hộ vay thuộc 779 trđ nợ nhóm 2 trước ngày 25/12/2026.',
    assignedUnit: '',
    deadline: '',
    priority: 'Theo dõi định kỳ',
    status: 'Đạt tiến độ',
  },
];

interface FinancialPlanningAdvisoryProps {
  snapshot: DailySldhSnapshot;
  directives?: KhanhSonDirective[];
  onAddDirective?: (directive: KhanhSonDirective) => void;
  onUpdateDirectiveStatus?: (id: string, status: KhanhSonDirective['status']) => void;
  onUpdateDirective?: (directive: KhanhSonDirective) => void;
  onDeleteDirective?: (id: string) => void;
}

interface AiSuggestedDirective {
  title: string;
  codeRef: string;
  pillar: string;
  currentDiagnosis: string;
  quantitativeTarget: string;
  actionPlan: string;
  assignedUnit: string;
  deadline: string;
}

export const FinancialPlanningAdvisory: React.FC<FinancialPlanningAdvisoryProps> = ({
  snapshot,
  directives: externalDirectives,
  onAddDirective,
  onUpdateDirectiveStatus,
  onUpdateDirective,
  onDeleteDirective,
}) => {
  const [localDirectives, setLocalDirectives] = useState<KhanhSonDirective[]>(
    INITIAL_KHANHSON_DIRECTIVES
  );
  const directives = externalDirectives && externalDirectives.length > 0 ? externalDirectives : localDirectives;

  const getRow = (stt: number) => snapshot.tomTatRows.find((r) => r.stt === stt);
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

  // 01. Nguồn vốn
  const nvCurrent = getRow(1)?.ngayHomNay ?? 607996;
  const nvPlanYear = getRow(1)?.khNamNay ?? 679000;
  // 02. Dư nợ
  const dnCurrent = getRow(3)?.ngayHomNay ?? 198821;
  const dnPlanYear = getRow(3)?.khNamNay ?? 202000;
  // 03. Tỷ lệ nợ xấu
  const nxlCurrent = getRow(7)?.ngayHomNay ?? 0.09;
  const nxlPlanYear = getRow(7)?.khNamNay ?? 0.3;
  const nplBalance = getDetailVal('50000', 179);
  // 04. Thu dịch vụ
  const dvCurrent = getRow(11)?.ngayHomNay ?? 2142;
  const dvPlanYear = getRow(11)?.khNamNay ?? 2324;
  // 05. Trích lập dự phòng
  const dprrCurrent = getRow(10)?.ngayHomNay ?? 0;
  const dprrPlanYear = getRow(10)?.khNamNay ?? 0;
  // 06. Thu nợ XLRR
  const xlrrCurrent = getRow(9)?.ngayHomNay ?? 37;
  const xlrrPlanYear = getRow(9)?.khNamNay ?? 35;
  // 07. CLTC sau TLDP
  const tcCurrent = getRow(12)?.ngayHomNay ?? 12696;
  const tcPlanYear = getRow(12)?.khNamNay ?? 17608;
  // 08. Khách hàng (Tiền gửi & Tiền vay)
  const khtgCurrent = getRow(14)?.ngayHomNay ?? 0;
  const khtgPlanYear = getRow(14)?.khNamNay ?? 0;
  const khtvCurrent = getRow(17)?.ngayHomNay ?? 0;
  const khtvPlanYear = getRow(17)?.khNamNay ?? 0;

  const staffCount = Math.max(1, Math.round(getDetailVal('93203', 11)) || 11);
  const cbtdCount = Math.max(1, Math.round(getDetailVal('93204', 4)) || 4);

  // Interactive Planner Inputs (all 8 indicators)
  const [targetNv, setTargetNv] = useState<number>(nvPlanYear);
  const [targetDn, setTargetDn] = useState<number>(dnPlanYear);
  const [targetNxl, setTargetNxl] = useState<number>(nxlPlanYear);
  const [targetDv, setTargetDv] = useState<number>(dvPlanYear);
  const [targetDprr, setTargetDprr] = useState<number>(dprrPlanYear);
  const [targetXlrr, setTargetXlrr] = useState<number>(xlrrPlanYear);
  const [targetTc, setTargetTc] = useState<number>(tcPlanYear);
  const [targetKhtg, setTargetKhtg] = useState<number>(khtgPlanYear);
  const [targetKhtv, setTargetKhtv] = useState<number>(khtvPlanYear);
  const [workDaysLeft, setWorkDaysLeft] = useState<number>(23);

  useEffect(() => {
    setTargetNv(nvPlanYear);
    setTargetDn(dnPlanYear);
    setTargetNxl(nxlPlanYear);
    setTargetDv(dvPlanYear);
    setTargetDprr(dprrPlanYear);
    setTargetXlrr(xlrrPlanYear);
    setTargetTc(tcPlanYear);
    setTargetKhtg(khtgPlanYear);
    setTargetKhtv(khtvPlanYear);
  }, [
    snapshot.id,
    nvPlanYear,
    dnPlanYear,
    nxlPlanYear,
    dvPlanYear,
    dprrPlanYear,
    xlrrPlanYear,
    tcPlanYear,
    khtgPlanYear,
    khtvPlanYear,
  ]);

  // Add new directive form state
  const [showAdd, setShowAdd] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newPillar, setNewPillar] = useState('Nguồn vốn & Hạn mức ĐCVNB');
  const [newCodeRef, setNewCodeRef] = useState('Nguồn vốn');
  const [newAssignedUnit, setNewAssignedUnit] = useState<string>(DEPARTMENT_OPTIONS[0]);
  const [newDeadline, setNewDeadline] = useState<string>(() => formatVnDate(new Date()));
  const [newDiagnosis, setNewDiagnosis] = useState('');
  const [newTarget, setNewTarget] = useState('');
  const [newAction, setNewAction] = useState('');
  const [isAiSuggestingAdd, setIsAiSuggestingAdd] = useState(false);
  const [aiAddError, setAiAddError] = useState<string | null>(null);

  // Inline edit state ("Sửa")
  const [editingDirectiveId, setEditingDirectiveId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<KhanhSonDirective | null>(null);
  const [isAiSuggestingEdit, setIsAiSuggestingEdit] = useState(false);
  const [aiEditError, setAiEditError] = useState<string | null>(null);

  const nvGap = targetNv - nvCurrent;
  const dnGap = targetDn - dnCurrent;
  const nxlMargin = Number((targetNxl - nxlCurrent).toFixed(2));
  const maxNplAllowed = Math.round((Math.max(0, targetDn) * Math.max(0, targetNxl)) / 100);
  const dvGap = targetDv - dvCurrent;
  const dprrGap = targetDprr - dprrCurrent;
  const xlrrGap = targetXlrr - xlrrCurrent;
  const tcGap = targetTc - tcCurrent;
  const khtgGap = targetKhtg - khtgCurrent;
  const khtvGap = targetKhtv - khtvCurrent;

  const nvPerDay = workDaysLeft > 0 ? Math.round(nvGap / workDaysLeft) : 0;
  const dnPerDay = workDaysLeft > 0 ? Math.round(dnGap / workDaysLeft) : 0;
  const dvPerDay = workDaysLeft > 0 ? Number((dvGap / workDaysLeft).toFixed(1)) : 0;
  const dprrPerDay = workDaysLeft > 0 ? Math.round(dprrGap / workDaysLeft) : 0;
  const tcPerDay = workDaysLeft > 0 ? Math.round(tcGap / workDaysLeft) : 0;
  const projectedSalaryCoeff = Number(
    Math.min(1.3, tcPlanYear > 0 ? (targetTc / tcPlanYear) * 1.0 : 1.0).toFixed(2)
  );

  const buildStaticSnapshotAnalysis = (
    topicHint: string,
    departmentHint: string
  ): AiSuggestedDirective => {
    const getDetail = (code: string) => {
      const clean = code.replace(/^0+/, '') || code;
      return snapshot.detailRows.find(
        (r) => r.code === code || (r.code.replace(/^0+/, '') || r.code) === clean
      );
    };

    const rNv = getRow(1);
    const rDn = getRow(3);
    const rNxl = getRow(7);
    const rNn2 = getRow(8);
    const rXlrr = getRow(9);
    const rDv = getRow(11);
    const rTc = getRow(12);
    const rKhtg = getRow(14);
    const dcvnb = getDetail('93102');
    const dcvnbTh = getDetail('93100');
    const dcvnbHm = getDetail('93101');
    const casa = getDetail('11100');
    const nplBal = getDetail('50000');
    const g2Bal = getDetail('36000');

    const nvGapNow = nvPlanYear - nvCurrent;
    const dnGapNow = dnPlanYear - dnCurrent;
    const dvGapNow = dvPlanYear - dvCurrent;
    const tcGapNow = tcPlanYear - tcCurrent;

    const nvPct = rNv?.soKeHoachNamPct ?? (nvPlanYear > 0 ? Number(((nvCurrent / nvPlanYear) * 100).toFixed(2)) : 0);
    const dnPct = rDn?.soKeHoachNamPct ?? (dnPlanYear > 0 ? Number(((dnCurrent / dnPlanYear) * 100).toFixed(2)) : 0);
    const dvPct = rDv?.soKeHoachNamPct ?? (dvPlanYear > 0 ? Number(((dvCurrent / dvPlanYear) * 100).toFixed(2)) : 0);
    const tcPct = rTc?.soKeHoachNamPct ?? (tcPlanYear > 0 ? Number(((tcCurrent / tcPlanYear) * 100).toFixed(2)) : 0);

    const parsedDate = parseVnDate(snapshot.reportDate) || new Date();
    const deadlineDate = new Date(parsedDate.getFullYear(), parsedDate.getMonth() + 1, 0);
    const defaultDeadline = formatVnDate(deadlineDate);

    const candidates: Array<{ key: string; score: number; item: AiSuggestedDirective }> = [
      {
        key: 'nguonvon',
        score: nvGapNow > 0 ? Math.max(10, 100 - nvPct) : 5,
        item: {
          title: `Tăng tốc huy động nguồn vốn bù đắp thiếu hụt kế hoạch (${formatSldhNumber(nvGapNow)} trđ)`,
          codeRef: 'Nguồn vốn',
          pillar: 'Nguồn vốn & Thanh khoản',
          currentDiagnosis: `Tại ngày ${snapshot.reportDate}, nguồn vốn đạt ${formatSldhNumber(nvCurrent)} trđ (${formatSldhNumber(nvPct, 2, true)} KH năm ${formatSldhNumber(nvPlanYear)} trđ), chênh lệch đầu tháng ${formatSldhNumber(rNv?.soDauThangAbs ?? 0)} trđ.${dcvnb ? ` Chênh lệch hạn mức ĐCVNB VNĐ hiện ở mức ${formatSldhNumber(dcvnb.khanhSon)} trđ (TH ${formatSldhNumber(dcvnbTh?.khanhSon)} / HM ${formatSldhNumber(dcvnbHm?.khanhSon)} trđ).` : ''}`,
          quantitativeTarget: `Phấn đấu huy động tăng ròng tối thiểu +${formatSldhNumber(Math.max(0, Math.round(nvGapNow / 2)))} đến +${formatSldhNumber(Math.max(0, nvGapNow))} trđ để nâng tỷ lệ hoàn thành KH năm vượt 95%; duy trì tỷ lệ CASA quanh mức ${casa?.khanhSonText || '31,72%'}.`,
          actionPlan: `Rà soát danh sách khách hàng tiền gửi lớn (${formatSldhNumber(rKhtg?.ngayHomNay)} KH), giữ vững nguồn tiền gửi thanh toán từ đơn vị hành chính sự nghiệp và đẩy mạnh gửi tiết kiệm kỳ hạn 6–12 tháng trên kênh số.`,
          assignedUnit: departmentHint || 'Phòng KH',
          deadline: defaultDeadline,
        },
      },
      {
        key: 'taichinh',
        score: tcGapNow > 0 ? Math.max(10, 100 - tcPct) : 4,
        item: {
          title: `Đẩy mạnh thu lãi & tối ưu chi phí để hoàn thành CLTC sau TLDP (${formatSldhNumber(tcCurrent)} / ${formatSldhNumber(tcPlanYear)} trđ)`,
          codeRef: 'Tài chính',
          pillar: 'Hiệu quả tài chính CLTC',
          currentDiagnosis: `Lũy kế đến ${snapshot.reportDate}, chênh lệch thu chi sau trích lập dự phòng đạt ${formatSldhNumber(tcCurrent)} trđ, hoàn thành ${formatSldhNumber(tcPct, 2, true)} KH năm (${formatSldhNumber(tcPlanYear)} trđ), còn cần tăng thêm ${formatSldhNumber(Math.max(0, tcGapNow))} trđ.`,
          quantitativeTarget: `Hoàn thành >= 100% chỉ tiêu tài chính (${formatSldhNumber(tcPlanYear)} trđ), đảm bảo thu lãi thực thu đạt > 99% lãi phải thu phát sinh trong kỳ.`,
          actionPlan: `Phối hợp thu hồi kịp thời lãi đến hạn các khoản vay nông nghiệp và bán lẻ, kết hợp kiểm soát chi phí huy động vốn bằng cách gia tăng tỷ trọng tiền gửi không kỳ hạn.`,
          assignedUnit: departmentHint || 'Phòng KTNQ',
          deadline: defaultDeadline,
        },
      },
      {
        key: 'duno',
        score: dnGapNow > 0 ? Math.max(8, 100 - dnPct) : 3,
        item: {
          title: `Giải ngân tín dụng trọng tâm hoàn thành KH dư nợ (${formatSldhNumber(dnCurrent)} / ${formatSldhNumber(dnPlanYear)} trđ)`,
          codeRef: 'Dư nợ',
          pillar: 'Tăng trưởng tín dụng',
          currentDiagnosis: `Tổng dư nợ tại ${snapshot.reportDate} đạt ${formatSldhNumber(dnCurrent)} trđ (${formatSldhNumber(dnPct, 2, true)} KH năm), tăng/giảm ${formatSldhNumber(rDn?.soDauThangAbs ?? 0)} trđ so với đầu tháng; còn thiếu ${formatSldhNumber(Math.max(0, dnGapNow))} trđ so với KH năm.`,
          quantitativeTarget: `Giải ngân ròng thêm tối thiểu +${formatSldhNumber(Math.max(500, dnGapNow))} trđ vào phân khúc nông nghiệp nông thôn và khách hàng bán lẻ an toàn.`,
          actionPlan: `Tập trung thẩm định nhanh các hồ sơ vay vốn sản xuất nông nghiệp chủ lực trên địa bàn, đảm bảo tăng trưởng đi đôi với kiểm soát chuẩn hóa mục đích sử dụng vốn.`,
          assignedUnit: departmentHint || 'Phòng KH',
          deadline: defaultDeadline,
        },
      },
      {
        key: 'dichvu',
        score: dvGapNow > 0 ? Math.max(6, 100 - dvPct) : 2,
        item: {
          title: `Thúc đẩy thu dịch vụ phấn đấu hoàn thành vượt KH năm (${formatSldhNumber(dvCurrent)} / ${formatSldhNumber(dvPlanYear)} trđ)`,
          codeRef: 'Dịch vụ',
          pillar: 'Thu dịch vụ & Ngân hàng số',
          currentDiagnosis: `Thu dịch vụ tại ${snapshot.reportDate} đạt ${formatSldhNumber(dvCurrent)} trđ (${formatSldhNumber(dvPct, 2, true)} KH năm ${formatSldhNumber(dvPlanYear)} trđ), còn thiếu ${formatSldhNumber(Math.max(0, dvGapNow))} trđ để cán đích kế hoạch.`,
          quantitativeTarget: `Thu dịch vụ bổ sung tối thiểu +${formatSldhNumber(Math.max(50, dvGapNow))} trđ thông qua thanh toán không dùng tiền mặt, thu phí thẻ, Agribank Plus và bảo hiểm ABIC.`,
          actionPlan: `Gắn chỉ tiêu bán chéo dịch vụ ngân hàng điện tử và bảo hiểm tín dụng vào từng hồ sơ giải ngân mới; vận động toàn thể CBNV giới thiệu khách hàng mở tài khoản thanh toán.`,
          assignedUnit: departmentHint || 'Toàn thể CBNV',
          deadline: defaultDeadline,
        },
      },
      {
        key: 'chatluong',
        score: (rNxl?.ngayHomNay ?? 0) > 0.2 ? 25 : 4,
        item: {
          title: `Kiểm soát chặt chất lượng tín dụng, giữ tỷ lệ nợ xấu ${formatSldhNumber(rNxl?.ngayHomNay, 2, true)} & xử lý nợ nhóm 2`,
          codeRef: 'Nợ xấu',
          pillar: 'Chất lượng tín dụng',
          currentDiagnosis: `Tại ${snapshot.reportDate}, tỷ lệ nợ xấu ở mức ${formatSldhNumber(rNxl?.ngayHomNay, 2, true)} (${formatSldhNumber(nplBal?.khanhSon)} trđ), nợ nhóm 2 ở mức ${formatSldhNumber(rNn2?.ngayHomNay, 2, true)} (${formatSldhNumber(g2Bal?.khanhSon)} trđ) và thu nợ XLRR đạt ${formatSldhNumber(rXlrr?.ngayHomNay)} trđ.`,
          quantitativeTarget: `Giữ tỷ lệ nợ xấu nội bảng ổn định dưới mức trần KH ${formatSldhNumber(rNxl?.khNamNay ?? 0.3, 2, true)} và kéo giảm dư nợ nhóm 2 tối thiểu 20% trong kỳ.`,
          actionPlan: `Rà soát, đôn đốc khách hàng có dư nợ nhóm 2 trước kỳ trả nợ định kỳ; lập phương án thu hồi nợ XLRR gắn trách nhiệm từng cán bộ phụ trách địa bàn.`,
          assignedUnit: departmentHint || 'BGĐ',
          deadline: defaultDeadline,
        },
      },
    ];

    const hintLower = topicHint.trim().toLowerCase();
    if (hintLower) {
      const matched = candidates.find(
        (c) =>
          (hintLower.includes('vốn') && c.key === 'nguonvon') ||
          (hintLower.includes('nợ xấu') && c.key === 'chatluong') ||
          (hintLower.includes('dư nợ') && c.key === 'duno') ||
          (hintLower.includes('dịch vụ') && c.key === 'dichvu') ||
          (hintLower.includes('tài chính') && c.key === 'taichinh')
      );
      if (matched) return matched.item;
    }

    const existingLower = directives.map((d) => d.title.toLowerCase());
    const sorted = [...candidates].sort((a, b) => b.score - a.score);
    const nonDuplicate = sorted.find(
      (c) => !existingLower.some((t) => t.includes(c.item.codeRef.toLowerCase()))
    );
    return (nonDuplicate || sorted[0]).item;
  };

  const requestAiSuggestion = async (
    topicHint: string,
    departmentHint: string
  ): Promise<AiSuggestedDirective> => {
    const tomTatSummary = snapshot.tomTatRows.map((r) => ({
      chiTieu: r.chiTieuChuyenMon,
      ngayHomNay: r.ngayHomNay,
      khNamNay: r.khNamNay,
      soKeHoachNamPct: r.soKeHoachNamPct,
      soDauThangAbs: r.soDauThangAbs,
      soDauNamPct: r.soDauNamPct,
    }));

    const apiBase = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
    const endpoint = apiBase ? `${apiBase}/api/ai/suggest-directive` : '/api/ai/suggest-directive';

    let res: Response;
    try {
      res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportDate: snapshot.reportDate,
          titleLine: snapshot.titleLine,
          summaryMetrics: {
            nvCurrent,
            nvPlanYear,
            dnCurrent,
            dnPlanYear,
            dvCurrent,
            dvPlanYear,
            tcCurrent,
            tcPlanYear,
          },
          tomTatSummary,
          existingTitles: directives.map((d) => d.title),
          topicHint,
          departmentHint,
        }),
      });
    } catch {
      return buildStaticSnapshotAnalysis(topicHint, departmentHint);
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return buildStaticSnapshotAnalysis(topicHint, departmentHint);
    }

    const data = (await res.json()) as Partial<AiSuggestedDirective> & { error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Không thể nhận đề xuất từ AI.');
    }

    return {
      title: data.title || '',
      codeRef: data.codeRef || 'Kinh doanh',
      pillar: data.pillar || 'Điều hành trọng tâm',
      currentDiagnosis: data.currentDiagnosis || '',
      quantitativeTarget: data.quantitativeTarget || '',
      actionPlan: data.actionPlan || '',
      assignedUnit: data.assignedUnit || departmentHint || DEPARTMENT_OPTIONS[0],
      deadline: data.deadline || formatVnDate(new Date()),
    };
  };

  const handleAiSuggestForAdd = async () => {
    setAiAddError(null);
    setIsAiSuggestingAdd(true);
    try {
      const suggestion = await requestAiSuggestion(newTitle, newAssignedUnit);
      setNewTitle(suggestion.title);
      setNewCodeRef(suggestion.codeRef);
      setNewPillar(suggestion.pillar);
      setNewAssignedUnit(suggestion.assignedUnit);
      setNewDeadline(suggestion.deadline);
      setNewDiagnosis(suggestion.currentDiagnosis);
      setNewTarget(suggestion.quantitativeTarget);
      setNewAction(suggestion.actionPlan);
    } catch (err: unknown) {
      setAiAddError(err instanceof Error ? err.message : 'Không thể phân tích AI.');
    } finally {
      setIsAiSuggestingAdd(false);
    }
  };

  const handleAiSuggestForEdit = async () => {
    if (!editDraft) return;
    setAiEditError(null);
    setIsAiSuggestingEdit(true);
    try {
      const suggestion = await requestAiSuggestion(editDraft.title, editDraft.assignedUnit);
      setEditDraft((prev) =>
        prev
          ? {
              ...prev,
              title: suggestion.title || prev.title,
              codeRef: suggestion.codeRef || prev.codeRef,
              pillar: suggestion.pillar || prev.pillar,
              assignedUnit: suggestion.assignedUnit || prev.assignedUnit,
              deadline: suggestion.deadline || prev.deadline,
              currentDiagnosis: suggestion.currentDiagnosis || prev.currentDiagnosis,
              quantitativeTarget: suggestion.quantitativeTarget || prev.quantitativeTarget,
              actionPlan: suggestion.actionPlan || prev.actionPlan,
            }
          : prev
      );
    } catch (err: unknown) {
      setAiEditError(err instanceof Error ? err.message : 'Không thể phân tích AI.');
    } finally {
      setIsAiSuggestingEdit(false);
    }
  };

  const handleAddDirective = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const item: KhanhSonDirective = {
      id: `ks-dir-${Date.now()}`,
      code: `ĐH-0${directives.length + 1}`,
      codeRef: newCodeRef.trim() || 'Kinh doanh',
      pillar: newPillar.trim() || newCodeRef.trim() || 'Điều hành trọng tâm',
      title: newTitle.trim(),
      currentDiagnosis: newDiagnosis.trim() || `Số liệu thực tế ngày ${snapshot.reportDate}`,
      quantitativeTarget: newTarget.trim() || 'Hoàn thành 100% kế hoạch phân giao',
      actionPlan: newAction.trim() || `Giao ${newAssignedUnit} chủ trì triển khai thực hiện`,
      assignedUnit: newAssignedUnit,
      deadline: newDeadline || formatVnDate(new Date()),
      priority: 'Trọng tâm cấp bách',
      status: 'Đang triển khai',
    };
    if (onAddDirective) {
      onAddDirective(item);
    } else {
      setLocalDirectives([item, ...localDirectives]);
    }
    setNewTitle('');
    setNewDiagnosis('');
    setNewTarget('');
    setNewAction('');
    setAiAddError(null);
    setShowAdd(false);
  };

  const startEditDirective = (dir: KhanhSonDirective) => {
    const cleanAssigned = LEGACY_ASSIGNED_UNITS.has(dir.assignedUnit) ? '' : dir.assignedUnit;
    const cleanDeadline =
      LEGACY_ASSIGNED_UNITS.has(dir.assignedUnit) && LEGACY_DEADLINES.has(dir.deadline)
        ? formatVnDate(new Date())
        : dir.deadline || formatVnDate(new Date());
    setAiEditError(null);
    setEditingDirectiveId(dir.id);
    setEditDraft({
      ...dir,
      assignedUnit: cleanAssigned || DEPARTMENT_OPTIONS[0],
      deadline: cleanDeadline,
    });
  };

  const handleSaveEditDirective = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editDraft || !editDraft.title.trim()) return;
    if (onUpdateDirective) {
      onUpdateDirective(editDraft);
    } else {
      setLocalDirectives((prev) =>
        prev.map((d) => (d.id === editDraft.id ? editDraft : d))
      );
    }
    setEditingDirectiveId(null);
    setEditDraft(null);
    setAiEditError(null);
  };

  return (
    <div className="space-y-8">
      {/* Section 1: Early Warning Alerts */}
      <section className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-[#A61C3C]" />
            <h2 className="text-lg font-bold text-neutral-900">
              01. Phân tích nhóm chỉ tiêu cảnh báo sớm
            </h2>
          </div>
          <span className="text-xs font-mono text-neutral-500">Đơn vị tính: Triệu đồng</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
          <div className="p-4 bg-[#F8F9FA] border border-neutral-200 rounded-lg space-y-1.5">
            <div className="flex items-center justify-between text-neutral-500">
              <span>Hạn mức ĐCVNB VNĐ</span>
              <span className="font-mono text-[#DC2626] font-semibold">Cần lưu ý</span>
            </div>
            <div className="text-lg font-bold font-mono text-[#DC2626] tabular-nums">
              -28.324 triệu đ
            </div>
            <p className="text-neutral-600 leading-relaxed text-justify">
              Thực hiện ĐCVNB VNĐ đạt <strong>409.176 trđ</strong> / Hạn mức giao{' '}
              <strong>437.500 trđ</strong> (Số ngày vi phạm liên tiếp: 0 ngày).
            </p>
          </div>

          <div className="p-4 bg-[#F8F9FA] border border-neutral-200 rounded-lg space-y-1.5">
            <div className="flex items-center justify-between text-neutral-500">
              <span>Dư nợ BĐS KHCN</span>
              <span className="font-mono text-[#D97706] font-semibold">Vượt KH Quý</span>
            </div>
            <div className="text-lg font-bold font-mono text-[#D97706] tabular-nums">
              +3.524 triệu đ
            </div>
            <p className="text-neutral-600 leading-relaxed text-justify">
              Dư nợ BĐS KHCN hiện tại <strong>6.524 trđ</strong> so với KH Quý{' '}
              <strong>3.000 trđ</strong> (Sửa chữa nhà: 4.047 trđ · Mua nhà đất: 2.477 trđ).
            </p>
          </div>

          <div className="p-4 bg-[#F8F9FA] border border-neutral-200 rounded-lg space-y-1.5">
            <div className="flex items-center justify-between text-neutral-500">
              <span>Nợ phát sinh</span>
              <span className="font-mono text-[#0E7C47] font-semibold">An toàn</span>
            </div>
            <div className="text-lg font-bold font-mono text-[#0E7C47] tabular-nums">
              0 triệu đ
            </div>
            <p className="text-neutral-600 leading-relaxed text-justify">
              Không phát sinh nợ nhóm 2 hoặc nợ xấu tăng mới từ 500 triệu đồng trở lên trong kỳ báo cáo.
            </p>
          </div>

          <div className="p-4 bg-[#F8F9FA] border border-neutral-200 rounded-lg space-y-1.5">
            <div className="flex items-center justify-between text-neutral-500">
              <span>Tỷ lệ CASA</span>
              <span className="font-mono text-[#0E7C47] font-semibold">Top 1 Toàn Tỉnh</span>
            </div>
            <div className="text-lg font-bold font-mono text-[#0E7C47] tabular-nums">
              31,72%
            </div>
            <p className="text-neutral-600 leading-relaxed text-justify">
              VHĐ không kỳ hạn đạt <strong>193.111 trđ</strong> (cao gấp đôi bình quân Toàn Tỉnh
              16,84%), giúp tối ưu chi phí vốn.
            </p>
          </div>
        </div>
      </section>

      {/* Section 2: Interactive Target & Daily Quota Calculator (All 8 Indicators) */}
      <section className="bg-white border border-neutral-200 rounded-xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
          <div className="flex items-center gap-2.5">
            <Calculator className="w-5 h-5 text-[#A61C3C]" />
            <h2 className="text-lg font-bold text-neutral-900">
              02. Xây dựng kế hoạch &amp; giao khoán định mức
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              setTargetNv(nvPlanYear);
              setTargetDn(dnPlanYear);
              setTargetNxl(nxlPlanYear);
              setTargetDv(dvPlanYear);
              setTargetDprr(dprrPlanYear);
              setTargetXlrr(xlrrPlanYear);
              setTargetTc(tcPlanYear);
              setTargetKhtg(khtgPlanYear);
              setTargetKhtv(khtvPlanYear);
              setWorkDaysLeft(23);
            }}
            className="px-3 py-1.5 text-xs font-medium text-neutral-600 bg-neutral-100 hover:bg-neutral-200 rounded-lg flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Khôi phục theo KH Năm 2026</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Left Inputs: All 8 Indicators */}
          <div className="lg:col-span-6 flex flex-col justify-between space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 flex-1">
              {/* 01. Nguồn vốn */}
              <div className="p-3.5 flex flex-col justify-between space-y-1.5">
                <label className="block font-medium text-neutral-700">
                  01. Mục tiêu Nguồn vốn (Triệu đ)
                </label>
                <FormattedNumberInput
                  value={targetNv}
                  onChange={setTargetNv}
                  ariaLabel="01. Mục tiêu Nguồn vốn"
                  className="w-full px-3 py-1.5 font-mono font-semibold text-neutral-900 tabular-nums bg-[#F8F9FA] border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg"
                />
                <span className="text-[11px] text-neutral-500 font-mono tabular-nums">
                  Hiện tại: {formatSldhNumber(nvCurrent)} · KH Năm: {formatSldhNumber(nvPlanYear)}
                </span>
              </div>

              {/* 02. Dư nợ */}
              <div className="p-3.5 flex flex-col justify-between space-y-1.5">
                <label className="block font-medium text-neutral-700">
                  02. Mục tiêu Dư nợ (Triệu đ)
                </label>
                <FormattedNumberInput
                  value={targetDn}
                  onChange={setTargetDn}
                  ariaLabel="02. Mục tiêu Dư nợ"
                  className="w-full px-3 py-1.5 font-mono font-semibold text-neutral-900 tabular-nums bg-[#F8F9FA] border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg"
                />
                <span className="text-[11px] text-neutral-500 font-mono tabular-nums">
                  Hiện tại: {formatSldhNumber(dnCurrent)} · KH Năm: {formatSldhNumber(dnPlanYear)}
                </span>
              </div>

              {/* 03. Tỷ lệ nợ xấu */}
              <div className="p-3.5 flex flex-col justify-between space-y-1.5">
                <label className="block font-medium text-neutral-700">
                  03. Trần Tỷ lệ nợ xấu (%)
                </label>
                <FormattedNumberInput
                  value={targetNxl}
                  onChange={setTargetNxl}
                  decimals={2}
                  ariaLabel="03. Trần Tỷ lệ nợ xấu"
                  className="w-full px-3 py-1.5 font-mono font-semibold text-neutral-900 tabular-nums bg-[#F8F9FA] border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg"
                />
                <span className="text-[11px] text-neutral-500 font-mono tabular-nums">
                  Hiện tại: {formatSldhNumber(nxlCurrent, 2, true)} · KH Năm: ≤ {formatSldhNumber(nxlPlanYear, 2, true)}
                </span>
              </div>

              {/* 04. Thu dịch vụ */}
              <div className="p-3.5 flex flex-col justify-between space-y-1.5">
                <label className="block font-medium text-neutral-700">
                  04. Mục tiêu Thu dịch vụ (Triệu đ)
                </label>
                <FormattedNumberInput
                  value={targetDv}
                  onChange={setTargetDv}
                  ariaLabel="04. Mục tiêu Thu dịch vụ"
                  className="w-full px-3 py-1.5 font-mono font-semibold text-neutral-900 tabular-nums bg-[#F8F9FA] border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg"
                />
                <span className="text-[11px] text-neutral-500 font-mono tabular-nums">
                  Hiện tại: {formatSldhNumber(dvCurrent)} · KH Năm: {formatSldhNumber(dvPlanYear)}
                </span>
              </div>

              {/* 05. Trích lập dự phòng */}
              <div className="p-3.5 flex flex-col justify-between space-y-1.5">
                <label className="block font-medium text-neutral-700">
                  05. Mục tiêu Trích lập dự phòng (Triệu đ)
                </label>
                <FormattedNumberInput
                  value={targetDprr}
                  onChange={setTargetDprr}
                  ariaLabel="05. Mục tiêu Trích lập dự phòng"
                  className="w-full px-3 py-1.5 font-mono font-semibold text-neutral-900 tabular-nums bg-[#F8F9FA] border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg"
                />
                <span className="text-[11px] text-neutral-500 font-mono tabular-nums">
                  Hiện tại: {formatSldhNumber(dprrCurrent)} · KH Năm: {formatSldhNumber(dprrPlanYear)}
                </span>
              </div>

              {/* 06. Thu nợ XLRR */}
              <div className="p-3.5 flex flex-col justify-between space-y-1.5">
                <label className="block font-medium text-neutral-700">
                  06. Mục tiêu Thu nợ XLRR (Triệu đ)
                </label>
                <FormattedNumberInput
                  value={targetXlrr}
                  onChange={setTargetXlrr}
                  ariaLabel="06. Mục tiêu Thu nợ XLRR"
                  className="w-full px-3 py-1.5 font-mono font-semibold text-neutral-900 tabular-nums bg-[#F8F9FA] border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg"
                />
                <span className="text-[11px] text-neutral-500 font-mono tabular-nums">
                  Hiện tại: {formatSldhNumber(xlrrCurrent)} · KH Năm: {formatSldhNumber(xlrrPlanYear)}
                </span>
              </div>

              {/* 07. CLTC sau TLDP */}
              <div className="p-3.5 flex flex-col justify-between space-y-1.5">
                <label className="block font-medium text-neutral-700">
                  07. Mục tiêu Tài chính sau TLDP (Triệu đ)
                </label>
                <FormattedNumberInput
                  value={targetTc}
                  onChange={setTargetTc}
                  ariaLabel="07. Mục tiêu Tài chính sau TLDP"
                  className="w-full px-3 py-1.5 font-mono font-semibold text-neutral-900 tabular-nums bg-[#F8F9FA] border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg"
                />
                <span className="text-[11px] text-neutral-500 font-mono tabular-nums">
                  Hiện tại: {formatSldhNumber(tcCurrent)} · KH Năm: {formatSldhNumber(tcPlanYear)}
                </span>
              </div>

              {/* 08. Số liệu khách hàng */}
              <div className="p-3.5 flex flex-col justify-between space-y-1.5">
                <label className="block font-medium text-neutral-700">
                  08. Mục tiêu Khách hàng (TG / TV)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <FormattedNumberInput
                      value={targetKhtg}
                      onChange={setTargetKhtg}
                      ariaLabel="Mục tiêu KH tiền gửi"
                      className="w-full px-2.5 py-1.5 font-mono font-semibold text-neutral-900 tabular-nums bg-[#F8F9FA] border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg"
                    />
                    <span className="block text-[10px] text-neutral-500 font-mono tabular-nums mt-0.5">
                      TG: {formatSldhNumber(khtgCurrent)}/{formatSldhNumber(khtgPlanYear)}
                    </span>
                  </div>
                  <div>
                    <FormattedNumberInput
                      value={targetKhtv}
                      onChange={setTargetKhtv}
                      ariaLabel="Mục tiêu KH tiền vay"
                      className="w-full px-2.5 py-1.5 font-mono font-semibold text-neutral-900 tabular-nums bg-[#F8F9FA] border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg"
                    />
                    <span className="block text-[10px] text-neutral-500 font-mono tabular-nums mt-0.5">
                      TV: {formatSldhNumber(khtvCurrent)}/{formatSldhNumber(khtvPlanYear)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-3.5 bg-white border border-neutral-200 rounded-lg space-y-2">
              <div className="flex items-center justify-between text-neutral-700">
                <span className="font-medium">Số ngày làm việc còn lại để hoàn thành mục tiêu:</span>
                <strong className="font-mono text-[#A61C3C] tabular-nums">{workDaysLeft} ngày</strong>
              </div>
              <input
                type="range"
                min={5}
                max={90}
                value={workDaysLeft}
                onChange={(e) => setWorkDaysLeft(Number(e.target.value))}
                className="w-full accent-[#A61C3C] cursor-pointer"
              />
            </div>
          </div>

          {/* Right Computed Quotas: All 8 Indicators */}
          <div className="lg:col-span-6 flex flex-col justify-between space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs flex-1">
              {/* 01. Nguồn vốn */}
              <div className="p-3.5 flex flex-col justify-between space-y-1">
                <div className="text-neutral-500">01. Nguồn vốn cần huy động thêm</div>
                <div className="text-base font-bold font-mono text-[#A61C3C] tabular-nums">
                  {nvGap >= 0 ? `+${formatSldhNumber(nvGap)}` : formatSldhNumber(nvGap)} trđ
                </div>
                <div className="font-mono text-[11px] text-neutral-600 tabular-nums">
                  {formatSldhNumber(Math.max(0, nvPerDay))} trđ/ngày ·{' '}
                  <strong>{formatSldhNumber(Math.max(0, Math.round(nvGap / staffCount)))} trđ/CBNV</strong>
                </div>
              </div>

              {/* 02. Dư nợ */}
              <div className="p-3.5 flex flex-col justify-between space-y-1">
                <div className="text-neutral-500">02. Dư nợ cần giải ngân thêm</div>
                <div className="text-base font-bold font-mono text-[#0E7C47] tabular-nums">
                  {dnGap >= 0 ? `+${formatSldhNumber(dnGap)}` : formatSldhNumber(dnGap)} trđ
                </div>
                <div className="font-mono text-[11px] text-neutral-600 tabular-nums">
                  {formatSldhNumber(Math.max(0, dnPerDay))} trđ/ngày ·{' '}
                  <strong>{formatSldhNumber(Math.max(0, Math.round(dnGap / cbtdCount)))} trđ/CBTD</strong>
                </div>
              </div>

              {/* 03. Tỷ lệ nợ xấu */}
              <div className="p-3.5 flex flex-col justify-between space-y-1">
                <div className="text-neutral-500">03. Kiểm soát tỷ lệ nợ xấu</div>
                <div
                  className={`text-base font-bold font-mono tabular-nums ${
                    nxlMargin >= 0 ? 'text-[#0E7C47]' : 'text-[#DC2626]'
                  }`}
                >
                  {nxlMargin >= 0
                    ? `An toàn (dư địa ${formatSldhNumber(nxlMargin, 2, true)})`
                    : `Cần giảm ${formatSldhNumber(Math.abs(nxlMargin), 2, true)}`}
                </div>
                <div className="font-mono text-[11px] text-neutral-600 tabular-nums">
                  Hiện tại: {formatSldhNumber(nplBalance)} trđ · Trần tối đa:{' '}
                  <strong>{formatSldhNumber(maxNplAllowed)} trđ</strong>
                </div>
              </div>

              {/* 04. Thu dịch vụ */}
              <div className="p-3.5 flex flex-col justify-between space-y-1">
                <div className="text-neutral-500">04. Thu dịch vụ cần thu thêm</div>
                <div className="text-base font-bold font-mono text-neutral-900 tabular-nums">
                  {dvGap >= 0 ? `+${formatSldhNumber(dvGap)}` : formatSldhNumber(dvGap)} trđ
                </div>
                <div className="font-mono text-[11px] text-neutral-600 tabular-nums">
                  {formatSldhNumber(Math.max(0, dvPerDay), 1)} trđ/ngày ·{' '}
                  <strong>{formatSldhNumber(Math.max(0, Math.round(dvGap / staffCount)))} trđ/CBNV</strong>
                </div>
              </div>

              {/* 05. Trích lập dự phòng */}
              <div className="p-3.5 flex flex-col justify-between space-y-1">
                <div className="text-neutral-500">05. Trích lập dự phòng còn lại</div>
                <div className="text-base font-bold font-mono text-neutral-900 tabular-nums">
                  {dprrGap >= 0 ? `+${formatSldhNumber(dprrGap)}` : formatSldhNumber(dprrGap)} trđ
                </div>
                <div className="font-mono text-[11px] text-neutral-600 tabular-nums">
                  {formatSldhNumber(Math.max(0, dprrPerDay))} trđ/ngày ·{' '}
                  <strong>
                    {targetDprr > 0
                      ? formatSldhNumber((dprrCurrent / targetDprr) * 100, 2, true)
                      : '0,00%'}
                  </strong>{' '}
                  mục tiêu
                </div>
              </div>

              {/* 06. Thu nợ XLRR */}
              <div className="p-3.5 flex flex-col justify-between space-y-1">
                <div className="text-neutral-500">06. Thu nợ XLRR so với mục tiêu</div>
                <div
                  className={`text-base font-bold font-mono tabular-nums ${
                    xlrrGap <= 0 ? 'text-[#0E7C47]' : 'text-[#A61C3C]'
                  }`}
                >
                  {xlrrGap <= 0
                    ? `Vượt +${formatSldhNumber(Math.abs(xlrrGap))} trđ`
                    : `Cần thu thêm +${formatSldhNumber(xlrrGap)} trđ`}
                </div>
                <div className="font-mono text-[11px] text-neutral-600 tabular-nums">
                  Bình quân:{' '}
                  <strong>{formatSldhNumber(Math.max(0, Math.round(xlrrGap / cbtdCount)))} trđ/CBTD</strong> ·{' '}
                  {targetXlrr > 0
                    ? formatSldhNumber((xlrrCurrent / targetXlrr) * 100, 2, true)
                    : '0,00%'}
                </div>
              </div>

              {/* 07. CLTC sau TLDP */}
              <div className="p-3.5 flex flex-col justify-between space-y-1">
                <div className="text-neutral-500">07. CLTC sau TLDP &amp; Hệ số lương</div>
                <div className="text-base font-bold font-mono text-[#0E7C47] tabular-nums">
                  {tcGap >= 0 ? `+${formatSldhNumber(tcGap)}` : formatSldhNumber(tcGap)} trđ
                </div>
                <div className="font-mono text-[11px] text-neutral-600 tabular-nums">
                  {formatSldhNumber(Math.max(0, tcPerDay))} trđ/ngày · Hệ số lương:{' '}
                  <strong>{projectedSalaryCoeff.toFixed(2).replace('.', ',')}</strong>
                </div>
              </div>

              {/* 08. Số liệu khách hàng */}
              <div className="p-3.5 flex flex-col justify-between space-y-1">
                <div className="text-neutral-500">08. Khách hàng cần phát triển thêm</div>
                <div className="text-base font-bold font-mono text-neutral-900 tabular-nums">
                  TG: {khtgGap >= 0 ? `+${formatSldhNumber(khtgGap)}` : formatSldhNumber(khtgGap)} · TV:{' '}
                  {khtvGap >= 0 ? `+${formatSldhNumber(khtvGap)}` : formatSldhNumber(khtvGap)}
                </div>
                <div className="font-mono text-[11px] text-neutral-600 tabular-nums">
                  <strong>{formatSldhNumber(Math.max(0, Math.round(khtgGap / staffCount)))} KH TG/CBNV</strong> ·{' '}
                  <strong>{formatSldhNumber(Math.max(0, Math.round(khtvGap / cbtdCount)))} KH TV/CBTD</strong>
                </div>
              </div>
            </div>

            <div className="p-3.5 bg-white border border-neutral-200 rounded-lg text-xs text-neutral-600 leading-relaxed text-justify">
              <strong>Định hướng giao khoán chỉ tiêu:</strong> Với quy mô nhân sự{' '}
              <strong>{staffCount} lao động</strong> và <strong>{String(cbtdCount).padStart(2, '0')} CBTD</strong>,
              mỗi CBTD cần giải ngân ròng thêm{' '}
              <strong className="font-mono text-[#0E7C47]">
                {formatSldhNumber(Math.max(0, Math.round(dnGap / cbtdCount)))} triệu đồng
              </strong>{' '}
              và mỗi CBNV vận động thêm{' '}
              <strong className="font-mono text-[#A61C3C]">
                {formatSldhNumber(Math.max(0, Math.round(nvGap / staffCount)))} triệu đồng
              </strong>{' '}
              tiền gửi để Chi nhánh hoàn thành toàn diện 8/8 chỉ tiêu kế hoạch năm 2026.
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Strategic Directives */}
      <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Compass className="w-5 h-5 text-[#A61C3C]" />
            <h2 className="text-lg font-bold text-neutral-900">
              03. Đề xuất định hướng &amp; giải pháp điều hành trọng tâm
            </h2>
          </div>

          <button
            type="button"
            onClick={() => {
              setAiAddError(null);
              setShowAdd((prev) => !prev);
            }}
            className="px-3.5 py-2 text-xs font-medium text-white bg-[#A61C3C] hover:bg-[#8C1531] rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm định hướng chỉ đạo</span>
          </button>
        </div>

        {showAdd && (
          <form
            onSubmit={handleAddDirective}
            className="p-6 bg-[#F8F9FA] border-b border-neutral-200 space-y-5 text-xs"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="font-bold text-sm text-neutral-900">
                Thêm định hướng chỉ đạo mới
              </div>
              <button
                type="button"
                disabled={isAiSuggestingAdd}
                onClick={() => void handleAiSuggestForAdd()}
                className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0E7C47] hover:bg-[#0B6338] disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Sparkles className={`w-3.5 h-3.5 ${isAiSuggestingAdd ? 'animate-pulse' : ''}`} />
                <span>
                  {isAiSuggestingAdd ? 'AI đang phân tích số liệu...' : 'AI phân tích và đề xuất'}
                </span>
              </button>
            </div>

            {aiAddError && (
              <div className="p-3 bg-[#DC2626]/10 border border-[#DC2626]/30 rounded-lg text-xs text-[#DC2626] font-medium">
                {aiAddError}
              </div>
            )}

            {/* Row 1: Title, Indicator Group, Department, Deadline */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
              <div className="md:col-span-5">
                <label className="block font-medium text-neutral-700 mb-1.5">
                  Tiêu đề định hướng điều hành
                </label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Nhập tiêu đề chỉ đạo hoặc bấm AI phân tích và đề xuất..."
                  className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg"
                  required
                />
              </div>

              <div className="md:col-span-2">
                <label className="block font-medium text-neutral-700 mb-1.5">
                  Nhóm chỉ tiêu liên quan
                </label>
                <input
                  type="text"
                  value={newCodeRef}
                  onChange={(e) => setNewCodeRef(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg font-mono"
                />
              </div>

              <div className="md:col-span-3">
                <label className="block font-medium text-neutral-700 mb-1.5">
                  Bộ phận thực hiện
                </label>
                <select
                  value={newAssignedUnit}
                  onChange={(e) => setNewAssignedUnit(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg text-neutral-900 cursor-pointer"
                >
                  {DEPARTMENT_OPTIONS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2">
                <label className="block font-medium text-neutral-700 mb-1.5">
                  Thời hạn thực hiện:
                </label>
                <CalendarDateInput value={newDeadline} onChange={setNewDeadline} />
              </div>
            </div>

            {/* Row 2: Three balanced analytical textareas */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block font-medium text-neutral-700 mb-1.5">
                  Thực trạng số liệu
                </label>
                <textarea
                  rows={3}
                  value={newDiagnosis}
                  onChange={(e) => setNewDiagnosis(e.target.value)}
                  placeholder="Chẩn đoán thực trạng từ số liệu kỳ báo cáo..."
                  className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg resize-y leading-relaxed"
                />
              </div>
              <div>
                <label className="block font-medium text-neutral-700 mb-1.5">
                  Mục tiêu định lượng
                </label>
                <textarea
                  rows={3}
                  value={newTarget}
                  onChange={(e) => setNewTarget(e.target.value)}
                  placeholder="Chỉ tiêu định lượng cụ thể cần đạt..."
                  className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg resize-y leading-relaxed"
                />
              </div>
              <div>
                <label className="block font-medium text-neutral-700 mb-1.5">
                  Giải pháp triển khai
                </label>
                <textarea
                  rows={3}
                  value={newAction}
                  onChange={(e) => setNewAction(e.target.value)}
                  placeholder="Các giải pháp và hành động điều hành trọng tâm..."
                  className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg resize-y leading-relaxed"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-neutral-200">
              <button
                type="button"
                onClick={() => {
                  setShowAdd(false);
                  setAiAddError(null);
                }}
                className="px-3.5 py-2 text-neutral-600 hover:text-neutral-900 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-2 font-semibold text-white bg-[#0E7C47] hover:bg-[#0B6338] rounded-lg cursor-pointer"
              >
                Lưu định hướng
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-neutral-200">
          {directives.map((dir) => {
            const isEditing = editingDirectiveId === dir.id && editDraft !== null;
            const showAssignedUnit =
              Boolean(dir.assignedUnit) && !LEGACY_ASSIGNED_UNITS.has(dir.assignedUnit);
            const showDeadline =
              Boolean(dir.deadline) &&
              !(LEGACY_ASSIGNED_UNITS.has(dir.assignedUnit) && LEGACY_DEADLINES.has(dir.deadline));

            if (isEditing && editDraft) {
              return (
                <form
                  key={dir.id}
                  onSubmit={handleSaveEditDirective}
                  className="p-6 bg-[#F8F9FA] space-y-5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-[#A61C3C]">{editDraft.code}</span>
                      <span className="font-bold text-sm text-neutral-900">
                        Điều chỉnh định hướng chỉ đạo
                      </span>
                    </div>
                    <button
                      type="button"
                      disabled={isAiSuggestingEdit}
                      onClick={() => void handleAiSuggestForEdit()}
                      className="px-3.5 py-1.5 text-xs font-semibold text-white bg-[#0E7C47] hover:bg-[#0B6338] disabled:opacity-60 rounded-lg inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Sparkles
                        className={`w-3.5 h-3.5 ${isAiSuggestingEdit ? 'animate-pulse' : ''}`}
                      />
                      <span>
                        {isAiSuggestingEdit
                          ? 'AI đang phân tích số liệu...'
                          : 'AI phân tích và đề xuất'}
                      </span>
                    </button>
                  </div>

                  {aiEditError && (
                    <div className="p-3 bg-[#DC2626]/10 border border-[#DC2626]/30 rounded-lg text-xs text-[#DC2626] font-medium">
                      {aiEditError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
                    <div className="md:col-span-5">
                      <label className="block font-medium text-neutral-700 mb-1.5">
                        Tiêu đề định hướng điều hành
                      </label>
                      <input
                        type="text"
                        value={editDraft.title}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, title: e.target.value })
                        }
                        className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg"
                        required
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="block font-medium text-neutral-700 mb-1.5">
                        Nhóm chỉ tiêu liên quan
                      </label>
                      <input
                        type="text"
                        value={editDraft.codeRef}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, codeRef: e.target.value })
                        }
                        className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg font-mono"
                      />
                    </div>

                    <div className="md:col-span-3">
                      <label className="block font-medium text-neutral-700 mb-1.5">
                        Bộ phận thực hiện
                      </label>
                      <select
                        value={
                          DEPARTMENT_OPTIONS.includes(
                            editDraft.assignedUnit as (typeof DEPARTMENT_OPTIONS)[number]
                          )
                            ? editDraft.assignedUnit
                            : DEPARTMENT_OPTIONS[0]
                        }
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, assignedUnit: e.target.value })
                        }
                        className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg text-neutral-900 cursor-pointer"
                      >
                        {DEPARTMENT_OPTIONS.map((dept) => (
                          <option key={dept} value={dept}>
                            {dept}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="md:col-span-2">
                      <label className="block font-medium text-neutral-700 mb-1.5">
                        Thời hạn thực hiện:
                      </label>
                      <CalendarDateInput
                        value={editDraft.deadline}
                        onChange={(nextDate) =>
                          setEditDraft({ ...editDraft, deadline: nextDate })
                        }
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block font-medium text-neutral-700 mb-1.5">
                        Chẩn đoán từ file SLDH
                      </label>
                      <textarea
                        rows={3}
                        value={editDraft.currentDiagnosis}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, currentDiagnosis: e.target.value })
                        }
                        className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg resize-y leading-relaxed"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-neutral-700 mb-1.5">
                        Mục tiêu định lượng
                      </label>
                      <textarea
                        rows={3}
                        value={editDraft.quantitativeTarget}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, quantitativeTarget: e.target.value })
                        }
                        className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg resize-y leading-relaxed"
                      />
                    </div>
                    <div>
                      <label className="block font-medium text-neutral-700 mb-1.5">
                        Giải pháp điều hành
                      </label>
                      <textarea
                        rows={3}
                        value={editDraft.actionPlan}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, actionPlan: e.target.value })
                        }
                        className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg resize-y leading-relaxed"
                      />
                    </div>
                  </div>

                  <div className="flex justify-end gap-2 pt-2 border-t border-neutral-200">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingDirectiveId(null);
                        setEditDraft(null);
                        setAiEditError(null);
                      }}
                      className="px-3.5 py-2 text-neutral-600 hover:text-neutral-900 cursor-pointer"
                    >
                      Hủy
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-2 font-semibold text-white bg-[#A61C3C] hover:bg-[#8C1531] rounded-lg cursor-pointer"
                    >
                      Lưu điều chỉnh
                    </button>
                  </div>
                </form>
              );
            }

            return (
              <div
                key={dir.id}
                className="p-6 hover:bg-neutral-50/70 transition-colors flex flex-col lg:flex-row lg:items-stretch justify-between gap-6"
              >
                <div className="space-y-2.5 max-w-4xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                    <span className="font-mono font-semibold text-[#A61C3C]">{dir.code}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-neutral-700">{dir.pillar}</span>
                    {showAssignedUnit && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>Bộ phận thực hiện: <strong className="text-neutral-800">{dir.assignedUnit}</strong></span>
                      </>
                    )}
                    {showDeadline && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">
                          Thời hạn thực hiện: <strong className="text-neutral-800">{dir.deadline}</strong>
                        </span>
                      </>
                    )}
                  </div>

                  <h4 className="text-base font-bold text-neutral-900">{dir.title}</h4>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1 text-xs">
                    <div className="space-y-1">
                      <div className="font-semibold text-neutral-700">Chẩn đoán từ file SLDH:</div>
                      <p className="text-neutral-600 leading-relaxed text-justify">
                        {dir.currentDiagnosis}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <div className="font-semibold text-[#0E7C47] flex items-center gap-1">
                        <TrendingUp className="w-3.5 h-3.5" />
                        <span>Mục tiêu định lượng:</span>
                      </div>
                      <p className="text-neutral-800 font-medium leading-relaxed text-justify">
                        {dir.quantitativeTarget}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <div className="font-semibold text-neutral-700">Giải pháp điều hành:</div>
                      <p className="text-neutral-600 leading-relaxed text-justify">
                        {dir.actionPlan}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col lg:flex-col items-start lg:items-end justify-between gap-3 shrink-0">
                  <div className="flex flex-col items-start lg:items-end gap-2">
                    <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-lg overflow-x-auto max-w-full">
                      {(
                        ['Đang triển khai', 'Đạt tiến độ', 'Cần đôn đốc'] as KhanhSonDirective['status'][]
                      ).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => {
                            if (onUpdateDirectiveStatus) {
                              onUpdateDirectiveStatus(dir.id, st);
                            } else {
                              setLocalDirectives((prev) =>
                                prev.map((d) => (d.id === dir.id ? { ...d, status: st } : d))
                              );
                            }
                          }}
                          className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                            dir.status === st
                              ? st === 'Đạt tiến độ'
                                ? 'bg-[#0E7C47] text-white'
                                : st === 'Cần đôn đốc'
                                  ? 'bg-[#DC2626] text-white'
                                  : 'bg-white text-neutral-900 shadow-xs'
                              : 'text-neutral-600 hover:text-neutral-900'
                          }`}
                        >
                          {st}
                        </button>
                      ))}
                    </div>
                    {dir.status === 'Đạt tiến độ' && (
                      <span className="text-[11px] text-[#0E7C47] flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Đúng lộ trình kế hoạch</span>
                      </span>
                    )}
                  </div>

                  {/* Sửa & Xóa actions */}
                  <div className="flex items-center gap-2 lg:mt-auto">
                    <button
                      type="button"
                      onClick={() => startEditDirective(dir)}
                      title="Sửa định hướng"
                      className="px-3 py-1.5 text-xs font-medium text-neutral-700 bg-white border border-neutral-300 hover:border-[#A61C3C] hover:text-[#A61C3C] rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      <span>Sửa</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (window.confirm(`Bạn có chắc chắn muốn xóa định hướng "${dir.code}: ${dir.title}" không?`)) {
                          if (onDeleteDirective) {
                            onDeleteDirective(dir.id);
                          } else {
                            setLocalDirectives((prev) => prev.filter((d) => d.id !== dir.id));
                          }
                        }
                      }}
                      title="Xóa định hướng"
                      className="px-3 py-1.5 text-xs font-medium text-[#DC2626] bg-[#DC2626]/10 hover:bg-[#DC2626] hover:text-white rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Xóa</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
