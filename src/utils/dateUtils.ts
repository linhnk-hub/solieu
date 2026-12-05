const VI_DAY_LABELS = [
  'Chủ nhật',
  'Thứ 2',
  'Thứ 3',
  'Thứ 4',
  'Thứ 5',
  'Thứ 6',
  'Thứ 7',
] as const;

const VI_SHORT_DAY_LABELS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'] as const;

export const parseVnDate = (dateStr: string): Date | null => {
  const match = dateStr.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const parsed = new Date(year, month - 1, day);
  if (
    parsed.getFullYear() !== year ||
    parsed.getMonth() !== month - 1 ||
    parsed.getDate() !== day
  ) {
    return null;
  }
  parsed.setHours(0, 0, 0, 0);
  return parsed;
};

export const formatVnDate = (date: Date): string => {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
};

export const formatShortVnDate = (date: Date): string => {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  return `${dd}/${mm}`;
};

export const normalizeVnDate = (dateStr: string): string => {
  const parsed = parseVnDate(dateStr);
  return parsed ? formatVnDate(parsed) : dateStr.trim();
};

export const getDayOfWeekInfo = (
  dateStr: string
): {
  isValid: boolean;
  isWeekend: boolean;
  dayIndex: number;
  dayLabel: string;
  shortLabel: string;
} => {
  const parsed = parseVnDate(dateStr);
  if (!parsed) {
    return {
      isValid: false,
      isWeekend: false,
      dayIndex: -1,
      dayLabel: 'Không xác định',
      shortLabel: '--',
    };
  }
  const dayIndex = parsed.getDay();
  return {
    isValid: true,
    isWeekend: dayIndex === 0 || dayIndex === 6,
    dayIndex,
    dayLabel: VI_DAY_LABELS[dayIndex],
    shortLabel: VI_SHORT_DAY_LABELS[dayIndex],
  };
};

export const getMondayOfWeek = (date: Date): Date => {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  d.setHours(0, 0, 0, 0);
  return d;
};

export const addDays = (date: Date, days: number): Date => {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() + days);
  d.setHours(0, 0, 0, 0);
  return d;
};

export const getWeekWorkingDays = (monday: Date): Date[] => {
  return [0, 1, 2, 3, 4].map((offset) => addDays(monday, offset));
};

export const getWeekAllDays = (monday: Date): Date[] => {
  return [0, 1, 2, 3, 4, 5, 6].map((offset) => addDays(monday, offset));
};

export const formatFxLine = (fxLine: string): string => {
  if (!fxLine) return '';
  const cleaned = fxLine.replace(/^\s*·\s*/, '').trim();
  return cleaned.replace(
    /\b(\d{4,}|\d{1,3}(?:[.,]\d{3})+)(?:\s*(?:đ|vnđ|vnd))?/gi,
    (fullMatch, numStr: string) => {
      const digitsOnly = numStr.replace(/[.,]/g, '');
      const num = Number(digitsOnly);
      if (!Number.isFinite(num)) return fullMatch;
      return `${num.toLocaleString('vi-VN')} đ`;
    }
  );
};
