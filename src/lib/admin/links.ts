import { api } from '#lib/api.ts';
import { schemas } from './schemas.ts';
import type { I18n } from '#lib/types.ts';

/** Where visitors see an item, including types that share one page. */
export function publicUrl(path: string, id: unknown): string {
	const own = schemas[path]?.publicPath;
	if (own) return `${own}/${id}`;
	if (path === 'news') return `/community?news=${id}`;
	if (path === 'events') return `/calendar#e${id}`;
	if (path === 'routes') return `/plan?route=${id}`;
	return '';
}

/** Warning text for a delete prompt when a place is still a stop on a route. */
export async function usedInRoutes(path: string, id: number): Promise<string> {
	if (path !== 'places') return '';
	const r = await api.get<{ items?: { name: I18n; place_ids: number[] }[] }>('/api/v1/admin/routes?page=1&limit=100').catch(() => null);
	const names = (r?.items ?? []).filter((x) => x.place_ids?.includes(id)).map((x) => x.name.th);
	return names.length ? `สถานที่นี้เป็นจุดแวะในเส้นทาง: ${names.join(', ')} ถ้าลบ จุดนี้จะหายจากเส้นทาง\n\n` : '';
}
