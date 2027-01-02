# Ananya Games — isolated multiplayer pilot (2027-01-02)
Production remains on GitHub Pages at https://ananyagames.eyunni.family/. No production branch, DNS, PWA/service worker, player progress, Firebase rules or other Cloudflare Worker were modified. This branch derives from web commit a4910e15334174b80f42387e78f4830a1c11a495. The Android repo was inspected at af15ea3a31e334bdbd14b64c2599b848a9a0ecdf and not changed.

## Staging
- https://ananya-games-pilot.eyunni.workers.dev/ (Cloudflare WebSockets)
- https://ananya-games-pilot.eyunni.workers.dev/?baseline=1 (original Firebase/WebRTC stack, disposable test rooms only)
- /health returns pilot metadata.
- Files worker.js and assets.js are the exact deployed modules retrieved from Cloudflare (deployment cd26581625be4ccc8f5d4e1e8dbf68f0).
- Worker name ananya-games-pilot. Binding ROOMS, durable_object_namespace, class GameRoom, SQLite migration tag v1. Compatibility date 2026-12-01. Hibernatable WebSockets, server-authoritative turn state, two-hour inactivity expiry. Free-plan-compatible; billing permission unavailable, no plan change made.
- Deploy only to staging: Workers scripts PUT multipart main_module=worker.js, worker.js and assets.js, binding above. First deploy requires migrations {new_tag:"v1",new_sqlite_classes:["GameRoom"]}; do NOT repeat migration on an existing Worker. Keep production separate.
- Source assets not overridden are proxied from the pinned public GitHub revision; staged site deliberately does not register a service worker; solo modes remain, other multiplayer is gated. Do not merge this branch or switch DNS until approval.

## Initial cloud-browser results
Comparable release-to-confirmation timings in ms; two guest rolls per transport:
| metric | Legacy family Firebase relay | Cloudflare |
| --- | --- | --- |
| guest send to confirmed state | 569, 598 | 53, 50 |
| guest release to first paint | 2, 10 (prediction) | 54, 52 (confirmed) |
| host release to first paint | 218, 217 | 55 |
Host local legacy apply-to-paint is not a round trip. First paint is code instrumentation at canvas draw, not physical display presentation. Small sample, same cloud browser environment, not real phones or a direct WebRTC benchmark. Existing guest prediction commits on host, retries at 2.5s and fallback wait spinner timeout is 6s; existing host quick tap has 220ms minimum spin. No verified multi-second stall reproduced. Old stack was tested in a disposable family room and left normally.

## Validation
node cloudflare-pilot/test.mjs exercises the deployed game room logic using a mocked storage/socket context; actual two-client Cloudflare and Firebase relay browser play verified separately. Follow-up: test Android/iOS real devices, weak network and phone sleep/resume; reconnect in same open page supported; refresh/reinstall can lose stage session. Pilot uses one private per-room invitation, not permanent code-free family discovery. No rollout to production or broader multiplayer games until user approval.
