import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { DailySldhSnapshot } from '../utils/sldhParserAndAggregator';
import {
  addDays,
  formatShortVnDate,
  formatVnDate,
  getDayOfWeekInfo,
  getMondayOfWeek,
  getWeekWorkingDays,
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
  const [weekMonday, setWeekMonday] = useState<Date>(() => {
    const activeDate = activeSnapshot ? parseVnDate(activeSnapshot.reportDate) : null;
    return getMondayOfWeek(activeDate || new Date());
  });
  const [isCalendarOpen, setIsCalendarOpen] = useState<boolean>(false);
  const [calendarMonth, setCalendarMonth] = useState<Date>(() => {
    const activeDate = activeSnapshot ? parseVnDate(activeSnapshot.reportDate) : null;
    const base = activeDate || new Date();
    return new Date(base.getFullYear(), base.getMonth(), 1);
  });

  const calendarPopoverRef = useRef<HTMLDivElement | null>(null);

  // Keep calendar and week strip focused on the currently active snapshot whenever it changes
  useEffect(() => {
    if (!activeSnapshot) return;
    const parsed = parseVnDate(activeSnapshot.reportDate);
    if (!parsed) return;
    const targetMonday = getMondayOfWeek(parsed);
    setWeekMonday((prev) =>
      prev.getTime() === targetMonday.getTime() ? prev : targetMonday
    );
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

  const workingDays = useMemo(() => getWeekWorkingDays(weekMonday), [weekMonday]);

  // Include Saturday / Sunday chip ONLY if user confirmed & stored data on that weekend day in this week
  const weekDaysToRender = useMemo(() => {
    const days = [...workingDays];
    const sat = addDays(weekMonday, 5);
    const sun = addDays(weekMonday, 6);
    if (snapshotsByDate.has(formatVnDate(sat))) {
      days.push(sat);
    }
    if (snapshotsByDate.has(formatVnDate(sun))) {
      days.push(sun);
    }
    return days;
  }, [workingDays, weekMonday, snapshotsByDate]);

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
    <div className="flex flex-wrap items-center gap-2.5 w-full">
      <span className="text-neutral-500 flex items-center gap-1.5 font-medium shrink-0">
        <Calendar className="w-3.5 h-3.5 text-[#A61C3C]" />
        <span>Ngày số liệu:</span>
      </span>

      {/* Week navigator + Mon-Fri strip + Calendar button */}
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setWeekMonday((prev) => addDays(prev, -7))}
          className="h-7 w-7 bg-[#F8F9FA] border border-neutral-300 hover:bg-neutral-100 rounded-md text-neutral-700 inline-flex items-center justify-center cursor-pointer transition-colors"
          aria-label="Tuần trước"
          title="Tuần trước"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
        </button>

        <div className="flex flex-wrap items-center gap-1">
          {weekDaysToRender.map((dayDate) => {
            const dateKey = formatVnDate(dayDate);
            const daySnaps = snapshotsByDate.get(dateKey) || [];
            const hasData = daySnaps.length > 0;
            const isSelected = Boolean(
              activeSnapshot && normalizeVnDate(activeSnapshot.reportDate) === dateKey
            );
            const info = getDayOfWeekInfo(dateKey);
            const targetSnap = daySnaps[0];

            return (
              <button
                key={dateKey}
                type="button"
                disabled={!hasData}
                onClick={() => {
                  if (targetSnap) {
                    onSelectSnapshot(targetSnap);
                  }
                }}
                title={
                  hasData
                    ? `${info.dayLabel} ${dateKey} — ${targetSnap.fileName}`
                    : `${info.dayLabel} ${dateKey} (Chưa có dữ liệu)`
                }
                className={`h-7 px-2.5 rounded-md border text-[11px] font-mono tabular-nums transition-colors inline-flex items-center gap-1.5 ${
                  isSelected
                    ? 'bg-[#A61C3C] text-white border-[#A61C3C] font-semibold cursor-pointer'
                    : hasData
                    ? 'bg-white text-neutral-900 border-neutral-300 hover:border-[#A61C3C] hover:text-[#A61C3C] cursor-pointer'
                    : 'bg-neutral-50 text-neutral-400 border-neutral-200 cursor-default'
                }`}
              >
                <span className="font-sans font-semibold">{info.shortLabel}</span>
                <span>{formatShortVnDate(dayDate)}</span>
                {hasData && !isSelected && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0E7C47] shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setWeekMonday((prev) => addDays(prev, 7))}
          className="h-7 w-7 bg-[#F8F9FA] border border-neutral-300 hover:bg-neutral-100 rounded-md text-neutral-700 inline-flex items-center justify-center cursor-pointer transition-colors"
          aria-label="Tuần sau"
          title="Tuần sau"
        >
          <ChevronRight className="w-3.5 h-3.5" />
        </button>

        {/* Quick Calendar Button */}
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
            <span>Lịch</span>
          </button>

          {isCalendarOpen && (
            <div className="absolute left-0 top-full mt-2 w-72 bg-white border border-neutral-200 rounded-xl shadow-xl p-3.5 z-50 space-y-3">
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
    </div>
  );
};
