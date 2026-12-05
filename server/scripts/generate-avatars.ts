/**
 * Generate the three opponent avatars with Runware, ONCE, at development time.
 * Images are saved into assets/avatars/*.png and bundled with the app, so the app never
 * calls Runware at runtime (no key on device, no repeat cost).
 *
 *   RUNWARE_API_KEY=... npm run avatars          (from server/, or `npm run avatars` at repo root)
 *   npm run avatars -- --only devil              (regenerate one)
 *
 * API (verified from runware.ai docs): POST https://api.runware.ai/v1, JSON array of tasks,
 * Authorization: Bearer <key>. imageInference with model bfl:flux@3-image-klein accepts
 * width/height in multiples of 16 (128-4096) and does NOT accept negativePrompt.
 */
import { randomUUID } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import 'dotenv/config';
import sharp from 'sharp';

const KEY = process.env.RUNWARE_API_KEY?.trim();
const MODEL = process.env.RUNWARE_MODEL?.trim() || 'bfl:flux@3-image-klein';
const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const outDir = resolve(root, 'assets/avatars');

const STYLE =
  'square portrait avatar, head and shoulders, centered, dark futuristic cyberpunk aesthetic, near-black background, ' +
  'soft neon pink rim light in color #FFBAFF, subtle magenta glow, cinematic studio lighting, premium digital illustration, ' +
  'sharp focus, elegant, minimal, high detail, no text, no letters, no watermark, no logo';

const AVATARS = {
  professor:
    'The Professor: a wise, composed AI scholar with an android face, sleek thin glowing pink-rimmed glasses, ' +
    'tailored dark academic blazer with luminous circuit embroidery, calm knowing half-smile, floating holographic book glyphs behind',
  challenger:
    'The Challenger: a confident, intense AI debate champion with an athletic build, short sharp hair with cyan and pink highlights, ' +
    'high-collar black tech jacket with light seams, determined gaze straight at viewer, dynamic energy streaks',
  devil:
    "The Devil's Advocate: a sly, charismatic AI trickster with elegant subtle glowing pink horn-like antennae, " +
    'mischievous smirk, slicked hair, dark velvet suit with neon pink accents, one eyebrow raised, playful not scary',
} as const;

type Name = keyof typeof AVATARS;

async function generate(name: Name) {
  const taskUUID = randomUUID();
  const res = await fetch('https://api.runware.ai/v1', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${KEY}` },
    body: JSON.stringify([
      {
        taskType: 'imageInference',
        taskUUID,
        model: MODEL,
        positivePrompt: `${AVATARS[name]}. ${STYLE}`,
        width: 1024,
        height: 1024,
        numberResults: 1,
        outputType: 'URL',
        outputFormat: 'PNG',
        includeCost: true,
      },
    ]),
  });
  const body = (await res.json()) as {
    data?: { taskUUID: string; imageURL?: string; cost?: number }[];
    errors?: { message?: string; code?: string }[];
  };
  if (!res.ok || body.errors?.length) {
    throw new Error(`Runware ${res.status}: ${JSON.stringify(body.errors ?? body).slice(0, 300)}`);
  }
  const item = body.data?.find((d) => d.taskUUID === taskUUID) ?? body.data?.[0];
  if (!item?.imageURL) throw new Error('Runware returned no imageURL');
  const img = Buffer.from(await (await fetch(item.imageURL)).arrayBuffer());
  // Keep the full-resolution original; bundle a 640px JPEG (avatars render at <= 120pt, 640px covers @3x).
  mkdirSync(resolve(root, 'art/runware-originals'), { recursive: true });
  writeFileSync(resolve(root, `art/runware-originals/${name}.png`), img);
  const jpg = await sharp(img).resize(640, 640, { fit: 'cover' }).jpeg({ quality: 86, mozjpeg: true }).toBuffer();
  writeFileSync(resolve(outDir, `${name}.jpg`), jpg);
  console.log(`✓ ${name}.jpg  (${Math.round(jpg.length / 1024)} KB${item.cost != null ? `, cost $${item.cost}` : ''})`);
}

if (!KEY) {
  console.error('RUNWARE_API_KEY is not set. Add it to server/.env (get one at https://runware.ai), then re-run.');
  process.exit(1);
}
mkdirSync(outDir, { recursive: true });
const onlyIdx = process.argv.indexOf('--only');
const names = (onlyIdx > -1 ? [process.argv[onlyIdx + 1]] : Object.keys(AVATARS)) as Name[];
let failed = 0;
for (const n of names) {
  if (!(n in AVATARS)) {
    console.error(`Unknown avatar "${n}". Choose: ${Object.keys(AVATARS).join(', ')}`);
    process.exit(1);
  }
  try {
    await generate(n);
  } catch (e) {
    failed++;
    console.error(`✗ ${n}: ${(e as Error).message}`);
  }
}
process.exit(failed ? 1 : 0);
