import { timingSafeEqual } from 'node:crypto';
import { and, eq } from 'drizzle-orm';
import { db, payments, subscriptions } from '@/db';
import { admins, notify } from '@/lib/notify';
import { settlePlan } from '@/lib/plans';
import { platform } from '@/lib/settings';
import { sha } from '@/lib/util';

/**
 * SePay gọi vào đây khi tài khoản của CHẠM có tiền vào. Kiểu chứng thực: API Key.
 * Nội dung chuyển khoản có mã CHAMxxxxxx và đủ tiền thì gói tự bật.
 */
export async function POST(req: Request) {
  const key = process.env.SEPAY_API_KEY;
  if (!key) return Response.json({ success: false, message: 'SEPAY_API_KEY chưa đặt' }, { status: 503 });
  const got = /^Apikey (.+)$/i.exec(req.headers.get('authorization') ?? '')?.[1] ?? '';
  if (!timingSafeEqual(Buffer.from(sha(got)), Buffer.from(sha(key)))) return Response.json({ success: false }, { status: 401 });
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const amount = Number(b?.transferAmount), id = String(b?.id ?? '');
  if (!b || !/^[\w-]{1,64}$/.test(id) || !Number.isSafeInteger(amount) || amount < 0) return Response.json({ success: false, message: 'Dữ liệu không hợp lệ' }, { status: 400 });
  if (b.transferType !== 'in') return Response.json({ success: true });
  const bank = await platform(), acc = String(b.accountNumber ?? '');
  const content = String(b.content ?? '').slice(0, 500);
  const ref = /CHAM[2-9A-HJ-NP-Z]{6}/.exec(`${b.code ?? ''} ${content}`.toUpperCase().replace(/[^0-9A-Z]/g, ''))?.[0];
  let say = '';
  await db.transaction(async (tx) => {
    const [sub] = ref && (!bank.bankAccount || acc === bank.bankAccount || String(b.subAccount ?? '') === bank.bankAccount) ? await tx.select().from(subscriptions).where(and(eq(subscriptions.ref, ref), eq(subscriptions.status, 'pending'))).for('update') : [];
    const result = !sub ? 'unmatched' as const : amount >= sub.amount ? 'matched' as const : 'short' as const;
    const [row] = await tx.insert(payments).values({ id, amount: Math.min(amount, 2_000_000_000), content, reference: String(b.referenceCode ?? '').slice(0, 100), bank: String(b.gateway ?? '').slice(0, 60), subscriptionId: sub?.id ?? null, result }).onConflictDoNothing().returning();
    if (!row) return; // SePay báo lại lần nữa
    if (result === 'matched') await settlePlan(tx, sub!.id, true);
    say = { matched: `SePay đã bật một gói, ${amount.toLocaleString('vi-VN')} đ`, short: `Có khoản chuyển thiếu tiền, ${amount.toLocaleString('vi-VN')} đ`, unmatched: `Có tiền vào chưa rõ của ai, ${amount.toLocaleString('vi-VN')} đ` }[result];
  });
  if (say) await notify(await admins(), { title: say, body: content, href: '/quan-tri/goi' });
  return Response.json({ success: true });
}
