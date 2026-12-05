export function toDateKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDateKeyFromISO(isoString) {
  if (!isoString) return '';
  return isoString.slice(0, 10);
}

export function getTimeFromISO(isoString) {
  if (!isoString || isoString.length < 16) return '09:00';
  return isoString.slice(11, 16);
}

export function formatReadableDateTime(isoString) {
  if (!isoString) return 'Unscheduled';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function getMonthGridDays(year, monthIndex) {
  const firstDay = new Date(year, monthIndex, 1);
  const startDayOfWeek = firstDay.getDay(); // 0 = Sunday
  const gridStart = new Date(year, monthIndex, 1 - startDayOfWeek);

  const days = [];
  for (let i = 0; i < 42; i += 1) {
    const d = new Date(gridStart);
    d.setDate(gridStart.getDate() + i);
    days.push({
      date: d,
      key: toDateKey(d),
      isCurrentMonth: d.getMonth() === monthIndex,
      isToday: toDateKey(d) === toDateKey(new Date())
    });
  }
  return days;
}

export function getWeekDays(anchorDate) {
  const start = new Date(anchorDate);
  start.setDate(start.getDate() - start.getDay());
  const days = [];
  for (let i = 0; i < 7; i += 1) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    days.push({
      date: d,
      key: toDateKey(d),
      isToday: toDateKey(d) === toDateKey(new Date())
    });
  }
  return days;
}

export function defaultScheduleForDate(dateKey, timeStr = '10:00') {
  return `${dateKey}T${timeStr}`;
}
