// Field definitions that drive the generic admin list/editor. Mirrors the Go structs in
// server/internal/content/entities.go; the server re-validates everything.

export type Field =
	| { key: string; label: string; type: 'text' | 'url' | 'image' | 'video'; required?: boolean; help?: string }
	| { key: string; label: string; type: 'combo'; required?: boolean; help?: string }
	| { key: string; label: string; type: 'i18n'; long?: boolean; rich?: boolean; required?: boolean }
	| { key: string; label: string; type: 'number'; min?: number; max?: number; step?: number; required?: boolean; help?: string }
	| { key: string; label: string; type: 'select'; options: { value: string; label: string }[]; required?: boolean }
	| { key: string; label: string; type: 'bool' }
	| { key: string; label: string; type: 'eventdate'; required?: boolean } // starts_at, drawn by EventDates with the keys marked 'state'
	| { key: string; label: string; type: 'state' } // set by the save buttons, never shown as a control
	| { key: string; label: string; type: 'tags' | 'images'; help?: string }
	| { key: string; label: string; type: 'datetime'; required?: boolean; nullable?: boolean }
	| { key: string; label: string; type: 'places'; required?: boolean }
	| { key: string; label: string; type: 'place' }
	| { key: string; label: string; type: 'sellers'; help?: string };

export interface Schema {
	path: string; // API path segment
	title: string;
	columns: { key: string; label: string; i18n?: boolean }[];
	fields: Field[];
	defaults: Record<string, unknown>;
	qr?: boolean; // offer a QR code linking to the public page (scope 7.4)
	publicPath?: string;
}

const kindOpts = [
	{ value: 'article', label: 'บทความทั่วไป' },
	{ value: 'history', label: 'ประวัติศาสตร์' },
	{ value: 'belief', label: 'ความเชื่อ' },
	{ value: 'ritual', label: 'พิธีกรรม' },
	{ value: 'practice', label: 'ข้อปฏิบัติ' },
	{ value: 'community', label: 'ชุมชน' }
];
const faqOpts = [
	{ value: 'history', label: 'ประวัติศาสตร์' },
	{ value: 'belief', label: 'ความเชื่อ' },
	{ value: 'ritual', label: 'พิธีกรรม' },
	{ value: 'event', label: 'กิจกรรม/เทศกาล' },
	{ value: 'travel', label: 'การเดินทาง' },
	{ value: 'community', label: 'ชุมชน' },
	{ value: 'other', label: 'อื่นๆ' }
];
const catOpts = [
	{ value: 'sacred', label: 'ศักดิ์สิทธิ์' },
	{ value: 'history', label: 'ประวัติศาสตร์' },
	{ value: 'culture', label: 'วัฒนธรรม' },
	{ value: 'community', label: 'ชุมชน' },
	{ value: 'food', label: 'อาหาร' },
	{ value: 'stay', label: 'ที่พัก' }
];

