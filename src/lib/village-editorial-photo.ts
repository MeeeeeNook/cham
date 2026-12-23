import manifest from '../../docs/villages/editorial-photo-attribution.json';
type EditorialPhoto = { filename: string; caption: string[]; artist: string; filePage: string; license: string; licenseUrl: string; dimensions: number[]; title: string; changes: string };
const photos: Record<string, EditorialPhoto> = manifest;
export const villageEditorialPhoto = (slug: string): EditorialPhoto | undefined => Object.hasOwn(photos, slug) ? photos[slug] : undefined;
