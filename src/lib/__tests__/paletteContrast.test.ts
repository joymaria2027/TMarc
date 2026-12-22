import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

/**
 * The palette is a contract, not a mood: every semantic pair the app actually
 * renders must clear WCAG AA. Values are read from src/index.css itself (no
 * mirrored copy), so changing a token is checked the moment it changes.
 *
 * Text pairs need 4.5:1; the focus ring needs 3:1 (WCAG 1.4.11).
 */
const css = readFileSync(resolve(process.cwd(), 'src/index.css'), 'utf8');

type Rgb = { r: number; g: number; b: number };

function block(selector: string): string {
  const start = css.indexOf(selector);
  if (start === -1) throw new Error(`Missing block ${selector} in index.css`);
  const open = css.indexOf('{', start);
  let depth = 0;
  for (let i = open; i < css.length; i++) {
    if (css[i] === '{') depth++;
    else if (css[i] === '}') {
      depth--;
      if (depth === 0) return css.slice(open + 1, i);
    }
  }
  throw new Error(`Unbalanced block ${selector}`);
}

function tokens(selector: string): Record<string, Rgb> {
  const out: Record<string, Rgb> = {};
  const re = /--([\w-]+):\s*([\d.]+)\s+([\d.]+)%\s+([\d.]+)%\s*;/g;
  for (const m of block(selector).matchAll(re)) {
    out[m[1]] = hsl(Number(m[2]), Number(m[3]), Number(m[4]));
  }
  return out;
}

function hsl(h: number, s: number, l: number): Rgb {
  const sat = s / 100;
  const light = l / 100;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const [r1, g1, b1] =
    hp < 1 ? [c, x, 0] :
    hp < 2 ? [x, c, 0] :
    hp < 3 ? [0, c, x] :
    hp < 4 ? [0, x, c] :
    hp < 5 ? [x, 0, c] : [c, 0, x];
  const m = light - c / 2;
  return { r: (r1 + m) * 255, g: (g1 + m) * 255, b: (b1 + m) * 255 };
}

function luminance({ r, g, b }: Rgb): number {
  const f = (v: number) => {
    v /= 255;
    return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
}

function contrast(a: Rgb, b: Rgb): number {
  const l1 = luminance(a);
  const l2 = luminance(b);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

/** [foreground, background, minimum] pairs that the UI really renders. */
const PAIRS: Array<[string, string, number]> = [
  // Core text
  ['foreground', 'background', 4.5],
  ['card-foreground', 'card', 4.5],
  ['popover-foreground', 'popover', 4.5],
  ['muted-foreground', 'background', 4.5],
  ['muted-foreground', 'muted', 4.5],
  // Committed colors used as text on the page
  ['primary', 'background', 4.5],
  ['accent', 'background', 4.5],
  ['destructive', 'background', 4.5],
  ['success', 'background', 4.5],
  ['warning', 'background', 4.5],
  ['info', 'background', 4.5],
  // Filled components
  ['primary-foreground', 'primary', 4.5],
  ['secondary-foreground', 'secondary', 4.5],
  ['accent-foreground', 'accent', 4.5],
  ['destructive-foreground', 'destructive', 4.5],
  ['warning-foreground', 'warning', 4.5],
  ['success-foreground', 'success', 4.5],
  ['info-foreground', 'info', 4.5],
  // The ink shell
  ['sidebar-foreground', 'sidebar-background', 4.5],
  ['sidebar-primary-foreground', 'sidebar-primary', 4.5],
  ['sidebar-accent-foreground', 'sidebar-accent', 4.5],
  // Non-text: focus indicator
  ['ring', 'background', 3],
];

describe.each([
  ['light', ':root'],
  ['dark', '.dark'],
])('%s palette meets WCAG AA', (theme, selector) => {
  // Tokens a theme does not override inherit from :root.
  const palette = { ...tokens(':root'), ...tokens(selector) };

  it.each(PAIRS)('%s on %s', (fg, bg, min) => {
    expect(palette[fg], `${theme} defines --${fg}`).toBeDefined();
    expect(palette[bg], `${theme} defines --${bg}`).toBeDefined();
    const ratio = contrast(palette[fg], palette[bg]);
    expect(
      ratio,
      `${theme}: --${fg} on --${bg} is ${ratio.toFixed(2)}:1, needs ${min}:1`
    ).toBeGreaterThanOrEqual(min);
  });
});
