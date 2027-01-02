# Ananya Games (web)

Play or install at **https://ananyagames.eyunni.family/** (GitHub Pages).
Open in Chrome/Edge and choose Install, or use Safari Share → Add to Home Screen on iPhone/iPad.
The installed app uses the same site and local browser profile. Once “Ready for offline play” appears,
single-device games are cached locally. A new release activates when all old game windows close.

## Play with friends

- **Online:** the existing six-character Firebase relay works across the web and Android app.
- **Same Wi-Fi:** browsers supporting WebRTC can create/join a six-character room on the same
  accessible network. Internet/Firebase is needed to exchange the initial connection descriptions;
  game moves then use ordered WebRTC data channels, not Firebase. No STUN/TURN relay is configured.
  A router that isolates clients or a browser that blocks direct connections may require Online mode.
- The native Android app's original offline discovery is unchanged. Native Wi-Fi and browser Wi-Fi
  modes are not interoperable; use Online for cross-app play.

Each push to main publishes through GitHub Pages. The deployment generates a versioned service
worker from every game asset. Firebase requests and all cross-origin requests are never cached.
Existing games are copied from the private Android repo's assets. Third-party fonts, chess pieces,
flags and photos are credited in licenses/.
