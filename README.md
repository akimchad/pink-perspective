# Pink Perspective

**See the other side. Win the argument.** An iPhone-first AI debate trainer: pick a motion, take a side, and argue against one of three AI opponents. Evidence Mode researches the live web and cites real, tappable sources. You can debate by voice, and every debate ends with a scored verdict and coaching.

Built with React Native, Expo SDK 58 and TypeScript for the Draki Pink Hackathon. Brand pink is `#FFBAFF`, set against hot-pink neon glass on a deep plum background. The logo is an italic "P" with an open counter, so it doubles as a question mark (`src/theme/logo.ts`).

**App flow:** Home → Choose a Category (or Surprise Me) → set up the motion, side and opponent → voice-first debate → Debate Complete score with a coaching tip. Tabs: Home, Stats (score trend, streak, XP, strengths and focus areas), Achievements (level, XP, badges, next goal) and Settings.

```
┌──────────── iPhone (Expo Go or installed build) ────────────┐
│  Expo Router screens · Reanimated · expo-audio · zustand     │
│  Debate history stored on the phone (provider-neutral)       │
└──────────────────────────┬───────────────────────────────────┘
                           │ HTTPS/JSON (no API keys in the app)
┌──────────────────────────▼───────────────────────────────────┐
│  server/  Node + Hono                                        │
│   LLM router ─► OpenAI (primary) ─┐ failover                 │
│              └► NYTE TrustedRouter ◄┘ (OpenAI-compatible)     │
│   Evidence   ─► Context.dev web search → cited sources       │
│   Voice      ─► OpenAI speech-to-text / text-to-speech       │
└──────────────────────────────────────────────────────────────┘
 Dev-time only: Runware (avatar art)
```

---

## 1. First-time setup (Mac)

Requirements: **Node 22.13+** (you have Node 26) and the **Expo Go** app on your iPhone (App Store).

```bash
cd ~/code/pink-perspective
npm run setup          # installs app + server deps, creates .env and server/.env
```

Put your keys in `server/.env`. Never put them in the app's `.env`.

```
OPENAI_API_KEY=sk-...           # debates, topics, scoring, voice
TRUSTEDROUTER_API_KEY=sk-tr-... # optional alternative provider + failover
CONTEXT_DEV_API_KEY=            # optional: Evidence Mode already works keyless
RUNWARE_API_KEY=                # only to (re)generate avatar art
```

Check every integration against the real APIs:

```bash
npm run smoke
```

## 2. Run it on your iPhone (Expo Go, same Wi-Fi)

```bash
npm run dev            # starts the API (port 8787) and Expo (port 8081) together
```

1. Put the iPhone and the Mac on the **same Wi-Fi**. Venue Wi-Fi often blocks device-to-device traffic; if so, use your phone's hotspot for the Mac.
2. Open the iPhone **Camera** app and scan the QR code in the terminal. It opens in Expo Go.
3. The first time, iOS asks Expo Go for **Local Network** access: tap **Allow**. It also asks for the microphone the first time you use voice.

The app finds the backend automatically at `http://<your-Mac's-IP>:8787`; Settings → Integrations shows the address it is using.

If the QR code won't connect, run `npm run tunnel` instead. That fixes the app connection, but the API still needs to be reachable: set `EXPO_PUBLIC_API_URL` to a deployed backend (section 4).

## 3. iPhone Simulator on the Mac

**Xcode is not installed on this Mac yet (only Command Line Tools).** One-time setup:

1. Install **Xcode** from the Mac App Store. It is large (~15 GB download and ~40 GB on disk; you have about 71 GB free).
2. Open Xcode once, accept the license, and let it install the iOS platform and simulator runtime (Settings → Components → iOS).
3. Point the command-line tools at Xcode:
   ```bash
   sudo xcode-select -s /Applications/Xcode.app/Contents/Developer
   ```

Then:

```bash
npm run server          # terminal 1
npm run ios             # terminal 2: boots an iPhone simulator and opens the app in Expo Go
```

Use the mouse to tap and scroll and the Mac keyboard to type. Press `⌘D` for the dev menu, `⌘K` to toggle the on-screen keyboard, and `⌘⇧H` for Home. To try other sizes, in Simulator choose **File → Open Simulator → iPhone SE / iPhone 17 Pro Max**, then press `i` in the Expo terminal. The simulator microphone uses the Mac's microphone.

## 4. Present on a physical iPhone without the Mac

The judges require a physical iPhone, and the demo must not depend on your Mac. That takes two things:

### 4a. Deploy the backend (HTTPS)

The repo includes a **Render** blueprint (`render.yaml`) and a **Dockerfile** (`server/Dockerfile`) for any container host.

1. Push this repo to GitHub.
2. In Render, choose **New → Blueprint**, pick the repo, then add `OPENAI_API_KEY` (and optionally `TRUSTEDROUTER_API_KEY` and `CONTEXT_DEV_API_KEY`).
3. Confirm `https://<your-service>.onrender.com/health` returns `"ok": true`.

The free plan sleeps when idle. Open `/health` a minute before you present, or use the Starter plan.

### 4b. Install a standalone build on the iPhone

The app's JavaScript is embedded in the build, so no dev server is needed.

**Option A: EAS internal (ad hoc) build.** Recommended. Needs a **paid Apple Developer account** ($99/yr).

