// Turns the API's developer-facing messages into Thai a content editor can act on.
import { schemas } from './schemas.ts';

const exact: Record<string, string> = {
	'server is busy': 'ระบบมีผู้ใช้งานมาก รอสักครู่แล้วลองใหม่',
	'database unavailable': 'ระบบฐานข้อมูลยังไม่พร้อม ลองใหม่อีกครั้ง',
	'item is in the trash': 'รายการนี้อยู่ในถังขยะ กู้คืนก่อนจึงแก้ไขได้',
	'item was changed by someone else': 'มีคนแก้ไขรายการนี้ไปก่อนแล้ว โหลดหน้าใหม่เพื่อดูข้อมูลล่าสุด',
	'invalid value': 'มีตัวอักษรที่ระบบเก็บไม่ได้ ลองพิมพ์ข้อความใหม่แทนการวาง',
	'lat and lon go together': 'กรอกพิกัดให้ครบทั้งละติจูดและลองจิจูด หรือเว้นว่างทั้งคู่',
	'price must not be negative': 'ราคาต้องไม่ติดลบ',
	'password is too easy to guess': 'รหัสผ่านเดาง่ายเกินไป ใช้ตัวอักษรผสมตัวเลข ไม่ใช้ตัวเลขล้วนหรือคำทั่วไป',
	'the image could not be read': 'ไฟล์รูปเสียหรือเปิดไม่ได้ ลองบันทึกรูปใหม่แล้วอัปโหลดอีกครั้ง',
	'image is too large (max 25 megapixels)': 'รูปละเอียดเกิน 25 ล้านพิกเซล ย่อขนาดรูปก่อนอัปโหลด',
	'CSV must be UTF-8': 'อ่านภาษาในไฟล์ไม่ออก ใน Excel ให้บันทึกเป็น “CSV UTF-8 (Comma delimited)”',
	'CSV file is too large (max 5 MB)': 'ไฟล์ CSV ใหญ่เกิน 5 MB',
	'another evaluation run is in progress': 'มีการทดสอบอื่นกำลังทำอยู่ รอให้เสร็จก่อน',
	'note too long': 'บันทึกยาวเกินไป',
	'login required': 'หมดเวลาเข้าสู่ระบบ กรุณาเข้าสู่ระบบใหม่',
	'insufficient role': 'บัญชีนี้ไม่มีสิทธิ์ทำรายการนี้ ให้ผู้ดูแลระบบดำเนินการ',
	'resource not found': 'ไม่พบรายการนี้ อาจถูกลบไปแล้ว',
	'too many requests': 'ทำรายการถี่เกินไป รอสักครู่แล้วลองใหม่',
	'internal server error': 'ระบบขัดข้อง ลองใหม่อีกครั้ง หากยังไม่ได้ให้แจ้งผู้ดูแลระบบ',
	'duplicate code': 'รหัสนี้ถูกใช้แล้ว กรุณาเปลี่ยนรหัส',
	'value violates a constraint': 'มีค่าที่ระบบไม่รับ ตรวจตัวเลขและตัวเลือกอีกครั้ง',
	'lat/lon out of range': 'พิกัดไม่ถูกต้อง ละติจูดต้องอยู่ระหว่าง -90 ถึง 90 และลองจิจูด -180 ถึง 180',
	'ends_at must be after starts_at': 'วันสิ้นสุดต้องไม่อยู่ก่อนวันเริ่ม',
	'event year out of range': 'ปีของงานไม่ถูกต้อง ช่องวันที่ใช้ปี ค.ศ. เช่น 2027 แทน 2570',
	'price_to must be at least price_from': 'ราคาสูงสุดต้องไม่ต่ำกว่าราคาเริ่มต้น',
	'only JPEG, PNG or WebP images are allowed': 'รองรับเฉพาะรูป JPG, PNG หรือ WebP',
	'file field is required (max 8 MB)': 'อ่านไฟล์ไม่ได้ หรือไฟล์ใหญ่เกิน 8 MB',
	'email already exists': 'มีบัญชีที่ใช้อีเมลนี้แล้ว',
	'invalid email': 'รูปแบบอีเมลไม่ถูกต้อง',
	'name is required': 'กรุณากรอกชื่อ',
	'name is too long': 'ชื่อยาวเกินไป ใส่ได้ไม่เกิน 100 ตัวอักษร',
	'password is required': 'กรุณากรอกรหัสผ่าน',
	'password must be 10-128 characters': 'รหัสผ่านต้องยาว 10–128 ตัวอักษร',
	'new password must differ': 'รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านเดิม',
	'current password is incorrect': 'รหัสผ่านปัจจุบันไม่ถูกต้อง',
	'you cannot demote or suspend yourself': 'ลดสิทธิ์หรือระงับบัญชีของตัวเองไม่ได้',
	'route needs 1-30 places': 'กรุณาเลือกจุดแวะอย่างน้อย 1 แห่ง และไม่เกิน 30 แห่ง',
	'empty CSV': 'ไฟล์ CSV ว่างเปล่า',
	'setting too large': 'ข้อความยาวเกินไป',
	'total text exceeds 25,000 characters': 'ข้อความรวมยาวเกิน 25,000 ตัวอักษร แปลอัตโนมัติไม่ได้',
	'k must be 1-20': 'ค่า K ต้องอยู่ระหว่าง 1–20',
	'scores must be 1-5': 'คะแนนต้องอยู่ระหว่าง 1–5'
};

