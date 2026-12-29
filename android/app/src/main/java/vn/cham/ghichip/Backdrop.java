package vn.cham.ghichip;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.view.View;
import android.view.animation.DecelerateInterpolator;

/** Nền: bìa hộ chiếu màu chàm có họa tiết dệt, loang thành trang giấy trắng khi chip ghi xong. */
final class Backdrop extends View {
    private final Paint weave = new Paint(Paint.ANTI_ALIAS_FLAG), paper = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path tile = new Path();
    private final float d;
    private float open = 1, cx = -1, cy;
    private ValueAnimator run;

    Backdrop(Context c, Look k) {
        super(c);
        d = k.dp(1) * 1.7f;
        weave.setColor(0x0FFFFFFF);
        weave.setStyle(Paint.Style.STROKE);
        weave.setStrokeWidth(d);
        paper.setColor(Color.WHITE);
        float[][] q = {{28, 4, 52, 28, 28, 52, 4, 28}, {28, 15, 41, 28, 28, 41, 15, 28}, {28, 24, 32, 28, 28, 32, 24, 28}};
        for (float[] p : q) {
            tile.moveTo(p[0] * d, p[1] * d);
            for (int i = 2; i < 8; i += 2) tile.lineTo(p[i] * d, p[i + 1] * d);
            tile.close();
        }
        float[][] l = {{0, 0, 6, 6}, {56, 0, 50, 6}, {0, 56, 6, 50}, {56, 56, 50, 50}};
        for (float[] p : l) {
            tile.moveTo(p[0] * d, p[1] * d);
            tile.lineTo(p[2] * d, p[3] * d);
        }
    }

    /** true là trang trắng, false là bìa chàm. */
    void paper(boolean on, float x, float y, boolean animate) {
        float to = on ? 1 : 0;
        cx = x;
        cy = y;
        if (run != null) run.cancel();
        if (!animate) {
            open = to;
            invalidate();
            return;
        }
        run = ValueAnimator.ofFloat(open, to).setDuration(420);
        run.setInterpolator(new DecelerateInterpolator(1.6f));
        run.addUpdateListener(a -> {
            open = (float) a.getAnimatedValue();
            invalidate();
        });
        run.start();
    }

    @Override
    protected void onDraw(Canvas c) {
        int w = getWidth(), h = getHeight();
        if (open < 1) {
            c.drawColor(Look.NAVY);
            float s = 56 * d, x0 = (w % s) / 2 - s;
            for (float y = 0; y < h; y += s) for (float x = x0; x < w; x += s) {
                c.save();
                c.translate(x, y);
                c.drawPath(tile, weave);
                c.restore();
            }
        }
        if (open >= 1) c.drawColor(Color.WHITE);
        else if (open > 0) c.drawCircle(cx < 0 ? w / 2f : cx, cx < 0 ? h / 2f : cy, open * (float) Math.hypot(w, h), paper);
    }
}
