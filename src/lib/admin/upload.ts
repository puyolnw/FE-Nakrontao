import { api, ApiError } from '#lib/api.ts';
import { faultLine } from '#lib/fault.ts';
import { thaiError } from './errors.ts';

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Uploads one picture. Throws an Error whose message can be shown to the editor. */
export async function uploadImage(file: File): Promise<string> {
	if (file.size > 8 * 1024 * 1024) throw new Error(`ไฟล์ ${(file.size / 1048576).toFixed(1)} MB ใหญ่เกินไป รูปต้องไม่เกิน 8 MB`);
	for (let attempt = 1; ; attempt++) {
		const fd = new FormData();
		fd.append('file', file);
		try {
			return (await api.post<{ url: string }>('/api/v1/admin/upload', fd)).url;
		} catch (e) {
			// A big batch can run into the upload limit: wait for it to refill instead of losing pictures.
			if (e instanceof ApiError && e.status === 429 && attempt < 5) await wait(attempt * 2000);
			else throw new Error(e instanceof ApiError ? e.message : 'อัปโหลดไม่สำเร็จ');
		}
	}
}

/** Uploads one video, reporting how much is sent: a big file takes minutes. */
export function uploadVideoFile(file: File, progress: (percent: number) => void): Promise<string> {
	return new Promise((resolve, reject) => {
		const x = new XMLHttpRequest();
		x.open('POST', '/api/v1/admin/upload-video');
		x.setRequestHeader('X-Requested-With', 'fetch');
		x.upload.onprogress = (e) => e.lengthComputable && progress(Math.floor((e.loaded / e.total) * 100));
		x.onerror = () => reject(new Error('การอัปโหลดหยุดกลางทาง ตรวจอินเทอร์เน็ตแล้วลองใหม่'));
		x.onload = async () => {
			let data: { url?: string; message?: string } = {};
			try {
				data = JSON.parse(x.responseText);
			} catch {
				// A proxy answers in HTML: the status below still tells what happened.
			}
			if (x.status < 300 && data.url) return resolve(data.url);
			if (x.status === 401) window.dispatchEvent(new Event('snt:signed-out'));
			reject(new Error(thaiError(data.message ?? faultLine(x.status), '/api/v1/admin/upload-video')));
		};
		const fd = new FormData();
		fd.append('file', file);
		x.send(fd);
	});
}

/** Uploads several pictures one after another. A file that fails never hides or stops the others. */
export async function uploadImages(files: File[], progress: (done: number, total: number) => void): Promise<{ urls: string[]; failed: string[] }> {
	const urls: string[] = [];
	const failed: string[] = [];
	for (const [i, f] of files.entries()) {
		progress(i + 1, files.length);
		try {
			urls.push(await uploadImage(f));
		} catch (e) {
			failed.push(`${f.name}: ${(e as Error).message}`);
		}
	}
	return { urls, failed };
}
