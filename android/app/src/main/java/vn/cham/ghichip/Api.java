package vn.cham.ghichip;

import android.webkit.CookieManager;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONException;
import org.json.JSONObject;
import vn.cham.ghichip.core.ChipException;
import vn.cham.ghichip.core.ChipWriter;
import vn.cham.ghichip.core.Crypto;
import vn.cham.ghichip.core.PlainWriter;

/** Nói chuyện với web CHẠM. Lỗi mạng đổi thành ChipException để không lẫn với lỗi rời chip. */
final class Api implements ChipWriter.Server, PlainWriter.Server {
    /** Phiên ghép đã hết hoặc bị ngắt trên web. */
    static final class Expired extends ChipException {
        Expired(String m) {
            super(m);
        }
    }

    /** Máy chủ hiểu yêu cầu nhưng không cho làm. Gửi lại cũng vậy. */
    static final class Refused extends ChipException {
        Refused(String m) {
            super(m);
        }
    }

    /** Cùng tên máy với phần web, để vé qua cổng dùng được cho cả hai. */
    static volatile String agent;

    private final String base, token;
    private String key = "workshop", target = "";

    Api(String base, String token) {
        this.base = base;
        this.token = token;
    }

    /** Chip sắp ghi thuộc về đâu: một món đồ (passport) hoặc một xưởng (workshop). */
    Api target(String key, String value) {
        Api a = new Api(base, token);
        a.key = key;
        a.target = value;
        return a;
    }

    /** Lớp chặn bot của máy chủ web hỏi lại máy này. Khác với lỗi của CHẠM, thử lại thường là qua. */
    private static final class Challenged extends ChipException {
        Challenged() {
            super("Máy chủ web đang kiểm tra kết nối của máy này. Vào mục Vào xưởng của tôi trong app một lần, hoặc đổi Wi-Fi sang 4G, rồi thử lại.");
        }
    }

    JSONObject call(String op, String... kv) throws ChipException {
        for (int i = 0; ; i++) {
            try {
                return once(op, kv);
            } catch (Challenged e) {
                if (i == 3) throw e;
                try {
                    Thread.sleep(700L << i);
                } catch (InterruptedException x) {
                    throw e;
                }
            }
        }
    }

    /** Dùng chung vé qua cổng mà phần web trong app đã có. Chỉ lấy đúng vé đó, không gửi kèm phiên đăng nhập. */
    private static void pass(HttpURLConnection c, String base) {
        try {
            String all = CookieManager.getInstance().getCookie(base);
            if (all == null) return;
            for (String x : all.split(";")) if (x.trim().startsWith("_vcrcs=")) c.setRequestProperty("Cookie", x.trim());
        } catch (RuntimeException e) {
            // máy không có WebView thì thôi
        }
    }

    /** Tải một tệp của web CHẠM. Gặp lớp chặn bot thì thử lại như các lệnh khác. */
    static HttpURLConnection get(String url, String base) throws IOException {
        for (int i = 0; ; i++) {
            HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
            c.setConnectTimeout(10000);
            c.setReadTimeout(30000);
            c.setInstanceFollowRedirects(false);
            c.setRequestProperty("Accept-Encoding", "identity");
            if (agent != null) c.setRequestProperty("User-Agent", agent);
            pass(c, base);
            int code = c.getResponseCode();
            if (code == 200) return c;
            c.disconnect();
            if (i == 3 || code != 403) throw new IOException("HTTP " + code);
            try {
                Thread.sleep(700L << i);
            } catch (InterruptedException x) {
                throw new IOException(x);
            }
        }
    }

