<div align="center">

# Weather Clock Dashboard

**Play music on YouTube. See your clock, weather and home on the TV instead of the video.**

A free screensaver and video overlay for Android TV and Google TV.

[![Latest release](https://img.shields.io/github/v/release/thespenceryan/weatherclock-dashboard)](https://github.com/thespenceryan/weatherclock-dashboard/releases/latest)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Android TV 8 or newer](https://img.shields.io/badge/Android%20TV-8%20or%20newer-3ddc84)

[Download](https://github.com/thespenceryan/weatherclock-dashboard/releases/latest) ·
[Install guide](docs/INSTALL.md) ·
[Remote button](docs/REMOTE-BUTTON.md) ·
[Home Assistant](docs/HOME-ASSISTANT.md) ·
[Fix a problem](docs/TROUBLESHOOTING.md)

![A cartoon plays on the TV, the dashboard fades in over it, then fades away again](docs/images/demo.gif)

</div>

*Recorded on a real TV, with made-up calendar events and rooms.*

## What it does

- **Over a video.** Press a button on your remote and the dashboard covers YouTube while the sound keeps playing.
  Press it again and the video is back. A normal screensaver can't do this, because Android won't start one while
  something is playing.
- **As a screensaver.** The same screen comes on by itself when the TV sits idle.
- **A faint hint of the video** can glow through the background: 3% to start with, and you can change it or turn it off.
- **Weather** for your city, with today's high and low, the next three days, sunrise and sunset, the moon, and air quality.
  No account and no key.
- **Your home, if you want it.** With [Home Assistant](https://www.home-assistant.io/) it can also show two rooms'
  temperatures, your next three calendar events, and your doorbell camera when someone rings.

![The dashboard with the clock, weather, calendar and room temperatures](docs/images/dashboard.png)

| More of the video showing through (12%) | Just the weather, no Home Assistant needed |
|---|---|
| ![Dashboard over a video](docs/images/over-video.png) | ![Clock and weather only](docs/images/weather-only.png) |

## The easy way: let your AI agent install it

If you use an AI agent that can run commands on your computer (Claude Code, for example), paste this to it:

```text
Install Weather Clock Dashboard on my Android TV for me.
Read https://github.com/thespenceryan/weatherclock-dashboard/blob/main/AGENTS.md first and follow it step by step.
I have no experience with this, so explain what I need to do on the TV in plain words, one step at a time,
and ask before you change any setting on the TV.
```

It will need you for a few things: turning on debugging on the TV, picking your city, and pressing buttons on your remote.

## The manual way, in short

You need a computer on the same network as the TV and about 20 minutes. If these lines mean nothing to you, use the
[step-by-step install guide](docs/INSTALL.md) instead: it explains every one.

```sh
adb connect 192.168.1.50:5555          # your TV's address
adb install -r weatherclock-dashboard.apk
adb shell appops set tv.weatherclock.dashboard SYSTEM_ALERT_WINDOW allow
adb shell settings put secure screensaver_components tv.weatherclock.dashboard/.WeatherDream
adb shell am broadcast -n tv.weatherclock.dashboard/.OverlayReceiver -a tv.weatherclock.dashboard.TOGGLE_OVERLAY
```

The last line shows the dashboard. Send it again to hide it. To do that from your remote, set up a
[remote button](docs/REMOTE-BUTTON.md).

## Guides

| Guide | For |
|---|---|
| [Install](docs/INSTALL.md) | Getting it on the TV, from zero |
| [Remote button](docs/REMOTE-BUTTON.md) | Switching the dashboard on and off with your remote |
| [Home Assistant](docs/HOME-ASSISTANT.md) | Rooms, calendar and doorbell (optional) |
| [Troubleshooting](docs/TROUBLESHOOTING.md) | When something doesn't work, and how to remove it |
| [How it works](docs/HOW-IT-WORKS.md) | What happens inside, and building it yourself |
| [AGENTS.md](AGENTS.md) | Instructions for AI agents |

## Good to know

- The music app is still running underneath, so **ads still play sound**, and YouTube's "Are you still watching?" can
  stop the music. Hide the dashboard to answer it.
- While the dashboard is up, your remote still controls the app underneath. **Home** closes the dashboard.
- Tested over YouTube on a Sony TV with Google TV 14. Other Android TVs should work, but brands differ. If yours
  doesn't, please [open an issue](https://github.com/thespenceryan/weatherclock-dashboard/issues).
- It does not work on Apple TV, Roku, Samsung or LG TVs, and it isn't made for Fire TV.

## Privacy

No ads, no tracking, no account. The app talks only to:

| Where | What for | What it sends |
|---|---|---|
| `api.open-meteo.com`, `air-quality-api.open-meteo.com` | Weather and air quality | Your city's coordinates |
| `geocoding-api.open-meteo.com` | Finding a city by name | The name you type |
| `ipwho.is`, or `get.geojs.io` if that fails | Finding your city by itself, once a day, only while location is on Automatic | Nothing extra; like any website they see your internet address |
| Your own Home Assistant | Only if you set it up | Your token, to your own server |

Your Home Assistant token is stored in the app's private storage on the TV. Other apps can't read or change it.

## Credits

This is a modified version of other people's free software, shared under the same MIT license:

- [**weatherclock-tv**](https://github.com/matyivagyok/weatherclock-tv) by matyivagyok: the original weather screensaver
  this is built on.
- [**cleanyourtv**](https://github.com/Gathin23/cleanyourtv) by Gathin: the clock scene that screensaver came from.
- [Open-Meteo](https://open-meteo.com/): weather data ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)).
- The cartoon in the pictures is [Big Buck Bunny](https://peach.blender.org/), (c) Blender Foundation
  ([CC BY 3.0](https://creativecommons.org/licenses/by/3.0/)).
- [Outfit](https://github.com/Outfitio/Outfit-Fonts): the typeface ([SIL Open Font License 1.1](FONT-LICENSE-OFL.txt)).

Added here: the overlay over a playing video, the corners (rooms, calendar, doorbell, sun, moon and air quality), and
setup from a computer. The original authors are not involved in this version, so please report problems here, not to them.
It is not affiliated with Google, YouTube, Home Assistant or tvQuickActions.

## License

[MIT](LICENSE). You can use, change and share it, as long as you keep the copyright notices.
