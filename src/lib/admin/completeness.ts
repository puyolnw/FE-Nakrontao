import type { I18n } from '#lib/types.ts';
import type { Schema } from './schemas.ts';

const filled = (v: unknown, l: 'th' | 'zh' | 'en') => Boolean(v && typeof v === 'object' && String((v as I18n)[l] ?? '').trim());

/** What an item still lacks, in words for the list: untranslated fields per language and an empty main text. */
export function lacking(schema: Schema, row: Record<string, unknown>): { zh: string[]; en: string[]; text: string } {
	const out = { zh: [] as string[], en: [] as string[], text: '' };
	const look = (label: string, v: unknown) => {
		if (!filled(v, 'th')) return;
		for (const l of ['zh', 'en'] as const) if (!filled(v, l) && !out[l].includes(label)) out[l].push(label);
	};
	for (const f of schema.fields) if (f.type === 'i18n') look(f.label.split(' (')[0], row[f.key]);
	if (Array.isArray(row.sellers))
		for (const s of row.sellers as Record<string, unknown>[]) {
			look('หมายเหตุผู้ขาย', s.note);
			look('เวลาขาย', s.hours);
		}
	const main = schema.fields.find((f) => f.type === 'i18n' && (f.key === 'body' || f.key === 'description' || f.key === 'answer'));
	if (main && !filled(row[main.key], 'th')) out.text = main.label;
	return out;
}
