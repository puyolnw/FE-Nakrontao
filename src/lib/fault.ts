import { i18n } from './i18n.svelte.ts';
import type { Lang } from './types';

/** What went wrong, in the visitor's language. Shared by the full error page and the inline notices. */
export type Fault = 'notfound' | 'forbidden' | 'busy' | 'offline' | 'maintenance' | 'server';

/** `code` is an HTTP status; 0 means the request never got an answer. */
export function faultOf(code: number): Fault {
	if (code === 0) return 'offline';
	if (code === 404 || code === 410 || code === 400) return 'notfound';
	if (code === 401 || code === 403) return 'forbidden';
	if (code === 429) return 'busy';
	if (code === 502 || code === 503 || code === 504) return 'maintenance';
	return 'server';
}

const copy: Record<Lang, Record<Fault, [title: string, text: string]>> = {
	th: {
		notfound: ['ไม่พบหน้านี้', 'หน้านี้อาจถูกย้ายหรือลบไปแล้ว หรือพิมพ์ที่อยู่ผิด'],
		forbidden: ['เข้าหน้านี้ไม่ได้', 'หน้านี้เปิดให้เฉพาะผู้ที่มีสิทธิ์'],
		busy: ['เรียกข้อมูลถี่เกินไป', 'รอประมาณครึ่งนาทีแล้วลองใหม่'],
		offline: ['เชื่อมต่อไม่ได้', 'ตรวจสัญญาณอินเทอร์เน็ตแล้วลองใหม่'],
		maintenance: ['ระบบปิดปรับปรุงชั่วคราว', 'อีกสักครู่ลองเข้าใหม่อีกครั้ง'],
		server: ['ระบบขัดข้อง', 'เกิดข้อผิดพลาดที่ฝั่งเรา ลองใหม่อีกครั้ง']
	},
	zh: {
		notfound: ['找不到页面', '页面可能已移动或删除，或网址有误'],
		forbidden: ['无法访问', '此页面仅限有权限的人员使用'],
		busy: ['请求过于频繁', '请等待约半分钟后重试'],
		offline: ['无法连接', '请检查网络后重试'],
		maintenance: ['系统维护中', '请稍后再试'],
		server: ['系统出错', '我们这边出了问题，请重试']
	},
	en: {
		notfound: ['Page not found', 'It may have been moved or removed, or the address is mistyped.'],
		forbidden: ['You can’t open this page', 'Only people with permission can see it.'],
		busy: ['Too many requests', 'Wait about half a minute, then try again.'],
		offline: ['Can’t connect', 'Check your internet connection and try again.'],
		maintenance: ['Down for maintenance', 'Please come back in a little while.'],
		server: ['Something went wrong', 'The problem is on our side. Please try again.']
	}
};

export const faultTitle = (code: number) => copy[i18n.lang][faultOf(code)][0];
export const faultText = (code: number) => copy[i18n.lang][faultOf(code)][1];
/** One line for a form or a list. */
export const faultLine = (code: number) => `${faultTitle(code)} ${faultText(code)}`;