function sellerProblem(m: string): string {
	const names: Record<string, string> = { name: 'ชื่อ', village: 'หมู่ที่', phone: 'เบอร์โทร', line: 'LINE ID', wechat: 'WeChat ID', hours: 'เวลาขาย', note: 'หมายเหตุ' };
	const long = m.match(/^\.(\w+).*too long \(max (\d+)/);
	if (long) return `${names[long[1]] ?? 'ข้อมูล'}ยาวเกินไป ใส่ได้ไม่เกิน ${long[2]} ตัวอักษร`;
	if (/name is required/.test(m)) return 'กรุณากรอกชื่อ';
	if (/go together/.test(m)) return 'กรอกพิกัดให้ครบทั้งละติจูดและลองจิจูด';
	return 'พิกัดไม่ถูกต้อง';
}

/** `path` is the API path, used to look up the form's own field labels. */
export function thaiError(message: string, path: string): string {
	if (/[\u0e00-\u0e7f]/.test(message)) return message;
	const schema = schemas[path.split('?')[0].split('/')[4] ?? ''];
	const label = (key: string) => schema?.fields.find((f) => f.key === key)?.label.split(' (')[0] ?? key;
	// Several problems can come back at once, one per line.
	return message
		.split('\n')
		.map((line) => {
			const m = line.trim();
			if (exact[m]) return exact[m];
			let x: RegExpMatchArray | null;
			if ((x = m.match(/^sellers\[(\d+)\](.*)$/))) return `ผู้ขายรายที่ ${Number(x[1]) + 1}: ${sellerProblem(x[2])}`;
			if ((x = m.match(/^(\w+)\.th is required$/)) || (x = m.match(/^(\w+) is required$/))) return `กรุณากรอก “${label(x[1])}”`;
			if ((x = m.match(/^(\w+) must be an http\(s\) URL$/))) return `“${label(x[1])}” ต้องเป็นลิงก์ที่ขึ้นต้นด้วย https://`;
			if ((x = m.match(/^(\w+) must be ([\d,]+)-([\d,]+)$/))) return `“${label(x[1])}” ต้องอยู่ระหว่าง ${x[2]}–${x[3]}`;
			if ((x = m.match(/^(\w+) must be 1-40 letters/))) return `“${label(x[1])}” ใช้ได้เฉพาะตัวอักษรอังกฤษ ตัวเลข - และ _ ไม่เกิน 40 ตัว`;
			if ((x = m.match(/^(\w+)(?:\.(th|zh|en))?: too long \(max (\d+) characters\)$/))) return `“${label(x[1])}”${x[2] ? ` ภาษา${{ th: 'ไทย', zh: 'จีน', en: 'อังกฤษ' }[x[2]]}` : ''} ยาวเกินไป ใส่ได้ไม่เกิน ${Number(x[3]).toLocaleString('en-US')} ตัวอักษร`;
			if ((x = m.match(/^missing column (\w+)/))) return `ไฟล์ CSV ไม่มีคอลัมน์ ${x[1]}`;
			if ((x = m.match(/^line (\d+): test_id (.+) repeats line (\d+)$/))) return `ไฟล์ CSV บรรทัดที่ ${x[1]} ใช้รหัส ${x[2]} ซ้ำกับบรรทัดที่ ${x[3]}`;
			if ((x = m.match(/^line (\d+): lang must/))) return `ไฟล์ CSV บรรทัดที่ ${x[1]}: ช่อง lang ต้องเป็น th, zh หรือ en`;
			if ((x = m.match(/^line (\d+): test_id, question/))) return `ไฟล์ CSV บรรทัดที่ ${x[1]}: ต้องกรอก test_id, question และ relevant_doc_ids`;
			if ((x = m.match(/^line (\d+): /))) return `ไฟล์ CSV บรรทัดที่ ${x[1]} ไม่ถูกต้อง`;
			if (/^invalid JSON: parsing time/.test(m)) return 'กรุณากรอกวันและเวลาให้ครบ';
			if (/^invalid JSON/.test(m)) return 'มีช่องที่กรอกผิดรูปแบบ ตรวจตัวเลขและวันที่อีกครั้ง';
			if ((x = m.match(/^(\w+) /)) && schema?.fields.some((f) => f.key === x![1])) return `ตรวจช่อง “${label(x[1])}” อีกครั้ง`;
			return `บันทึกไม่สำเร็จ (${m})`;
		})
		.join('\n');
}
