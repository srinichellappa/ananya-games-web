# Ananya Games (web)

Play or install at **https://ananyagames.eyunni.family/** (GitHub Pages).
Open in Chrome/Edge and choose Install, or use Safari Share → Add to Home Screen on iPhone/iPad.
The installed app uses the same site and local browser profile. Once “Ready for offline play” appears,
single-device games are cached locally. The home screen displays its actual build number and
content fingerprint. Tap **Check for updates** while online; after a new static cache finishes
downloading, tap **Apply update** to restart. If another game window is open, close it first.
Updates verify a per-file SHA-256 manifest and reuse unchanged cached assets, downloading only new or changed files. An incomplete update leaves the previous offline-ready release intact. The updater does not clear local progress, nicknames, online codes or family pairing.

## Play with friends

- **Online:** paired family devices find and join games from anywhere without entering a code.
  This uses the same private family invitation as Same Wi-Fi and connects straight through the
  encrypted internet relay without trying WebRTC. If either device selects Online, the connection
  uses the relay. The website itself is public; family game listings and relay contents are encrypted.
- **Use code:** optionally play with guests who have not joined the family or with the older Android
  app. Each browser keeps a six-character host code. It points to a new isolated room for
  each game, preventing old messages from leaking across games. The older Android APK can use the
  temporary compatibility code under “Playing with the older Android app?”; browser guests can
  also join APK-hosted rooms using the APK's code.
- **Same Wi-Fi:** set up your family once, create a family and share the invitation link with each
  participating device. Open the link or paste it into the family setup screen. Afterwards,
  tap Start/Join or Find my friend in the same game. No per-game codes are shown or entered.
  The private invitation stays on the device; discovery and signaling records are AES-GCM encrypted
  using the shared invitation secret. Keep the link within the family. Internet/Firebase is needed
  to find peers and exchange initial connection descriptions; games prefer ordered WebRTC data
  channels and do not require the internet after a direct connection is established. If a router or
  browser blocks direct connections, both up-to-date devices automatically negotiate a private,
  encrypted Firebase relay; the lobby identifies this fallback and internet must remain enabled.
  No per-game code is needed for either transport. Mixed direct/relay players can share a game.
  Relay moves are pushed on a live Firebase stream, with ordered, encrypted snapshots as a
  fallback when a phone loses the stream. WebRTC begins immediately and has a short 3.5-second
  connection budget; if that host’s direct path recently failed, use the relay without waiting.
  Snakes & Ladders caches its static board and estimates the host clock to catch up delayed
  animations. The host preselects the next random dice result and shares it only with the active
  guest, whose local roll can animate immediately while the host confirms the same move.
- The native Android app's original offline discovery is unchanged. Native Wi-Fi and browser Wi-Fi
  modes are not interoperable; use code for cross-app play.

Each push to main publishes through GitHub Pages. The deployment generates a versioned service
worker from every game asset. Firebase requests and all cross-origin requests are never cached.
Existing games are copied from the private Android repo's assets. Third-party fonts, chess pieces,
flags and photos are credited in licenses/.
