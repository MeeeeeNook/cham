/** Explicit isolated DB and in-process mock fetch only. No actual mail or production access. */
import assert from 'node:assert/strict';
import { and, eq } from 'drizzle-orm';
async function main() {
const url = new URL(process.env.DATABASE_URL || '');
assert.equal(url.hostname, '127.0.0.1');
assert.equal(url.port, '5464');
assert.equal(url.pathname, '/cham_guest_mail_test');
assert(!process.env.CHAM_DATABASE_URL);
process.env.CHAM_GUEST_REPLY_MAIL = '1';
process.env.RESEND_API_KEY = 'mock-only';
process.env.EMAIL_FROM = 'sender@example.invalid';
process.env.SITE_URL = 'https://cham.example.invalid';
const sent: { to: string; subject: string; text: string }[] = [];
let fail = false;
globalThis.fetch = async (input, options) => {
  assert.equal(String(input), 'https://api.resend.com/emails');
  const body = JSON.parse(String(options?.body));
  assert(body.to.endsWith('@example.invalid'));
  sent.push(body);
  if (fail) throw new Error('private error sentinel');
  return new Response('{}', { status: 200 });
};
const { db, users, workshops, inquiries, guestReplyMail } = await import('../src/db');
const { prepareGuestMail, sendGuestVerification, confirmGuestMail, stopGuestMail, notifyGuestReply, readGuestReply, allowGuestVerification } = await import('../src/lib/guest-mail');
const { sha } = await import('../src/lib/util');
const [u] = await db.insert(users).values({ name: 'QA', email:'owner@example.invalid', passwordHash: 'mock' }).returning();
const [w] = await db.insert(workshops).values({ ownerId: u.id, slug:'qa-real', name:'Mock workshop', status:'approved', craft:'QA', address:'QA', province:'QA', phone:'', demo:false }).returning();
async function make(name: string) {
  const email = name+'@example.invalid';
  const [q] = await db.insert(inquiries).values({ workshopId:w.id, kind:'question', name:'Hidden guest', contact:email, message:'PRIVATE QUESTION' }).returning();
  const m = await db.transaction(tx => prepareGuestMail(tx,q.id,email,'en'));
  return { q,m };
}
const answer = (id:string) => db.update(inquiries).set({ reply:'PRIVATE REPLY', status:'answered' }).where(eq(inquiries.id,id));
function lastRead() { return /#read=([\w-]{43})/.exec(sent.at(-1)!.text)![1]; }
const first = await make('first');
assert(await sendGuestVerification(first.m));
assert.equal(sent.length,1);
assert(!sent[0].text.includes('PRIVATE'));
assert(!sent[0].text.includes('Hidden guest'));
const [stored] = await db.select().from(guestReplyMail).where(eq(guestReplyMail.inquiryId,first.q.id));
assert.equal(stored!.verifyHash,sha(first.m.verify));
assert(!JSON.stringify(stored).includes(first.m.verify));
await answer(first.q.id);
assert.equal(await notifyGuestReply(first.q.id),'none'); // no verification
assert.equal(sent.length,1);
assert(await confirmGuestMail(first.m.verify)); // answer already exists, send once
assert.equal(sent.length,2);
assert(!sent[1].text.includes('PRIVATE'));
assert(!await confirmGuestMail(first.m.verify));
assert.equal(await notifyGuestReply(first.q.id),'none'); // no repeat
const read = lastRead();
assert.equal(await readGuestReply(read),'PRIVATE REPLY');
assert.equal(await readGuestReply(first.m.verify),null);
assert(await stopGuestMail(first.m.stop));
assert.equal(await readGuestReply(read),null);
const second = await make('second');
assert(await confirmGuestMail(second.m.verify)); // no answer yet
assert.equal(sent.length,2);
await answer(second.q.id);
const results = await Promise.all([notifyGuestReply(second.q.id),notifyGuestReply(second.q.id)]);
assert.deepEqual(results.sort(),['none','sent']);
assert.equal(sent.length,3);
assert(await stopGuestMail(lastRead()));
const stopped = await make('stopped'); assert(await stopGuestMail(stopped.m.stop)); await answer(stopped.q.id);
assert(!await confirmGuestMail(stopped.m.verify));
assert.equal(await notifyGuestReply(stopped.q.id),'none');
const expired = await make('expired');
await db.update(guestReplyMail).set({expiresAt:new Date(0)}).where(eq(guestReplyMail.inquiryId,expired.q.id));
assert(!await confirmGuestMail(expired.m.verify));
const disabled = await make('disabled'); await answer(disabled.q.id);
process.env.CHAM_GUEST_REPLY_MAIL='0';
assert(!await confirmGuestMail(disabled.m.verify)); assert.equal(await notifyGuestReply(disabled.q.id),'none');
process.env.CHAM_GUEST_REPLY_MAIL='1';
const demo=await make('demo'); await answer(demo.q.id);
await db.update(workshops).set({demo:true}).where(eq(workshops.id,w.id));
assert(!await confirmGuestMail(demo.m.verify));
assert.equal(await notifyGuestReply(demo.q.id),'none');
await db.update(workshops).set({demo:false}).where(eq(workshops.id,w.id));
const failure=await make('failure'); assert(await confirmGuestMail(failure.m.verify)); await answer(failure.q.id);
fail=true; assert.equal(await notifyGuestReply(failure.q.id),'failed'); fail=false;
assert.equal(await notifyGuestReply(failure.q.id),'none'); // timeout ambiguity: no retry
assert.equal(sent.length,4);
assert(await allowGuestVerification('quota@example.invalid','mock-ip'));
assert(await allowGuestVerification('quota@example.invalid','mock-ip'));
assert(!await allowGuestVerification('quota@example.invalid','mock-ip')); // durable bound
console.log('PASS: confirmed opt-in, concurrency, no raw/private content, revocation, expiry, no repeated/failing sends, flag, demo exclusion, durable rate limit');
process.exit(0);

}
main().catch(e => { console.error(e); process.exit(1); });
