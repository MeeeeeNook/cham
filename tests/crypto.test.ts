import assert from 'node:assert/strict';
import test from 'node:test';
import { checkMac, cmac, decryptPicc, simulateTap, tagKeys } from '../src/lib/nfc';
import { crc16, vietqr } from '../src/lib/vietqr';

const hex = (s: string) => Buffer.from(s, 'hex');
test('AES-CMAC khớp vector RFC 4493', () => {
  const k = hex('2b7e151628aed2a6abf7158809cf4f3c');
  assert.equal(cmac(k, Buffer.alloc(0)).toString('hex'), 'bb1d6929e95937287fa37d129b756746');
  assert.equal(cmac(k, hex('6bc1bee22e409f96e93d7e117393172a')).toString('hex'), '070a16b46b4d4144f79bdd9dd04a287c');
  assert.equal(cmac(k, hex('6bc1bee22e409f96e93d7e117393172aae2d8a571e03ac9c9eb76fac45af8e5130c81c46a35ce411')).toString('hex'), 'dfa66747de9ae63030ca32611497c827');
});
test('SUN khớp ví dụ NXP AN12196', () => {
  const key = Buffer.alloc(16);
  const p = decryptPicc(key, 'EF963FF7828658A599F3041510671E88')!;
  assert.equal(p.uid.toString('hex').toUpperCase(), '04DE5F1EACC040');
  assert.equal(p.counter, 61);
  assert.ok(checkMac(key, p.uid, p.counter, '94EED9EE65337086'));
  assert.ok(!checkMac(key, p.uid, p.counter + 1, '94EED9EE65337086'));
});
test('tem thử xác thực được, sửa một ký tự thì hỏng', () => {
  const master = 'a'.repeat(32), uid = '04A1B2C3D4E5F6';
  const { e, m } = simulateTap(master, uid, 7);
  const k = tagKeys(master, uid);
  const p = decryptPicc(k.meta, e)!;
  assert.equal(p.counter, 7);
  assert.ok(checkMac(k.file, p.uid, p.counter, m));
  assert.ok(!checkMac(k.file, p.uid, p.counter, (m[0] === '0' ? '1' : '0') + m.slice(1)));
});
test('VietQR có CRC đúng chuẩn', () => {
  assert.equal(crc16('123456789'), '29B1');
  const s = vietqr('970436', '0123456789', 150000, 'CHAM AB12');
  assert.equal(crc16(s.slice(0, -4)), s.slice(-4));
  assert.match(s, /5406150000/);
});
