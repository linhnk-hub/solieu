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
  '2 phòng nghiệp vụ',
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
        className="w-full h-9 px-3 bg-white border border-neutral-300 hover:border-[#A61C3C] focus:border-[#A61C3C] focus:outline-none rounded-lg flex items-center justify-between gap-2 text-xs font-mono text-neutral-900 cursor-pointer transition-colors"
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

export const INITIAL_KHANHSON_DIRECTIVES: KhanhSonDirective[] = [];

interface FinancialPlanningAdvisoryProps {
  snapshot: DailySldhSnapshot;
  directives?: KhanhSonDirective[];
  onAddDirective?: (directive: KhanhSonDirective) => void;
  onAddDirectivesBatch?: (directives: KhanhSonDirective[]) => void;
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

interface AiBatchAnalysisResult {
  summaryObservation: string;
  directives: AiSuggestedDirective[];
}

export const FinancialPlanningAdvisory: React.FC<FinancialPlanningAdvisoryProps> = ({
  snapshot,
  directives: externalDirectives,
  onAddDirective,
  onAddDirectivesBatch,
  onUpdateDirective,
  onDeleteDirective,
}) => {
  const [localDirectives, setLocalDirectives] = useState<KhanhSonDirective[]>(
    INITIAL_KHANHSON_DIRECTIVES
  );
  const directives = externalDirectives ?? localDirectives;

  const getRow = (stt: number) => snapshot.tomTatRows.find((r) => r.stt === stt);
  const getDetailRow = (code: string) => {
    const clean = code.replace(/^0+/, '') || code;
    return snapshot.detailRows.find(
      (r) => r.code === code || (r.code.replace(/^0+/, '') || r.code) === clean
    );
  };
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

  // Batch AI review state ("AI phân tích số liệu thực hiện")
  const [isAiAnalyzingBatch, setIsAiAnalyzingBatch] = useState(false);
  const [aiBatchError, setAiBatchError] = useState<string | null>(null);
  const [aiBatchPreview, setAiBatchPreview] = useState<{
    summaryObservation: string;
    items: Array<AiSuggestedDirective & { selected: boolean }>;
  } | null>(null);

  // Inline edit state ("Sửa")
  const [editingDirectiveId, setEditingDirectiveId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<KhanhSonDirective | null>(null);
  const [isAiSuggestingEdit, setIsAiSuggestingEdit] = useState(false);
  const [aiEditError, setAiEditError] = useState<string | null>(null);

  // Track AI suggestions within session so repeated clicks explore all pillars without looping
  const lastAiAddTitleRef = useRef<string>('');
  const lastAiEditTitleRef = useRef<string>('');
  const sessionSuggestedRef = useRef<Array<{ key?: string; title: string; codeRef: string; pillar: string }>>([]);

  // Early warning & operational detail signals computed dynamically from snapshot
  const dcvnbDiff = getDetailVal('93102', getDetailVal('000008', 0));
  const dcvnbActual = getDetailVal('93100', 0);
  const dcvnbLimit = getDetailVal('93101', 0);
  const dcvnbViolationDays = Math.round(getDetailVal('0000081', 0));
  const dcvnbIsWarning = dcvnbDiff < 0;

  const bdsOverQuarter = getDetailVal('000006', 0);
  const bdsKhcnBal = getDetailVal('353339', getRow(5)?.ngayHomNay ?? 0);
  const bdsKhcnPlanQ = Math.max(0, bdsKhcnBal - bdsOverQuarter);
  const bdsSuaChua = getDetailVal('3533514', 0);
  const bdsMuaNha = getDetailVal('3533515', 0);
  const bdsIsWarning = bdsOverQuarter > 0;

  const noNhom2PhatSinh = getDetailVal('000002', 0);
  const noXauPhatSinh = getDetailVal('000003', 0);
  const totalNoPhatSinh = Math.max(0, noNhom2PhatSinh) + Math.max(0, noXauPhatSinh);
  const noPhatSinhWarning = totalNoPhatSinh > 0;

  const casaPct = getDetailVal('11100', 0);
  const casaRow = getDetailRow('11100');
  const casaProvinceText = casaRow?.toanTinhText
    ? casaRow.toanTinhText.replace('.', ',')
    : '16,84%';
  const vhdKkh = getDetailVal('11000', 0);

  const expectedYearProgressPct = useMemo(() => {
    const parsed = parseVnDate(snapshot.reportDate);
    if (!parsed) return 91.5;
    const start = new Date(parsed.getFullYear(), 0, 1);
    const end = new Date(parsed.getFullYear(), 11, 31);
    const elapsedDays = Math.max(1, Math.round((parsed.getTime() - start.getTime()) / 86400000) + 1);
    const totalDays = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
    return Number(((elapsedDays / totalDays) * 100).toFixed(2));
  }, [snapshot.reportDate]);

  const expectedQuarterProgressPct = useMemo(() => {
    const parsed = parseVnDate(snapshot.reportDate);
    if (!parsed) return 66.67;
    const qStartMonth = Math.floor(parsed.getMonth() / 3) * 3;
    const qStart = new Date(parsed.getFullYear(), qStartMonth, 1);
    const qEnd = new Date(parsed.getFullYear(), qStartMonth + 3, 0);
    const elapsedDays = Math.max(1, Math.round((parsed.getTime() - qStart.getTime()) / 86400000) + 1);
    const totalDays = Math.round((qEnd.getTime() - qStart.getTime()) / 86400000) + 1;
    return Number(((elapsedDays / totalDays) * 100).toFixed(2));
  }, [snapshot.reportDate]);

  const evaluateDirectiveStatus = (item: {
    codeRef?: string;
    pillar?: string;
    title?: string;
  }): { status: KhanhSonDirective['status']; basisLabel: string } => {
    const text = `${item.codeRef || ''} ${item.pillar || ''} ${item.title || ''}`.toLowerCase();
    const calcPct = (row?: { ngayHomNay: number; khNamNay: number; soKeHoachNamPct: number }) => {
      if (!row) return 0;
      if (row.khNamNay > 0) return Number(((row.ngayHomNay / row.khNamNay) * 100).toFixed(2));
      return row.soKeHoachNamPct ?? 0;
    };

    const rNv = getRow(1);
    const rDn = getRow(3);
    const rNxl = getRow(7);
    const rNn2 = getRow(8);
    const rXlrr = getRow(9);
    const rDprr = getRow(10);
    const rDv = getRow(11);
    const rTc = getRow(12);
    const rKhtg = getRow(14);
    const rKhtv = getRow(17);

    const nvPct = calcPct(rNv);
    const dnPct = calcPct(rDn);
    const dvPct = calcPct(rDv);
    const tcPct = calcPct(rTc);
    const xlrrPct = calcPct(rXlrr);
    const khtgPct = calcPct(rKhtg);
    const khtvPct = calcPct(rKhtv);

    // 1. ĐCVNB VNĐ
    if (/đcvnb|dcvnb|điều chuyển vốn|93100|93102|000008/.test(text)) {
      if (dcvnbDiff < 0 || dcvnbViolationDays > 0) {
        return {
          status: 'Cần đôn đốc',
          basisLabel: `ĐCVNB ${formatSldhNumber(dcvnbDiff)} trđ${dcvnbViolationDays > 0 ? ` (${dcvnbViolationDays} ngày vi phạm)` : ''}`,
        };
      }
      if (casaPct >= 25) {
        return {
          status: 'Đạt tiến độ',
          basisLabel: `ĐCVNB +${formatSldhNumber(dcvnbDiff)} trđ · CASA ${formatSldhNumber(casaPct, 2, true)}`,
        };
      }
      return {
        status: 'Đang triển khai',
        basisLabel: `ĐCVNB +${formatSldhNumber(dcvnbDiff)} trđ · CASA ${formatSldhNumber(casaPct, 2, true)}`,
      };
    }

    // 2. CASA / Tiền gửi không kỳ hạn / Trực tuyến
    if (/casa|không kỳ hạn|trực tuyến|11100|11000|19100/.test(text)) {
      if (casaPct >= 25) {
        return {
          status: 'Đạt tiến độ',
          basisLabel: `Tỷ lệ CASA đạt ${formatSldhNumber(casaPct, 2, true)}`,
        };
      }
      if (casaPct >= 18) {
        return {
          status: 'Đang triển khai',
          basisLabel: `Tỷ lệ CASA đạt ${formatSldhNumber(casaPct, 2, true)}`,
        };
      }
      return {
        status: 'Cần đôn đốc',
        basisLabel: `Tỷ lệ CASA thấp (${formatSldhNumber(casaPct, 2, true)})`,
      };
    }

    // 3. Dư nợ BĐS KHCN
    if (/bđs|bất động sản|353339|353338|000006/.test(text)) {
      if (bdsOverQuarter > 0) {
        return {
          status: 'Cần đôn đốc',
          basisLabel: `BĐS KHCN vượt KH Quý +${formatSldhNumber(bdsOverQuarter)} trđ`,
        };
      }
      return {
        status: 'Đạt tiến độ',
        basisLabel: `BĐS KHCN trong hạn mức KH Quý (${formatSldhNumber(bdsKhcnBal)} trđ)`,
      };
    }

    // 4. Chất lượng tín dụng / Nợ xấu / Nợ nhóm 2 / Nợ phát sinh
    if (/nợ xấu|nhóm 2|chất lượng|nợ phát sinh|npl|50000|36000/.test(text)) {
      const g2Cur = rNn2?.ngayHomNay ?? 0;
      const g2Plan = rNn2?.khNamNay ?? 0;
      if (totalNoPhatSinh > 0 || nxlCurrent > nxlPlanYear) {
        return {
          status: 'Cần đôn đốc',
          basisLabel: `Nợ xấu ${formatSldhNumber(nxlCurrent, 2, true)} / trần ${formatSldhNumber(nxlPlanYear, 2, true)}${totalNoPhatSinh > 0 ? ` · PS ${formatSldhNumber(totalNoPhatSinh)} trđ` : ''}`,
        };
      }
      if (nxlCurrent <= nxlPlanYear * 0.8 && (g2Plan <= 0 || g2Cur <= g2Plan)) {
        return {
          status: 'Đạt tiến độ',
          basisLabel: `Nợ xấu ${formatSldhNumber(nxlCurrent, 2, true)} ≤ trần ${formatSldhNumber(nxlPlanYear, 2, true)}`,
        };
      }
      return {
        status: 'Đang triển khai',
        basisLabel: `Nợ xấu ${formatSldhNumber(nxlCurrent, 2, true)} · Nhóm 2 ${formatSldhNumber(g2Cur, 2, true)}`,
      };
    }

    // 5. Thu nợ XLRR & Trích lập DPRR
    if (/xlrr|xử lý rủi ro|dprr|dự phòng|60000|82001/.test(text)) {
      if (/dprr|dự phòng/.test(text) && !/xlrr|xử lý rủi ro/.test(text)) {
        if (dprrPlanYear > 0 && dprrCurrent > dprrPlanYear) {
          return {
            status: 'Cần đôn đốc',
            basisLabel: `DPRR vượt KH (${formatSldhNumber(dprrCurrent)} / ${formatSldhNumber(dprrPlanYear)} trđ)`,
          };
        }
        return {
          status: 'Đạt tiến độ',
          basisLabel: `DPRR trong kiểm soát (${formatSldhNumber(dprrCurrent)} / ${formatSldhNumber(dprrPlanYear)} trđ)`,
        };
      }
      if (xlrrPct >= 100 || xlrrPct >= expectedYearProgressPct) {
        return {
          status: 'Đạt tiến độ',
          basisLabel: `Thu nợ XLRR đạt ${formatSldhNumber(xlrrPct, 2, true)} KH năm`,
        };
      }
      if (xlrrPct >= expectedYearProgressPct - 10) {
        return {
          status: 'Đang triển khai',
          basisLabel: `Thu nợ XLRR đạt ${formatSldhNumber(xlrrPct, 2, true)} / ${formatSldhNumber(expectedYearProgressPct, 2, true)}`,
        };
      }
      return {
        status: 'Cần đôn đốc',
        basisLabel: `Thu nợ XLRR chậm (${formatSldhNumber(xlrrPct, 2, true)} KH năm)`,
      };
    }

    // 6. Hiệu quả tài chính / CLTC sau TLDP / Thu lãi
    if (/tài chính|cltc|thu chi|thu lãi|83004|80000/.test(text)) {
      if (tcPct >= 100 || tcPct >= expectedYearProgressPct) {
        return {
          status: 'Đạt tiến độ',
          basisLabel: `CLTC đạt ${formatSldhNumber(tcPct, 2, true)} KH năm`,
        };
      }
      if (tcPct >= expectedYearProgressPct - 8) {
        return {
          status: 'Đang triển khai',
          basisLabel: `CLTC đạt ${formatSldhNumber(tcPct, 2, true)} / ${formatSldhNumber(expectedYearProgressPct, 2, true)}`,
        };
      }
      return {
        status: 'Cần đôn đốc',
        basisLabel: `CLTC chậm tiến độ (${formatSldhNumber(tcPct, 2, true)} / ${formatSldhNumber(expectedYearProgressPct, 2, true)})`,
      };
    }

    // 7. Dư nợ / Tín dụng / Giải ngân / Pháp nhân
    if (/dư nợ|tín dụng|giải ngân|pháp nhân|20000|31000/.test(text)) {
      if (dnPct >= 100 || dnPct >= expectedYearProgressPct) {
        return {
          status: 'Đạt tiến độ',
          basisLabel: `Dư nợ đạt ${formatSldhNumber(dnPct, 2, true)} KH năm`,
        };
      }
      if (dnPct >= expectedYearProgressPct - 8) {
        return {
          status: 'Đang triển khai',
          basisLabel: `Dư nợ đạt ${formatSldhNumber(dnPct, 2, true)} / ${formatSldhNumber(expectedYearProgressPct, 2, true)}`,
        };
      }
      return {
        status: 'Cần đôn đốc',
        basisLabel: `Dư nợ chậm tiến độ (${formatSldhNumber(dnPct, 2, true)} / ${formatSldhNumber(expectedYearProgressPct, 2, true)})`,
      };
    }

    // 8. Nguồn vốn / Huy động / VHĐ TCKT
    if (/nguồn vốn|huy động|vhđ|tckt|10100|12000/.test(text)) {
      if (nvPct >= 100 || nvPct >= expectedYearProgressPct) {
        return {
          status: 'Đạt tiến độ',
          basisLabel: `Nguồn vốn đạt ${formatSldhNumber(nvPct, 2, true)} KH năm`,
        };
      }
      if (nvPct >= expectedYearProgressPct - 8) {
        return {
          status: 'Đang triển khai',
          basisLabel: `Nguồn vốn đạt ${formatSldhNumber(nvPct, 2, true)} / ${formatSldhNumber(expectedYearProgressPct, 2, true)}`,
        };
      }
      return {
        status: 'Cần đôn đốc',
        basisLabel: `Nguồn vốn chậm tiến độ (${formatSldhNumber(nvPct, 2, true)} / ${formatSldhNumber(expectedYearProgressPct, 2, true)})`,
      };
    }

    // 9. Thu dịch vụ / Ngân hàng số / ABIC
    if (/dịch vụ|ngân hàng số|abic|thẻ|81000/.test(text)) {
      if (dvPct >= 100 || dvPct >= expectedYearProgressPct) {
        return {
          status: 'Đạt tiến độ',
          basisLabel: `Thu dịch vụ đạt ${formatSldhNumber(dvPct, 2, true)} KH năm`,
        };
      }
      if (dvPct >= expectedYearProgressPct - 8) {
        return {
          status: 'Đang triển khai',
          basisLabel: `Thu dịch vụ đạt ${formatSldhNumber(dvPct, 2, true)} / ${formatSldhNumber(expectedYearProgressPct, 2, true)}`,
        };
      }
      return {
        status: 'Cần đôn đốc',
        basisLabel: `Thu dịch vụ chậm (${formatSldhNumber(dvPct, 2, true)} / ${formatSldhNumber(expectedYearProgressPct, 2, true)})`,
      };
    }

    // 10. Khách hàng tiền gửi / tiền vay
    if (/khách hàng|khtg|khtv|tiền gửi|tiền vay|10200|20200/.test(text)) {
      const avgPct = Number((((khtgPct || 0) + (khtvPct || 0)) / (rKhtg && rKhtv ? 2 : 1)).toFixed(2));
      if (khtgPct >= expectedYearProgressPct && khtvPct >= expectedYearProgressPct) {
        return {
          status: 'Đạt tiến độ',
          basisLabel: `KHTG ${formatSldhNumber(khtgPct, 2, true)} · KHTV ${formatSldhNumber(khtvPct, 2, true)}`,
        };
      }
      if (avgPct >= expectedYearProgressPct - 8) {
        return {
          status: 'Đang triển khai',
          basisLabel: `KHTG ${formatSldhNumber(khtgPct, 2, true)} · KHTV ${formatSldhNumber(khtvPct, 2, true)}`,
        };
      }
      return {
        status: 'Cần đôn đốc',
        basisLabel: `Khách hàng đạt TB ${formatSldhNumber(avgPct, 2, true)} KH năm`,
      };
    }

    // 11. Năng suất CBTD/CBNV & Tồn quỹ
    if (/năng suất|tồn quỹ|cbtd|cbnv|nhân sự|định mức|91000|93203/.test(text)) {
      const tonQuyVnd = getDetailVal('91000', 0);
      const tonQuyDm = getDetailVal('91001', 0);
      if (tonQuyDm > 0 && tonQuyVnd > tonQuyDm) {
        return {
          status: 'Cần đôn đốc',
          basisLabel: `Tồn quỹ ${formatSldhNumber(tonQuyVnd)} vượt ĐM ${formatSldhNumber(tonQuyDm)} trđ`,
        };
      }
      if (dnPct >= expectedYearProgressPct && nvPct >= expectedYearProgressPct) {
        return {
          status: 'Đạt tiến độ',
          basisLabel: `Tồn quỹ ${formatSldhNumber(tonQuyVnd)} trđ · Năng suất đạt tiến độ`,
        };
      }
      return {
        status: 'Đang triển khai',
        basisLabel: `Tồn quỹ ${formatSldhNumber(tonQuyVnd)} / ĐM ${formatSldhNumber(tonQuyDm)} trđ`,
      };
    }

    // 12. Fallback overall core progress check
    const corePcts = [nvPct, dnPct, dvPct, tcPct];
    const metCount = corePcts.filter((p) => p >= expectedYearProgressPct).length;
    if (nxlCurrent > nxlPlanYear || metCount <= 1) {
      return {
        status: 'Cần đôn đốc',
        basisLabel: `Tổng hợp ${metCount}/4 chỉ tiêu chính đạt tiến độ năm`,
      };
    }
    if (metCount >= 3) {
      return {
        status: 'Đạt tiến độ',
        basisLabel: `Tổng hợp ${metCount}/4 chỉ tiêu chính đạt tiến độ năm`,
      };
    }
    return {
      status: 'Đang triển khai',
      basisLabel: `Tổng hợp ${metCount}/4 chỉ tiêu chính đạt tiến độ năm`,
    };
  };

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

  const buildComprehensiveCandidates = (departmentHint: string) => {
    const rNv = getRow(1);
    const rDn = getRow(3);
    const rNxl = getRow(7);
    const rNn2 = getRow(8);
    const rXlrr = getRow(9);
    const rDprr = getRow(10);
    const rDv = getRow(11);
    const rTc = getRow(12);
    const rKhtg = getRow(14);
    const rKhtv = getRow(17);

    const g2Bal = getDetailVal('36000', 779);
    const xlrrGoc = getDetailVal('60007', 0);
    const xlrrLai = getDetailVal('60008', 0);
    const vhdTckt = getDetailVal('12000', 0);
    const vhdTcktPct = getDetailVal('12110', 0);
    const tgTrucTuyen = getDetailVal('19100', 0);
    const dnPhapNhan = getDetailVal('31000', 0);
    const dnNnntPct = getDetailVal('25002', 0);
    const tonQuyVnd = getDetailVal('91000', 0);
    const tonQuyDm = getDetailVal('91001', 0);
    const dnPerCbtd = getDetailVal('28000', Math.round(dnCurrent / cbtdCount));

    const nvGapNow = nvPlanYear - nvCurrent;
    const dnGapNow = dnPlanYear - dnCurrent;
    const dvGapNow = dvPlanYear - dvCurrent;
    const tcGapNow = tcPlanYear - tcCurrent;
    const xlrrGapNow = xlrrPlanYear - xlrrCurrent;
    const dprrGapNow = dprrPlanYear - dprrCurrent;
    const khtgGapNow = khtgPlanYear - khtgCurrent;
    const khtvGapNow = khtvPlanYear - khtvCurrent;

    const nvPct =
      rNv?.soKeHoachNamPct ??
      (nvPlanYear > 0 ? Number(((nvCurrent / nvPlanYear) * 100).toFixed(2)) : 0);
    const dnPct =
      rDn?.soKeHoachNamPct ??
      (dnPlanYear > 0 ? Number(((dnCurrent / dnPlanYear) * 100).toFixed(2)) : 0);
    const dvPct =
      rDv?.soKeHoachNamPct ??
      (dvPlanYear > 0 ? Number(((dvCurrent / dvPlanYear) * 100).toFixed(2)) : 0);
    const tcPct =
      rTc?.soKeHoachNamPct ??
      (tcPlanYear > 0 ? Number(((tcCurrent / tcPlanYear) * 100).toFixed(2)) : 0);

    const parsedDate = parseVnDate(snapshot.reportDate) || new Date();
    const deadlineDate = new Date(parsedDate.getFullYear(), parsedDate.getMonth() + 1, 0);
    const defaultDeadline = formatVnDate(deadlineDate);

    const candidates: Array<{
      key: string;
      keywords: string[];
      score: number;
      item: AiSuggestedDirective;
    }> = [
      {
        key: 'dcvnb_casa',
        keywords: ['đcvnb', 'casa', 'thanh khoản', 'điều chuyển vốn', 'trực tuyến'],
        score: dcvnbIsWarning ? 95 : 70,
        item: {
          title: dcvnbIsWarning
            ? `Cân đối nguồn vốn khắc phục âm hạn mức ĐCVNB VNĐ (${formatSldhNumber(dcvnbDiff)} trđ) & giữ vững CASA`
            : `Tối ưu hóa tỷ lệ CASA (${formatSldhNumber(casaPct, 2, true)}) & tiền gửi trực tuyến ổn định hạn mức ĐCVNB`,
          codeRef: 'ĐCVNB & CASA',
          pillar: 'Nguồn vốn & Hạn mức ĐCVNB',
          currentDiagnosis: `Tại ${snapshot.reportDate}, thực hiện ĐCVNB VNĐ đạt ${formatSldhNumber(dcvnbActual)} trđ so với hạn mức giao ${formatSldhNumber(dcvnbLimit)} trđ (chênh lệch ${formatSldhNumber(dcvnbDiff)} trđ); tỷ lệ CASA đạt ${formatSldhNumber(casaPct, 2, true)} (${formatSldhNumber(vhdKkh)} trđ) và tiền gửi trực tuyến đạt ${formatSldhNumber(tgTrucTuyen)} trđ.`,
          quantitativeTarget: `Đưa chênh lệch ĐCVNB VNĐ về >= 0 trđ (bù đắp ${formatSldhNumber(Math.abs(dcvnbDiff))} trđ), duy trì tỷ lệ CASA trên 30% và tăng tiền gửi trực tuyến tối thiểu +10%.`,
          actionPlan: `Đẩy mạnh huy động tiền gửi không kỳ hạn từ tài khoản thanh toán dân cư, hộ kinh doanh và tổ chức; khuyến khích khách hàng chuyển dịch sang gửi tiết kiệm trực tuyến trên Agribank Plus.`,
          assignedUnit: departmentHint || 'Phòng KTNQ',
          deadline: defaultDeadline,
        },
      },
      {
        key: 'taichinh',
        keywords: ['tài chính', 'cltc', 'thu lãi', 'chi phí', 'chênh lệch thu chi'],
        score: tcGapNow > 0 ? Math.max(20, 100 - tcPct + (expectedYearProgressPct - tcPct)) : 25,
        item: {
          title: `Đẩy mạnh thu lãi & tối ưu chi phí hoàn thành CLTC sau TLDP (${formatSldhNumber(tcCurrent)} / ${formatSldhNumber(tcPlanYear)} trđ)`,
          codeRef: 'Tài chính',
          pillar: 'Hiệu quả tài chính CLTC',
          currentDiagnosis: `Lũy kế đến ${snapshot.reportDate}, CLTC sau TLDP đạt ${formatSldhNumber(tcCurrent)} trđ, hoàn thành ${formatSldhNumber(tcPct, 2, true)} KH năm (${formatSldhNumber(tcPlanYear)} trđ), chậm hơn tiến độ thời gian (${formatSldhNumber(expectedYearProgressPct, 2, true)}); còn thiếu ${formatSldhNumber(Math.max(0, tcGapNow))} trđ.`,
          quantitativeTarget: `Hoàn thành >= 100% chỉ tiêu tài chính (${formatSldhNumber(tcPlanYear)} trđ), đảm bảo tỷ lệ thu lãi thực thu đạt > 99% lãi phải thu phát sinh trong kỳ.`,
          actionPlan: `Rà soát thu hồi kịp thời lãi đến hạn của các khoản vay nông nghiệp và bán lẻ, tiết giảm chi phí quản lý không thiết yếu và giữ tỷ trọng vốn KKH giá rẻ để nới biên lãi ròng.`,
          assignedUnit: departmentHint || 'Phòng KTNQ',
          deadline: defaultDeadline,
        },
      },
      {
        key: 'duno',
        keywords: ['dư nợ', 'tín dụng', 'giải ngân', 'pháp nhân'],
        score: dnGapNow > 0 ? Math.max(18, 100 - dnPct + (expectedYearProgressPct - dnPct)) : 20,
        item: {
          title: `Giải ngân tín dụng trọng tâm hoàn thành KH dư nợ (${formatSldhNumber(dnCurrent)} / ${formatSldhNumber(dnPlanYear)} trđ)`,
          codeRef: 'Dư nợ',
          pillar: 'Tăng trưởng tín dụng',
          currentDiagnosis: `Tổng dư nợ tại ${snapshot.reportDate} đạt ${formatSldhNumber(dnCurrent)} trđ (${formatSldhNumber(dnPct, 2, true)} KH năm, còn thiếu ${formatSldhNumber(Math.max(0, dnGapNow))} trđ); dư nợ NNNT chiếm ${formatSldhNumber(dnNnntPct, 2, true)}, trong khi dư nợ KH pháp nhân đang ở mức ${formatSldhNumber(dnPhapNhan)} trđ.`,
          quantitativeTarget: `Giải ngân ròng thêm +${formatSldhNumber(Math.max(500, dnGapNow))} trđ (bình quân ${formatSldhNumber(Math.max(100, Math.round(Math.max(0, dnGapNow) / cbtdCount)))} trđ/CBTD) và tiếp cận ít nhất 1–2 khách hàng pháp nhân/HTX mới.`,
          actionPlan: `Tổ Tín dụng tập trung thẩm định nhanh hồ sơ vay vốn sản xuất nông nghiệp chủ lực trên địa bàn, kết hợp mở rộng cho vay hộ kinh doanh, doanh nghiệp vừa và nhỏ gắn kiểm soát mục đích sử dụng vốn.`,
          assignedUnit: departmentHint || 'Phòng KH',
          deadline: defaultDeadline,
        },
      },
      {
        key: 'bds_khcn',
        keywords: ['bđs', 'bất động sản', 'khcn', 'sửa chữa nhà', 'mua nhà'],
        score: bdsIsWarning ? 92 : 42,
        item: {
          title: bdsIsWarning
            ? `Kiểm soát cơ cấu dư nợ BĐS KHCN đang vượt KH Quý (+${formatSldhNumber(bdsOverQuarter)} trđ)`
            : `Điều tiết danh mục cho vay BĐS KHCN (${formatSldhNumber(bdsKhcnBal)} trđ) trong hạn mức KH Quý`,
          codeRef: 'BĐS KHCN',
          pillar: 'Cơ cấu danh mục tín dụng',
          currentDiagnosis: `Dư nợ BĐS KHCN tại ${snapshot.reportDate} đạt ${formatSldhNumber(bdsKhcnBal)} trđ (sửa chữa nhà ${formatSldhNumber(bdsSuaChua)} trđ, mua nhà đất ${formatSldhNumber(bdsMuaNha)} trđ), ${bdsIsWarning ? `vượt +${formatSldhNumber(bdsOverQuarter)} trđ so với KH Quý (${formatSldhNumber(bdsKhcnPlanQ)} trđ)` : 'đang nằm trong giới hạn KH Quý'}.`,
          quantitativeTarget: `Kiềm chế dư nợ BĐS KHCN không phát sinh vượt thêm; chuyển dịch ít nhất ${formatSldhNumber(Math.max(500, bdsOverQuarter))} trđ tăng trưởng mới sang phân khúc sản xuất kinh doanh và nông nghiệp.`,
          actionPlan: `Tạm ưu tiên phân bổ nguồn giải ngân cho vay phục vụ sản xuất nông nghiệp, tiểu thủ công nghiệp; chỉ giải ngân mới BĐS KHCN tương ứng với phần dư nợ gốc BĐS thu hồi được trong kỳ.`,
          assignedUnit: departmentHint || 'BGĐ',
          deadline: defaultDeadline,
        },
      },
      {
        key: 'nguonvon',
        keywords: ['nguồn vốn', 'huy động', 'tiền gửi', 'vhđ', 'tckt'],
        score: nvGapNow > 0 ? Math.max(16, 100 - nvPct + (expectedYearProgressPct - nvPct)) : 18,
        item: {
          title: `Tăng tốc huy động nguồn vốn (${formatSldhNumber(nvCurrent)} / ${formatSldhNumber(nvPlanYear)} trđ) & mở rộng VHĐ TCKT`,
          codeRef: 'Nguồn vốn',
          pillar: 'Huy động nguồn vốn',
          currentDiagnosis: `Tại ${snapshot.reportDate}, nguồn vốn đạt ${formatSldhNumber(nvCurrent)} trđ (${formatSldhNumber(nvPct, 2, true)} KH năm, thiếu ${formatSldhNumber(Math.max(0, nvGapNow))} trđ), biến động đầu tháng ${formatSldhNumber(rNv?.soDauThangAbs ?? 0)} trđ; tỷ trọng VHĐ tổ chức kinh tế mới đạt ${formatSldhNumber(vhdTcktPct, 2, true)} (${formatSldhNumber(vhdTckt)} trđ).`,
          quantitativeTarget: `Huy động tăng ròng tối thiểu +${formatSldhNumber(Math.max(1000, Math.round(nvGapNow / 2)))} đến +${formatSldhNumber(Math.max(1000, nvGapNow))} trđ, đưa tỷ lệ hoàn thành KH năm vượt 95% và nâng VHĐ TCKT lên trên 7%.`,
          actionPlan: `Rà soát danh sách khách hàng tiền gửi sắp đáo hạn để chăm sóc tái tục; phối hợp cơ quan hành chính sự nghiệp, trường học, doanh nghiệp địa phương thu hút nguồn tiền gửi thanh toán và có kỳ hạn.`,
          assignedUnit: departmentHint || 'Phòng KH',
          deadline: defaultDeadline,
        },
      },
      {
        key: 'chatluong',
        keywords: ['nợ xấu', 'nhóm 2', 'chất lượng tín dụng', 'npl'],
        score: (rNxl?.ngayHomNay ?? 0) > 0.2 || g2Bal > 500 ? 78 : 48,
        item: {
          title: `Kiểm soát chặt tỷ lệ nợ xấu (${formatSldhNumber(rNxl?.ngayHomNay, 2, true)}) & kéo giảm nợ nhóm 2 (${formatSldhNumber(g2Bal)} trđ)`,
          codeRef: 'Nợ xấu - Nhóm 2',
          pillar: 'Chất lượng tín dụng',
          currentDiagnosis: `Tại ${snapshot.reportDate}, tỷ lệ nợ xấu nội bảng ở mức ${formatSldhNumber(rNxl?.ngayHomNay, 2, true)} (${formatSldhNumber(getDetailVal('50000', 0))} trđ) so với trần KH ${formatSldhNumber(nxlPlanYear, 2, true)}; tuy nhiên dư nợ nhóm 2 còn ${formatSldhNumber(g2Bal)} trđ (${formatSldhNumber(rNn2?.ngayHomNay, 2, true)}), tiềm ẩn rủi ro chuyển nhóm.`,
          quantitativeTarget: `Giữ vững tỷ lệ nợ xấu <= ${formatSldhNumber(nxlPlanYear, 2, true)} và kéo giảm dư nợ nhóm 2 xuống dưới ${formatSldhNumber(Math.round(g2Bal * 0.75))} trđ (-25%), không để phát sinh nợ xấu mới từ 500 trđ.`,
          actionPlan: `Lập danh sách cảnh báo sớm các khoản vay đến hạn và khách hàng nhóm 2 theo từng CBTD; thực hiện đôn đốc thu nợ trước hạn 15 ngày và cơ cấu lại kỳ hạn trả nợ phù hợp chu kỳ thu hoạch.`,
          assignedUnit: departmentHint || 'BGĐ',
          deadline: defaultDeadline,
        },
      },
      {
        key: 'dichvu',
        keywords: ['dịch vụ', 'ngân hàng số', 'abic', 'bán chéo', 'thẻ'],
        score: dvGapNow > 0 ? Math.max(15, 100 - dvPct) : 35,
        item: {
          title: `Thúc đẩy thu dịch vụ (${formatSldhNumber(dvCurrent)} / ${formatSldhNumber(dvPlanYear)} trđ) gắn ngân hàng số & ABIC`,
          codeRef: 'Dịch vụ',
          pillar: 'Thu dịch vụ & Ngân hàng số',
          currentDiagnosis: `Thu dịch vụ lũy kế đến ${snapshot.reportDate} đạt ${formatSldhNumber(dvCurrent)} trđ (${formatSldhNumber(dvPct, 2, true)} KH năm ${formatSldhNumber(dvPlanYear)} trđ), còn cần thu thêm ${formatSldhNumber(Math.max(0, dvGapNow))} trđ để cán đích kế hoạch năm.`,
          quantitativeTarget: `Hoàn thành vượt mức >= 100% KH thu dịch vụ (thu bổ sung tối thiểu +${formatSldhNumber(Math.max(50, dvGapNow))} trđ), bình quân ${formatSldhNumber(Math.max(5, Math.round(Math.max(50, dvGapNow) / staffCount)))} trđ/CBNV.`,
          actionPlan: `Gắn chỉ tiêu giao khoán bán chéo dịch vụ Agribank Plus, thẻ Lộc Việt, bảo hiểm ABIC và thanh toán QR cho từng CBNV giao dịch và CBTD trên từng hồ sơ giải ngân mới.`,
          assignedUnit: departmentHint || 'Toàn thể CBNV',
          deadline: defaultDeadline,
        },
      },
      {
        key: 'xlrr_dprr',
        keywords: ['xlrr', 'xử lý rủi ro', 'dự phòng', 'dprr', 'thu hồi'],
        score: xlrrGapNow > 0 ? 74 : 45,
        item: {
          title: `Tăng cường thu nợ XLRR (${formatSldhNumber(xlrrCurrent)} trđ) & cân đối trích lập DPRR`,
          codeRef: 'Thu nợ XLRR & DPRR',
          pillar: 'Thu hồi nợ XLRR & Dự phòng',
          currentDiagnosis: `Thu nợ sau XLRR đạt ${formatSldhNumber(xlrrCurrent)} trđ (gốc ${formatSldhNumber(xlrrGoc)} trđ, lãi ${formatSldhNumber(xlrrLai)} trđ) so với KH năm ${formatSldhNumber(xlrrPlanYear)} trđ; trích lập dự phòng rủi ro hiện đạt ${formatSldhNumber(dprrCurrent)} trđ / KH ${formatSldhNumber(dprrPlanYear)} trđ.`,
          quantitativeTarget: `${xlrrGapNow > 0 ? `Thu thêm tối thiểu +${formatSldhNumber(xlrrGapNow)} trđ hoàn thành KH XLRR` : `Duy trì thu vượt KH XLRR lên mức >= ${formatSldhNumber(xlrrCurrent + 15)} trđ`} và kiểm soát chi phí trích lập DPRR không vượt ${formatSldhNumber(Math.max(dprrCurrent, dprrPlanYear))} trđ.`,
          actionPlan: `Rà soát toàn bộ hồ sơ nợ đã XLRR còn khả năng thu hồi, phối hợp chính quyền địa phương đôn đốc khách hàng trả dần từng phần gắn với kiểm soát chặt nợ quá hạn phát sinh để giảm áp lực trích lập DPRR.`,
          assignedUnit: departmentHint || 'Phòng KH',
          deadline: defaultDeadline,
        },
      },
      {
        key: 'khachhang',
        keywords: ['khách hàng', 'khtg', 'khtv', 'tiền gửi', 'tiền vay'],
        score: khtgGapNow > 0 || khtvGapNow > 0 ? 64 : 38,
        item: {
          title: `Phát triển khách hàng tiền gửi (${formatSldhNumber(rKhtg?.ngayHomNay)}) & khách hàng tiền vay (${formatSldhNumber(rKhtv?.ngayHomNay)})`,
          codeRef: 'Khách hàng',
          pillar: 'Phát triển nền khách hàng',
          currentDiagnosis: `Tại ${snapshot.reportDate}, Chi nhánh quản lý ${formatSldhNumber(khtgCurrent)} KH tiền gửi (KH năm: ${formatSldhNumber(khtgPlanYear)}) và ${formatSldhNumber(khtvCurrent)} KH tiền vay (KH năm: ${formatSldhNumber(khtvPlanYear)}, biến động đầu năm ${formatSldhNumber(rKhtv?.soDauNamAbs ?? 0)} KH).`,
          quantitativeTarget: `Phát triển ròng thêm tối thiểu +${formatSldhNumber(Math.max(20, khtvGapNow))} KH tiền vay (${formatSldhNumber(Math.max(5, Math.ceil(Math.max(20, khtvGapNow) / cbtdCount)))} KH/CBTD) và +${formatSldhNumber(Math.max(50, khtgGapNow))} KH tiền gửi mới.`,
          actionPlan: `Triển khai mở tài khoản gắn chi trả lương, trợ cấp xã hội và tổ vay vốn hội nông dân/hội phụ nữ tại các xã; đẩy mạnh tiếp thị trọn gói sản phẩm tiền gửi + vay tiêu dùng cho khách hàng trẻ.`,
          assignedUnit: departmentHint || 'Đoàn TN',
          deadline: defaultDeadline,
        },
      },
      {
        key: 'nangsuat_tonquy',
        keywords: ['năng suất', 'tồn quỹ', 'cbtd', 'cbnv', 'nhân sự', 'định mức'],
        score: 40,
        item: {
          title: `Nâng cao năng suất bình quân CBTD (${formatSldhNumber(dnPerCbtd)} trđ/CBTD) & tối ưu định mức tồn quỹ`,
          codeRef: 'Nhân sự & Tồn quỹ',
          pillar: 'Năng suất & Quản trị quỹ',
          currentDiagnosis: `Với ${staffCount} lao động (${String(cbtdCount).padStart(2, '0')} CBTD), dư nợ bình quân đạt ${formatSldhNumber(dnPerCbtd)} trđ/CBTD; tồn quỹ tiền mặt VNĐ tại ${snapshot.reportDate} là ${formatSldhNumber(tonQuyVnd)} trđ so với định mức ${formatSldhNumber(tonQuyDm)} trđ.`,
          quantitativeTarget: `Nâng dư nợ bình quân lên >= ${formatSldhNumber(Math.round(Math.max(targetDn, dnPlanYear) / cbtdCount))} trđ/CBTD và duy trì tồn quỹ tiền mặt cuối ngày bình quân quanh mức 40–60% định mức giao để tối ưu nguồn vốn sinh lời.`,
          actionPlan: `Phân công địa bàn tín dụng cân đối theo khối lượng hồ sơ, chuẩn hóa quy trình xét duyệt rút ngắn thời gian giải ngân; điều hòa tiếp/nộp quỹ tiền mặt hợp lý theo nhu cầu chi trả thực tế từng ngày.`,
          assignedUnit: departmentHint || 'Chi bộ',
          deadline: defaultDeadline,
        },
      },
    ];

    return candidates;
  };

  const isDuplicateCandidate = (
    c: { key: string; keywords: string[]; item: AiSuggestedDirective },
    excludedList: Array<{ key?: string; title: string; codeRef?: string; pillar?: string }>
  ) => {
    const cCode = c.item.codeRef.toLowerCase();
    const cPillar = c.item.pillar.toLowerCase();
    const cTitle = c.item.title.toLowerCase();

    return excludedList.some((ex) => {
      if (ex.key && ex.key === c.key) return true;
      const exTitle = (ex.title || '').toLowerCase();
      const exCode = (ex.codeRef || '').toLowerCase();
      const exPillar = (ex.pillar || '').toLowerCase();
      if (exTitle === cTitle) return true;
      if (exCode && exCode === cCode) return true;
      if (exPillar && exPillar === cPillar) return true;
      return c.keywords.some((kw) => exTitle.includes(kw) || exCode.includes(kw));
    });
  };

  const buildStaticSnapshotAnalysis = (
    topicHint: string,
    departmentHint: string
  ): AiSuggestedDirective & { _candidateKey?: string } => {
    const candidates = buildComprehensiveCandidates(departmentHint);
    const excludedList = [
      ...directives.map((d) => ({ title: d.title, codeRef: d.codeRef, pillar: d.pillar })),
      ...sessionSuggestedRef.current,
    ];

    const hintLower = topicHint.trim().toLowerCase();
    if (hintLower) {
      const matched = candidates.find(
        (c) =>
          c.keywords.some((kw) => hintLower.includes(kw)) &&
          !isDuplicateCandidate(c, sessionSuggestedRef.current)
      );
      if (matched) return { ...matched.item, _candidateKey: matched.key };
    }

    const sorted = [...candidates].sort((a, b) => b.score - a.score);
    const nonDuplicate = sorted.find((c) => !isDuplicateCandidate(c, excludedList));
    if (nonDuplicate) {
      return { ...nonDuplicate.item, _candidateKey: nonDuplicate.key };
    }

    // If all 10 pillars have already been explored, cycle cleanly through session index
    const nonSessionDup = sorted.find((c) => !isDuplicateCandidate(c, sessionSuggestedRef.current));
    if (nonSessionDup) {
      return { ...nonSessionDup.item, _candidateKey: nonSessionDup.key };
    }
    const cycled = sorted[sessionSuggestedRef.current.length % sorted.length];
    return { ...cycled.item, _candidateKey: cycled.key };
  };

  const buildStaticBatchAnalysis = (departmentHint: string): AiBatchAnalysisResult => {
    const candidates = buildComprehensiveCandidates(departmentHint);
    const existingList = directives.map((d) => ({
      title: d.title,
      codeRef: d.codeRef,
      pillar: d.pillar,
    }));
    const sorted = [...candidates].sort((a, b) => b.score - a.score);
    const fresh = sorted.filter((c) => !isDuplicateCandidate(c, existingList));
    const chosen = (fresh.length >= 5 ? fresh : sorted).slice(0, 7).map((c) => c.item);

    const rNv = getRow(1);
    const rDn = getRow(3);
    const rTc = getRow(12);
    return {
      summaryObservation: `Tính đến ${snapshot.reportDate} (tiến độ thời gian đạt ${formatSldhNumber(expectedYearProgressPct, 2, true)} năm), Nguồn vốn đạt ${formatSldhNumber(rNv?.soKeHoachNamPct ?? 0, 2, true)}, Dư nợ đạt ${formatSldhNumber(rDn?.soKeHoachNamPct ?? 0, 2, true)} và CLTC sau TLDP đạt ${formatSldhNumber(rTc?.soKeHoachNamPct ?? 0, 2, true)} KH năm. Cần tập trung đồng bộ ${chosen.length} nhóm giải pháp trọng tâm dưới đây để bù đắp khoảng trống kế hoạch, xử lý cảnh báo ĐCVNB/BĐS KHCN và giữ vững chất lượng tín dụng.`,
      directives: chosen,
    };
  };

  const buildAnalysisRequestPayload = (topicHint: string, departmentHint: string) => {
    const tomTatSummary = snapshot.tomTatRows.map((r) => ({
      stt: r.stt,
      chiTieu: r.chiTieuChuyenMon,
      unit: r.unit,
      ngayHomNay: r.ngayHomNay,
      khThangNay: r.khThangNay,
      khQuyNay: r.khQuyNay,
      khNamNay: r.khNamNay,
      soKeHoachQuyPct: r.soKeHoachQuyPct,
      soKeHoachNamPct: r.soKeHoachNamPct,
      soDauThangAbs: r.soDauThangAbs,
      soDauNamAbs: r.soDauNamAbs,
      soDauNamPct: r.soDauNamPct,
      thNamTruoc: r.thNamTruoc,
    }));

    const excludedDirectives = [
      ...directives.map((d) => ({
        title: d.title,
        codeRef: d.codeRef,
        pillar: d.pillar,
      })),
      ...sessionSuggestedRef.current.map((s) => ({
        title: s.title,
        codeRef: s.codeRef,
        pillar: s.pillar,
      })),
    ];

    return {
      reportDate: snapshot.reportDate,
      titleLine: snapshot.titleLine,
      expectedYearProgressPct,
      expectedQuarterProgressPct,
      summaryMetrics: {
        nvCurrent,
        nvPlanYear,
        dnCurrent,
        dnPlanYear,
        nxlCurrent,
        nxlPlanYear,
        dvCurrent,
        dvPlanYear,
        dprrCurrent,
        dprrPlanYear,
        xlrrCurrent,
        xlrrPlanYear,
        tcCurrent,
        tcPlanYear,
        khtgCurrent,
        khtgPlanYear,
        khtvCurrent,
        khtvPlanYear,
      },
      detailSignals: {
        dcvnbActual,
        dcvnbLimit,
        dcvnbDiff,
        dcvnbViolationDays,
        bdsKhcnBal,
        bdsKhcnPlanQ,
        bdsOverQuarter,
        bdsSuaChua,
        bdsMuaNha,
        noNhom2SoDu: getDetailVal('36000', 0),
        noNhom2PhatSinh,
        noXauSoDu: nplBalance,
        noXauPhatSinh,
        casaPct,
        vhdKkh,
        vhdTckt: getDetailVal('12000', 0),
        vhdTcktPct: getDetailVal('12110', 0),
        tgTrucTuyen: getDetailVal('19100', 0),
        dnNnntPct: getDetailVal('25002', 0),
        dnPhapNhan: getDetailVal('31000', 0),
        dnCaNhan: getDetailVal('32000', 0),
        dnPerCbtd: getDetailVal('28000', 0),
        xlrrGoc: getDetailVal('60007', 0),
        xlrrLai: getDetailVal('60008', 0),
        tonQuyVnd: getDetailVal('91000', 0),
        tonQuyDm: getDetailVal('91001', 0),
        staffCount,
        cbtdCount,
      },
      plannerTargets: {
        targetNv,
        targetDn,
        targetNxl,
        targetDv,
        targetDprr,
        targetXlrr,
        targetTc,
        targetKhtg,
        targetKhtv,
        workDaysLeft,
      },
      tomTatSummary,
      existingTitles: excludedDirectives.map((d) => d.title),
      excludedDirectives,
      topicHint,
      departmentHint,
    };
  };

  const requestAiSuggestion = async (
    topicHint: string,
    departmentHint: string
  ): Promise<AiSuggestedDirective> => {
    const apiBase = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
    const endpoint = apiBase ? `${apiBase}/api/ai/suggest-directive` : '/api/ai/suggest-directive';
    const payload = buildAnalysisRequestPayload(topicHint, departmentHint);

    let res: Response;
    try {
      res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch {
      const staticItem = buildStaticSnapshotAnalysis(topicHint, departmentHint);
      sessionSuggestedRef.current.push({
        key: staticItem._candidateKey,
        title: staticItem.title,
        codeRef: staticItem.codeRef,
        pillar: staticItem.pillar,
      });
      return staticItem;
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      const staticItem = buildStaticSnapshotAnalysis(topicHint, departmentHint);
      sessionSuggestedRef.current.push({
        key: staticItem._candidateKey,
        title: staticItem.title,
        codeRef: staticItem.codeRef,
        pillar: staticItem.pillar,
      });
      return staticItem;
    }

    const data = (await res.json()) as Partial<AiSuggestedDirective> & { error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Không thể nhận đề xuất từ AI.');
    }

    const result: AiSuggestedDirective = {
      title: data.title || '',
      codeRef: data.codeRef || 'Kinh doanh',
      pillar: data.pillar || 'Điều hành trọng tâm',
      currentDiagnosis: data.currentDiagnosis || '',
      quantitativeTarget: data.quantitativeTarget || '',
      actionPlan: data.actionPlan || '',
      assignedUnit: data.assignedUnit || departmentHint || DEPARTMENT_OPTIONS[0],
      deadline: data.deadline || formatVnDate(new Date()),
    };

    if (result.title) {
      sessionSuggestedRef.current.push({
        title: result.title,
        codeRef: result.codeRef,
        pillar: result.pillar,
      });
    }
    return result;
  };

  const requestAiBatchAnalysis = async (): Promise<AiBatchAnalysisResult> => {
    const apiBase = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
    const endpoint = apiBase ? `${apiBase}/api/ai/analyze-directives` : '/api/ai/analyze-directives';
    const payload = {
      ...buildAnalysisRequestPayload('', ''),
      requestedCount: 7,
    };

    let res: Response;
    try {
      res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
    } catch {
      return buildStaticBatchAnalysis('');
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return buildStaticBatchAnalysis('');
    }

    const data = (await res.json()) as Partial<AiBatchAnalysisResult> & { error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Không thể phân tích AI vào lúc này.');
    }

    return {
      summaryObservation: String(data.summaryObservation || '').trim(),
      directives: Array.isArray(data.directives)
        ? data.directives.map((d) => ({
            title: d.title || '',
            codeRef: d.codeRef || 'Kinh doanh',
            pillar: d.pillar || 'Điều hành trọng tâm',
            currentDiagnosis: d.currentDiagnosis || '',
            quantitativeTarget: d.quantitativeTarget || '',
            actionPlan: d.actionPlan || '',
            assignedUnit: d.assignedUnit || DEPARTMENT_OPTIONS[0],
            deadline: d.deadline || formatVnDate(new Date()),
          }))
        : [],
    };
  };

  const handleAiSuggestForAdd = async () => {
    setAiAddError(null);
    setIsAiSuggestingAdd(true);
    try {
      // Only treat title as a manual topic hint if the user typed it manually rather than from a prior AI click
      const trimmedTitle = newTitle.trim();
      const manualHint =
        trimmedTitle && trimmedTitle !== lastAiAddTitleRef.current ? trimmedTitle : '';
      const suggestion = await requestAiSuggestion(manualHint, newAssignedUnit);
      lastAiAddTitleRef.current = suggestion.title;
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
      const trimmedTitle = editDraft.title.trim();
      const manualHint =
        trimmedTitle && trimmedTitle !== lastAiEditTitleRef.current ? trimmedTitle : '';
      const suggestion = await requestAiSuggestion(manualHint, editDraft.assignedUnit);
      lastAiEditTitleRef.current = suggestion.title;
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

  const handleRunBatchAiAnalysis = async () => {
    setAiBatchError(null);
    setIsAiAnalyzingBatch(true);
    try {
      const result = await requestAiBatchAnalysis();
      if (result.directives.length === 0) {
        setAiBatchError('AI chưa trả về định hướng phù hợp. Vui lòng thử lại.');
        return;
      }
      setAiBatchPreview({
        summaryObservation: result.summaryObservation,
        items: result.directives.map((d) => ({ ...d, selected: true })),
      });
    } catch (err: unknown) {
      setAiBatchError(err instanceof Error ? err.message : 'Không thể phân tích AI.');
    } finally {
      setIsAiAnalyzingBatch(false);
    }
  };

  const handleApplyBatchPreview = () => {
    if (!aiBatchPreview) return;
    const chosen = aiBatchPreview.items.filter((i) => i.selected && i.title.trim());
    if (chosen.length === 0) return;

    const baseNum = directives.length;
    const nowTs = Date.now();
    const newItems: KhanhSonDirective[] = chosen.map((d, idx) => {
      const evaluated = evaluateDirectiveStatus({
        codeRef: d.codeRef,
        pillar: d.pillar,
        title: d.title,
      });
      return {
        id: `ks-dir-${nowTs}-${idx}`,
        code: `ĐH-${String(baseNum + idx + 1).padStart(2, '0')}`,
        codeRef: d.codeRef.trim() || 'Kinh doanh',
        pillar: d.pillar.trim() || d.codeRef.trim() || 'Điều hành trọng tâm',
        title: d.title.trim(),
        currentDiagnosis: d.currentDiagnosis.trim() || `Số liệu thực tế ngày ${snapshot.reportDate}`,
        quantitativeTarget: d.quantitativeTarget.trim() || 'Hoàn thành 100% kế hoạch phân giao',
        actionPlan: d.actionPlan.trim() || `Giao ${d.assignedUnit} chủ trì triển khai thực hiện`,
        assignedUnit: d.assignedUnit,
        deadline: d.deadline || formatVnDate(new Date()),
        priority: idx < 2 ? 'Trọng tâm cấp bách' : 'Ưu tiên cao',
        status: evaluated.status,
      };
    });

    if (onAddDirectivesBatch) {
      onAddDirectivesBatch(newItems);
    } else if (onAddDirective) {
      [...newItems].reverse().forEach((item) => onAddDirective(item));
    } else {
      setLocalDirectives((prev) => [...newItems, ...prev]);
    }
    setAiBatchPreview(null);
  };

  const handleAddDirective = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const evaluated = evaluateDirectiveStatus({
      codeRef: newCodeRef,
      pillar: newPillar,
      title: newTitle,
    });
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
      status: evaluated.status,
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
    const evaluated = evaluateDirectiveStatus({
      codeRef: editDraft.codeRef,
      pillar: editDraft.pillar,
      title: editDraft.title,
    });
    const nextDraft: KhanhSonDirective = {
      ...editDraft,
      status: evaluated.status,
    };
    if (onUpdateDirective) {
      onUpdateDirective(nextDraft);
    } else {
      setLocalDirectives((prev) =>
        prev.map((d) => (d.id === nextDraft.id ? nextDraft : d))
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
              01. Nhóm chỉ tiêu cảnh báo sớm
            </h2>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 xl:gap-4 text-xs">
          <div className="p-3.5 xl:p-4 bg-[#F8F9FA] border border-neutral-200 rounded-lg space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-neutral-500">
              <span className="truncate">Hạn mức ĐCVNB VNĐ</span>
              <span
                className={`font-mono font-semibold whitespace-nowrap shrink-0 ${
                  dcvnbIsWarning ? 'text-[#DC2626]' : 'text-[#0E7C47]'
                }`}
              >
                {dcvnbIsWarning ? 'Cần lưu ý' : 'Đảm bảo HM'}
              </span>
            </div>
            <div
              className={`text-base lg:text-sm xl:text-lg font-bold font-mono tabular-nums whitespace-nowrap ${
                dcvnbIsWarning ? 'text-[#DC2626]' : 'text-[#0E7C47]'
              }`}
            >
              {dcvnbDiff > 0 ? '+' : ''}
              {formatSldhNumber(dcvnbDiff)} triệu đ
            </div>
            <p className="text-neutral-600 leading-relaxed text-justify">
              Thực hiện ĐCVNB VNĐ đạt <strong>{formatSldhNumber(dcvnbActual)} trđ</strong> / Hạn mức giao{' '}
              <strong>{formatSldhNumber(dcvnbLimit)} trđ</strong> (Số ngày vi phạm liên tiếp:{' '}
              {dcvnbViolationDays} ngày).
            </p>
          </div>

          <div className="p-3.5 xl:p-4 bg-[#F8F9FA] border border-neutral-200 rounded-lg space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-neutral-500">
              <span className="truncate">Dư nợ BĐS KHCN</span>
              <span
                className={`font-mono font-semibold whitespace-nowrap shrink-0 ${
                  bdsIsWarning ? 'text-[#D97706]' : 'text-[#0E7C47]'
                }`}
              >
                {bdsIsWarning ? 'Vượt KH Quý' : 'Trong KH Quý'}
              </span>
            </div>
            <div
              className={`text-base lg:text-sm xl:text-lg font-bold font-mono tabular-nums whitespace-nowrap ${
                bdsIsWarning ? 'text-[#D97706]' : 'text-[#0E7C47]'
              }`}
            >
              {bdsOverQuarter > 0 ? '+' : ''}
              {formatSldhNumber(bdsOverQuarter)} triệu đ
            </div>
            <p className="text-neutral-600 leading-relaxed text-justify">
              Dư nợ BĐS KHCN hiện tại <strong>{formatSldhNumber(bdsKhcnBal)} trđ</strong>
              {bdsKhcnPlanQ > 0 ? (
                <>
                  {' '}
                  so với KH Quý <strong>{formatSldhNumber(bdsKhcnPlanQ)} trđ</strong>
                </>
              ) : null}{' '}
              (Sửa chữa nhà: {formatSldhNumber(bdsSuaChua)} trđ · Mua nhà đất:{' '}
              {formatSldhNumber(bdsMuaNha)} trđ).
            </p>
          </div>

          <div className="p-3.5 xl:p-4 bg-[#F8F9FA] border border-neutral-200 rounded-lg space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-neutral-500">
              <span className="truncate">Nợ phát sinh</span>
              <span
                className={`font-mono font-semibold whitespace-nowrap shrink-0 ${
                  noPhatSinhWarning ? 'text-[#DC2626]' : 'text-[#0E7C47]'
                }`}
              >
                {noPhatSinhWarning ? 'Cần lưu ý' : 'An toàn'}
              </span>
            </div>
            <div
              className={`text-base lg:text-sm xl:text-lg font-bold font-mono tabular-nums whitespace-nowrap ${
                noPhatSinhWarning ? 'text-[#DC2626]' : 'text-[#0E7C47]'
              }`}
            >
              {formatSldhNumber(totalNoPhatSinh)} triệu đ
            </div>
            <p className="text-neutral-600 leading-relaxed text-justify">
              {noPhatSinhWarning
                ? `Phát sinh tăng mới nợ nhóm 2 (${formatSldhNumber(noNhom2PhatSinh)} trđ) và nợ xấu (${formatSldhNumber(noXauPhatSinh)} trđ) từ 500 triệu đồng trở lên.`
                : 'Không phát sinh nợ nhóm 2 hoặc nợ xấu tăng mới từ 500 triệu đồng trở lên trong kỳ báo cáo.'}
            </p>
          </div>

          <div className="p-3.5 xl:p-4 bg-[#F8F9FA] border border-neutral-200 rounded-lg space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-neutral-500">
              <span className="truncate">Tỷ lệ CASA</span>
              <span className="font-mono text-[#0E7C47] font-semibold whitespace-nowrap shrink-0">
                Top 1 Toàn Tỉnh
              </span>
            </div>
            <div className="text-base lg:text-sm xl:text-lg font-bold font-mono text-[#0E7C47] tabular-nums whitespace-nowrap">
              {formatSldhNumber(casaPct, 2, true)}
            </div>
            <p className="text-neutral-600 leading-relaxed text-justify">
              VHĐ không kỳ hạn đạt <strong>{formatSldhNumber(vhdKkh)} trđ</strong> (so với bình quân Toàn Tỉnh{' '}
              {casaProvinceText}), giúp tối ưu chi phí vốn.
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
              02. Xây dựng kế hoạch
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
          <div className="lg:col-span-6 flex flex-col justify-between space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 flex-1">
              {/* 01. Nguồn vốn */}
              <div className="p-2.5 border border-neutral-200/70 rounded-lg flex flex-col justify-between gap-1.5 bg-white">
                <label className="block font-medium text-neutral-700 leading-snug">
                  01. Mục tiêu Nguồn vốn (Triệu đ)
                </label>
                <div className="space-y-1">
                  <FormattedNumberInput
                    value={targetNv}
                    onChange={setTargetNv}
                    ariaLabel="01. Mục tiêu Nguồn vốn"
                    className="w-full h-8 px-3 font-mono font-semibold text-neutral-900 tabular-nums bg-[#F8F9FA] border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg"
                  />
                  <span className="block text-[11px] text-neutral-500 font-mono tabular-nums">
                    Hiện tại: {formatSldhNumber(nvCurrent)} · KH Năm: {formatSldhNumber(nvPlanYear)}
                  </span>
                </div>
              </div>

              {/* 02. Dư nợ */}
              <div className="p-2.5 border border-neutral-200/70 rounded-lg flex flex-col justify-between gap-1.5 bg-white">
                <label className="block font-medium text-neutral-700 leading-snug">
                  02. Mục tiêu Dư nợ (Triệu đ)
                </label>
                <div className="space-y-1">
                  <FormattedNumberInput
                    value={targetDn}
                    onChange={setTargetDn}
                    ariaLabel="02. Mục tiêu Dư nợ"
                    className="w-full h-8 px-3 font-mono font-semibold text-neutral-900 tabular-nums bg-[#F8F9FA] border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg"
                  />
                  <span className="block text-[11px] text-neutral-500 font-mono tabular-nums">
                    Hiện tại: {formatSldhNumber(dnCurrent)} · KH Năm: {formatSldhNumber(dnPlanYear)}
                  </span>
                </div>
              </div>

              {/* 03. Tỷ lệ nợ xấu */}
              <div className="p-2.5 border border-neutral-200/70 rounded-lg flex flex-col justify-between gap-1.5 bg-white">
                <label className="block font-medium text-neutral-700 leading-snug">
                  03. Trần Tỷ lệ nợ xấu (%)
                </label>
                <div className="space-y-1">
                  <FormattedNumberInput
                    value={targetNxl}
                    onChange={setTargetNxl}
                    decimals={2}
                    ariaLabel="03. Trần Tỷ lệ nợ xấu"
                    className="w-full h-8 px-3 font-mono font-semibold text-neutral-900 tabular-nums bg-[#F8F9FA] border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg"
                  />
                  <span className="block text-[11px] text-neutral-500 font-mono tabular-nums">
                    Hiện tại: {formatSldhNumber(nxlCurrent, 2, true)} · KH Năm: ≤ {formatSldhNumber(nxlPlanYear, 2, true)}
                  </span>
                </div>
              </div>

              {/* 04. Thu dịch vụ */}
              <div className="p-2.5 border border-neutral-200/70 rounded-lg flex flex-col justify-between gap-1.5 bg-white">
                <label className="block font-medium text-neutral-700 leading-snug">
                  04. Mục tiêu Thu dịch vụ (Triệu đ)
                </label>
                <div className="space-y-1">
                  <FormattedNumberInput
                    value={targetDv}
                    onChange={setTargetDv}
                    ariaLabel="04. Mục tiêu Thu dịch vụ"
                    className="w-full h-8 px-3 font-mono font-semibold text-neutral-900 tabular-nums bg-[#F8F9FA] border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg"
                  />
                  <span className="block text-[11px] text-neutral-500 font-mono tabular-nums">
                    Hiện tại: {formatSldhNumber(dvCurrent)} · KH Năm: {formatSldhNumber(dvPlanYear)}
                  </span>
                </div>
              </div>

              {/* 05. Trích lập dự phòng */}
              <div className="p-2.5 border border-neutral-200/70 rounded-lg flex flex-col justify-between gap-1.5 bg-white">
                <label className="block font-medium text-neutral-700 leading-snug">
                  05. Mục tiêu Trích lập dự phòng (Triệu đ)
                </label>
                <div className="space-y-1">
                  <FormattedNumberInput
                    value={targetDprr}
                    onChange={setTargetDprr}
                    ariaLabel="05. Mục tiêu Trích lập dự phòng"
                    className="w-full h-8 px-3 font-mono font-semibold text-neutral-900 tabular-nums bg-[#F8F9FA] border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg"
                  />
                  <span className="block text-[11px] text-neutral-500 font-mono tabular-nums">
                    Hiện tại: {formatSldhNumber(dprrCurrent)} · KH Năm: {formatSldhNumber(dprrPlanYear)}
                  </span>
                </div>
              </div>

              {/* 06. Thu nợ XLRR */}
              <div className="p-2.5 border border-neutral-200/70 rounded-lg flex flex-col justify-between gap-1.5 bg-white">
                <label className="block font-medium text-neutral-700 leading-snug">
                  06. Mục tiêu Thu nợ XLRR (Triệu đ)
                </label>
                <div className="space-y-1">
                  <FormattedNumberInput
                    value={targetXlrr}
                    onChange={setTargetXlrr}
                    ariaLabel="06. Mục tiêu Thu nợ XLRR"
                    className="w-full h-8 px-3 font-mono font-semibold text-neutral-900 tabular-nums bg-[#F8F9FA] border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg"
                  />
                  <span className="block text-[11px] text-neutral-500 font-mono tabular-nums">
                    Hiện tại: {formatSldhNumber(xlrrCurrent)} · KH Năm: {formatSldhNumber(xlrrPlanYear)}
                  </span>
                </div>
              </div>

              {/* 07. CLTC sau TLDP */}
              <div className="p-2.5 border border-neutral-200/70 rounded-lg flex flex-col justify-between gap-1.5 bg-white">
                <label className="block font-medium text-neutral-700 leading-snug">
                  07. Mục tiêu Tài chính sau TLDP (Triệu đ)
                </label>
                <div className="space-y-1">
                  <FormattedNumberInput
                    value={targetTc}
                    onChange={setTargetTc}
                    ariaLabel="07. Mục tiêu Tài chính sau TLDP"
                    className="w-full h-8 px-3 font-mono font-semibold text-neutral-900 tabular-nums bg-[#F8F9FA] border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg"
                  />
                  <span className="block text-[11px] text-neutral-500 font-mono tabular-nums">
                    Hiện tại: {formatSldhNumber(tcCurrent)} · KH Năm: {formatSldhNumber(tcPlanYear)}
                  </span>
                </div>
              </div>

              {/* 08. Số liệu khách hàng */}
              <div className="p-2.5 border border-neutral-200/70 rounded-lg flex flex-col justify-between gap-1.5 bg-white">
                <label className="block font-medium text-neutral-700 leading-snug">
                  08. Mục tiêu Khách hàng (TG / TV)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <FormattedNumberInput
                      value={targetKhtg}
                      onChange={setTargetKhtg}
                      ariaLabel="Mục tiêu KH tiền gửi"
                      className="w-full h-8 px-2.5 font-mono font-semibold text-neutral-900 tabular-nums bg-[#F8F9FA] border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg"
                    />
                    <span className="block text-[11px] text-neutral-500 font-mono tabular-nums truncate">
                      TG: {formatSldhNumber(khtgCurrent)}/{formatSldhNumber(khtgPlanYear)}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <FormattedNumberInput
                      value={targetKhtv}
                      onChange={setTargetKhtv}
                      ariaLabel="Mục tiêu KH tiền vay"
                      className="w-full h-8 px-2.5 font-mono font-semibold text-neutral-900 tabular-nums bg-[#F8F9FA] border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg"
                    />
                    <span className="block text-[11px] text-neutral-500 font-mono tabular-nums truncate">
                      TV: {formatSldhNumber(khtvCurrent)}/{formatSldhNumber(khtvPlanYear)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-3 bg-white border border-neutral-200/70 rounded-lg space-y-1.5">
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
          <div className="lg:col-span-6 flex flex-col justify-between space-y-3 lg:border-l lg:border-neutral-200 lg:pl-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs flex-1">
              {/* 01. Nguồn vốn */}
              <div className="p-2.5 border border-neutral-200/70 rounded-lg flex flex-col justify-between space-y-1 bg-white">
                <div className="text-neutral-500 font-medium">01. Nguồn vốn cần huy động thêm</div>
                <div className="text-base font-bold font-mono text-[#A61C3C] tabular-nums">
                  {nvGap >= 0 ? `+${formatSldhNumber(nvGap)}` : formatSldhNumber(nvGap)} trđ
                </div>
                <div className="font-mono text-[11px] text-neutral-600 tabular-nums">
                  {formatSldhNumber(Math.max(0, nvPerDay))} trđ/ngày ·{' '}
                  <strong>{formatSldhNumber(Math.max(0, Math.round(nvGap / staffCount)))} trđ/CBNV</strong>
                </div>
              </div>

              {/* 02. Dư nợ */}
              <div className="p-2.5 border border-neutral-200/70 rounded-lg flex flex-col justify-between space-y-1 bg-white">
                <div className="text-neutral-500 font-medium">02. Dư nợ cần giải ngân thêm</div>
                <div className="text-base font-bold font-mono text-[#0E7C47] tabular-nums">
                  {dnGap >= 0 ? `+${formatSldhNumber(dnGap)}` : formatSldhNumber(dnGap)} trđ
                </div>
                <div className="font-mono text-[11px] text-neutral-600 tabular-nums">
                  {formatSldhNumber(Math.max(0, dnPerDay))} trđ/ngày ·{' '}
                  <strong>{formatSldhNumber(Math.max(0, Math.round(dnGap / cbtdCount)))} trđ/CBTD</strong>
                </div>
              </div>

              {/* 03. Tỷ lệ nợ xấu */}
              <div className="p-2.5 border border-neutral-200/70 rounded-lg flex flex-col justify-between space-y-1 bg-white">
                <div className="text-neutral-500 font-medium">03. Kiểm soát tỷ lệ nợ xấu</div>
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
              <div className="p-2.5 border border-neutral-200/70 rounded-lg flex flex-col justify-between space-y-1 bg-white">
                <div className="text-neutral-500 font-medium">04. Thu dịch vụ cần thu thêm</div>
                <div className="text-base font-bold font-mono text-neutral-900 tabular-nums">
                  {dvGap >= 0 ? `+${formatSldhNumber(dvGap)}` : formatSldhNumber(dvGap)} trđ
                </div>
                <div className="font-mono text-[11px] text-neutral-600 tabular-nums">
                  {formatSldhNumber(Math.max(0, dvPerDay), 1)} trđ/ngày ·{' '}
                  <strong>{formatSldhNumber(Math.max(0, Math.round(dvGap / staffCount)))} trđ/CBNV</strong>
                </div>
              </div>

              {/* 05. Trích lập dự phòng */}
              <div className="p-2.5 border border-neutral-200/70 rounded-lg flex flex-col justify-between space-y-1 bg-white">
                <div className="text-neutral-500 font-medium">05. Trích lập dự phòng còn lại</div>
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
              <div className="p-2.5 border border-neutral-200/70 rounded-lg flex flex-col justify-between space-y-1 bg-white">
                <div className="text-neutral-500 font-medium">06. Thu nợ XLRR so với mục tiêu</div>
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
              <div className="p-2.5 border border-neutral-200/70 rounded-lg flex flex-col justify-between space-y-1 bg-white">
                <div className="text-neutral-500 font-medium">07. CLTC sau TLDP &amp; Hệ số lương</div>
                <div className="text-base font-bold font-mono text-[#0E7C47] tabular-nums">
                  {tcGap >= 0 ? `+${formatSldhNumber(tcGap)}` : formatSldhNumber(tcGap)} trđ
                </div>
                <div className="font-mono text-[11px] text-neutral-600 tabular-nums">
                  {formatSldhNumber(Math.max(0, tcPerDay))} trđ/ngày · Hệ số lương:{' '}
                  <strong>{projectedSalaryCoeff.toFixed(2).replace('.', ',')}</strong>
                </div>
              </div>

              {/* 08. Số liệu khách hàng */}
              <div className="p-2.5 border border-neutral-200/70 rounded-lg flex flex-col justify-between space-y-1 bg-white">
                <div className="text-neutral-500 font-medium">08. Khách hàng cần phát triển thêm</div>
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
              03. Giải pháp điều hành
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-2.5 w-full sm:w-auto">
            <button
              type="button"
              disabled={isAiAnalyzingBatch}
              onClick={() => void handleRunBatchAiAnalysis()}
              className="h-9 px-4 text-xs font-semibold text-white bg-[#0E7C47] hover:bg-[#0B6338] disabled:opacity-60 rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Sparkles className={`w-3.5 h-3.5 shrink-0 ${isAiAnalyzingBatch ? 'animate-pulse' : ''}`} />
              <span>
                {isAiAnalyzingBatch ? 'Đang phân tích...' : 'A.I phân tích'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAiAddError(null);
                setShowAdd((prev) => !prev);
              }}
              className="h-9 px-4 text-xs font-semibold text-white bg-[#A61C3C] hover:bg-[#8C1531] rounded-lg transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Thêm định hướng</span>
            </button>
          </div>
        </div>

        {aiBatchError && (
          <div className="mx-6 mt-4 p-3 bg-[#DC2626]/10 border border-[#DC2626]/30 rounded-lg text-xs text-[#DC2626] font-medium">
            {aiBatchError}
          </div>
        )}

        {aiBatchPreview && (
          <div className="p-6 bg-[#F8F9FA] border-b border-neutral-200 space-y-4 text-xs">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1 max-w-4xl">
                <div className="flex items-center gap-2 font-bold text-sm text-[#0E7C47]">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>
                    Kết quả rà soát kế hoạch &amp; đề xuất {aiBatchPreview.items.length} định hướng điều hành
                  </span>
                </div>
                {aiBatchPreview.summaryObservation && (
                  <p className="text-neutral-700 leading-relaxed">
                    {aiBatchPreview.summaryObservation}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={isAiAnalyzingBatch}
                  onClick={() => void handleRunBatchAiAnalysis()}
                  className="px-3 py-1.5 text-xs font-medium text-neutral-700 bg-white border border-neutral-300 hover:border-[#0E7C47] hover:text-[#0E7C47] rounded-lg cursor-pointer"
                >
                  Phân tích lại
                </button>
                <button
                  type="button"
                  onClick={() => setAiBatchPreview(null)}
                  className="px-3 py-1.5 text-xs font-medium text-neutral-600 hover:text-neutral-900 cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {aiBatchPreview.items.map((item, idx) => {
                const autoEval = evaluateDirectiveStatus(item);
                const statusBadgeClass =
                  autoEval.status === 'Đạt tiến độ'
                    ? 'bg-[#0E7C47]/10 text-[#0E7C47] border-[#0E7C47]/30'
                    : autoEval.status === 'Cần đôn đốc'
                      ? 'bg-[#DC2626]/10 text-[#DC2626] border-[#DC2626]/30'
                      : 'bg-amber-50 text-[#B45309] border-amber-200';
                return (
                <label
                  key={`${item.codeRef}-${idx}`}
                  className={`p-3.5 rounded-lg border transition-colors cursor-pointer flex items-start gap-3 ${
                    item.selected
                      ? 'bg-white border-[#0E7C47]/60'
                      : 'bg-white/60 border-neutral-200 opacity-65'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={item.selected}
                    onChange={(e) =>
                      setAiBatchPreview((prev) =>
                        prev
                          ? {
                              ...prev,
                              items: prev.items.map((it, i) =>
                                i === idx ? { ...it, selected: e.target.checked } : it
                              ),
                            }
                          : prev
                      )
                    }
                    className="mt-1 accent-[#0E7C47] cursor-pointer shrink-0"
                  />
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-neutral-500">
                        <span className="font-mono font-semibold text-[#A61C3C]">{item.codeRef}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-neutral-700">{item.pillar}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          Bộ phận: <strong className="text-neutral-800">{item.assignedUnit}</strong>
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono">{item.deadline}</span>
                      </div>
                      <span
                        className={`px-2 py-0.5 text-[10px] font-semibold rounded border whitespace-nowrap ${statusBadgeClass}`}
                        title={autoEval.basisLabel}
                      >
                        {autoEval.status}
                      </span>
                    </div>
                    <div className="font-bold text-neutral-900 leading-snug">{item.title}</div>
                    <p className="text-neutral-600 leading-relaxed">
                      <strong>Ghi nhận:</strong> {item.currentDiagnosis}
                    </p>
                    <p className="text-[#0E7C47] font-medium leading-relaxed">
                      <strong>Mục tiêu:</strong> {item.quantitativeTarget}
                    </p>
                    <p className="text-neutral-600 leading-relaxed">
                      <strong>Giải pháp:</strong> {item.actionPlan}
                    </p>
                  </div>
                </label>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-neutral-200">
              <div className="flex items-center gap-3 text-[11px] text-neutral-600">
                <button
                  type="button"
                  onClick={() =>
                    setAiBatchPreview((prev) =>
                      prev
                        ? { ...prev, items: prev.items.map((it) => ({ ...it, selected: true })) }
                        : prev
                    )
                  }
                  className="text-[#0E7C47] font-medium hover:underline cursor-pointer"
                >
                  Chọn tất cả
                </button>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() =>
                    setAiBatchPreview((prev) =>
                      prev
                        ? { ...prev, items: prev.items.map((it) => ({ ...it, selected: false })) }
                        : prev
                    )
                  }
                  className="text-neutral-600 hover:underline cursor-pointer"
                >
                  Bỏ chọn tất cả
                </button>
              </div>

              <button
                type="button"
                disabled={aiBatchPreview.items.filter((i) => i.selected).length === 0}
                onClick={handleApplyBatchPreview}
                className="px-4 py-2 font-semibold text-white bg-[#0E7C47] hover:bg-[#0B6338] disabled:opacity-50 rounded-lg cursor-pointer"
              >
                Áp dụng các định hướng đã chọn ({aiBatchPreview.items.filter((i) => i.selected).length})
              </button>
            </div>
          </div>
        )}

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

            {/* Row 1: Full-width Directive Title */}
            <div>
              <label className="block font-medium text-neutral-700 mb-1.5">
                Tiêu đề định hướng điều hành
              </label>
              <input
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Nhập tiêu đề chỉ đạo hoặc bấm AI phân tích và đề xuất..."
                className="w-full h-9 px-3 bg-white border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg text-neutral-900 transition-colors"
                required
              />
            </div>

            {/* Row 2: Three equal metadata columns aligned with textareas below */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block font-medium text-neutral-700 mb-1.5">
                  Nhóm chỉ tiêu liên quan
                </label>
                <input
                  type="text"
                  value={newCodeRef}
                  onChange={(e) => setNewCodeRef(e.target.value)}
                  className="w-full h-9 px-3 bg-white border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg font-mono text-neutral-900 transition-colors"
                />
              </div>

              <div>
                <label className="block font-medium text-neutral-700 mb-1.5">
                  Bộ phận thực hiện
                </label>
                <select
                  value={newAssignedUnit}
                  onChange={(e) => setNewAssignedUnit(e.target.value)}
                  className="w-full h-9 px-3 bg-white border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg text-neutral-900 cursor-pointer transition-colors"
                >
                  {DEPARTMENT_OPTIONS.map((dept) => (
                    <option key={dept} value={dept}>
                      {dept}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-neutral-700 mb-1.5">
                  Thời hạn thực hiện
                </label>
                <CalendarDateInput value={newDeadline} onChange={setNewDeadline} />
              </div>
            </div>

            {/* Row 3: Three balanced analytical textareas */}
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
                  className="w-full px-3 py-2 bg-white border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg resize-y leading-relaxed transition-colors"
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
                  className="w-full px-3 py-2 bg-white border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg resize-y leading-relaxed transition-colors"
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
                  className="w-full px-3 py-2 bg-white border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg resize-y leading-relaxed transition-colors"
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

                  {/* Row 1: Full-width Directive Title */}
                  <div>
                    <label className="block font-medium text-neutral-700 mb-1.5">
                      Tiêu đề định hướng điều hành
                    </label>
                    <input
                      type="text"
                      value={editDraft.title}
                      onChange={(e) =>
                        setEditDraft({ ...editDraft, title: e.target.value })
                      }
                      className="w-full h-9 px-3 bg-white border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg text-neutral-900 transition-colors"
                      required
                    />
                  </div>

                  {/* Row 2: Three equal metadata columns aligned with textareas below */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4 items-end">
                    <div>
                      <label className="block font-medium text-neutral-700 mb-1.5">
                        Nhóm chỉ tiêu liên quan
                      </label>
                      <input
                        type="text"
                        value={editDraft.codeRef}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, codeRef: e.target.value })
                        }
                        className="w-full h-9 px-3 bg-white border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg font-mono text-neutral-900 transition-colors"
                      />
                    </div>

                    <div>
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
                        className="w-full h-9 px-3 bg-white border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg text-neutral-900 cursor-pointer transition-colors"
                      >
                        {DEPARTMENT_OPTIONS.map((dept) => (
                          <option key={dept} value={dept}>
                            {dept}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block font-medium text-neutral-700 mb-1.5">
                        Thời hạn thực hiện
                      </label>
                      <CalendarDateInput
                        value={editDraft.deadline}
                        onChange={(nextDate) =>
                          setEditDraft({ ...editDraft, deadline: nextDate })
                        }
                      />
                    </div>
                  </div>

                  {/* Row 3: Three balanced analytical textareas */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label className="block font-medium text-neutral-700 mb-1.5">
                        Ghi nhận từ số liệu
                      </label>
                      <textarea
                        rows={3}
                        value={editDraft.currentDiagnosis}
                        onChange={(e) =>
                          setEditDraft({ ...editDraft, currentDiagnosis: e.target.value })
                        }
                        className="w-full px-3 py-2 bg-white border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg resize-y leading-relaxed transition-colors"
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
                        className="w-full px-3 py-2 bg-white border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg resize-y leading-relaxed transition-colors"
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
                        className="w-full px-3 py-2 bg-white border border-neutral-300 focus:border-[#A61C3C] focus:outline-none rounded-lg resize-y leading-relaxed transition-colors"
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

                <div className="flex flex-col lg:flex-col items-start lg:items-end justify-between gap-3 shrink-0 lg:min-w-[190px]">
                  {(() => {
                    const evaluated = evaluateDirectiveStatus(dir);
                    const badgeStyle =
                      evaluated.status === 'Đạt tiến độ'
                        ? 'bg-[#0E7C47]/10 text-[#0E7C47] border-[#0E7C47]/30'
                        : evaluated.status === 'Cần đôn đốc'
                          ? 'bg-[#DC2626]/10 text-[#DC2626] border-[#DC2626]/30'
                          : 'bg-amber-50 text-[#B45309] border-amber-200';
                    return (
                      <div className="flex flex-col items-start lg:items-end gap-1.5">
                        <span
                          className={`px-3 py-1.5 text-xs font-semibold rounded-lg border inline-flex items-center gap-1.5 whitespace-nowrap ${badgeStyle}`}
                        >
                          {evaluated.status === 'Đạt tiến độ' ? (
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          ) : evaluated.status === 'Cần đôn đốc' ? (
                            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                          ) : (
                            <TrendingUp className="w-3.5 h-3.5 shrink-0" />
                          )}
                          <span>{evaluated.status}</span>
                        </span>
                        <span className="text-[11px] font-mono text-neutral-500 lg:text-right leading-snug">
                          {evaluated.basisLabel}
                        </span>
                      </div>
                    );
                  })()}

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
