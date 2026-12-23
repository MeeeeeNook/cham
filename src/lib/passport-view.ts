import 'server-only';
import { eq } from 'drizzle-orm';
import { cache } from 'react';
import { db, passports } from '@/db';
import { cleanCode } from './passport';
export const findPassport = cache(async (raw: string) => {
  const code = cleanCode(decodeURIComponent(raw)).slice(0, 20);
  return (await db.query.passports.findFirst({
    where: eq(passports.code, code),
    with: { workshop: { with: { village: true } }, product: { columns: { id: true, status: true, forSale: true, stock: true, price: true } }, events: { orderBy: (e, { asc }) => asc(e.id) }, tag: { columns: { id: true, virtual: true, disabled: true } } },
  })) ?? null;
});
