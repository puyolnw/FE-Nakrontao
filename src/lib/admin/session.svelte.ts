import { api, ApiError } from '#lib/api.ts';
import type { User } from '#lib/types.ts';

/**
 * `failed` is the status of a check that got no clear answer (0 = no connection). Only a real 401 means
 * "signed out": a server hiccup must not throw anybody out. `expired` asks for the password again in place.
 */
export const session = $state<{ user: User | null; checked: boolean; failed: number | null; expired: boolean }>({ user: null, checked: false, failed: null, expired: false });

export async function refreshSession() {
	try {
		session.user = await api.get<User>('/api/v1/auth/me');
		session.failed = null;
	} catch (e) {
		const code = e instanceof ApiError ? e.status : 500;
		if (code === 401) {
			session.user = null;
			session.failed = null;
		} else {
			session.failed = code;
		}
	} finally {
		session.checked = true;
	}
}

export function loginMessage(e: ApiError | null): string {
	if (e?.status === 401) return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง (ผิดครบ 5 ครั้ง บัญชีจะล็อก 15 นาที ถ้ามั่นใจว่ากรอกถูก ให้ติดต่อผู้ดูแลระบบ)';
	if (e?.status === 429) return 'พยายามเข้าสู่ระบบบ่อยเกินไป รอสักครู่แล้วลองใหม่';
	if (e?.status === 0) return 'เชื่อมต่อระบบไม่ได้ ตรวจอินเทอร์เน็ตแล้วลองใหม่';
	return 'ระบบขัดข้อง ยังเข้าสู่ระบบไม่ได้ (ไม่ใช่เพราะรหัสผ่าน) ลองใหม่อีกครั้ง';
}
