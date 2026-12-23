/** Pure rules shared by the collection UI, server actions and tests. */
export const MAX_COLLECTIONS = 40;
export const MAX_COLLECTION_ITEMS = 100;
export const MAX_COLLECTION_NAME = 80;
export const collectionName = (value: unknown) => {
  if (typeof value !== 'string') return null;
  const name = value.normalize('NFC').trim().replace(/\s+/g, ' ');
  return name && name.length <= MAX_COLLECTION_NAME && !/[\x00-\x1f\x7f]/.test(name) ? name : null;
};
export const isCollectionShareToken = (value: unknown): value is string => typeof value === 'string' && /^[A-Za-z0-9_-]{43}$/.test(value);
export const collectionPath = (id: string) => `/yeu-thich/bo-suu-tap/${id}`;
export const collectionSharePath = (token: string) => `/suu-tap/${token}`;
