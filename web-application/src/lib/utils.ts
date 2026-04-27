import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import 'dayjs/locale/uz-latn';

dayjs.extend(relativeTime);
dayjs.extend(utc);
dayjs.extend(timezone);
dayjs.locale('uz-latn');
dayjs.tz.setDefault('Asia/Tashkent');

export function formatDate(date: string | Date | null | undefined): string {
  if (!date) return '—';
  return dayjs.utc(date).tz('Asia/Tashkent').format('DD.MM.YYYY HH:mm');
}

export function relativeDate(date: string | Date | null | undefined): string {
  if (!date) return '—';
  return dayjs.utc(date).tz('Asia/Tashkent').fromNow();
}

export function truncate(str: string | null | undefined, len: number): string {
  if (!str) return '';
  return str.length > len ? str.slice(0, len) + '...' : str;
}

export function cn(...classes: (string | false | null | undefined)[]): string {
  return classes.filter(Boolean).join(' ');
}

export function riskColor(score: number): string {
  if (score >= 80) return '#FF3B5C';
  if (score >= 60) return '#FFB020';
  return '#00FF88';
}
