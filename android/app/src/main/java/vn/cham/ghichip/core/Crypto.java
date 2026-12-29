package vn.cham.ghichip.core;

import java.security.GeneralSecurityException;
import java.util.Arrays;
import java.util.zip.CRC32;
import javax.crypto.Cipher;
import javax.crypto.spec.IvParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/** AES, CMAC và mấy phép ghép byte mà NTAG 424 DNA dùng (NXP AN12196). */
public final class Crypto {
    private Crypto() {}

    public static byte[] cbc(boolean encrypt, byte[] key, byte[] iv, byte[] data) {
        try {
            Cipher c = Cipher.getInstance("AES/CBC/NoPadding");
            c.init(encrypt ? Cipher.ENCRYPT_MODE : Cipher.DECRYPT_MODE, new SecretKeySpec(key, "AES"), new IvParameterSpec(iv));
            return c.doFinal(data);
        } catch (GeneralSecurityException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Mã hóa đúng một khối 16 byte. */
    public static byte[] block(byte[] key, byte[] data) {
        return cbc(true, key, new byte[16], data);
    }

    private static byte[] dbl(byte[] b) {
        byte[] o = new byte[16];
        for (int i = 0; i < 16; i++) o[i] = (byte) ((b[i] << 1) | (i < 15 ? (b[i + 1] & 0xff) >> 7 : 0));
        if (b[0] < 0) o[15] ^= (byte) 0x87;
        return o;
    }

    public static byte[] cmac(byte[] key, byte[] msg) {
        byte[] k1 = dbl(block(key, new byte[16])), x = new byte[16], last = new byte[16];
        int n = Math.max(1, (msg.length + 15) / 16), tail = msg.length - (n - 1) * 16;
        for (int i = 0; i < n - 1; i++) x = block(key, xor(x, Arrays.copyOfRange(msg, i * 16, i * 16 + 16)));
        System.arraycopy(msg, (n - 1) * 16, last, 0, tail);
        if (tail < 16) last[tail] = (byte) 0x80;
        return block(key, xor(xor(x, last), tail == 16 ? k1 : dbl(k1)));
    }

    /** Bản CMAC rút gọn 8 byte: lấy các byte ở vị trí lẻ. */
    public static byte[] shortMac(byte[] key, byte[] msg) {
        byte[] full = cmac(key, msg), o = new byte[8];
        for (int i = 0; i < 8; i++) o[i] = full[i * 2 + 1];
        return o;
    }

    public static byte[] xor(byte[] a, byte[] b) {
        byte[] o = new byte[a.length];
        for (int i = 0; i < a.length; i++) o[i] = (byte) (a[i] ^ b[i]);
        return o;
    }

    public static byte[] cat(byte[]... parts) {
        int n = 0;
        for (byte[] p : parts) n += p.length;
        byte[] o = new byte[n];
        n = 0;
        for (byte[] p : parts) {
            System.arraycopy(p, 0, o, n, p.length);
            n += p.length;
        }
        return o;
    }

    /** Thêm 80 00 00… cho đủ khối, luôn thêm ít nhất một byte. */
    public static byte[] pad(byte[] d) {
        byte[] o = Arrays.copyOf(d, (d.length / 16 + 1) * 16);
        o[d.length] = (byte) 0x80;
        return o;
    }

    public static byte[] rotl(byte[] b) {
        byte[] o = new byte[b.length];
        for (int i = 0; i < b.length; i++) o[i] = b[(i + 1) % b.length];
        return o;
    }

    /** CRC32 kiểu DESFire: không đảo bit ở cuối, byte thấp đi trước. */
    public static byte[] crc(byte[] d) {
        CRC32 c = new CRC32();
        c.update(d);
        long v = ~c.getValue();
        return new byte[] {(byte) v, (byte) (v >> 8), (byte) (v >> 16), (byte) (v >> 24)};
    }

    public static byte[] le(int v, int n) {
        byte[] o = new byte[n];
        for (int i = 0; i < n; i++) o[i] = (byte) (v >> (8 * i));
        return o;
    }

    public static byte[] hex(String s) {
        if (s.length() % 2 != 0) throw new IllegalArgumentException("hex");
        byte[] o = new byte[s.length() / 2];
        for (int i = 0; i < o.length; i++) {
            int a = Character.digit(s.charAt(i * 2), 16), b = Character.digit(s.charAt(i * 2 + 1), 16);
            if (a < 0 || b < 0) throw new IllegalArgumentException("hex");
            o[i] = (byte) (a << 4 | b);
        }
        return o;
    }

    public static String hex(byte[] b) {
        StringBuilder s = new StringBuilder();
        for (byte x : b) s.append(Character.forDigit((x >> 4) & 15, 16)).append(Character.forDigit(x & 15, 16));
        return s.toString().toUpperCase(java.util.Locale.ROOT);
    }
}
