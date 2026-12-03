import React, { useEffect, useMemo, useState } from 'react';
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

export const WeeklyDateSelector: React.FC<WeeklyDateSelectorProps> = ({
  snapshots,
  activeSnapshot,
  onSelectSnapshot,
}) => {
  const [weekMonday, setWeekMonday] = useState<Date>(() => {
    const activeDate = activeSnapshot ? parseVnDate(activeSnapshot.reportDate) : null;
    return getMondayOfWeek(activeDate || new Date());
  });

  // Keep calendar focused on the currently active snapshot's week whenever it changes
  useEffect(() => {
    if (!activeSnapshot) return;
    const parsed = parseVnDate(activeSnapshot.reportDate);
    if (!parsed) return;
    const targetMonday = getMondayOfWeek(parsed);
    setWeekMonday((prev) =>
      prev.getTime() === targetMonday.getTime() ? prev : targetMonday
    );
  }, [activeSnapshot?.id, activeSnapshot?.reportDate]);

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

  const weekLabel = useMemo(() => {
    const friday = addDays(weekMonday, 4);
    return `${formatShortVnDate(weekMonday)} – ${formatVnDate(friday)}`;
  }, [weekMonday]);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 w-full">
      <div className="flex flex-wrap items-center gap-2.5">
        <span className="text-neutral-500 flex items-center gap-1.5 font-medium shrink-0">
          <Calendar className="w-3.5 h-3.5 text-[#A61C3C]" />
          <span>Ngày số liệu:</span>
        </span>

        {/* Week navigator + Mon-Fri strip */}
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setWeekMonday((prev) => addDays(prev, -7))}
            className="p-1.5 bg-[#F8F9FA] border border-neutral-300 hover:bg-neutral-100 rounded-md text-neutral-700 cursor-pointer transition-colors"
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
                  className={`px-2.5 py-1 rounded-md border text-[11px] font-mono tabular-nums transition-colors inline-flex items-center gap-1.5 ${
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
            className="p-1.5 bg-[#F8F9FA] border border-neutral-300 hover:bg-neutral-100 rounded-md text-neutral-700 cursor-pointer transition-colors"
            aria-label="Tuần sau"
            title="Tuần sau"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          <span className="text-[11px] font-mono text-neutral-500 px-1.5 whitespace-nowrap">
            Tuần {weekLabel}
          </span>
        </div>
      </div>

      {/* Quick jump across stored dates */}
      <div className="flex items-center gap-2">
        <select
          value={activeSnapshot?.id || ''}
          disabled={snapshots.length === 0}
          onChange={(e) => {
            const found = snapshots.find((s) => s.id === e.target.value);
            if (found) onSelectSnapshot(found);
          }}
          aria-label="Chọn nhanh ngày có dữ liệu"
          className="px-2.5 py-1 text-xs font-mono bg-[#F8F9FA] border border-neutral-300 rounded-md text-neutral-900 cursor-pointer disabled:opacity-60"
        >
          {snapshots.length === 0 ? (
            <option value="">Chưa có dữ liệu</option>
          ) : (
            snapshots.map((snap) => (
              <option key={snap.id} value={snap.id}>
                {snap.reportDate} — {snap.fileName}
              </option>
            ))
          )}
        </select>
      </div>
    </div>
  );
};