```bash
npx eas-cli@latest login
npx eas-cli@latest init                                  # links an Expo project (adds projectId to app.json)
npx eas-cli@latest env:create --name EXPO_PUBLIC_API_URL --value https://<your-service>.onrender.com --environment preview --visibility plaintext
npx eas-cli@latest device:create                         # registers your iPhone (open the link on the phone)
npx eas-cli@latest build --platform ios --profile preview
```

When the build finishes, open its install link or QR code on the iPhone. Then turn on **Settings → Privacy & Security → Developer Mode** and restart if iOS asks. Apple can take a while to process a newly registered device.

**Option B: free Apple ID, local build.** Needs Xcode and a USB cable. Builds signed with a free account expire after 7 days.

```bash
echo "EXPO_PUBLIC_API_URL=https://<your-service>.onrender.com" > .env
npx expo run:ios --device --configuration Release
```

Afterwards, trust the developer on the phone under **Settings → General → VPN & Device Management**.

**Option C: TestFlight.** Paid account. Use `eas build --profile production` and then `eas submit`. This is the most polished option, but Apple review adds lead time.

## 5. Sponsor integrations

| Sponsor | Used for | Where | Status |
|---|---|---|---|
| **OpenAI** | Debate replies, topic generation, scoring and feedback (JSON schema), voice in/out | `server/src/llm`, `server/src/voice` | ✅ **Verified live**: chat and JSON (`gpt-6.2-sol`), topics (`gpt-6-luna`), TTS→transcribe round trip, full debate→score flow. |
| **Context.dev** | Evidence Mode: live web search, citations restricted to returned URLs, tappable sources, graceful fallback | `server/src/evidence` | ✅ **Verified live with key**: real PubMed/PMC sources cited in a debate turn; the sanitizer drops any `[n]` without a matching source. |
| **NYTE TrustedRouter** | Alternative provider, in-app model picker, automatic failover; history is provider-neutral | `server/src/llm/openaiCompatible.ts`, `router.ts` | ✅ **Verified live**: chat and JSON via `trustedrouter/auto`, a TR turn continuing an OpenAI-started debate, and failover when OpenAI is unreachable. |
| **Runware** | The three opponent avatars, generated once at dev time and bundled | `server/scripts/generate-avatars.ts` | ✅ **Generated live** (`bfl:flux@3-image-klein`). Originals in `art/runware-originals/`, 640 px JPEGs in `assets/avatars/`. |

### How to verify the integrations yourself

1. `npm run smoke`: makes one small live call per sponsor and prints PASS/FAIL (Context.dev, TrustedRouter models + chat + JSON, OpenAI chat + JSON, TTS→transcribe).
2. In the app, **Settings → Integrations** shows what the running server has configured (green = keyed).
3. Debate with **Evidence Mode** on: sources appear under the reply with a "Sources · Context.dev" label and open in an in-app browser.
4. Pick **TrustedRouter** in Settings mid-debate: the next reply comes from it and the history carries over. A "FAILOVER" badge appears on any reply the backup provider answered.
5. `npm run check:secrets` scans the repo for keys (also runs as a pre-commit hook).

Model defaults are set in `server/.env` (`gpt-6.2-sol` for debates and scoring, `gpt-6-luna` for topics, `gpt-transcribe`, `gpt-4o-mini-tts`). If a model rejects an optional parameter (reasoning effort, JSON schema), the server retries without it.

> OpenAI's docs say `gpt-4o-mini-tts` shuts down on **2027-01-06**. Change `OPENAI_TTS_MODEL` when a successor is available on `/v1/audio/speech`.

## 6. Scripts

| Command | What it does |
|---|---|
| `npm run dev` | API and Expo together (the usual way to develop) |
| `npm start` / `npm run ios` | Expo only / Expo plus iOS Simulator |
| `npm run server` | API only, hot reload |
| `npm test` | Backend tests (25, mocked providers, no credits used) |
| `npm run smoke` | Live checks against the real sponsor APIs |
| `npm run typecheck` / `npm run lint` | App and server types / React Compiler-aware lint |
| `npm run avatars` | Generate opponent avatars with Runware |
| `npm run icon` | Re-render app icon, splash and Android icon layers from the logo in `src/theme/logo.ts` |
| `npm run check:secrets` | Scan the repo for API keys |

## 7. Security notes

- All provider keys live only in `server/.env` or your host's env settings. The app holds only `EXPO_PUBLIC_*` values, which are public by definition.
- `.easignore` keeps `server/` out of EAS uploads, and Metro is blocked from bundling it.
- The server rate-limits per IP (`RATE_LIMIT_PER_MINUTE`) to protect credits. `APP_CLIENT_KEY` adds an optional light gate; it ships in the app, so it is not a secret.
- When no AI key is set, the server runs a clearly labelled **demo mode**. Every reply carries a "DEMO" badge and is never presented as real AI output.

## 8. Troubleshooting

- **"Can't reach the Pink Perspective server"**: is `npm run server` running? Is the phone on the same Wi-Fi? Was Local Network access allowed for Expo Go (iOS Settings → Expo Go)?
- **The QR code opens but the app hangs**: run `npm run tunnel`.
- **Voice says unavailable**: voice needs `OPENAI_API_KEY` on the server.
- **Expo Go says the SDK is incompatible**: update Expo Go from the App Store. This project uses SDK 58.
