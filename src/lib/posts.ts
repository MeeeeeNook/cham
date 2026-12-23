import type { F } from './fmt';
export type PostKind = 'community' | 'guide' | 'tutorial' | 'travel' | 'tips' | 'story';
export const KINDS: Record<PostKind, [string, string]> = { story: ['Chuyện nghề', 'Craft stories'], guide: ['Cẩm nang', 'Guides'], tutorial: ['Tự tay làm', 'Tutorials'], travel: ['Đi làng nghề', 'Travel'], tips: ['Mẹo hay', 'Tips'], community: ['Cộng đồng', 'Community'] };
export const isKind = (k: string): k is PostKind => k in KINDS;
export const kindName = (f: F, k: string) => (isKind(k) ? f.t(...KINDS[k]) : '');
export const minutes = (body: string) => Math.max(1, Math.round(body.split(/\s+/).length / 220));
export const POST_STATUS: Record<'draft' | 'pending' | 'published' | 'rejected' | 'hidden', [string, string]> = { draft: ['Bản nháp', 'Draft'], pending: ['Chờ duyệt', 'In review'], published: ['Đã đăng', 'Published'], rejected: ['Cần sửa', 'Needs changes'], hidden: ['Đã ẩn', 'Hidden'] };
