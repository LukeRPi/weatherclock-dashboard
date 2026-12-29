package tv.weatherclock.dashboard;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.RectF;
import android.view.View;

/**
 * Today's moon, worked out on the TV (no network): its age in the synodic month from a known new moon,
 * drawn as a dim disc with the lit part on top, and named ("Waxing crescent").
 */
final class MoonView extends View {

    private static final double SYNODIC_DAYS = 29.530588853;
    /** A new moon: 6 January 2000, 18:14 UTC. */
    private static final long NEW_MOON_MS = 947182440000L;

    private final Paint dark = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Paint lit = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final Path path = new Path();
    private final RectF oval = new RectF();
    private double fraction;   // 0 = new, 0.5 = full, back to 1

    MoonView(Context c) {
        super(c);
        dark.setColor(0x24FFFFFF);
        lit.setColor(0xFFE9E6F2);
        update(System.currentTimeMillis());
    }

    /** Phase as a fraction of the synodic month, 0 to 1. */
    static double phase(long now) {
        double days = (now - NEW_MOON_MS) / 86_400_000.0;
        double f = (days % SYNODIC_DAYS) / SYNODIC_DAYS;
        return f < 0 ? f + 1 : f;
    }

    static String name(double f) {
        if (f < 0.0339 || f >= 0.9661) return "New moon";
        if (f < 0.2161) return "Waxing crescent";
        if (f < 0.2839) return "First quarter";
        if (f < 0.4661) return "Waxing gibbous";
        if (f < 0.5339) return "Full moon";
        if (f < 0.7161) return "Waning gibbous";
        if (f < 0.7839) return "Last quarter";
        return "Waning crescent";
    }

    void update(long now) {
        fraction = phase(now);
        invalidate();
    }

    @Override
    protected void onDraw(Canvas canvas) {
        float r = Math.min(getWidth(), getHeight()) / 2f;
        float cx = getWidth() / 2f, cy = getHeight() / 2f;
        canvas.drawCircle(cx, cy, r, dark);
        // The terminator is a half-ellipse whose width follows cos of the phase angle.
        double angle = fraction * 2 * Math.PI;
        float k = (float) Math.cos(angle);            // 1 at new, -1 at full
        boolean waxing = fraction < 0.5;               // northern hemisphere: waxing is lit on the right
        path.reset();
        oval.set(cx - r, cy - r, cx + r, cy + r);
        // The lit limb: the right half when waxing, the left half when waning.
        path.arcTo(oval, -90, waxing ? 180 : -180, true);
        // Back along the terminator to the top.
        float w = Math.abs(k) * r;
        oval.set(cx - w, cy - r, cx + w, cy + r);
        boolean bulgesOut = k < 0;                     // past a quarter the terminator bulges away from the limb
        // From the bottom: a crescent's terminator curves toward the lit limb, a gibbous one away from it.
        float sweep = bulgesOut ? 180 : -180;
        path.arcTo(oval, 90, waxing ? sweep : -sweep, false);
        path.close();
        canvas.drawPath(path, lit);
    }
}
