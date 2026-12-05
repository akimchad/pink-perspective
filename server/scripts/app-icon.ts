/**
 * Renders the app icon, splash mark, favicon and Android adaptive icon layers from the
 * shared logo geometry in src/theme/logo.ts (the same shape <LogoMark /> draws in-app).
 * Run: npm --prefix server run icon   (no API calls; uses sharp locally)
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { LOGO } from '../../src/theme/logo.ts';

const here = path.dirname(fileURLToPath(import.meta.url));
const out = (p: string) => path.resolve(here, '../../assets/images', p);
const BG = '#12060F';

const defs = `
  <linearGradient id="logo" gradientUnits="userSpaceOnUse" x1="10" y1="0" x2="90" y2="100">
    <stop offset="0" stop-color="${LOGO.stops[0]}"/><stop offset="0.5" stop-color="${LOGO.stops[1]}"/><stop offset="1" stop-color="${LOGO.stops[2]}"/>
  </linearGradient>
  <filter id="glow" x="-40%" y="-40%" width="180%" height="180%">
    <feGaussianBlur stdDeviation="3.2" result="b"/>
    <feColorMatrix in="b" type="matrix" values="1 0 0 0 1  0 0.3 0 0 0.2  0 0 0.65 0 0.4  0 0 0 0.9 0" result="pinkGlow"/>
    <feMerge><feMergeNode in="pinkGlow"/><feMergeNode in="SourceGraphic"/></feMerge>
  </filter>`;

/** The mark placed in a 1024 canvas: `scale` = fraction of the canvas the 100-unit box fills. */
function mark(scale: number, fill = 'url(#logo)', glow = true) {
  const s = (1024 * scale) / 100;
  const off = (1024 - 1024 * scale) / 2;
  return `<g transform="translate(${off} ${off}) scale(${s})"${glow ? ' filter="url(#glow)"' : ''}>
    <g transform="${LOGO.transform}"><path d="${LOGO.path}" fill="${fill}"/></g></g>`;
}

const background = `
  <radialGradient id="bg" cx="50%" cy="30%" r="80%"><stop offset="0" stop-color="#3A0F2E"/><stop offset="1" stop-color="${BG}"/></radialGradient>
  <linearGradient id="wave" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#B0156A" stop-opacity="0.55"/><stop offset="1" stop-color="#FF4DA6" stop-opacity="0.15"/></linearGradient>`;

const svg = (body: string, extraDefs = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><defs>${defs}${extraDefs}</defs>${body}</svg>`;

// iOS icon: full-bleed plum background, a magenta wave, the glowing mark.
const ICON = svg(
  `<rect width="1024" height="1024" fill="url(#bg)"/>
   <path d="M0 640 C 220 520, 360 760, 600 660 C 780 585, 900 640, 1024 600 V1024 H0 Z" fill="url(#wave)"/>
   <path d="M0 640 C 220 520, 360 760, 600 660 C 780 585, 900 640, 1024 600" fill="none" stroke="#FF6EC4" stroke-opacity="0.45" stroke-width="5"/>
   ${mark(0.66)}`,
  background,
);
const MARK_ONLY = svg(mark(0.8));
const ANDROID_FG = svg(mark(0.5)); // keep inside the adaptive-icon safe zone
const MONO = svg(mark(0.5, '#FFFFFF', false));

await sharp(Buffer.from(ICON)).flatten({ background: BG }).png().toFile(out('icon.png'));
await sharp(Buffer.from(ICON)).resize(96, 96).png().toFile(out('favicon.png'));
await sharp(Buffer.from(MARK_ONLY)).resize(512, 512).png().toFile(out('splash-icon.png'));
await sharp(Buffer.from(ANDROID_FG)).png().toFile(out('android-icon-foreground.png'));
await sharp({ create: { width: 1024, height: 1024, channels: 4, background: BG } }).png().toFile(out('android-icon-background.png'));
await sharp(Buffer.from(MONO)).png().toFile(out('android-icon-monochrome.png'));
console.log('app icon, splash, favicon and Android layers written to assets/images/');
