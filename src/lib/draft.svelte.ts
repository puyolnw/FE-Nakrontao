// Preview of an unsaved item on the real public page. The editor opens the page in a frame named
// "snt-preview" and keeps the item on its own window; inside that frame, reads of the item (or of the
// list it belongs to) return the unsaved version. Nothing is sent to the server or shown to visitors.
import type { Lang } from './types.ts';

export interface Draft {
	path: string; // API path segment, e.g. "places"
	item: Record<string, unknown> & { id: number };
	lang: Lang;
}
type Host = Window & { sntDraft?: Draft };

/** Stands in for the id of an item that has never been saved. */
export const NEW_ID = 999999999;

function host(): Host | null {
	if (typeof window === 'undefined' || window.name !== 'snt-preview' || window.parent === window) return null;
	try {
		return window.parent.location.origin === location.origin ? (window.parent as Host) : null;
	} catch {
		return null; // framed by another site
	}
}
const parent = host();
export const previewing = parent !== null;
export const currentDraft = () => parent?.sntDraft ?? null;

const time = (r: Record<string, unknown>, k: string) => Date.parse(String(r[k] ?? '')) || 0;

/** The unsaved answer to a GET, or undefined when the server should answer. */
export function draftItem(url: string): unknown {
	const d = currentDraft();
	return d && url.split('?')[0] === `/api/v1/${d.path}/${d.item.id}` ? $state.snapshot(d.item) : undefined;
}

/** Puts the unsaved item into a list from the server. */
export function withDraft(url: string, data: unknown): unknown {
	const d = currentDraft();
	if (!d || url.split('?')[0] !== `/api/v1/${d.path}` || !Array.isArray(data)) return data;
	const item = $state.snapshot(d.item);
	const at = data.findIndex((x) => x.id === item.id);
	const out = at < 0 ? [...data, item] : data.map((x, i) => (i === at ? item : x));
	if (d.path === 'events') out.sort((a, b) => time(a, 'starts_at') - time(b, 'starts_at'));
	if (d.path === 'news') out.sort((a, b) => time(b, 'published_at') - time(a, 'published_at'));
	return out;
}
