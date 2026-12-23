type AccountFlags = {role:string; demo:boolean; guest:boolean; locked:boolean};
/** Synthetic/shared/locked identities are never real administrators. */
export function canHoldAdmin(u: Pick<AccountFlags,'demo'|'guest'|'locked'>|null|undefined) {
  return Boolean(u && !u.demo && !u.guest && !u.locked);
}
export function isRealAdmin(u: AccountFlags|null|undefined) {
  return Boolean(u?.role==='admin' && canHoldAdmin(u));
}

/** Only an active real administrator receives the staff display label.
 * Explicit editorial author names (including CHẠM (Demo)) are retained. */
export type PublicAuthor = AccountFlags & {name:string};
export function publicAuthorName(author:PublicAuthor|null|undefined) {
  return !author || isRealAdmin(author) ? 'CHẠM' : author.name;
}
