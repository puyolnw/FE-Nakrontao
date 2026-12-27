// Thin fetch wrapper. Every call sends X-Requested-With, which the server requires on
// state-changing admin/auth requests as a CSRF guard (see docs/security/threat-model.md).

import { faultLine } from './fault.ts';
import { draftItem, previewing, withDraft } from './draft.svelte.ts';

export class ApiError extends Error {
	constructor(
		public status: number,
		public code: string,
		message: string,
		/** The server's own wording, one problem per line, each starting with the field's key. */
		public raw = ''
	) {
		super(message);
	}
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
	const headers: Record<string, string> = { 'X-Requested-With': 'fetch' };
	let payload: BodyInit | undefined;
	if (body instanceof FormData) {
		payload = body;
	} else if (body !== undefined) {
		headers['Content-Type'] = 'application/json';
		payload = JSON.stringify(body);
	}
	const staff = /^\/api\/v1\/(admin|auth)\//.test(path);
	let res: Response;
	try {
		// Reads give up after 30 s so a page never spins forever; writes and uploads may take longer.
		const signal = method === 'GET' ? AbortSignal.timeout(30_000) : undefined;
		res = await fetch(path, { method, headers, body: payload, credentials: 'same-origin', signal });
	} catch {
		throw new ApiError(0, 'offline', staff ? 'เชื่อมต่อระบบไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่ ข้อมูลที่กรอกยังอยู่ในหน้านี้' : faultLine(0));
	}
	if (res.status === 204) return undefined as T;
	const data = await res.json().catch(() => ({}));
	if (!res.ok) {
		// A proxy in front of the server answers in HTML: fall back to a message for the status.
		let message: string = data.message ?? faultLine(res.status);
		if (staff) {
			message = (await import('./admin/errors.ts')).thaiError(message, path);
			if (res.status === 401 && !/\/auth\/(login|me)$/.test(path)) window.dispatchEvent(new Event('snt:signed-out'));
		} else if (res.status === 429 || res.status >= 500) message = faultLine(res.status);
		throw new ApiError(res.status, data.error ?? 'error', message, data.message ?? '');
	}
	return data as T;
}

export const api = {
	get: async <T>(path: string): Promise<T> => {
		if (!previewing) return request<T>('GET', path);
		return (draftItem(path) ?? withDraft(path, await request<T>('GET', path))) as T;
	},
	post: <T>(path: string, body?: unknown) => request<T>('POST', path, body),
	put: <T>(path: string, body?: unknown) => request<T>('PUT', path, body),
	del: <T>(path: string) => request<T>('DELETE', path)
};

export function qs(params: Record<string, string | number | undefined | null>): string {
	const u = new URLSearchParams();
	for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== '') u.set(k, String(v));
	const s = u.toString();
	return s ? `?${s}` : '';
}
