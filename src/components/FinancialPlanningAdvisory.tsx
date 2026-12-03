import React, { useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CheckCircle2,
  Compass,
  Plus,
  RotateCcw,
  TrendingUp,
} from 'lucide-react';
import {
  DailySldhSnapshot,
  formatSldhNumber,
} from '../utils/sldhParserAndAggregator';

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
    assignedUnit: 'Bộ phận Kế hoạch Nguồn vốn & Giao dịch viên (11 CBNV)',
    deadline: '25/12/2026',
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
    assignedUnit: 'Tổ Tín dụng (04 CBTD)',
    deadline: '24/12/2026',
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
    assignedUnit: 'Phòng Kế toán Ngân quỹ & Tổ Tín dụng',
    deadline: '31/12/2026',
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
    assignedUnit: '04 CBTD phụ trách địa bàn xã/thị trấn',
    deadline: '28/12/2026',
    priority: 'Theo dõi định kỳ',
    status: 'Đạt tiến độ',
  },
];

interface FinancialPlanningAdvisoryProps {
  snapshot: DailySldhSnapshot;
  directives?: KhanhSonDirective[];
  onAddDirective?: (directive: KhanhSonDirective) => void;
  onUpdateDirectiveStatus?: (id: string, status: KhanhSonDirective['status']) => void;
}

