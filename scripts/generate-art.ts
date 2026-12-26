/**
 * Generates all static art for SliceCraft with zero binary dependencies:
 *  - one illustration per menu item (public/images/*.svg)
 *  - favicon + maskable icons (public/favicon.svg, public/icons/*.png)
 *
 *   npm run icons
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { seedMenuItems } from '../server/seedData';

const ROOT = process.cwd();
const IMAGES = path.join(ROOT, 'public', 'images');
const ICONS = path.join(ROOT, 'public', 'icons');

mkdirSync(IMAGES, { recursive: true });
mkdirSync(ICONS, { recursive: true });

const hash = (value: string): number => {
  let result = 0;
  for (let index = 0; index < value.length; index += 1) result = (result * 31 + value.charCodeAt(index)) % 100000;
  return result;
};

const GOLDEN = Math.PI * (3 - Math.sqrt(5));

interface Placed {
  x: number;
  y: number;
  angle: number;
  scale: number;
  color: string;
}

function toppingsFor(seed: string, count: number, palette: string[]): Placed[] {
  const base = hash(seed);
  return Array.from({ length: count }, (_, index) => {
    const radius = 26 + 88 * Math.sqrt((index + 0.6) / count);
    const angle = index * GOLDEN + (base % 17) / 9;
    return {
      x: 300 + Math.cos(angle) * radius,
      y: 300 + Math.sin(angle) * radius,
      angle: (angle * 180) / Math.PI,
      scale: 0.85 + ((base + index * 13) % 11) / 22,
      color: palette[index % palette.length],
    };
  });
}

function pizzaArt(slug: string, accent: string, veg: boolean): string {
  const palette = veg
    ? ['#4E9A51', '#F7DE9B', '#3F7A4A', '#8C2F1E', '#F2C14E', '#6E8B3D']
    : ['#B4462F', '#F7DE9B', '#9C3B24', '#3F7A4A', '#D97150', '#F2C14E'];
  const placed = toppingsFor(slug, 18, palette);

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600" role="img">
  <defs>
    <radialGradient id="bg" cx="30%" cy="20%" r="90%">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.42"/>
      <stop offset="60%" stop-color="#181014" stop-opacity="0.94"/>
      <stop offset="100%" stop-color="#0B0709"/>
    </radialGradient>
    <radialGradient id="dough" cx="36%" cy="30%" r="80%">
      <stop offset="0%" stop-color="#F7DCA8"/><stop offset="62%" stop-color="#E7BE78"/><stop offset="100%" stop-color="#BF8C4E"/>
    </radialGradient>
    <radialGradient id="cheese" cx="34%" cy="28%" r="78%">
      <stop offset="0%" stop-color="#FDEFC0"/><stop offset="70%" stop-color="#F2CE72"/><stop offset="100%" stop-color="#DDAE4E"/>
    </radialGradient>
    <radialGradient id="sauce" cx="50%" cy="50%" r="60%">
      <stop offset="0%" stop-color="#C24427"/><stop offset="100%" stop-color="#8A2A16"/>
    </radialGradient>
    <filter id="shadow" x="-25%" y="-25%" width="150%" height="150%">
      <feDropShadow dx="0" dy="16" stdDeviation="18" flood-color="#000" flood-opacity="0.55"/>
    </filter>
  </defs>
  <rect width="600" height="600" fill="url(#bg)"/>
  <circle cx="300" cy="290" r="205" fill="#000" opacity="0.35" filter="url(#shadow)"/>
  <circle cx="300" cy="286" r="196" fill="url(#dough)"/>
  <circle cx="300" cy="286" r="172" fill="url(#sauce)"/>
  <circle cx="300" cy="286" r="167" fill="url(#cheese)"/>
  ${placed
    .map((topping) => {
      const size = 26 * topping.scale;
      return `<g transform="translate(${topping.x.toFixed(1)} ${((topping.y / 300) * 286).toFixed(1)}) rotate(${topping.angle.toFixed(1)})">
      <ellipse rx="${(size * 0.55).toFixed(1)}" ry="${(size * 0.4).toFixed(1)}" fill="${topping.color}" opacity="0.95"/>
    </g>`;
    })
    .join('\n  ')}
  <circle cx="300" cy="286" r="167" fill="none" stroke="#C98A3F" stroke-width="9" opacity="0.4"/>
  <circle cx="300" cy="286" r="196" fill="none" stroke="#F7DCA8" stroke-width="5" opacity="0.25"/>
</svg>`;
}

function sideArt(slug: string, accent: string): string {
  const placed = toppingsFor(slug, 9, ['#F2C14E', '#E8B84B', '#D9A34A', '#C98A3F']);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600" role="img">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.5"/><stop offset="100%" stop-color="#0B0709"/>
    </linearGradient>
    <linearGradient id="box" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#F6EFE2"/><stop offset="100%" stop-color="#D9C9AE"/>
    </linearGradient>
  </defs>
  <rect width="600" height="600" fill="url(#bg)"/>
  <rect x="98" y="196" width="404" height="252" rx="26" fill="url(#box)" transform="rotate(-4 300 320)"/>
  <rect x="126" y="228" width="348" height="188" rx="18" fill="#E7D9BF" opacity="0.7" transform="rotate(-4 300 320)"/>
  ${placed
    .slice(0, 6)
    .map(
      (topping, index) =>
        `<rect x="${170 + (index % 3) * 96}" y="${272 + Math.floor(index / 3) * 72}" width="68" height="34" rx="12" fill="${topping.color}" transform="rotate(${(index % 2 === 0 ? -6 : 7)} ${200 + index * 10} 300)"/>`,
    )
    .join('\n  ')}
</svg>`;
}

function drinkArt(slug: string, accent: string): string {
  const placed = toppingsFor(slug, 5, ['#F6F2EB', '#E8DCC8', accent]);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600" role="img">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.55"/><stop offset="100%" stop-color="#0B0709"/>
    </linearGradient>
    <linearGradient id="cup" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.9"/><stop offset="100%" stop-color="${accent}" stop-opacity="0.85"/>
    </linearGradient>
  </defs>
  <rect width="600" height="600" fill="url(#bg)"/>
  <path d="M212 170 h176 l-22 300 a24 24 0 0 1 -24 22 h-84 a24 24 0 0 1 -24 -22 Z" fill="url(#cup)"/>
  <path d="M222 232 h156 l-16 224 a18 18 0 0 1 -18 16 h-88 a18 18 0 0 1 -18 -16 Z" fill="#0B0709" opacity="0.28"/>
  <rect x="196" y="132" width="208" height="34" rx="16" fill="#F6F2EB" opacity="0.92"/>
  <line x1="352" y1="128" x2="392" y2="60" stroke="#F6F2EB" stroke-width="12" stroke-linecap="round" opacity="0.85"/>
  ${placed
    .map((topping) => `<circle cx="${topping.x.toFixed(0)}" cy="${(topping.y * 0.85 + 60).toFixed(0)}" r="${(16 * topping.scale).toFixed(0)}" fill="#FFFFFF" opacity="0.35"/>`)
    .join('\n  ')}
</svg>`;
}

function dessertArt(slug: string, accent: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600" role="img">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="${accent}" stop-opacity="0.55"/><stop offset="100%" stop-color="#0B0709"/>
    </linearGradient>
    <radialGradient id="cake" cx="34%" cy="26%" r="80%">
      <stop offset="0%" stop-color="#8B5A34"/><stop offset="100%" stop-color="#3F2417"/>
    </radialGradient>
  </defs>
  <rect width="600" height="600" fill="url(#bg)"/>
  <ellipse cx="300" cy="452" rx="176" ry="30" fill="#000" opacity="0.4"/>
  <path d="M164 300 a136 96 0 0 0 272 0 v-30 a136 96 0 0 1 -272 0 Z" fill="url(#cake)"/>
  <ellipse cx="300" cy="268" rx="136" ry="52" fill="#5A3620"/>
  <ellipse cx="300" cy="258" rx="104" ry="34" fill="#F6E3C4" opacity="0.9"/>
  <circle cx="300" cy="252" r="26" fill="#2A1710"/>
  ${toppingsFor(slug, 6, ['#F6F2EB', '#C08B4F', '#8B5A34'])
    .map((topping) => `<circle cx="${(topping.x * 0.8 + 60).toFixed(0)}" cy="${(topping.y * 0.5 + 150).toFixed(0)}" r="4" fill="#F6F2EB" opacity="0.5"/>`)
    .join('\n  ')}
</svg>`;
}

let written = 0;
for (const item of seedMenuItems) {
  const art =
    item.category === 'pizza'
      ? pizzaArt(item.slug, item.accent, item.veg)
      : item.category === 'sides'
        ? sideArt(item.slug, item.accent)
        : item.category === 'drinks'
          ? drinkArt(item.slug, item.accent)
          : dessertArt(item.slug, item.accent);
  const filename = item.image.replace(/^\/images\//, '');
  writeFileSync(path.join(IMAGES, filename), art);
  written += 1;
}

// ---- favicon
const favicon = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="64" height="64">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#FF8A4C"/><stop offset="100%" stop-color="#D63C1B"/></linearGradient></defs>
  <rect width="64" height="64" rx="16" fill="url(#g)"/>
  <path d="M32 12 14 52h36L32 12Z" fill="#F7DCA8"/>
  <path d="M32 18 19 48h26L32 18Z" fill="#F2CE72"/>
  <circle cx="32" cy="32" r="3.4" fill="#B4462F"/>
  <circle cx="27" cy="42" r="3" fill="#3F7A4A"/>
  <circle cx="37" cy="42" r="3" fill="#B4462F"/>
</svg>`;
writeFileSync(path.join(ROOT, 'public', 'favicon.svg'), favicon);

// ---- PNG encoding (no dependencies)
function crc32(buffer: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of buffer) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const typeBuffer = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([typeBuffer, data])), 0);
  return Buffer.concat([length, typeBuffer, data, crc]);
}

function encodePng(width: number, height: number, pixels: Buffer): Buffer {
  const header = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y += 1) {
    raw[y * (width * 4 + 1)] = 0;
    pixels.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  return Buffer.concat([
    header,
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

function drawIcon(size: number, maskable: boolean): Buffer {
  const pixels = Buffer.alloc(size * size * 4);
  const center = size / 2;
  const radius = maskable ? size * 0.5 : size * 0.46;
  const pizzaRadius = maskable ? size * 0.33 : size * 0.36;

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const index = (y * size + x) * 4;
      const dx = x - center;
      const dy = y - center;
      const distance = Math.sqrt(dx * dx + dy * dy);
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      if (maskable || distance <= radius) {
        // background: warm radial gradient
        const t = Math.min(1, distance / radius);
        r = Math.round(255 - t * 90);
        g = Math.round(120 - t * 60);
        b = Math.round(48 - t * 30);
        a = maskable ? 255 : Math.round(255 * Math.min(1, (radius - distance) / (size * 0.02) + 1));
        // pizza disc
        if (distance <= pizzaRadius) {
          const inner = distance / pizzaRadius;
          // crust ring
          if (inner > 0.86) {
            r = 214;
            g = 158;
            b = 88;
          } else {
            r = Math.round(245 - inner * 20);
            g = Math.round(206 - inner * 40);
            b = Math.round(114 - inner * 40);
          }
          // pepperoni spots
          const spots = [
            [-0.34, -0.3],
            [0.32, -0.34],
            [0.06, 0.34],
            [-0.42, 0.18],
            [0.4, 0.14],
          ];
          for (const [sx, sy] of spots) {
            const px = sx * pizzaRadius;
            const py = sy * pizzaRadius;
            if (Math.hypot(dx - px, dy - py) < pizzaRadius * 0.17) {
              r = 178;
              g = 68;
              b = 45;
            }
          }
          // basil
          for (const [sx, sy] of [[0.16, -0.06], [-0.16, -0.02]]) {
            if (Math.hypot(dx - sx * pizzaRadius, dy - sy * pizzaRadius) < pizzaRadius * 0.1) {
              r = 63;
              g = 122;
              b = 74;
            }
          }
        }
      }

      pixels[index] = r;
      pixels[index + 1] = g;
      pixels[index + 2] = b;
      pixels[index + 3] = a;
    }
  }
  return encodePng(size, size, pixels);
}

for (const [name, size, maskable] of [
  ['icon-192.png', 192, false],
  ['icon-512.png', 512, false],
  ['maskable-512.png', 512, true],
  ['apple-touch-icon.png', 180, false],
  ['favicon-32.png', 32, false],
] as const) {
  writeFileSync(path.join(ICONS, name), drawIcon(size, maskable));
}

console.log(`Generated ${written} menu illustrations, favicon.svg and 5 PNG icons.`);
