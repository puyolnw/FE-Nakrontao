/** Search, tab and page of each list, kept while the editor opens an item and comes back. */
export interface ListView {
	q: string;
	status: 'all' | 'published' | 'scheduled' | 'review' | 'draft' | 'hidden' | 'ended' | 'incomplete' | 'trash';
	when: '' | 'upcoming' | 'past';
	page: number;
	perPage: number;
}
const views = new Map<string, ListView>();
export const recallView = (path: string): ListView => views.get(path) ?? { q: '', status: 'all', when: '', page: 1, perPage: 20 };
export const keepView = (path: string, v: ListView) => views.set(path, v);
/** Opening a list from the menu starts afresh. */
export const forgetView = (path: string) => views.delete(path);
