import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";

// A cat, caught mid-crime on a keyboard, denying everything.
// Hand-rolled rasterizer + PNG encoder: no external dependencies.
// Scene is drawn at 2x and downsampled for smooth edges.

const W = 1024;
const H = 1024;
const S = 2; // supersampling factor
const SW = W * S;
const SH = H * S;

type RGB = [number, number, number];

const buf = new Uint8ClampedArray(SW * SH * 3);

function blend(px: number, py: number, c: RGB, a: number): void {
  if (px < 0 || py < 0 || px >= SW || py >= SH) return;
  const i = (py * SW + px) * 3;
  buf[i] = buf[i] * (1 - a) + c[0] * a;
  buf[i + 1] = buf[i + 1] * (1 - a) + c[1] * a;
  buf[i + 2] = buf[i + 2] * (1 - a) + c[2] * a;
}

// Generic shape fill: test() works in 1024-space coordinates.
function fill(
  minX: number, minY: number, maxX: number, maxY: number,
  test: (x: number, y: number) => boolean,
  c: RGB, a = 1,
): void {
  const x0 = Math.max(0, Math.floor(minX * S));
  const y0 = Math.max(0, Math.floor(minY * S));
  const x1 = Math.min(SW - 1, Math.ceil(maxX * S));
  const y1 = Math.min(SH - 1, Math.ceil(maxY * S));
  for (let py = y0; py <= y1; py++) {
    const y = (py + 0.5) / S;
    for (let px = x0; px <= x1; px++) {
      const x = (px + 0.5) / S;
      if (test(x, y)) blend(px, py, c, a);
    }
  }
}

function ellipse(cx: number, cy: number, rx: number, ry: number, c: RGB, a = 1, rot = 0): void {
  const cos = Math.cos(rot);
  const sin = Math.sin(rot);
  const r = Math.max(rx, ry);
  fill(cx - r, cy - r, cx + r, cy + r, (x, y) => {
    const dx = x - cx;
    const dy = y - cy;
    const u = (dx * cos + dy * sin) / rx;
    const v = (-dx * sin + dy * cos) / ry;
    return u * u + v * v <= 1;
  }, c, a);
}

function polygon(points: Array<[number, number]>, c: RGB, a = 1): void {
  const xs = points.map((p) => p[0]);
  const ys = points.map((p) => p[1]);
  fill(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (x, y) => {
    let inside = false;
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [xi, yi] = points[i];
      const [xj, yj] = points[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
        inside = !inside;
      }
    }
    return inside;
  }, c, a);
}

function capsule(x1: number, y1: number, x2: number, y2: number, r: number, c: RGB, a = 1): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy || 1;
  fill(
    Math.min(x1, x2) - r, Math.min(y1, y2) - r,
    Math.max(x1, x2) + r, Math.max(y1, y2) + r,
    (x, y) => {
      let t = ((x - x1) * dx + (y - y1) * dy) / len2;
      t = Math.max(0, Math.min(1, t));
      const ex = x - (x1 + t * dx);
      const ey = y - (y1 + t * dy);
      return ex * ex + ey * ey <= r * r;
    },
    c, a,
  );
}

function roundedRect(x: number, y: number, w: number, h: number, r: number, c: RGB, a = 1): void {
  fill(x, y, x + w, y + h, (px, py) => {
    const qx = Math.max(x + r - px, 0, px - (x + w - r));
    const qy = Math.max(y + r - py, 0, py - (y + h - r));
    return qx * qx + qy * qy <= r * r;
  }, c, a);
}

// Deterministic pseudo-random for gibberish marks.
let seed = 1234567;
function rnd(): number {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
}

// ---- palette ----
const fur: RGB = [238, 154, 74];
const furDark: RGB = [205, 112, 46];
const furLight: RGB = [252, 205, 150];
const cream: RGB = [255, 240, 219];
const pink: RGB = [244, 130, 150];
const ink: RGB = [38, 30, 34];

// ---- background: dim room, vignette-ish gradient ----
for (let py = 0; py < SH; py++) {
  const t = py / SH;
  const c: RGB = [
    Math.round(24 + 30 * t),
    Math.round(28 + 26 * t),
    Math.round(52 + 30 * (1 - t)),
  ];
  for (let px = 0; px < SW; px++) blend(px, py, c, 1);
}

