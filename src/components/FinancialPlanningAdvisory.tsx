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
}) => {
  const [localDirectives, setLocalDirectives] = useState<KhanhSonDirective[]>(
    INITIAL_KHANHSON_DIRECTIVES
  );
  const directives = externalDirectives && externalDirectives.length > 0 ? externalDirectives : localDirectives;

  const getRow = (stt: number) => snapshot.tomTatRows.find((r) => r.stt === stt);
  const nvCurrent = getRow(1)?.ngayHomNay ?? 607996;
  const nvPlanYear = getRow(1)?.khNamNay ?? 679000;
  const dnCurrent = getRow(3)?.ngayHomNay ?? 198821;
  const dnPlanYear = getRow(3)?.khNamNay ?? 202000;
  const dvCurrent = getRow(11)?.ngayHomNay ?? 2142;
  const dvPlanYear = getRow(11)?.khNamNay ?? 2324;
  const tcCurrent = getRow(12)?.ngayHomNay ?? 12696;
  const tcPlanYear = getRow(12)?.khNamNay ?? 17608;

  // Interactive Planner Inputs
  const [targetNv, setTargetNv] = useState<number>(nvPlanYear);
  const [targetDn, setTargetDn] = useState<number>(dnPlanYear);
  const [targetDv, setTargetDv] = useState<number>(dvPlanYear);
  const [targetTc, setTargetTc] = useState<number>(tcPlanYear);
  const [workDaysLeft, setWorkDaysLeft] = useState<number>(23);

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

  // Inline edit state ("Điều chỉnh định hướng")
  const [editingDirectiveId, setEditingDirectiveId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<KhanhSonDirective | null>(null);
  const [isAiSuggestingEdit, setIsAiSuggestingEdit] = useState(false);
  const [aiEditError, setAiEditError] = useState<string | null>(null);

  const nvGap = targetNv - nvCurrent;
  const dnGap = targetDn - dnCurrent;
  const dvGap = targetDv - dvCurrent;
  const tcGap = targetTc - tcCurrent;

  const nvPerDay = workDaysLeft > 0 ? Math.round(nvGap / workDaysLeft) : 0;
  const dnPerDay = workDaysLeft > 0 ? Math.round(dnGap / workDaysLeft) : 0;
  const dvPerDay = workDaysLeft > 0 ? Number((dvGap / workDaysLeft).toFixed(1)) : 0;
  const projectedSalaryCoeff = Number(Math.min(1.3, (targetTc / tcPlanYear) * 1.0).toFixed(2));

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

    const res = await fetch('/api/ai/suggest-directive', {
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

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      throw new Error(
        'Máy chủ AI không khả dụng trên môi trường tĩnh này. Vui lòng sử dụng phiên bản đầy đủ để phân tích AI.'
      );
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
            <p className="text-neutral-600 leading-relaxed">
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
            <p className="text-neutral-600 leading-relaxed">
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
            <p className="text-neutral-600 leading-relaxed">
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
            <p className="text-neutral-600 leading-relaxed">
              VHĐ không kỳ hạn đạt <strong>193.111 trđ</strong> (cao gấp đôi bình quân Toàn Tỉnh
              16,84%), giúp tối ưu chi phí vốn.
            </p>
          </div>
        </div>
      </section>

      {/* Section 2: Interactive Target & Daily Quota Calculator */}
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
              setTargetDv(dvPlanYear);
              setTargetTc(tcPlanYear);
              setWorkDaysLeft(23);
            }}
            className="px-3 py-1.5 text-xs font-medium text-neutral-600 bg-neutral-100 hover:bg-neutral-200 rounded-lg flex items-center gap-1 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Khôi phục theo KH Năm 2026</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-6 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block font-medium text-neutral-700 mb-1">
                  Mục tiêu Nguồn vốn cuối kỳ (Triệu đ)
                </label>
                <input
                  type="number"
                  value={targetNv}
                  onChange={(e) => setTargetNv(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 font-mono bg-[#F8F9FA] border border-neutral-300 rounded-lg"
                />
                <span className="text-[11px] text-neutral-400 font-mono">
                  Hiện tại: {formatSldhNumber(nvCurrent)} · KH Năm: 679.000
                </span>
              </div>

              <div>
                <label className="block font-medium text-neutral-700 mb-1">
                  Mục tiêu Dư nợ cuối kỳ (Triệu đ)
                </label>
                <input
                  type="number"
                  value={targetDn}
                  onChange={(e) => setTargetDn(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 font-mono bg-[#F8F9FA] border border-neutral-300 rounded-lg"
                />
                <span className="text-[11px] text-neutral-400 font-mono">
                  Hiện tại: {formatSldhNumber(dnCurrent)} · KH Năm: 202.000
                </span>
              </div>

              <div>
                <label className="block font-medium text-neutral-700 mb-1">
                  Mục tiêu Thu dịch vụ cả năm (Triệu đ)
                </label>
                <input
                  type="number"
                  value={targetDv}
                  onChange={(e) => setTargetDv(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 font-mono bg-[#F8F9FA] border border-neutral-300 rounded-lg"
                />
                <span className="text-[11px] text-neutral-400 font-mono">
                  Hiện tại: {formatSldhNumber(dvCurrent)} · KH Năm: 2.324
                </span>
              </div>

              <div>
                <label className="block font-medium text-neutral-700 mb-1">
                  Mục tiêu Tài chính sau TLDP (Triệu đ)
                </label>
                <input
                  type="number"
                  value={targetTc}
                  onChange={(e) => setTargetTc(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2 font-mono bg-[#F8F9FA] border border-neutral-300 rounded-lg"
                />
                <span className="text-[11px] text-neutral-400 font-mono">
                  Hiện tại: {formatSldhNumber(tcCurrent)} · KH Năm: 17.608
                </span>
              </div>
            </div>

            <div className="pt-2">
              <label className="block font-medium text-neutral-700 mb-1">
                Số ngày làm việc còn lại để hoàn thành mục tiêu: <strong>{workDaysLeft} ngày</strong>
              </label>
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

          {/* Right Computed Quotas */}
          <div className="lg:col-span-6 bg-[#F8F9FA] border border-neutral-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3.5 bg-white border border-neutral-200 rounded-lg space-y-1">
                <div className="text-neutral-500">Nguồn vốn cần huy động thêm</div>
                <div className="text-lg font-bold font-mono text-[#A61C3C] tabular-nums">
                  {nvGap >= 0 ? `+${formatSldhNumber(nvGap)}` : formatSldhNumber(nvGap)} trđ
                </div>
                <div className="font-mono text-neutral-600 tabular-nums">
                  {formatSldhNumber(Math.max(0, nvPerDay))} trđ/ngày ·{' '}
                  <strong>{formatSldhNumber(Math.max(0, Math.round(nvGap / 11)))} trđ/CBNV</strong>
                </div>
              </div>

              <div className="p-3.5 bg-white border border-neutral-200 rounded-lg space-y-1">
                <div className="text-neutral-500">Dư nợ cần giải ngân thêm</div>
                <div className="text-lg font-bold font-mono text-[#0E7C47] tabular-nums">
                  {dnGap >= 0 ? `+${formatSldhNumber(dnGap)}` : formatSldhNumber(dnGap)} trđ
                </div>
                <div className="font-mono text-neutral-600 tabular-nums">
                  {formatSldhNumber(Math.max(0, dnPerDay))} trđ/ngày ·{' '}
                  <strong>{formatSldhNumber(Math.max(0, Math.round(dnGap / 4)))} trđ/CBTD</strong>
                </div>
              </div>

              <div className="p-3.5 bg-white border border-neutral-200 rounded-lg space-y-1">
                <div className="text-neutral-500">Thu dịch vụ cần thu thêm</div>
                <div className="text-lg font-bold font-mono text-neutral-900 tabular-nums">
                  {dvGap >= 0 ? `+${formatSldhNumber(dvGap)}` : formatSldhNumber(dvGap)} trđ
                </div>
                <div className="font-mono text-neutral-600 tabular-nums">
                  Bình quân: <strong>{dvPerDay} trđ/ngày</strong> ({Math.round(dvGap / 11)} trđ/CBNV)
                </div>
              </div>

              <div className="p-3.5 bg-white border border-neutral-200 rounded-lg space-y-1">
                <div className="text-neutral-500">CLTC sau TLDP cần tăng thêm & Hệ số lương</div>
                <div className="text-lg font-bold font-mono text-[#0E7C47] tabular-nums">
                  +{formatSldhNumber(Math.max(0, tcGap))} trđ
                </div>
                <div className="font-mono text-neutral-600 tabular-nums">
                  Hệ số lương dự kiến: <strong>{projectedSalaryCoeff.toFixed(2)}</strong>
                </div>
              </div>
            </div>

            <div className="p-3 bg-white border border-neutral-200 rounded-lg text-xs text-neutral-600 leading-relaxed">
              <strong>Định hướng giao khoán chỉ tiêu:</strong> Với quy mô nhân sự{' '}
              <strong>11 lao động</strong> và <strong>04 CBTD</strong>,
              mỗi CBTD chỉ cần giải ngân ròng thêm{' '}
              <strong className="font-mono text-[#0E7C47]">
                {formatSldhNumber(Math.max(0, Math.round(dnGap / 4)))} triệu đồng
              </strong>{' '}
              và mỗi CBNV vận động thêm{' '}
              <strong className="font-mono text-[#A61C3C]">
                {formatSldhNumber(Math.max(0, Math.round(nvGap / 11)))} triệu đồng
              </strong>{' '}
              tiền gửi để Chi nhánh hoàn thành toàn diện 100% kế hoạch năm 2026.
            </div>
          </div>
        </div>
      </section>

      {/* Section 3: Strategic Directives */}
      <section className="bg-white border border-neutral-200 rounded-xl overflow-hidden">
        <div className="p-6 border-b border-neutral-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Compass className="w-5 h-5 text-[#A61C3C]" />
            <h3 className="text-base font-bold text-neutral-900">
              03. Đề xuất định hướng &amp; giải pháp điều hành trọng tâm
            </h3>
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
                      <p className="text-neutral-600 leading-relaxed">{dir.currentDiagnosis}</p>
                    </div>
                    <div className="space-y-1">
                      <div className="font-semibold text-[#0E7C47] flex items-center gap-1">
                        <TrendingUp className="w-3.5 h-3.5" />
                        <span>Mục tiêu định lượng:</span>
                      </div>
                      <p className="text-neutral-800 font-medium leading-relaxed">
                        {dir.quantitativeTarget}
                      </p>
                    </div>
                    <div className="space-y-1">
                      <div className="font-semibold text-neutral-700">Giải pháp điều hành:</div>
                      <p className="text-neutral-600 leading-relaxed">{dir.actionPlan}</p>
                    </div>
                  </div>
                </div>

                <div className="flex flex-row lg:flex-col items-center lg:items-end justify-between gap-3 shrink-0">
                  <div className="flex flex-col items-start lg:items-end gap-2">
                    <span className="text-[11px] text-neutral-400">Trạng thái</span>
                    <div className="flex items-center gap-1 p-1 bg-neutral-100 rounded-lg">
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

                  {/* Bottom-right action: Điều chỉnh định hướng */}
                  <button
                    type="button"
                    onClick={() => startEditDirective(dir)}
                    className="mt-auto px-3 py-1.5 text-xs font-medium text-neutral-700 bg-white border border-neutral-300 hover:border-[#A61C3C] hover:text-[#A61C3C] rounded-lg inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Điều chỉnh định hướng</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
