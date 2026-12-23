import { createHash } from 'node:crypto';

/**
 * Local drafts are keyed to an authenticated account and editor, not a shared
 * browser or preview guest. Old unscoped draft keys are deliberately inactive.
 * The opaque namespace is for local storage separation, not a security token.
 */
export function draftKeyFor(user: { id: string; guest: boolean } | null, editor: string): string | undefined {
  if (!user || user.guest || !user.id || !editor) return undefined;
  const scope = createHash('sha256').update('cham-local-draft-v2\0' + user.id).digest('hex');
  return `v2:${scope}:${editor}`;
}
