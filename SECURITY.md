# Security

**Found a security problem?** Please don't open a public issue. Use
[Report a vulnerability](https://github.com/thespenceryan/weatherclock-dashboard/security/advisories/new) on this project's
Security tab. This is a hobby project, so an answer can take a few days. Only the latest release gets fixes.

## Keep yourself safe

- Download the app only from [Releases](https://github.com/thespenceryan/weatherclock-dashboard/releases). Each release lists the
  file's SHA-256, so you can check it.
- Every release is signed with the same key. Its certificate SHA-256 is
  `5dc1b37c557833803af969dff21a840218bea5c6e717214e175c51291a253aa2`.
- Turn off debugging on the TV when you are done installing.
- **Your Home Assistant token can control your home.** Never post it. If it leaks, delete it in Home Assistant under your
  name → Security → Long-lived access tokens.

## What the app protects

- The token is kept in the app's private storage and never logged. Only a computer connected with ADB can set it.
- `http://` is refused for addresses outside your home network, so the token is never sent unencrypted over the internet.
- Other apps on the TV can show or hide the dashboard, and nothing more.
