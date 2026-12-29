package tv.weatherclock.dashboard;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * The switch for overlay mode, for a remote-button app (TV Quick Actions: intent, broadcast receiver) or a computer:
 *
 *   adb shell am broadcast -n tv.weatherclock.dashboard/.OverlayReceiver -a tv.weatherclock.dashboard.TOGGLE_OVERLAY
 *
 * Also SHOW_OVERLAY and HIDE_OVERLAY. Any app may send these, so they only show or hide: extras and data are never read.
 */
public final class OverlayReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context c, Intent in) {
        String action = in.getAction();
        if (action == null) return;
        switch (action) {
            case "tv.weatherclock.dashboard.TOGGLE_OVERLAY":
                if (OverlayService.isShown()) OverlayService.hide();
                else OverlayService.show(c);
                break;
            case "tv.weatherclock.dashboard.SHOW_OVERLAY":
                OverlayService.show(c);
                break;
            case "tv.weatherclock.dashboard.HIDE_OVERLAY":
                OverlayService.hide();
                break;
            default:
        }
    }
}
