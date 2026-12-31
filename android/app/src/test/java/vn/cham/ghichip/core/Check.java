package vn.cham.ghichip.core;

import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.reflect.Method;
import java.util.Arrays;

/** Bộ chạy thử nhỏ, khỏi phải tải thư viện ngoài. */
final class Check {
    @Retention(RetentionPolicy.RUNTIME)
    @interface Test {}

    static void assertTrue(boolean b) { if (!b) throw new AssertionError("phải đúng"); }
    static void assertTrue(String why, boolean b) { if (!b) throw new AssertionError(why); }
    static void assertFalse(boolean b) { assertTrue(!b); }
    static void assertEquals(Object a, Object b) { assertEquals("", a, b); }
    static void assertEquals(String why, Object a, Object b) { if (!a.equals(b)) throw new AssertionError(why + " cần " + a + ", ra " + b); }
    static void assertArrayEquals(byte[] a, byte[] b) { assertArrayEquals("", a, b); }
    static void assertArrayEquals(String why, byte[] a, byte[] b) { if (!Arrays.equals(a, b)) throw new AssertionError(why + " cần " + Crypto.hex(a) + ", ra " + Crypto.hex(b)); }
    static void fail() { throw new AssertionError("đáng lẽ phải báo lỗi"); }

    public static void main(String[] args) throws Exception {
        int bad = 0;
        for (Class<?> c : new Class<?>[] {ChipTest.class, PlainTest.class}) for (Method m : c.getDeclaredMethods()) {
            if (!m.isAnnotationPresent(Test.class)) continue;
            try {
                m.invoke(c.getDeclaredConstructor().newInstance());
                System.out.println("ok   " + m.getName());
            } catch (java.lang.reflect.InvocationTargetException e) {
                bad++;
                System.out.println("HỎNG " + m.getName());
                e.getCause().printStackTrace(System.out);
            }
        }
        if (bad > 0) System.exit(1);
    }
}
