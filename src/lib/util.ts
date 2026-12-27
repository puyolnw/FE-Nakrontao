import type { EventItem, Lang } from './types';
import { tr } from './i18n.svelte';
import { plainExcerpt } from './rich.ts';
import { thaiDay } from './event-date.ts';

export { inlineSegs, parseRichBlocks, plainExcerpt, readingMinutes, safeUrl } from './rich.ts';
export type { RichBlock } from './rich.ts';

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
	const r = 6371;
	const rad = Math.PI / 180;
	const dLat = (lat2 - lat1) * rad;
	const dLon = (lon2 - lon1) * rad;
	const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
	return 2 * r * Math.asin(Math.sqrt(a));
}

/** Google Maps directions deep link (scope 3.7). Free — no API key or billing required. */
export function directionsUrl(lat: number, lon: number, mode: 'walking' | 'driving'): string {
	return `https://www.google.com/maps/dir/?api=1&destination=${lat.toFixed(6)},${lon.toFixed(6)}&travelmode=${mode}`;
}

/** Multi-stop Google Maps directions deep link (up to 9 waypoints). Free — no API key required. */
export function multiStopDirectionsUrl(pts: { lat: number; lon: number }[], mode: 'walking' | 'driving'): string {
	if (!pts.length) return '#';
	if (pts.length === 1) return directionsUrl(pts[0].lat, pts[0].lon, mode);
	const dest = pts[pts.length - 1];
	const mid = pts.slice(0, -1).slice(0, 9);
	const origin = mid[0];
	const waypoints = mid.slice(1).map((p) => `${p.lat.toFixed(6)},${p.lon.toFixed(6)}`).join('|');
	let url = `https://www.google.com/maps/dir/?api=1&origin=${origin.lat.toFixed(6)},${origin.lon.toFixed(6)}&destination=${dest.lat.toFixed(6)},${dest.lon.toFixed(6)}&travelmode=${mode}`;
	if (waypoints) url += `&waypoints=${encodeURIComponent(waypoints)}`;
	return url;
}

/** Lightweight privacy-safe telemetry for map clicks and route opens. */
export function trackEvent(kind: 'map_click' | 'route_open', target = '', lang = 'th') {
	try {
		const payload = JSON.stringify({ kind, target: target.slice(0, 180), lang });
		if (navigator.sendBeacon) {
			navigator.sendBeacon('/api/v1/event', new Blob([payload], { type: 'application/json' }));
			return;
		}
		fetch('/api/v1/event', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: payload, keepalive: true }).catch(() => {});
	} catch {
		// telemetry never blocks UX
	}
}

/**
 * Only YouTube is embeddable, and only via a parsed 11-character id. The embed URL is rebuilt
 * from the id, so an editor cannot smuggle an arbitrary iframe source.
 */
export function youtubeId(url: string): string | null {
	try {
		const u = new URL(url);
		let id: string | null = null;
		if (u.hostname === 'youtu.be') id = u.pathname.slice(1);
		else if (/(^|\.)youtube\.com$/.test(u.hostname)) id = u.searchParams.get('v') ?? u.pathname.split('/').pop() ?? null;
		return id && /^[A-Za-z0-9_-]{11}$/.test(id) ? id : null;
	} catch {
		return null;
	}
}

/** Applies a search box while typing. Use as an effect: the returned function cancels the wait. */
export function liveSearch(q: string, apply: (v: string) => void) {
	const wait = setTimeout(() => apply(q.trim()), 350);
	return () => clearTimeout(wait);
}

function icsDate(iso: string): string {
	return new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}
function icsText(s: string): string {
	return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Builds an .ics file so visitors get a reminder in their own calendar (stands in for push in v1). */
export function downloadIcs(e: EventItem, place = '', caution = '') {
	const lines = [
		'BEGIN:VCALENDAR',
		'VERSION:2.0',
		'PRODID:-//sinakhontao//events//TH',
		'BEGIN:VEVENT',
		`UID:event-${e.id}@sinakhontao`,
		`DTSTAMP:${icsDate(new Date().toISOString())}`,
		// An all-day end date is exclusive, hence one day after the last day.
		...(e.all_day
			? [`DTSTART;VALUE=DATE:${thaiDay(e.starts_at).replaceAll('-', '')}`, `DTEND;VALUE=DATE:${thaiDay(Date.parse(e.ends_at) + 864e5).replaceAll('-', '')}`]
			: [`DTSTART:${icsDate(e.starts_at)}`, `DTEND:${icsDate(e.ends_at)}`]),
		`SUMMARY:${icsText((caution ? `(${caution}) ` : '') + tr(e.title))}`,
		...(place ? [`LOCATION:${icsText(place)}`] : []),
		`DESCRIPTION:${icsText((caution ? caution + '\n' : '') + plainExcerpt(tr(e.description)))}`,
		'BEGIN:VALARM',
		'TRIGGER:-P1D',
		'ACTION:DISPLAY',
		`DESCRIPTION:${icsText(tr(e.title))}`,
		'END:VALARM',
		'END:VEVENT',
		'END:VCALENDAR'
	];
	const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
	const a = document.createElement('a');
	a.href = URL.createObjectURL(blob);
	a.download = `event-${e.id}.ics`;
	a.click();
	setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export async function share(url: string, title: string): Promise<'shared' | 'copied' | 'failed'> {
	try {
		if (navigator.share) {
			await navigator.share({ url, title });
			return 'shared';
		}
		await navigator.clipboard.writeText(url);
		return 'copied';
	} catch {
		return 'failed';
	}
}

/** Always format numerals with standard Western/Arabic digits (0-9). */
export function numeral(n: number, _lang?: Lang): string {
	return String(n);
}

const INTERNAL_SOURCE_RE =
	/ข้อเสนอโครงการ|เอกสารย่อย|FF\s*25\d\d|หมวด\s*\d+|รอผู้ตรวจสอบ|รอข้อมูล|รอการยืนยัน|พิกัดโดยประมาณ|\(A\d+\)|pending|TBD/i;

/** Free text typed once per record may carry three languages: "ไทย | 中文 | English". A missing part falls back to Thai. */
export function pickLang(s: string | null | undefined, lang: string): string {
	const parts = (s ?? '').split('|').map((x) => x.trim());
	return parts[lang === 'zh' ? 1 : lang === 'en' ? 2 : 0] || parts[0];
}

/** Filters out internal grant proposal or placeholder citations before showing a source publicly. */
export function publicSource(s: string | null | undefined): string | null {
	if (!s) return null;
	const trimmed = s.trim();
	if (!trimmed || /^[\s\-–—]*$/.test(trimmed) || INTERNAL_SOURCE_RE.test(trimmed)) return null;
	return trimmed;
}

export function paragraphs(text: string): string[] {
	return text
		.split(/\n+/)
		.map((p) => p.trim())
		.filter(Boolean);
}

/** The video edition for a language. `translated` is false when it falls back to the Thai one. */
export function langVideo(v: { video_url: string; video_url_zh?: string; video_url_en?: string }, lang: string) {
	const own = (lang === 'zh' ? v.video_url_zh : lang === 'en' ? v.video_url_en : '') ?? '';
	return { url: own || v.video_url || '', translated: !!own };
}
