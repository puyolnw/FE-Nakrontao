import { i18n } from './i18n.svelte.ts';

// Visitor position, requested only on an explicit tap and never sent to the server.
export const geo = $state<{ lat: number | null; lon: number | null; error: string | null; busy: boolean }>({
	lat: null,
	lon: null,
	error: null,
	busy: false
});

/** Why the position is missing, in the visitor's language; empty when there is nothing to say. */
export function geoNote(): string {
	if (!geo.error) return '';
	return {
		th: 'ใช้ตำแหน่งปัจจุบันไม่ได้ อนุญาตการเข้าถึงตำแหน่งในเบราว์เซอร์แล้วกดใหม่ ระหว่างนี้ใช้เว็บได้ตามปกติ',
		zh: '无法获取您的位置。请在浏览器中允许定位后重试，其他功能不受影响。',
		en: 'Your location is not available. Allow location access in the browser and try again. Everything else still works.'
	}[i18n.lang];
}

export function locate() {
	if (!('geolocation' in navigator)) {
		geo.error = 'unsupported';
		return;
	}
	geo.busy = true;
	navigator.geolocation.getCurrentPosition(
		(p) => {
			geo.lat = p.coords.latitude;
			geo.lon = p.coords.longitude;
			geo.error = null;
			geo.busy = false;
		},
		(e) => {
			geo.error = e.message;
			geo.busy = false;
		},
		{ enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
	);
}
