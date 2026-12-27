// Opening hours are free text; these are the forms the back office asks for: "06:00–18:00" and "ตลอดวัน".
const ALWAYS = /ตลอดวัน|ตลอดเวลา|ทั้งวัน|24\s*(?:ชม|ชั่วโมง)/;
const RANGE = /(\d{1,2})[:.](\d{2})\s*(?:[-–—]|ถึง)\s*(\d{1,2})[:.](\d{2})/;

export type Fit = 'closed' | 'sometimes' | 'ask' | null;

/** Whether a stay from `from` to `to` (minutes of the day) falls inside the opening hours; null when it does. */
export function hoursFit(hours: string | undefined, from: number, to: number): Fit {
	const s = (hours ?? '').replace(/[\u2060\u200b]/g, '').trim();
	if (!s) return null;
	const m = RANGE.exec(s);
	if (m) {
		const [open, close] = [+m[1] * 60 + +m[2], +m[3] * 60 + +m[4]];
		return close <= open || (from >= open && to <= close) ? null : 'closed';
	}
	if (ALWAYS.test(s)) return null;
	return /รอ|สอบถาม/.test(s) ? 'ask' : 'sometimes';
}

/** Open at this moment in Thailand; null when the text does not say (for example "awaiting confirmation"). */
export function openNow(hours: string | undefined, now = new Date()): boolean | null {
	const s = (hours ?? '').replace(/[\u2060\u200b]/g, '');
	if (ALWAYS.test(s)) return true;
	const m = RANGE.exec(s);
	if (!m) return null;
	const at = (now.getUTCHours() * 60 + now.getUTCMinutes() + 7 * 60) % 1440;
	const [from, to] = [+m[1] * 60 + +m[2], +m[3] * 60 + +m[4]];
	return from <= to ? at >= from && at < to : at >= from || at < to;
}