// ---- monitor with glowing gibberish ----
roundedRect(70, 52, 884, 520, 34, [16, 20, 30]); // bezel
roundedRect(92, 74, 840, 476, 24, [10, 42, 52]); // screen glass
roundedRect(92, 74, 840, 476, 24, [64, 224, 208], 0.10); // glow wash
// title bar dots
ellipse(128, 104, 10, 10, [244, 110, 110]);
ellipse(160, 104, 10, 10, [250, 204, 21]);
ellipse(192, 104, 10, 10, [74, 222, 128]);
// gibberish: rows of glowing pseudo-letter squiggles
const glyphColors: RGB[] = [
  [94, 234, 212], [125, 211, 252], [190, 242, 100], [253, 224, 71],
];
for (let row = 0; row < 9; row++) {
  const y = 152 + row * 44;
  let x = 128 + (row % 3) * 36;
  while (x < 860) {
    const w = 14 + rnd() * 42;
    const c = glyphColors[Math.floor(rnd() * glyphColors.length)];
    // a little squiggle: two short capsules at angles
    capsule(x, y + rnd() * 6 - 3, x + w * 0.55, y - 6 + rnd() * 8, 4.5, c, 0.9);
    capsule(x + w * 0.45, y + 5, x + w, y - 4 + rnd() * 8, 4.5, c, 0.9);
    if (rnd() < 0.3) ellipse(x + w + 8, y - 8, 4, 4, c, 0.9); // stray dot
    x += w + 20 + rnd() * 26;
  }
}
// one alarming red squiggle, freshly sent
capsule(700, 512, 800, 498, 6, [248, 113, 113], 0.95);
capsule(790, 516, 880, 504, 6, [248, 113, 113], 0.95);

// ---- desk ----
polygon([[0, 800], [1024, 800], [1024, 1024], [0, 1024]], [74, 52, 44]);
polygon([[0, 800], [1024, 800], [1024, 824], [0, 824]], [96, 68, 56]);

// ---- keyboard (foreground, slight perspective) ----
polygon([[58, 806], [966, 806], [1010, 1024], [14, 1024]], [30, 32, 44]);
polygon([[74, 818], [950, 818], [986, 1012], [38, 1012]], [44, 48, 66]);
const keyRows = [
  { y: 830, h: 34, n: 13, x0: 96, x1: 928 },
  { y: 874, h: 38, n: 13, x0: 86, x1: 938 },
  { y: 922, h: 42, n: 12, x0: 74, x1: 950 },
  { y: 974, h: 44, n: 9, x0: 62, x1: 962 },
];
for (const row of keyRows) {
  const kw = (row.x1 - row.x0) / row.n;
  for (let i = 0; i < row.n; i++) {
    const kx = row.x0 + i * kw + 4;
    roundedRect(kx, row.y, kw - 8, row.h, 8, [24, 26, 38]);
    roundedRect(kx, row.y, kw - 8, row.h - 7, 8, [88, 96, 124]);
    // faint legend mark
    capsule(kx + kw * 0.3, row.y + row.h * 0.38, kx + kw * 0.58, row.y + row.h * 0.38, 3, [196, 204, 228], 0.75);
  }
}

// ---- tail curling in from the left ----
capsule(120, 880, 210, 760, 34, furDark);
capsule(210, 760, 300, 720, 30, fur);
capsule(268, 728, 316, 714, 26, furDark);

// ---- body ----
ellipse(512, 830, 300, 250, fur);
ellipse(512, 880, 205, 180, furLight); // belly/chest

// ---- ears (behind head) ----
polygon([[268, 300], [300, 96], [452, 196]], fur);
polygon([[756, 300], [724, 96], [572, 196]], fur);
polygon([[302, 268], [322, 150], [412, 210]], pink);
polygon([[722, 268], [702, 150], [612, 210]], pink);

// ---- head: big, close-up, face carries the gag ----
ellipse(512, 430, 305, 262, fur);
ellipse(512, 540, 205, 140, cream); // muzzle area
// tabby forehead stripes
capsule(452, 196, 458, 268, 13, furDark, 0.85);
capsule(512, 186, 512, 264, 14, furDark, 0.85);
capsule(572, 196, 566, 268, 13, furDark, 0.85);
// cheek stripes (soft, short)
capsule(252, 476, 312, 494, 9, furDark, 0.45);
capsule(772, 476, 712, 494, 9, furDark, 0.45);

