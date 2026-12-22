export function formatTime12h(hhmm: string): string {
  if (!hhmm) return '';
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr || 0);
  const period = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return m === 0 ? `${h12}:00 ${period}` : `${h12}:${String(m).padStart(2, '0')} ${period}`;
}

export function formatShortRange(start: string, end: string): string {
  const fmt = (val: string) => {
    const [hStr, mStr] = val.split(':');
    const h = Number(hStr);
    const m = Number(mStr || 0);
    const h12 = h > 12 ? h - 12 : h === 0 ? 12 : h;
    return m === 0 ? String(h12) : `${h12}:${String(m).padStart(2, '0')}`;
  };
  return `${fmt(start)}–${fmt(end)}`;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatTodayLabel(): string {
  return new Date().toLocaleDateString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

export function formatRoomType(type: 'classroom' | 'computer_lab' | 'other_lab'): string {
  switch (type) {
    case 'computer_lab':
      return 'Computer Lab';
    case 'other_lab':
      return 'Other Lab';
    default:
      return 'Classroom';
  }
}
