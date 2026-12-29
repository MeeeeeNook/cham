package vn.cham.ghichip;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.RectF;
import android.text.InputFilter;
import android.text.InputType;
import android.view.inputmethod.EditorInfo;
import android.widget.EditText;

/** Ô nhập mã ghép: tám ô, chia hai cụm bốn cho giống mã trên web. */
final class CodeField extends EditText {
    private final Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF r = new RectF();
    private final Look k;

    CodeField(Context c, Look k) {
        super(c);
        this.k = k;
        setBackground(null);
        setPadding(0, 0, 0, 0);
        setCursorVisible(false);
        setTextColor(Color.TRANSPARENT);
        setSingleLine(true);
        setLongClickable(true);
        setContentDescription("Mã ghép 8 ký tự");
        setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_FLAG_CAP_CHARACTERS | InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS | InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD);
        setImeOptions(EditorInfo.IME_ACTION_DONE | EditorInfo.IME_FLAG_NO_EXTRACT_UI);
        // dán cả dấu gạch vẫn nhận, gõ chữ thường thì thành chữ hoa
        setFilters(new InputFilter[] {(s, a, b, d, x, y) -> s.subSequence(a, b).toString().replaceAll("[^A-Za-z0-9]", "").toUpperCase(java.util.Locale.ROOT), new InputFilter.LengthFilter(8)});
    }

    @Override
    protected void onTextChanged(CharSequence s, int a, int b, int c) {
        super.onTextChanged(s, a, b, c);
        invalidate();
    }

    @Override
    protected void onDraw(Canvas c) {
        float gap = k.dp(6), mid = k.dp(18), w = (getWidth() - gap * 6 - mid) / 8, h = getHeight();
        String s = getText().toString();
        for (int i = 0; i < 8; i++) {
            float x = i * (w + gap) + (i > 3 ? mid - gap : 0), in = k.dp(1);
            boolean here = isFocused() && i == Math.min(s.length(), 7);
            r.set(x + in, in, x + w - in, h - in);
            p.setStyle(Paint.Style.FILL);
            p.setColor(i < s.length() ? Color.WHITE : 0x1FFFFFFF);
            c.drawRoundRect(r, k.dp(9), k.dp(9), p);
            p.setStyle(Paint.Style.STROKE);
            p.setStrokeWidth(k.dp(here ? 2 : 1));
            p.setColor(here || i < s.length() ? Color.WHITE : 0x73FFFFFF);
            c.drawRoundRect(r, k.dp(9), k.dp(9), p);
            if (i < s.length()) {
                p.setStyle(Paint.Style.FILL);
                p.setColor(Look.INK);
                p.setTypeface(k.title);
                p.setTextAlign(Paint.Align.CENTER);
                p.setTextSize(k.dp(28));
                c.drawText(s, i, i + 1, x + w / 2, h / 2 + k.dp(10), p);
            }
        }
    }
}