// ---- eyes: huge, round, aggressively innocent ----
for (const ex of [398, 626]) {
  ellipse(ex, 424, 74, 84, [255, 255, 255]);
  ellipse(ex + 6, 434, 40, 52, [46, 120, 84]); // iris
  ellipse(ex + 6, 438, 22, 38, ink); // pupil, looking at viewer
  ellipse(ex - 10, 406, 13, 13, [255, 255, 255]); // sparkle
  ellipse(ex + 20, 456, 6, 6, [255, 255, 255], 0.9);
  // raised "who, me?" brows
  capsule(ex - 52, 318, ex + 44, 302, 9, furDark, 0.9);
}

// ---- nose + tiny "o" mouth of denial ----
polygon([[482, 532], [542, 532], [512, 566]], pink);
ellipse(512, 606, 26, 32, [120, 52, 58]); // open o
ellipse(512, 618, 16, 16, pink); // tongue hint
capsule(512, 566, 512, 580, 5, ink, 0.6);

// ---- whiskers ----
for (const sgn of [-1, 1]) {
  capsule(512 + sgn * 120, 540, 512 + sgn * 330, 508, 4, [255, 255, 255], 0.85);
  capsule(512 + sgn * 124, 566, 512 + sgn * 338, 570, 4, [255, 255, 255], 0.85);
  capsule(512 + sgn * 116, 592, 512 + sgn * 318, 632, 4, [255, 255, 255], 0.8);
}

// ---- raised paw: palm-out denial (right side) ----
capsule(700, 760, 838, 586, 62, fur); // arm
ellipse(852, 520, 88, 102, fur, 1, 0.25); // palm
ellipse(852, 548, 44, 40, pink); // main pad
for (const [tx, ty] of [[792, 452], [838, 428], [886, 434], [922, 470]] as Array<[number, number]>) {
  ellipse(tx, ty, 24, 30, fur);
  ellipse(tx, ty + 4, 13, 16, pink);
}

// ---- guilt details: sweat drop + the key being pressed right now ----
polygon([[806, 238], [772, 312], [840, 312]], [125, 211, 252], 0.95);
ellipse(806, 316, 34, 30, [125, 211, 252], 0.95);
ellipse(794, 304, 10, 12, [255, 255, 255], 0.9);
// glowing key trapped under the planted paw, mid-send —
// halo deliberately wider than the paw so the press reads clearly
ellipse(308, 922, 150, 92, [250, 204, 21], 0.35);
roundedRect(222, 884, 176, 76, 14, [250, 204, 21], 0.65);
roundedRect(240, 894, 140, 56, 12, [253, 224, 71], 0.85);

// ---- planted paw: still on the keys (left foreground) ----
capsule(360, 740, 318, 872, 66, fur); // arm down to keyboard
ellipse(308, 912, 104, 72, fur, 1, -0.12); // paw squashing keys
for (const tx of [238, 292, 346, 398]) {
  ellipse(tx, 962, 27, 34, fur);
  capsule(tx, 936, tx, 972, 4, furDark, 0.8); // toe separations
}

// ---- downsample 2x -> 1024x1024 ----
const raw = Buffer.alloc(H * (1 + W * 3));
for (let y = 0; y < H; y++) {
  const rowStart = y * (1 + W * 3);
  raw[rowStart] = 0; // filter: none
  for (let x = 0; x < W; x++) {
    let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < S; dy++) {
      for (let dx = 0; dx < S; dx++) {
        const i = ((y * S + dy) * SW + (x * S + dx)) * 3;
        r += buf[i]; g += buf[i + 1]; b += buf[i + 2];
      }
    }
    const o = rowStart + 1 + x * 3;
    raw[o] = Math.round(r / (S * S));
    raw[o + 1] = Math.round(g / (S * S));
    raw[o + 2] = Math.round(b / (S * S));
  }
}

// ---- PNG encoder (CRC32 + zlib) ----
const crcTable = new Int32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  crcTable[n] = c;
}
function crc32(data: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    c = crcTable[(c ^ data[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([len, body, crc]);
}

const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(W, 0);
ihdr.writeUInt32BE(H, 4);
ihdr[8] = 8; // bit depth
ihdr[9] = 2; // color type: RGB
ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

const png = Buffer.concat([
  Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
  chunk("IHDR", ihdr),
  chunk("IDAT", deflateSync(raw, { level: 9 })),
  chunk("IEND", Buffer.alloc(0)),
]);

try {
  mkdirSync("/output", { recursive: true });
  writeFileSync("/output/entry.png", png);
} catch {
  writeFileSync("./entry.png", png);
}

console.log(`entry.png ${W}x${H} ${png.length} bytes`);
