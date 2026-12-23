import type { Snapshot } from '@/db/schema';
import { CRAFTS, type Craft } from './format';
import { CRAFT_EN } from './fmt';
import { cleanItem, publicLabel } from '../../public/ngoai-tuyen/store.mjs';

/** Explicit server projection: pass ONLY the publicly shown, static product labels.
 * Do not pass the whole snapshot, passport, proof objects or any user identity to the offline component.
 */
export function offlinePublicItem(product: Snapshot['product'], illustrative = false) {
  const key: Craft = Object.hasOwn(CRAFTS, product.craft) ? product.craft as Craft : 'khac';
  const pair = (vi: string, en?: string) => ({ vi:publicLabel(vi,180), en:publicLabel(en,180) });
  return cleanItem({
    title:pair(product.name,product.nameEn),
    ...(illustrative ? {illustrative:true} : {}),
    craft:{vi:CRAFTS[key],en:CRAFT_EN[key]},
    materials:pair(product.materials,product.materialsEn),
    technique:pair(product.technique,product.techniqueEn),
  });
}
