export type Lang = 'th' | 'zh' | 'en';
export type I18n = Partial<Record<Lang, string>>;

export interface Knowledge {
	id: number;
	doc_code: string;
	category: string;
	kind: 'history' | 'belief' | 'ritual' | 'practice' | 'community';
	title: I18n;
	body: I18n;
	source: string;
	informant: string;
	reviewer: string;
	status: 'draft' | 'review' | 'published';
	cover_url: string;
	images: string[];
	video_url: string;
	video_url_zh?: string;
	video_url_en?: string;
	sort: number;
	updated_at: string;
}

export interface Place {
	id: number;
	code: string;
	category: 'sacred' | 'culture' | 'history' | 'community' | 'food' | 'stay';
	name: I18n;
	description: I18n;
	lat: number;
	lon: number;
	open_hours: I18n;
	visit_minutes: number;
	fee: I18n;
	contact: I18n;
	tags: string[];
	images: string[];
	source: string;
	published: boolean;
}

export interface Route {
	id: number;
	name: I18n;
	description: I18n;
	place_ids: number[];
	minutes: number;
	published: boolean;
}

/** Result of POST /api/v1/plan. */
export interface PlanResult {
	stops: PlanStop[];
	total_minutes: number;
	missing: string[]; // chosen interests that no published place serves
	no_time: string[]; // chosen interests whose places do not fit the time budget
}

export interface EventItem {
	id: number;
	title: I18n;
	description: I18n;
	preparation: I18n;
	starts_at: string;
	ends_at: string;
	date_status: 'confirmed' | 'estimated' | 'pending';
	all_day: boolean; // no clock time announced
	cancelled: boolean; // still shown on its old date, marked as cancelled
	lunar: I18n;
	place_id: number | null;
	cover_url: string;
	contact: I18n;
	source: string;
	published: boolean;
}

export interface Shop {
	id: number;
	name: I18n;
	kind: 'shop' | 'food' | 'stay' | 'product';
	products: I18n;
	description: I18n;
	lat: number | null;
	lon: number | null;
	contact: I18n;
	link: string;
	images: string[];
	published: boolean;
	price_from: number | null;
	price_to: number | null;
	price_unit: I18n | null;
	how_to_buy: I18n | null;
	story: I18n | null;
	ships: boolean;
	sellers: Seller[];
}

/** A household or shop selling a product. Everything here is public, entered with consent. */
export interface Seller {
	name: string;
	village: string;
	phone: string;
	line: string;
	wechat: string;
	hours: I18n | null;
	lat: number | null;
	lon: number | null;
	note: I18n | null;
}

export interface News {
	id: number;
	title: I18n;
	body: I18n;
	cover_url: string;
	images: string[];
	video_url: string;
	video_url_zh?: string;
	video_url_en?: string;
	is_banner: boolean;
	published_at: string | null;
}

export interface Citation {
	doc_code: string;
	lang: Lang;
	kind: string;
	title: string;
	source: string;
	/** Page on this site that holds the source. */
	url?: string;
}

export interface ChatAnswer {
	id: number;
	/** The language the visitor typed in; it may differ from the site's. */
	lang?: 'th' | 'zh' | 'en';
	answer: string;
	citations: Citation[];
	/** An article to read next, sent when no article was cited. */
	related?: Citation[];
	refused: boolean;
	/** Written from general knowledge, without any verified source document. */
	general?: boolean;
	latency_ms: number;
	/** Follow-up questions the visitor can tap to ask next. */
	suggestions?: string[];
	/** Question category (history, ritual, event, travel, community, other). */
	topic?: string;
}

export interface PlanStop {
	place: { id: number; category: string; name: I18n; lat: number; lon: number; visit_minutes: number; images?: string[]; open_hours?: I18n };
	travel_minutes: number;
	arrive_at_minute: number;
	reasons: string[];
}

export interface User {
	id: number;
	email: string;
	name: string;
	role: 'admin' | 'editor';
	active: boolean;
}

export interface SiteSettings {
	site?: { name?: I18n; tagline?: I18n; contact?: string; survey_url?: string; hero_url?: string; logo_url?: string };
	privacy?: I18n;
	consent?: I18n;
	feedback?: { url?: string }; // outside evaluation form, shown in the footer
}

export interface Pin {
	lat: number;
	lon: number;
	label: string;
	href?: string;
	kind?: 'sacred' | 'other' | 'me' | 'stop';
	n?: number;
	top?: boolean; // drawn above its neighbours
}