export const schemas: Record<string, Schema> = {
	knowledge: {
		path: 'knowledge',
		title: 'องค์ความรู้ (ประวัติ ตำนาน พิธีกรรม)',
		columns: [
			{ key: 'doc_code', label: 'รหัส' },
			{ key: 'title', label: 'หัวข้อ', i18n: true },
			{ key: 'kind', label: 'ประเภท' },
			{ key: 'status', label: 'สถานะ' }
		],
		fields: [
			{ key: 'doc_code', label: 'รหัสข้อมูล (ระบบสร้างให้อัตโนมัติ)', type: 'text', help: 'เว้นว่างได้ ระบบจะสร้างรหัสให้เองอัตโนมัติ (ใช้จัดการหลังบ้าน ไม่แสดงบนหน้าเว็บสาธารณะ)' },
			{ key: 'kind', label: 'ประเภทข้อมูล', type: 'select', options: kindOpts, required: true },
			{ key: 'category', label: 'หมวดของข้อมูล', type: 'combo', help: 'ใช้จัดกลุ่มภายในหลังบ้าน ไม่แสดงบนหน้าเว็บ (หน้าเว็บกรองตาม “ประเภทข้อมูล”)' },
			{ key: 'title', label: 'หัวข้อ', type: 'i18n', required: true },
			{ key: 'body', label: 'เนื้อหาบทความ', type: 'i18n', long: true, rich: true, required: true },
			{ key: 'source', label: 'แหล่งอ้างอิง', type: 'text', help: 'ใส่ได้ 3 ภาษา คั่นด้วยเครื่องหมาย | เช่น ไทย | 中文 | English ถ้าใส่ภาษาเดียวจะแสดงเหมือนกันทุกภาษา' },
			{ key: 'informant', label: 'ผู้ให้ข้อมูล', type: 'text', help: 'ใส่ได้ 3 ภาษา คั่นด้วยเครื่องหมาย | เช่น ไทย | 中文 | English ถ้าใส่ภาษาเดียวจะแสดงเหมือนกันทุกภาษา' },
			{ key: 'reviewer', label: 'ผู้ตรวจสอบ', type: 'text' },
			{
				key: 'status',
				label: 'สถานะการเผยแพร่',
				type: 'state'
			},
			{ key: 'cover_url', label: 'ภาพปกหลัก', type: 'image', help: 'แสดงเป็นภาพนำเรื่องด้านบนบทความ' },
			{ key: 'images', label: 'อัลบั้มภาพประกอบเพิ่มเติม (Gallery)', type: 'images', help: 'อัปโหลดได้หลายภาพ กดสลับซ้าย-ขวาเพื่อเรียงลำดับ และสามารถกดปุ่มแทรกรูปลงในเนื้อหาด้านบนได้' },
			{ key: 'video_url', label: 'วิดีโอภาษาไทย (YouTube หรืออัปโหลดไฟล์ .mp4/.webm)', type: 'video', help: 'วางลิงก์ YouTube หรือกดอัปโหลดไฟล์วิดีโอ MP4/WebM/MOV (สูงสุด 500 MB แนะนำไม่เกิน 50 MB เพื่อให้มือถือเปิดเร็ว)' },
			{ key: 'video_url_zh', label: 'วิดีโอภาษาจีน (ไม่บังคับ)', type: 'video', help: 'แสดงแทนวิดีโอไทยเมื่อผู้ชมเปิดเว็บเป็นภาษาจีน เว้นว่าง = ใช้วิดีโอไทย' },
			{ key: 'video_url_en', label: 'วิดีโอภาษาอังกฤษ (ไม่บังคับ)', type: 'video', help: 'แสดงแทนวิดีโอไทยเมื่อผู้ชมเปิดเว็บเป็นภาษาอังกฤษ เว้นว่าง = ใช้วิดีโอไทย' },
			{ key: 'sort', label: 'ลำดับการแสดง', type: 'number', min: 0, max: 9999, help: 'เลขน้อยแสดงก่อน บทความที่เลขน้อยที่สุดจะเป็น “เรื่องเด่น” ด้านบนของหน้าบทความ' },
			{ key: 'publish_at', label: 'ตั้งเวลาเผยแพร่ล่วงหน้า (เว้นว่าง = เผยแพร่ทันทีเมื่อสถานะเป็นเผยแพร่)', type: 'datetime', nullable: true }
		],
		defaults: { doc_code: '', kind: 'article', category: '', title: { th: '' }, body: { th: '' }, source: '', informant: '', reviewer: '', status: 'draft', cover_url: '', images: [], video_url: '', video_url_zh: '', video_url_en: '', sort: 100, publish_at: null },
		publicPath: '/articles'
	},
	places: {
		path: 'places',
		title: 'สถานที่',
		columns: [
			{ key: 'code', label: 'รหัส' },
			{ key: 'name', label: 'ชื่อ', i18n: true },
			{ key: 'category', label: 'หมวด' },
			{ key: 'published', label: 'เผยแพร่' }
		],
		fields: [
			{ key: 'code', label: 'รหัสสถานที่', type: 'text', required: true, help: 'อักษรอังกฤษหรือตัวเลข ห้ามซ้ำ เช่น PL-013' },
			{ key: 'category', label: 'หมวด', type: 'select', options: catOpts, required: true },
			{ key: 'name', label: 'ชื่อ', type: 'i18n', required: true },
			{ key: 'description', label: 'รายละเอียด', type: 'i18n', long: true, rich: true },
			{ key: 'lat', label: 'ละติจูด', type: 'number', min: -90, max: 90, step: 0.000001, required: true },
			{ key: 'lon', label: 'ลองจิจูด', type: 'number', min: -180, max: 180, step: 0.000001, required: true },
			{ key: 'open_hours', label: 'เวลาเปิด-ปิด', type: 'i18n' },
			{ key: 'visit_minutes', label: 'เวลาเยี่ยมชม (นาที)', type: 'number', min: 1, max: 600, required: true },
			{ key: 'fee', label: 'ค่าเข้าชม', type: 'i18n' },
			{ key: 'contact', label: 'ช่องทางติดต่อ', type: 'i18n' },
			{ key: 'tags', label: 'แท็กความสนใจ (ใช้กับระบบแนะนำ)', type: 'tags' },
			{ key: 'images', label: 'รูปภาพ', type: 'images' },
			{ key: 'source', label: 'แหล่งอ้างอิง', type: 'text', help: 'ใส่ได้ 3 ภาษา คั่นด้วยเครื่องหมาย | เช่น ไทย | 中文 | English ถ้าใส่ภาษาเดียวจะแสดงเหมือนกันทุกภาษา' },
			{ key: 'published', label: 'เผยแพร่บนหน้าเว็บ', type: 'state' },
			{ key: 'stage', label: 'สถานะเมื่อไม่แสดงบนเว็บ', type: 'state' },
			{ key: 'publish_at', label: 'ตั้งเวลาเผยแพร่ล่วงหน้า (เว้นว่าง = เผยแพร่ทันที)', type: 'datetime', nullable: true }
		],
		defaults: { code: '', category: 'sacred', name: { th: '' }, description: { th: '' }, lat: null, lon: null, open_hours: { th: '' }, visit_minutes: 30, fee: { th: '' }, contact: { th: '' }, tags: [], images: [], source: '', published: false, stage: 'draft', publish_at: null },
		qr: true,
		publicPath: '/places'
	},
	routes: {
		path: 'routes',
		title: 'เส้นทางแนะนำ',
		columns: [
			{ key: 'name', label: 'ชื่อ', i18n: true },
			{ key: 'minutes', label: 'นาที' },
			{ key: 'published', label: 'เผยแพร่' }
		],
		fields: [
			{ key: 'name', label: 'ชื่อเส้นทาง', type: 'i18n', required: true },
			{ key: 'description', label: 'คำอธิบาย', type: 'i18n', long: true },
			{ key: 'place_ids', label: 'ลำดับจุดแวะ', type: 'places', required: true },
			{ key: 'minutes', label: 'เวลาโดยประมาณ (นาที)', type: 'number', min: 1, max: 1440, required: true },
			{ key: 'published', label: 'เผยแพร่บนหน้าเว็บ', type: 'state' },
			{ key: 'stage', label: 'สถานะเมื่อไม่แสดงบนเว็บ', type: 'state' },
			{ key: 'publish_at', label: 'ตั้งเวลาเผยแพร่ล่วงหน้า (เว้นว่าง = เผยแพร่ทันที)', type: 'datetime', nullable: true }
		],
		defaults: { name: { th: '' }, description: { th: '' }, place_ids: [], minutes: 120, published: false, stage: 'draft', publish_at: null }
	},
	events: {
		path: 'events',
		title: 'ปฏิทินกิจกรรมและพิธีกรรม',
		columns: [
			{ key: 'title', label: 'กิจกรรม', i18n: true },
			{ key: 'starts_at', label: 'วันจัดงาน' },
			{ key: 'date_status', label: 'สถานะวัน' },
			{ key: 'published', label: 'เผยแพร่' }
		],
		fields: [
			{ key: 'title', label: 'ชื่อกิจกรรม', type: 'i18n', required: true },
			{ key: 'starts_at', label: 'วันจัดงาน', type: 'eventdate', required: true },
			{ key: 'ends_at', label: 'วันสิ้นสุด', type: 'state' },
			{ key: 'date_status', label: 'สถานะวัน', type: 'state' },
			{ key: 'all_day', label: 'ยังไม่ประกาศเวลา', type: 'state' },
			{ key: 'cancelled', label: 'ยกเลิกงาน', type: 'state' },
			{ key: 'lunar', label: 'วันทางจันทรคติ (ไม่บังคับ เช่น ขึ้น 15 ค่ำ เดือน 4)', type: 'i18n' },
			{ key: 'description', label: 'รายละเอียด', type: 'i18n', long: true, rich: true },
			{ key: 'preparation', label: 'การเตรียมตัว', type: 'i18n', long: true },
			{ key: 'place_id', label: 'สถานที่', type: 'place' },
			{ key: 'cover_url', label: 'ภาพปกกิจกรรม', type: 'image' },
			{ key: 'contact', label: 'ผู้ประสานงาน', type: 'i18n' },
			{ key: 'source', label: 'แหล่งอ้างอิง', type: 'text', help: 'ใส่ได้ 3 ภาษา คั่นด้วยเครื่องหมาย | เช่น ไทย | 中文 | English ถ้าใส่ภาษาเดียวจะแสดงเหมือนกันทุกภาษา' },
			{ key: 'published', label: 'เผยแพร่บนหน้าเว็บ', type: 'state' },
			{ key: 'stage', label: 'สถานะเมื่อไม่แสดงบนเว็บ', type: 'state' },
			{ key: 'publish_at', label: 'ตั้งเวลาเผยแพร่ล่วงหน้า (เว้นว่าง = เผยแพร่ทันที)', type: 'datetime', nullable: true }
		],
		defaults: { title: { th: '' }, description: { th: '' }, preparation: { th: '' }, starts_at: '', ends_at: '', date_status: 'confirmed', all_day: true, cancelled: false, lunar: {}, place_id: null, cover_url: '', contact: { th: '' }, source: '', published: false, stage: 'draft', publish_at: null }
	},
	shops: {
		path: 'shops',
		title: 'ร้านค้าและผลิตภัณฑ์ชุมชน',
		columns: [
			{ key: 'name', label: 'ชื่อ', i18n: true },
			{ key: 'kind', label: 'ประเภท' },
			{ key: 'published', label: 'เผยแพร่' }
		],
		fields: [
			{ key: 'name', label: 'ชื่อร้าน', type: 'i18n', required: true },
			{
				key: 'kind',
				label: 'ประเภท',
				type: 'select',
				options: [
					{ value: 'shop', label: 'ร้านค้า' },
					{ value: 'product', label: 'ผลิตภัณฑ์' },
					{ value: 'food', label: 'ร้านอาหาร' },
					{ value: 'stay', label: 'ที่พัก' }
				]
			},
			{ key: 'products', label: 'สินค้า/บริการ', type: 'i18n' },
			{ key: 'description', label: 'รายละเอียด', type: 'i18n', long: true, rich: true },
			{ key: 'lat', label: 'ละติจูด', type: 'number', min: -90, max: 90, step: 0.000001 },
			{ key: 'lon', label: 'ลองจิจูด', type: 'number', min: -180, max: 180, step: 0.000001 },
			{ key: 'contact', label: 'โทร/ช่องทางติดต่อ', type: 'i18n' },
			{ key: 'link', label: 'ลิงก์', type: 'url' },
			{ key: 'images', label: 'รูปภาพ', type: 'images' },
			{ key: 'price_from', label: 'ราคาเริ่มต้น (บาท)', type: 'number', min: 0, step: 1 },
			{ key: 'price_to', label: 'ราคาสูงสุด (บาท)', type: 'number', min: 0, step: 1 },
			{ key: 'price_unit', label: 'หน่วยราคา (เช่น ผืน ใบ กก. ชุด)', type: 'i18n' },
			{ key: 'ships', label: 'ส่งทางไปรษณีย์ได้', type: 'bool' },
			{ key: 'how_to_buy', label: 'วิธีซื้อ (มาซื้อที่บ้าน สั่งล่วงหน้า ขายหน้าศาลช่วงงาน ฯลฯ)', type: 'i18n', long: true },
			{ key: 'story', label: 'เรื่องเล่าจากผู้ผลิต', type: 'i18n', long: true, rich: true },
			{ key: 'sellers', label: 'ผู้ขาย / ครัวเรือน', type: 'sellers', help: 'ชื่อและหมู่บ้านใส่ได้ 3 ภาษาในช่องเดียว คั่นด้วย | เช่น ไทย | 中文 | English · ใส่เฉพาะผู้ที่ยินยอมให้เผยแพร่ชื่อ เบอร์ และพิกัดแล้ว ข้อมูลทั้งหมดแสดงบนเว็บ' },
			{ key: 'published', label: 'เผยแพร่บนหน้าเว็บ', type: 'state' },
			{ key: 'stage', label: 'สถานะเมื่อไม่แสดงบนเว็บ', type: 'state' },
			{ key: 'publish_at', label: 'ตั้งเวลาเผยแพร่ล่วงหน้า (เว้นว่าง = เผยแพร่ทันที)', type: 'datetime', nullable: true }
		],
		defaults: { name: { th: '' }, kind: 'shop', products: { th: '' }, description: { th: '' }, lat: null, lon: null, contact: { th: '' }, link: '', images: [], published: false, stage: 'draft', price_from: null, price_to: null, price_unit: null, how_to_buy: null, story: null, ships: false, sellers: [], publish_at: null },
		qr: true,
		publicPath: '/community'
	},
	news: {
		path: 'news',
		title: 'ข่าวสาร',
		columns: [
			{ key: 'title', label: 'หัวข้อ', i18n: true },
			{ key: 'published_at', label: 'เผยแพร่เมื่อ' }
		],
		fields: [
			{ key: 'title', label: 'หัวข้อ', type: 'i18n', required: true },
			{ key: 'body', label: 'เนื้อหาข่าว', type: 'i18n', long: true, rich: true },
			{ key: 'cover_url', label: 'ภาพปกข่าว', type: 'image' },
			{ key: 'images', label: 'อัลบั้มภาพประกอบข่าวเพิ่มเติม', type: 'images', help: 'อัปโหลดได้หลายภาพสำหรับแสดงเป็นแกลเลอรีใต้ข่าว' },
			{ key: 'video_url', label: 'วิดีโอภาษาไทย (YouTube หรืออัปโหลดไฟล์ .mp4/.webm)', type: 'video', help: 'วางลิงก์ YouTube หรือกดอัปโหลดไฟล์วิดีโอ MP4/WebM/MOV (สูงสุด 500 MB แนะนำไม่เกิน 50 MB เพื่อให้มือถือเปิดเร็ว)' },
			{ key: 'video_url_zh', label: 'วิดีโอภาษาจีน (ไม่บังคับ)', type: 'video', help: 'แสดงแทนวิดีโอไทยเมื่อผู้ชมเปิดเว็บเป็นภาษาจีน เว้นว่าง = ใช้วิดีโอไทย' },
			{ key: 'video_url_en', label: 'วิดีโอภาษาอังกฤษ (ไม่บังคับ)', type: 'video', help: 'แสดงแทนวิดีโอไทยเมื่อผู้ชมเปิดเว็บเป็นภาษาอังกฤษ เว้นว่าง = ใช้วิดีโอไทย' },
			{ key: 'published', label: 'เผยแพร่บนหน้าเว็บ', type: 'state' },
			{ key: 'stage', label: 'สถานะเมื่อไม่แสดงบนเว็บ', type: 'state' },
			{ key: 'published_at', label: 'วันเวลาเผยแพร่ (เว้นว่าง = เวลาที่กดเผยแพร่)', type: 'datetime', nullable: true }
		],
		defaults: { title: { th: '' }, body: { th: '' }, cover_url: '', images: [], video_url: '', video_url_zh: '', video_url_en: '', published: false, stage: 'draft', published_at: null }
	},
	faq: {
		path: 'faq',
		title: 'คำถามที่พบบ่อย (ฐานความรู้ AI)',
		columns: [
			{ key: 'question', label: 'คำถาม', i18n: true },
			{ key: 'category', label: 'หมวด' },
			{ key: 'published', label: 'เผยแพร่' }
		],
		fields: [
			{ key: 'category', label: 'หมวด', type: 'select', options: faqOpts },
			{ key: 'question', label: 'คำถาม', type: 'i18n', required: true },
			{ key: 'answer', label: 'คำตอบมาตรฐาน', type: 'i18n', long: true, required: true },
			{ key: 'doc_code', label: 'รหัสเอกสารอ้างอิง', type: 'text' },
			{ key: 'reviewer', label: 'ผู้ตรวจสอบ', type: 'text' },
			{ key: 'published', label: 'เผยแพร่บนหน้าเว็บ', type: 'state' },
			{ key: 'stage', label: 'สถานะเมื่อไม่แสดงบนเว็บ', type: 'state' },
			{ key: 'publish_at', label: 'ตั้งเวลาเผยแพร่ล่วงหน้า (เว้นว่าง = เผยแพร่ทันที)', type: 'datetime', nullable: true }
		],
		defaults: { category: 'other', question: { th: '' }, answer: { th: '' }, doc_code: '', reviewer: '', published: false, stage: 'draft', publish_at: null }
	}
};
