import { CRAFTS, PROVINCES } from './format';

/** A catch-all craft is not evidence of relatedness or village provenance. */
export const sameKnownCraft = (a: string, b: string) => a === b && a !== 'khac' && Object.hasOwn(CRAFTS,a);

const provinceKey = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd')
  .toLowerCase().trim().replace(/^(?:tinh|thanh pho|tp\.?)\s+/, '').replace(/[^a-z0-9]/g, '');
const provinces = new Set(PROVINCES.map(provinceKey));

type VillageIdentity = { province: string; craft: string };
type WorkshopIdentity = { province: string; craft: string };
/** Association alone is not enough: unknown/conflicting records don't support a village claim. */
export function workshopMatchesVillage(village: VillageIdentity, shop: WorkshopIdentity): boolean {
  const province = provinceKey(village.province);
  return sameKnownCraft(village.craft, shop.craft) && provinces.has(province) && provinceKey(shop.province) === province;
}

type VillagePhoto = { coverId?: string | null; gallery?: string[] };
export function villageWorkshopPhoto(workshops: readonly VillagePhoto[]): string | undefined {
  return workshops.find(w => w.coverId)?.coverId ?? workshops.find(w => w.gallery?.length)?.gallery?.[0];
}
