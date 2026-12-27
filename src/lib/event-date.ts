import type { Lang } from './types';

// Ceremonies happen in Thailand, so their dates are always read in Thai time wherever the visitor is.
const TZ = 'Asia/Bangkok';
const locales: Record<Lang, string> = { th: 'th-TH', zh: 'zh-CN', en: 'en-GB' };
const HOUR = 36e5;

export type DateStatus = 'confirmed' | 'estimated' | 'pending';
export interface EventDates {
	starts_at: string;
	ends_at: string;
	date_status?: DateStatus;
	all_day?: boolean;
}

/** YYYY-MM-DD in Thai time. */
export const thaiDay = (at: string | number | Date): string => new Date(new Date(at).getTime() + 7 * HOUR).toISOString().slice(0, 10);
/** HH:MM in Thai time. */
export const thaiClock = (at: string): string => new Date(new Date(at).getTime() + 7 * HOUR).toISOString().slice(11, 16);
export const fromThai = (day: string, clock: string): string => new Date(`${day}T${clock}:00+07:00`).toISOString();

const fmt = (lang: Lang, o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat(locales[lang], { timeZone: TZ, ...o });

/** "22–24 มีนาคม 2570"; only the months when the day has not been announced. */
export function eventDays(e: EventDates, lang: Lang): string {
	const a = new Date(e.starts_at);
	const b = new Date(e.ends_at);
	if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime()) || b < a) return '';
	if (e.date_status === 'pending') return fmt(lang, { month: 'long', year: 'numeric' }).formatRange(a, b);
	if (thaiDay(a) === thaiDay(b)) return fmt(lang, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(a);
	if (lang === 'zh') {
		// formatRange falls back to 2027/3/22 – 2027/3/24 in Chinese.
		const [y1, m1, d1] = thaiDay(a).split('-').map(Number);
		const [y2, m2, d2] = thaiDay(b).split('-').map(Number);
		return `${y1}年${m1}月${d1}日至${y1 === y2 ? '' : `${y2}年`}${y1 === y2 && m1 === m2 ? '' : `${m2}月`}${d2}日`;
	}
	return fmt(lang, { day: 'numeric', month: 'long', year: 'numeric' }).formatRange(a, b);
}

/** "08:30–12:00", or '' when no time has been announced. */
export function eventClock(e: EventDates): string {
	if (Number.isNaN(Date.parse(e.starts_at)) || Number.isNaN(Date.parse(e.ends_at))) return '';
	return e.all_day || e.date_status === 'pending' ? '' : `${thaiClock(e.starts_at)}–${thaiClock(e.ends_at)}`;
}

/** Whole days until the event in Thai time; 0 or less once it has begun. */
export const daysUntil = (e: EventDates, now: number): number => Math.round((Date.parse(thaiDay(e.starts_at)) - Date.parse(thaiDay(now))) / 864e5);
