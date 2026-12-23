import { test } from 'node:test';
import assert from 'node:assert/strict';
import { guestEmail, guestMailOrigin, guestMailLink, guestTokenValid } from '../src/lib/guest-mail-policy';
test('guest mail defaults off and requires explicit flag, credentials and canonical HTTPS origin', () => {
  const env = { RESEND_API_KEY: 'test', EMAIL_FROM: 'test@example.invalid', SITE_URL: 'https://cham.example.invalid/' };
  assert.equal(guestMailOrigin(env), null);
  assert.equal(guestMailOrigin({ ...env, CHAM_GUEST_REPLY_MAIL: '1' }), 'https://cham.example.invalid');
  for (const url of ['http://cham.example.invalid','https://user:pwd@a.example.invalid','https://example.invalid/path','https://example.invalid/?redirect=x','https://example.invalid/#token','https://example.invalid:123']) {
    assert.equal(guestMailOrigin({ ...env, CHAM_GUEST_REPLY_MAIL:'1', SITE_URL:url }), null);
  }
});
test('accept only a single conventional mailbox, no header injection', () => {
  assert.equal(guestEmail('Person+test@EXAMPLE.invalid'), 'Person+test@example.invalid');
  for (const address of ['+84912345678','Name <a@x.test>','a@x.test,b@x.test','a@x.test\nBcc:x@x.test','a..b@x.test','a@-x.test','a@x','a@x.test ','a@x..test']) assert.equal(guestEmail(address), null);
});
test('tokens use fragment only and are constrained', () => {
  const token = 'z'.repeat(43);
  assert(guestTokenValid(token));
  assert(!guestTokenValid('z'.repeat(42)));
  assert(!guestTokenValid('a'.repeat(42) + '?'));
  const url = new URL(guestMailLink('https://example.invalid','confirm',token));
  assert.equal(url.search,'');
  assert.equal(url.pathname,'/tra-loi-khach');
  assert.equal(url.hash, '#confirm='+token);
});
