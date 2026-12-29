# Switch the dashboard on and off with your remote

Android doesn't let an app listen for remote buttons by itself, so you need a **button-mapping app**. That app sends this
one a small message, called an *intent*, and the dashboard shows or hides.

Do the [install guide](INSTALL.md) first, through step 6. The dashboard should already work from your computer.

## With tvQuickActions Pro (tested)

This is the setup we use, with version 3.8.0. It is a separate app by another developer, sold on Google Play. Its menus
may look a little different in your version.

1. **Install** tvQuickActions Pro from the Play Store on your TV and open it.
2. **Allow what it asks for:** its accessibility service, so it can see button presses, and showing over other apps.
   An accessibility service can see every button you press, so only allow apps you trust.
3. Go to **Mappings → Add button** and press the button on your remote you want to use. Pick one you don't need, like a
   star or a colored button.
4. Open that button in the list and choose what it does:
   - **A panel** (*Button action type → tvQuickActions panel*): the button opens a small panel, and each direction does
     something else. Choose a direction, for example **Button RIGHT**. You then press *button, then Right*.
   - **Straight away:** set the action on the button press itself.
5. Go to the **Custom actions** tab, at the far right, then **Add → Intent**.
6. Fill it in exactly like this and leave everything else empty:

   | Field | Value |
   |---|---|
   | Title | `Dashboard` |
   | Type | **Broadcast receiver** |
   | Action | `tv.weatherclock.dashboard.TOGGLE_OVERLAY` |
   | Package | `tv.weatherclock.dashboard` |
   | Class | `tv.weatherclock.dashboard.OverlayReceiver` |

7. **Save**, then select **Dashboard** in the list so it lands on your button.
8. Play a video and press your button. Press it again to hide the dashboard.

**Tired of typing with the remote?** The Google TV app on your phone has a keyboard. Or put the cursor in a field on the
TV and send the text from your computer:

```sh
./adb shell input text tv.weatherclock.dashboard.TOGGLE_OVERLAY
```

## With another button app (not tested by us)

Any app that can send a **broadcast intent** should work. Use the same Action, Package and Class.

## From Home Assistant (not tested by us)

With the Android Debug Bridge integration, an automation or a dashboard button can send it:

```yaml
action: androidtv.adb_command
target:
  entity_id: media_player.your_tv
data:
  command: "am broadcast -n tv.weatherclock.dashboard/.OverlayReceiver -a tv.weatherclock.dashboard.TOGGLE_OVERLAY"
```

This needs debugging to stay on.

## The three messages

| Action | What it does |
|---|---|
| `tv.weatherclock.dashboard.TOGGLE_OVERLAY` | Show it if hidden, hide it if shown |
| `tv.weatherclock.dashboard.SHOW_OVERLAY` | Show it |
| `tv.weatherclock.dashboard.HIDE_OVERLAY` | Hide it |

Any app on your TV can send these. They only show or hide the dashboard, and nothing else in the message is read.