    private JSONObject once(String op, String... kv) throws ChipException {
        HttpURLConnection c = null;
        try {
            JSONObject o = new JSONObject().put("op", op);
            for (int i = 0; i < kv.length; i += 2) o.put(kv[i], kv[i + 1]);
            c = (HttpURLConnection) new URL(base + "/api/chip").openConnection();
            c.setConnectTimeout(10000);
            c.setReadTimeout(20000);
            c.setInstanceFollowRedirects(false);
            c.setRequestMethod("POST");
            c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json; charset=utf-8");
            if (agent != null) c.setRequestProperty("User-Agent", agent);
            pass(c, base);
            if (token != null) c.setRequestProperty("Authorization", "Bearer " + token);
            c.getOutputStream().write(o.toString().getBytes(StandardCharsets.UTF_8));
            int code = c.getResponseCode();
            if (code == 403 && c.getHeaderField("x-vercel-mitigated") != null) throw new Challenged();
            InputStream in = code < 400 ? c.getInputStream() : c.getErrorStream();
            ByteArrayOutputStream b = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            if (in != null) for (int n; (n = in.read(buf)) > 0 && b.size() < 2000000; ) b.write(buf, 0, n);
            JSONObject r = new JSONObject(b.toString("UTF-8"));
            if (code == 200) return r;
            String m = r.optString("error", "Máy chủ báo lỗi " + code + ".");
            throw code == 401 ? new Expired(m) : code == 422 ? new Refused(m) : new ChipException(m);
        } catch (IOException e) {
            throw new ChipException("Không kết nối được với web CHẠM. Kiểm tra mạng rồi thử lại.");
        } catch (JSONException e) {
            throw new ChipException("Địa chỉ web này không phải CHẠM, hoặc web đang bảo trì.");
        } finally {
            if (c != null) c.disconnect();
        }
    }

    @Override
    public ChipWriter.Plan open(String uid) throws ChipException {
        JSONObject r = call("open", "uid", uid, key, target), k = r.optJSONObject("keys");
        ChipWriter.Plan p = new ChipWriter.Plan();
        try {
            p.url = r.getString("url");
            p.written = r.getBoolean("written");
            p.app = key(k, "app");
            p.meta = key(k, "meta");
            p.file = key(k, "file");
        } catch (JSONException | IllegalArgumentException | NullPointerException e) {
            throw new ChipException("Máy chủ trả lời thiếu thông tin. Tải bản app mới trên trang Chip NFC.");
        }
        return p;
    }

    private static byte[] key(JSONObject k, String n) throws JSONException {
        byte[] b = Crypto.hex(k.getString(n));
        if (b.length != 16) throw new IllegalArgumentException(n);
        return b;
    }

    @Override
    public void check(String uid, String e, String m) throws ChipException {
        call("check", "uid", uid, "e", e, "m", m);
    }

    @Override
    public PlainWriter.Plan plain(String uid) throws ChipException {
        JSONObject r = call("plain", "uid", uid, key, target);
        PlainWriter.Plan p = new PlainWriter.Plan();
        try {
            p.url = r.getString("url");
            p.pwd = Crypto.hex(r.getString("pwd"));
            p.pack = Crypto.hex(r.getString("pack"));
            if (p.pwd.length != 4 || p.pack.length != 2) throw new IllegalArgumentException();
        } catch (JSONException | IllegalArgumentException e) {
            throw new ChipException("Máy chủ trả lời thiếu thông tin. Tải bản app mới trên web CHẠM.");
        }
        return p;
    }

    @Override
    public void plainDone(String uid) throws ChipException {
        report("plain-done", uid, "Thẻ đã ghi xong");
    }

    @Override
    public void done(String uid) throws ChipException {
        report("done", uid, "Chip đã ghi và khóa xong");
    }

    private void report(String op, String uid, String what) throws ChipException {
        ChipException last = null;
        for (int i = 0; i < 3; i++) {
            try {
                call(op, "uid", uid, key, target);
                return;
            } catch (Expired | Refused e) {
                throw e;
            } catch (ChipException e) {
                last = e;
            }
        }
        throw new ChipException(what + ", nhưng chưa báo được về web. Có mạng lại thì áp thẻ này thêm một lần. (" + last.getMessage() + ")");
    }
}