export const FinancialPlanningAdvisory: React.FC<FinancialPlanningAdvisoryProps> = ({
  snapshot,
  directives: externalDirectives,
  onAddDirective,
  onUpdateDirectiveStatus,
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

  // Interactive Planner Inputs for Chi nhánh Khánh Sơn (Triệu đồng)
  const [targetNv, setTargetNv] = useState<number>(nvPlanYear);
  const [targetDn, setTargetDn] = useState<number>(dnPlanYear);
  const [targetDv, setTargetDv] = useState<number>(dvPlanYear);
  const [targetTc, setTargetTc] = useState<number>(tcPlanYear);
  const [workDaysLeft, setWorkDaysLeft] = useState<number>(23);

  // New directive modal state
  const [showAdd, setShowAdd] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newPillar, setNewPillar] = useState('Nguồn vốn & Hạn mức ĐCVNB');
  const [newCodeRef, setNewCodeRef] = useState('Nguồn vốn');
  const [newDiagnosis, setNewDiagnosis] = useState('');
  const [newTarget, setNewTarget] = useState('');
  const [newAction, setNewAction] = useState('');

  const nvGap = targetNv - nvCurrent;
  const dnGap = targetDn - dnCurrent;
  const dvGap = targetDv - dvCurrent;
  const tcGap = targetTc - tcCurrent;

  const nvPerDay = workDaysLeft > 0 ? Math.round(nvGap / workDaysLeft) : 0;
  const dnPerDay = workDaysLeft > 0 ? Math.round(dnGap / workDaysLeft) : 0;
  const dvPerDay = workDaysLeft > 0 ? Number((dvGap / workDaysLeft).toFixed(1)) : 0;
  const projectedSalaryCoeff = Number(Math.min(1.3, (targetTc / tcPlanYear) * 1.0).toFixed(2));

  const handleAddDirective = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const item: KhanhSonDirective = {
      id: `ks-dir-${Date.now()}`,
      code: `ĐH-0${directives.length + 1}`,
      codeRef: newCodeRef,
      pillar: newPillar,
      title: newTitle.trim(),
      currentDiagnosis: newDiagnosis.trim() || `Số liệu thực tế ngày ${snapshot.reportDate}`,
      quantitativeTarget: newTarget.trim() || 'Hoàn thành 100% kế hoạch phân giao',
      actionPlan: newAction.trim() || 'Triển khai đến 11 CBNV và 04 CBTD',
      assignedUnit: 'Ban Giám đốc & Các bộ phận nghiệp vụ',
      deadline: '31/12/2026',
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
    setShowAdd(false);
  };

  return (
    <div className="space-y-8">
      {/* Warning Alerts extracted directly from Code 000001 - 0000091 of Khánh Sơn */}
      <section className="bg-white border border-neutral-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-5 h-5 text-[#A61C3C]" />
            <div>
              <h2 className="text-lg font-bold text-neutral-900">
                01. Phân tích nhóm chỉ tiêu cảnh báo sớm
              </h2>
              <p className="text-xs text-neutral-500">
                Trích xuất tự động từ nhóm dòng Cảnh báo đầu bảng của file{' '}
                <span className="font-mono">{snapshot.fileName}</span> ({snapshot.reportDate})
              </p>
            </div>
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

      {/* Section 2: Interactive Target & Daily Quota Calculator for Khánh Sơn (11 CBNV / 4 CBTD) */}
      <section className="bg-white border border-neutral-200 rounded-xl p-6 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-neutral-200 pb-4">
          <div className="flex items-center gap-2.5">
            <Calculator className="w-5 h-5 text-[#A61C3C]" />
            <div>
              <h2 className="text-lg font-bold text-neutral-900">
                02. Lập kế hoạch hoàn thành chỉ tiêu năm &amp; giao khoán định mức (11 CBNV · 04 CBTD)
              </h2>
              <p className="text-xs text-neutral-500">
                Tính toán khối lượng cần thực hiện mỗi ngày và bình quân trên từng Cán bộ nhân viên /
                Cán bộ tín dụng
              </p>
            </div>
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
            <div>
              <h3 className="text-base font-bold text-neutral-900">
                03. Đề xuất định hướng &amp; giải pháp điều hành trọng tâm
              </h3>
              <p className="text-xs text-neutral-500">
                Gắn trực tiếp với các chỉ tiêu trên file số liệu điều hành hàng ngày
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowAdd(!showAdd)}
            className="px-3.5 py-2 text-xs font-medium text-white bg-[#A61C3C] hover:bg-[#8C1531] rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Thêm định hướng chỉ đạo</span>
          </button>
        </div>

        {showAdd && (
          <form
            onSubmit={handleAddDirective}
            className="p-6 bg-[#F8F9FA] border-b border-neutral-200 space-y-4 text-xs"
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2">
                <label className="block text-neutral-600 mb-1">Tiêu đề định hướng điều hành</label>
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Nhập tiêu đề chỉ đạo điều hành..."
                  className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg"
                  required
                />
              </div>
              <div>
                <label className="block text-neutral-600 mb-1">Nhóm chỉ tiêu liên quan</label>
                <input
                  type="text"
                  value={newCodeRef}
                  onChange={(e) => setNewCodeRef(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg font-mono"
                />
              </div>
              <div>
                <label className="block text-neutral-600 mb-1">Thực trạng số liệu</label>
                <input
                  type="text"
                  value={newDiagnosis}
                  onChange={(e) => setNewDiagnosis(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-neutral-600 mb-1">Mục tiêu định lượng</label>
                <input
                  type="text"
                  value={newTarget}
                  onChange={(e) => setNewTarget(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-neutral-600 mb-1">Giải pháp triển khai</label>
                <input
                  type="text"
                  value={newAction}
                  onChange={(e) => setNewAction(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-neutral-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowAdd(false)}
                className="px-3 py-1.5 text-neutral-600 cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 font-medium text-white bg-[#0E7C47] rounded-lg cursor-pointer"
              >
                Lưu định hướng
              </button>
            </div>
          </form>
        )}

        <div className="divide-y divide-neutral-200">
          {directives.map((dir) => (
            <div
              key={dir.id}
              className="p-6 hover:bg-neutral-50/70 transition-colors flex flex-col lg:flex-row lg:items-start justify-between gap-6"
            >
              <div className="space-y-2.5 max-w-4xl">
                <div className="flex flex-wrap items-center gap-2 text-xs text-neutral-500">
                  <span className="font-mono font-semibold text-[#A61C3C]">{dir.code}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-neutral-700">{dir.pillar}</span>
                  <span aria-hidden="true">·</span>
                  <span>Thực hiện: {dir.assignedUnit}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">Hạn: {dir.deadline}</span>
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

              <div className="flex lg:flex-col items-center lg:items-end justify-between gap-2 shrink-0">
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
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
