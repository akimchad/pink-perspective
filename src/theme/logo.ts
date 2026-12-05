/**
 * Pink Perspective mark: a bold italic "P" built like a question mark. The top bar's left
 * end is free (it does not join the stem); it hooks round the bowl, runs back along the
 * bottom and drops into the stem, leaving the counter open on the left.
 * Shared by the in-app <LogoMark /> and the icon/splash generator (server/scripts/app-icon.ts)
 * so they never drift apart. Coordinates are in a 100×100 box.
 */
export const LOGO = {
  /** Italic slant, applied to the whole mark. */
  transform: 'translate(8 0) skewX(-10)',
  /** Single filled outline. */
  path: 'M16 17 Q16 10 23 10 H60 C76 10 88 19 88 32.5 C88 46 76 55 60 55 H36 V90 H16 V47 Q16 41 22 41 H58 C66 41 71 37.5 71 32.5 C71 27.5 66 24 58 24 H16 Z',
  /** Gradient stops, top-left → bottom-right: light hot pink into deep hot pink. */
  stops: ['#FF7CCB', '#FF5AB4', '#F0468F'] as const,
} as const;
