/**
 * Renders the app icons from public/favicon.svg with the Chromium that Playwright already installs,
 * so no image tool is needed: the PNGs of the web manifest and the iOS home screen, and the icons
 * of the desktop apps (docs/desktop.md §4).
 *
 *   node scripts/render-icons.ts
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium, type Page } from '@playwright/test';

interface Variant {
  file: string;
  size: number;
  /** Share of the edge length the logo takes. */
  scale: number;
  /** Full-bleed background; null keeps the corners transparent. */
  background: string | null;
}

// The square of the mark: maskable and iOS icons fill the whole area with it.
const BACKGROUND = '#2a1466';
const VARIANTS: Variant[] = [
  { file: 'icon-192.png', size: 192, scale: 1, background: null },
  { file: 'icon-512.png', size: 512, scale: 1, background: null },
  // Maskable icons get cropped to a circle of 80 % diameter. The square of the mark has the
  // background color, so only the play symbol counts; it stays well inside the circle.
  { file: 'icon-maskable-512.png', size: 512, scale: 0.84, background: BACKGROUND },
  // iOS fills transparent areas with black and rounds the corners itself.
  { file: 'apple-touch-icon.png', size: 180, scale: 0.9, background: BACKGROUND },
];

// Windows and Linux show the mark as it is, like the web icons. On macOS the square takes 824 of
// 1024 px (Apple's icon grid); it fills 44 of the logo's 48 units, hence 824 / 1024 * 48 / 44.
const WINDOWS_SIZES = [16, 20, 24, 32, 40, 48, 64, 256];
const MACOS_SCALE = 0.878;
// Type codes of the PNG images in an .icns, as Apple's iconutil writes them.
const MACOS_TYPES: [type: string, size: number][] = [
  ['icp4', 16],
  ['ic11', 32],
  ['icp5', 32],
  ['ic12', 64],
  ['ic07', 128],
  ['ic13', 256],
  ['ic08', 256],
  ['ic14', 512],
  ['ic09', 512],
  ['ic10', 1024],
];

const root = join(import.meta.dirname, '..');
const logo = readFileSync(join(root, 'public', 'favicon.svg'), 'utf8');
const outDir = join(root, 'public', 'icons');
const packaging = join(root, 'desktop', 'packaging');
mkdirSync(outDir, { recursive: true });

async function render(
  page: Page,
  size: number,
  scale: number,
  background: string | null,
): Promise<Buffer> {
  const logoSize = Math.round(size * scale);
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(
    `<body style="margin:0;display:grid;place-items:center;width:${String(size)}px;` +
      `height:${String(size)}px;background:${background ?? 'transparent'}">` +
      logo.replace('<svg ', `<svg width="${String(logoSize)}" height="${String(logoSize)}" `) +
      '</body>',
  );
  return page.screenshot({ omitBackground: background === null });
}

/** The logo's pixels at the given size: RGBA, rows from the top. */
async function pixels(page: Page, size: number): Promise<Buffer> {
  const rgba = await page.evaluate(
    async ({ svg, size }) => {
      const image = new Image();
      image.src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('No 2D canvas');
      context.drawImage(image, 0, 0, size, size);
      return Array.from(context.getImageData(0, 0, size, size).data);
    },
    { svg: logo, size },
  );
  return Buffer.from(rgba);
}

/** An icon image as a 32-bit bitmap: header, BGRA rows from the bottom, transparency mask. */
function iconBitmap(size: number, rgba: Buffer): Buffer {
  const maskStride = Math.ceil(size / 32) * 4;
  const header = Buffer.alloc(40);
  header.writeUInt32LE(40, 0);
  header.writeInt32LE(size, 4);
  header.writeInt32LE(size * 2, 8); // the color rows and the mask rows
  header.writeUInt16LE(1, 12);
  header.writeUInt16LE(32, 14);
  const color = Buffer.alloc(size * size * 4);
  const mask = Buffer.alloc(maskStride * size);
  for (let y = 0; y < size; y++) {
    const row = size - 1 - y;
    for (let x = 0; x < size; x++) {
      const [r = 0, g = 0, b = 0, a = 0] = rgba.subarray((y * size + x) * 4);
      color.set([b, g, r, a], (row * size + x) * 4);
      const bit = row * maskStride + (x >> 3);
      if (a === 0) mask.writeUInt8(mask.readUInt8(bit) | (0x80 >> (x & 7)), bit);
    }
  }
  return Buffer.concat([header, color, mask]);
}

/** An .ico of bitmaps or PNG images (Windows reads PNG since Vista, some other readers only at 256 px). */
function icoFile(images: { size: number; data: Buffer }[]): Buffer {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, index) => {
    const entry = 6 + 16 * index;
    header.writeUInt8(size % 256, entry); // 0 stands for 256
    header.writeUInt8(size % 256, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(32, entry + 6);
    header.writeUInt32LE(data.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((image) => image.data)]);
}

/** An .icns made of PNG images: a header, then type code, length and data per image. */
function icnsFile(images: { type: string; png: Buffer }[]): Buffer {
  const chunk = (type: string, data: Buffer[]) => {
    const head = Buffer.alloc(8);
    head.write(type, 0, 'latin1');
    head.writeUInt32BE(8 + data.reduce((sum, part) => sum + part.length, 0), 4);
    return Buffer.concat([head, ...data]);
  };
  return chunk(
    'icns',
    images.map(({ type, png }) => chunk(type, [png])),
  );
}

const browser = await chromium.launch();
try {
  const page = await browser.newPage({ deviceScaleFactor: 1 });
  for (const variant of VARIANTS) {
    const png = await render(page, variant.size, variant.scale, variant.background);
    writeFileSync(join(outDir, variant.file), png);
    console.log(`${variant.file}: ${String(variant.size)} px`);
  }

  // Bitmaps below 256 px, PNG at 256 px, as in Windows' own icons.
  const windows: { size: number; data: Buffer }[] = [];
  for (const size of WINDOWS_SIZES) {
    const data =
      size < 256 ? iconBitmap(size, await pixels(page, size)) : await render(page, size, 1, null);
    windows.push({ size, data });
  }
  writeFileSync(join(packaging, 'windows', 'jellymorph.ico'), icoFile(windows));
  console.log(`jellymorph.ico: ${WINDOWS_SIZES.join(', ')} px`);

  const macos = new Map<number, Buffer>();
  for (const [, size] of MACOS_TYPES) {
    if (!macos.has(size)) macos.set(size, await render(page, size, MACOS_SCALE, null));
  }
  const icns = MACOS_TYPES.map(([type, size]) => ({
    type,
    png: macos.get(size) ?? Buffer.alloc(0),
  }));
  writeFileSync(join(packaging, 'macos', 'jellymorph.icns'), icnsFile(icns));
  console.log('jellymorph.icns: 16 to 1024 px');

  writeFileSync(join(packaging, 'linux', 'jellymorph.png'), await render(page, 512, 1, null));
  console.log('linux/jellymorph.png: 512 px');
} finally {
  await browser.close();
}
