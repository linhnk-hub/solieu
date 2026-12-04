import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { DailySldhSnapshot } from '../utils/sldhParserAndAggregator';
import {
  formatVnDate,
  normalizeVnDate,
  parseVnDate,
} from '../utils/dateUtils';

interface WeeklyDateSelectorProps {
  snapshots: DailySldhSnapshot[];
  activeSnapshot: DailySldhSnapshot | null;
  onSelectSnapshot: (snap: DailySldhSnapshot) => void;
}

const MINI_CALENDAR_WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

export const WeeklyDateSelector: React.FC<WeeklyDateSelectorProps> = ({
  snapshots,
  activeSnapshot,
  onSelectSnapshot,
}) => {
  const [isCalendarOpen, setIsCalendarOpen] = useState<boolean>(false);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => {
    const activeDate = activeSnapshot ? parseVnDate(activeSnapshot.reportDate) : null;
    const base = activeDate || new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  const calendarPopoverRef = useRef<HTMLDivElement | null>(null);
  const todayFormatted = formatVnDate(new Date());

  // Keep calendar focused on the currently active snapshot whenever it changes
  useEffect(() => {
    if (!activeSnapshot) return;
    const parsed = parseVnDate(activeSnapshot.reportDate);
    if (!parsed) return;
    setCalendarMonth(new Date(parsed.getFullYear(), parsed.getMonth(), 1));
  }, [activeSnapshot?.id, activeSnapshot?.reportDate]);

  // Close calendar popover when clicking outside
  useEffect(() => {
    if (!isCalendarOpen) return;
    const handleOutsideClick = (ev: MouseEvent) => {
      if (
        calendarPopoverRef.current &&
        !calendarPopoverRef.current.contains(ev.target as Node)
      ) {
        setIsCalendarOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isCalendarOpen]);

  // Map normalized dd/MM/yyyy -> snapshots on that date
  const snapshotsByDate = useMemo(() => {
    const map = new Map<string, DailySldhSnapshot[]>();
    for (const snap of snapshots) {
      const key = normalizeVnDate(snap.reportDate);
      const list = map.get(key) || [];
      list.push(snap);
      map.set(key, list);
    }
    return map;
  }, [snapshots]);

  const calendarCells = useMemo(() => {
    const year = calendarMonth.getFullYear();
    const month = calendarMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const startOffset = firstDay.getDay() === 0 ? 6 : firstDay.getDay() - 1;
    const cells: (Date | null)[] = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push(null);
    }
    for (let day = 1; day <= daysInMonth; day++) {
      cells.push(new Date(year, month, day));
    }
    return cells;
  }, [calendarMonth]);

  return (
    <div className="flex flex-wrap items-center gap-3 w-full">
      <div className="flex items-center gap-1.5 shrink-0">
        <span className="text-neutral-500 font-medium">Ngày hiện tại:</span>
        <span className="font-mono font-semibold text-neutral-900 tabular-nums">
          {todayFormatted}
        </span>
      </div>

      {/* Calendar Button ("Ngày số liệu") */}
      <div className="relative" ref={calendarPopoverRef}>
        <button
          type="button"
          disabled={snapshots.length === 0}
          onClick={() => setIsCalendarOpen((prev) => !prev)}
          className={`h-7 px-2.5 border rounded-md inline-flex items-center gap-1.5 text-[11px] font-medium cursor-pointer disabled:opacity-40 transition-colors ${
            isCalendarOpen
              ? 'bg-[#A61C3C] text-white border-[#A61C3C]'
              : 'bg-[#F8F9FA] border-neutral-300 text-neutral-700 hover:bg-neutral-100'
          }`}
          title="Chọn nhanh ngày số liệu trên lịch"
        >
          <Calendar className="w-3.5 h-3.5" />
          <span>Ngày số liệu</span>
        </button>

        {isCalendarOpen && (
            <div className="absolute right-0 sm:left-0 sm:right-auto top-full mt-2 w-72 max-w-[calc(100vw-2rem)] bg-white border border-neutral-200 rounded-xl shadow-xl p-3.5 z-50 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() =>
                    setCalendarMonth(
                      (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1)
                    )
                  }
                  className="p-1 rounded hover:bg-neutral-100 text-neutral-700 cursor-pointer"
                  aria-label="Tháng trước"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-xs font-bold text-neutral-900">
                  Tháng {String(calendarMonth.getMonth() + 1).padStart(2, '0')}/
                  {calendarMonth.getFullYear()}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setCalendarMonth(
                      (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1)
                    )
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
                {calendarCells.map((cellDate, idx) => {
                  if (!cellDate) {
                    return <div key={`empty-${idx}`} className="h-7" />;
                  }
                  const key = formatVnDate(cellDate);
                  const daySnaps = snapshotsByDate.get(key) || [];
                  const snap = daySnaps[0];
                  const isSelected = Boolean(
                    activeSnapshot && normalizeVnDate(activeSnapshot.reportDate) === key
                  );
                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={!snap}
                      onClick={() => {
                        if (!snap) return;
                        onSelectSnapshot(snap);
                        setIsCalendarOpen(false);
                      }}
                      title={snap ? `${key} — ${snap.fileName}` : `${key} (Chưa có dữ liệu)`}
                      className={`h-7 rounded-md font-mono tabular-nums flex items-center justify-center transition-colors ${
                        isSelected
                          ? 'bg-[#A61C3C] text-white font-bold cursor-pointer'
                          : snap
                          ? 'bg-[#0E7C47]/10 text-[#0E7C47] font-semibold hover:bg-[#A61C3C] hover:text-white cursor-pointer'
                          : 'text-neutral-300 cursor-default'
                      }`}
                    >
                      {cellDate.getDate()}
                    </button>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-neutral-100 flex items-center justify-between text-[10px] text-neutral-500">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-sm bg-[#0E7C47]/30 inline-block" />
                  Ngày có số liệu
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-sm bg-[#A61C3C] inline-block" />
                  Đang chọn
                </span>
              </div>
            </div>
        )}
      </div>
    </div>
  );
};
