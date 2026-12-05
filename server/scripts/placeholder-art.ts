/**
 * Generates PLACEHOLDER opponent avatars + app icon/splash locally (no API calls), so the
 * app runs before a Runware key exists. `npm run avatars` (generate-avatars.ts) replaces the
 * avatars with real Runware artwork.
 *
 *   npx tsx scripts/placeholder-art.ts
 */
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const out = (p: string) => resolve(root, 'assets', p);
mkdirSync(out('avatars'), { recursive: true });

const PINK = '#FFBAFF';

function frame(accent: string, inner: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <radialGradient id="bg" cx="50%" cy="38%" r="70%">
      <stop offset="0" stop-color="#2a1530"/><stop offset="0.55" stop-color="#110a15"/><stop offset="1" stop-color="#050407"/>
    </radialGradient>
    <linearGradient id="body" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#2b1d33"/><stop offset="1" stop-color="#0c0810"/>
    </linearGradient>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="14" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <g opacity="0.12" stroke="${accent}" stroke-width="2">${Array.from({ length: 12 }, (_, i) => `<line x1="0" y1="${700 + i * 30}" x2="1024" y2="${700 + i * 30}"/>`).join('')}</g>
  <circle cx="512" cy="470" r="330" fill="none" stroke="${accent}" stroke-width="6" opacity="0.5" filter="url(#glow)"/>
  <path d="M232 1024 C 250 790, 380 700, 512 700 C 644 700, 774 790, 792 1024 Z" fill="url(#body)" stroke="${accent}" stroke-width="5" filter="url(#glow)"/>
  <ellipse cx="512" cy="470" rx="150" ry="175" fill="url(#body)" stroke="${accent}" stroke-width="6" filter="url(#glow)"/>
  ${inner}
</svg>`;
}

const AVATARS: Record<string, string> = {
  professor: frame(
    PINK,
    `<g fill="none" stroke="${PINK}" stroke-width="12" filter="url(#glow)"><circle cx="455" cy="470" r="48"/><circle cx="569" cy="470" r="48"/><path d="M503 468 Q512 455 521 468"/></g>
     <path d="M380 340 Q512 250 644 340 L512 300 Z" fill="${PINK}" opacity="0.9" filter="url(#glow)"/>`,
  ),
  challenger: frame(
    '#8AF3FF',
    `<path d="M540 330 L450 495 L515 495 L470 640 L590 450 L522 450 L570 330 Z" fill="#8AF3FF" filter="url(#glow)"/>
     <path d="M400 455 L470 470 M624 455 L554 470" stroke="${PINK}" stroke-width="12" stroke-linecap="round" filter="url(#glow)"/>`,
  ),
  devil: frame(
    '#FF8FC7',
    `<path d="M395 340 Q360 230 420 190 Q410 270 455 320 Z M629 340 Q664 230 604 190 Q614 270 569 320 Z" fill="#FF8FC7" filter="url(#glow)"/>
     <path d="M440 560 Q512 610 584 560" fill="none" stroke="${PINK}" stroke-width="12" stroke-linecap="round" filter="url(#glow)"/>
     <circle cx="455" cy="465" r="16" fill="${PINK}" filter="url(#glow)"/><circle cx="569" cy="465" r="16" fill="${PINK}" filter="url(#glow)"/>`,
  ),
};

const ICON = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <radialGradient id="bg" cx="50%" cy="35%" r="75%"><stop offset="0" stop-color="#2a1230"/><stop offset="1" stop-color="#07060A"/></radialGradient>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="22" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge></filter>
  </defs>
  <rect width="1024" height="1024" fill="url(#bg)"/>
  <g filter="url(#glow)" fill="none" stroke="${PINK}" stroke-width="54" stroke-linecap="round" stroke-linejoin="round">
    <path d="M380 760 V 270 H 560 A 150 150 0 0 1 560 570 H 380"/>
  </g>
  <circle cx="690" cy="745" r="44" fill="${PINK}" filter="url(#glow)"/>
</svg>`;

const SPLASH = ICON.replace('<rect width="1024" height="1024" fill="url(#bg)"/>', '');

for (const [name, svg] of Object.entries(AVATARS)) {
  await sharp(Buffer.from(svg)).resize(640, 640).jpeg({ quality: 90 }).toFile(out(`avatars/${name}.jpg`));
  console.log(`placeholder → assets/avatars/${name}.jpg`);
}
await sharp(Buffer.from(ICON)).png().toFile(out('images/icon.png'));
await sharp(Buffer.from(SPLASH)).resize(512, 512).png().toFile(out('images/splash-icon.png'));
await sharp(Buffer.from(ICON)).resize(96, 96).png().toFile(out('images/favicon.png'));
await sharp(Buffer.from(SPLASH)).png().toFile(out('images/android-icon-foreground.png'));
await sharp({ create: { width: 1024, height: 1024, channels: 4, background: '#07060A' } }).png().toFile(out('images/android-icon-background.png'));
await sharp(Buffer.from(SPLASH.replaceAll(PINK, '#FFFFFF'))).png().toFile(out('images/android-icon-monochrome.png'));
console.log('icon + splash written');
