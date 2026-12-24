// Turns the cut-out menu photos in ./photos into the 3D food of the opening: `node scripts/show-models/build.mjs`.
// Each silhouette is inflated into a closed solid, its crust is pushed in and out by the photo's own light and dark,
// and the photo is evened out so three.js can light it. Writes public/images/show/{food.bin,*.webp}.
import fs from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';

const from = fileURLToPath(new URL('./photos/', import.meta.url));
const to = fileURLToPath(new URL('../../public/images/show/', import.meta.url));
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (v, a, b) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

async function read(name) {
  const { data, info } = await sharp(`${from}${name}.webp`).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  return { data, w: info.width, h: info.height };
}
const blur = async (plane, w, h, sigma) => {
  const out = await sharp(Buffer.from(plane.map((v) => clamp(v) * 255)), { raw: { width: w, height: h, channels: 1 } }).blur(sigma).toColourspace('b-w').raw().toBuffer();
  return Float32Array.from(out, (v) => v / 255);
};
const luma = (d, i) => (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) / 255;

/** Evens out the photo's own lighting and carries its colours past the silhouette. */
async function even({ data, w, h }, alpha, strength) {
  const inside = Float32Array.from(alpha, (a) => (a > 0.9 ? 1 : 0));
  const light = Float32Array.from(inside, (a, i) => a * luma(data, i * 4));
  const [soft, weight] = [await blur(light, w, h, 22), await blur(inside, w, h, 22)];
  let mean = 0; let count = 0;
  for (let i = 0; i < w * h; i += 1) if (inside[i]) { mean += light[i]; count += 1; }
  mean /= count;
  const out = Buffer.alloc(w * h * 3);
  const planes = [0, 1, 2].map((c) => Float32Array.from(inside, (a, i) => {
    if (!a) return 0;
    const gain = (mean / Math.max(0.12, soft[i] / Math.max(0.05, weight[i]))) ** strength;
    return clamp((data[i * 4 + c] / 255) * gain);
  }));
  const near = await blur(inside, w, h, 4);
  const far = await blur(inside, w, h, 30);
  for (const [c, plane] of planes.entries()) {
    const [a, b] = [await blur(plane, w, h, 4), await blur(plane, w, h, 30)];
    for (let i = 0; i < w * h; i += 1) out[i * 3 + c] = 255 * (inside[i] ? plane[i] : near[i] > 0.06 ? clamp(a[i] / near[i]) : far[i] > 0.02 ? clamp(b[i] / far[i]) : 0.6);
  }
  return out;
}

/** A closed solid whose outline is the silhouette and whose cross-section is close to round. */
function inflate(alpha, w, h, fullness) {
  const step = Math.max(w, h) / 104;
  const nx = Math.ceil(w / step) + 6; const ny = Math.ceil(h / step) + 6;
  const mask = new Float32Array(nx * ny);
  for (let y = 0; y < ny; y += 1) for (let x = 0; x < nx; x += 1) {
    const px = Math.round((x - 3) * step); const py = Math.round((y - 3) * step);
    mask[y * nx + x] = px >= 0 && py >= 0 && px < w && py < h && alpha[py * w + px] > 0.5 ? 1 : 0;
  }
  const u = new Float32Array(nx * ny);
  for (let pass = 0; pass < 900; pass += 1) for (let y = 1; y < ny - 1; y += 1) for (let x = 1; x < nx - 1; x += 1) {
    const i = y * nx + x;
    if (mask[i]) u[i] += 1.85 * ((u[i - 1] + u[i + 1] + u[i - nx] + u[i + nx] + fullness) / 4 - u[i]);
  }
  const deep = Math.ceil(Math.sqrt(u.reduce((a, b) => Math.max(a, b), 0))) + 2;
  const nz = deep * 2 + 1;
  const field = (x, y, z) => { const i = y * nx + x; return (mask[i] ? u[i] + 0.6 : -1.5) - (z - deep) ** 2; };
  // Surface nets
  const at = new Int32Array(nx * ny * nz).fill(-1);
  const id = (x, y, z) => (z * ny + y) * nx + x;
  const points = []; const index = [];
  for (let z = 0; z < nz - 1; z += 1) for (let y = 0; y < ny - 1; y += 1) for (let x = 0; x < nx - 1; x += 1) {
    let n = 0; const sum = [0, 0, 0];
    const f = (a, b, c) => field(x + a, y + b, z + c);
    for (const [a, b] of EDGES) {
      const fa = f(...a); const fb = f(...b);
      if ((fa > 0) === (fb > 0)) continue;
      const t = fa / (fa - fb); n += 1;
      for (let k = 0; k < 3; k += 1) sum[k] += a[k] + (b[k] - a[k]) * t;
    }
    if (!n) continue;
    at[id(x, y, z)] = points.length / 3;
    points.push((x + sum[0] / n - 3) * step, (y + sum[1] / n - 3) * step, (z + sum[2] / n - deep) * step);
  }
  for (let z = 1; z < nz - 1; z += 1) for (let y = 1; y < ny - 1; y += 1) for (let x = 1; x < nx - 1; x += 1) {
    const here = field(x, y, z) > 0;
    for (const [d, p, q] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]]]) {
      if (here === field(x + d[0], y + d[1], z + d[2]) > 0) continue;
      const v = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([i, j]) => at[id(x - p[0] * i - q[0] * j, y - p[1] * i - q[1] * j, z - p[2] * i - q[2] * j)]);
      // The image's y points down and is flipped later, which also flips the winding.
      if (here) index.push(v[0], v[2], v[1], v[0], v[3], v[2]); else index.push(v[0], v[1], v[2], v[0], v[2], v[3]);
    }
  }
  return { points: Float32Array.from(points), index: Uint32Array.from(index) };
}
const EDGES = [];
for (let a = 0; a < 8; a += 1) for (const bit of [1, 2, 4]) if (!(a & bit)) EDGES.push([a, a | bit].map((v) => [v & 1, (v >> 1) & 1, (v >> 2) & 1]));

function normals(points, index) {
  const out = new Float32Array(points.length);
  for (let i = 0; i < index.length; i += 3) {
    const [a, b, c] = [index[i] * 3, index[i + 1] * 3, index[i + 2] * 3];
    const e = [0, 1, 2].map((k) => points[b + k] - points[a + k]); const f = [0, 1, 2].map((k) => points[c + k] - points[a + k]);
    const n = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
    for (const v of [a, b, c]) for (let k = 0; k < 3; k += 1) out[v + k] += n[k];
  }
  for (let i = 0; i < out.length; i += 3) { const l = Math.hypot(out[i], out[i + 1], out[i + 2]) || 1; for (let k = 0; k < 3; k += 1) out[i + k] /= l; }
  return out;
}

const above = (line) => (x, y) => { for (let i = 1; i < line.length; i += 1) if (x <= line[i][0]) { const [a, b] = [line[i - 1], line[i]]; return y < a[1] + ((b[1] - a[1]) * (x - a[0])) / (b[0] - a[0]); } return false; };
// photo, how much of its lighting to remove, roundness, crust depth, texture patch for the sides [x, y, size], and pixels to leave out
const SOLIDS = {
  drum: ['drum', 0.4, 2.5, 5, [140, 150, 116]],
  thigh: ['thigh', 0.4, 2.4, 5, null],
  strip: ['strip', 0.35, 2.2, 5, null, above([[0, 34], [60, 26], [130, 42], [200, 50], [250, 68], [300, 97], [350, 137], [386, 168]])],
  bun: ['bread', 0.45, 2.3, 1, [320, 80, 104], (x, y) => { const line = [[30, 226], [80, 219], [130, 231], [180, 261], [225, 309], [265, 359], [290, 400], [326, 497]]; return y < 30 ? x < 222 : line.some(([b, right], i) => i > 0 && y >= line[i - 1][0] && y <= b && x < line[i - 1][1] + ((right - line[i - 1][1]) * (y - line[i - 1][0])) / (b - line[i - 1][0])); }],
};
const TILES = { drum: 'crust', bun: 'bake' };

await MeshoptSimplifier.ready;
const header = {}; const chunks = []; let offset = 0;
const add = (array) => { const buffer = Buffer.from(array.buffer, array.byteOffset, array.byteLength); const start = offset; const pad = (4 - (buffer.length % 4)) % 4; chunks.push(buffer, Buffer.alloc(pad)); offset += buffer.length + pad; return [start, array.length]; };
let crust = null;
for (const [name, [file, strength, fullness, depth, tile, skip]] of Object.entries(SOLIDS)) {
  const photo = await read(file);
  let { w, h } = photo;
  let alpha = Float32Array.from({ length: w * h }, (_, i) => (skip?.(i % w, Math.floor(i / w)) ? 0 : photo.data[i * 4 + 3] / 255));
  alpha = Float32Array.from(await blur(alpha, w, h, 2.2), (v) => (v > 0.55 ? 1 : 0));
  let rgb = await even(photo, alpha, strength);
  // Keep only the piece itself, so its size and centre are its own.
  const box = [w, h, 0, 0];
  alpha.forEach((a, i) => { if (a) { const [x, y] = [i % w, Math.floor(i / w)]; box[0] = Math.min(box[0], x); box[1] = Math.min(box[1], y); box[2] = Math.max(box[2], x + 1); box[3] = Math.max(box[3], y + 1); } });
  const [left0, top0] = box; const [cw, ch] = [box[2] - left0, box[3] - top0]; const wide = w;
  alpha = Float32Array.from({ length: cw * ch }, (_, i) => alpha[(Math.floor(i / cw) + top0) * wide + (i % cw) + left0]);
  rgb = await sharp(rgb, { raw: { width: w, height: h, channels: 3 } }).extract({ left: left0, top: top0, width: cw, height: ch }).raw().toBuffer();
  [w, h] = [cw, ch];
  await sharp(rgb, { raw: { width: w, height: h, channels: 3 } }).webp({ quality: 88 }).toFile(`${to}${name}.webp`);
  if (tile) {
    const [left, top, size] = [tile[0] - left0, tile[1] - top0, tile[2]];
    const patch = sharp(rgb, { raw: { width: w, height: h, channels: 3 } }).extract({ left, top, width: size, height: size });
    if (name === 'drum') crust = { size, data: await patch.clone().greyscale().toColourspace('b-w').raw().toBuffer() };
    await patch.resize(256, 256, { kernel: 'lanczos3' }).webp({ quality: 88 }).toFile(`${to}${TILES[name]}.webp`);
  }
  // Push the surface out where the photo is bright and in where it is dark.
  const grey = Float32Array.from({ length: w * h }, (_, i) => luma(rgb, i * 3));
  const [fine, base] = [await blur(grey, w, h, 1.6), await blur(grey, w, h, 9)];
  const relief = (x, y) => { const i = clamp(Math.round(y), 0, h - 1) * w + clamp(Math.round(x), 0, w - 1); return clamp((fine[i] - base[i]) * 4, -1, 1); };
  const mirror = (v, n) => { const m = ((Math.round(v) % (2 * n)) + 2 * n) % (2 * n); return m < n ? m : 2 * n - 1 - m; };
  const side = (a, b) => (crust.data[mirror(b, crust.size) * crust.size + mirror(a, crust.size)] / 255 - 0.5) * 2.2;
  const { points, index } = inflate(alpha, w, h, fullness);
  const n = normals(points, index);
  const longest = Math.max(w, h);
  const solid = new Float32Array(points.length);
  for (let i = 0; i < points.length; i += 3) {
    const [x, y, z] = points.subarray(i, i + 3);
    const facing = smooth(Math.abs(n[i + 2]), 0.3, 0.65);
    const sides = Math.abs(n[i]) > Math.abs(n[i + 1]) ? side(z, y) : side(x, z);
    const push = depth * (facing * relief(x, y) + (1 - facing) * sides);
    solid[i] = (x - n[i] * push * -1 - w / 2) / longest;
    solid[i + 1] = -(y + n[i + 1] * push - h / 2) / longest;
    solid[i + 2] = (z + n[i + 2] * push) / longest;
  }
  const [reduced] = MeshoptSimplifier.simplify(index, solid, 3, 9000 * 3, 0.02);
  const used = new Map(); const ids = Uint16Array.from(reduced, (v) => { if (!used.has(v)) used.set(v, used.size); return used.get(v); });
  const kept = new Float32Array(used.size * 3); for (const [v, i] of used) kept.set(solid.subarray(v * 3, v * 3 + 3), i * 3);
  const bent = normals(kept, ids);
  header[name] = { aspect: [w / longest, h / longest], position: add(Int16Array.from(kept, (v) => Math.round(clamp(v, -1, 1) * 32767))), normal: add(Int8Array.from(bent, (v) => Math.round(v * 127))), index: add(ids) };
  console.log(name, used.size, ids.length / 3);
}
const text = Buffer.from(JSON.stringify(header)); const lead = Buffer.alloc(4); lead.writeUInt32LE(text.length + ((4 - (text.length % 4)) % 4));
await fs.writeFile(`${to}food.bin`, Buffer.concat([lead, text, Buffer.alloc((4 - (text.length % 4)) % 4, 32), ...chunks]));

/** Unrolls printed or moulded sides, and round tops seen at an angle, back into flat pictures. */
async function unwrap(name, file, width, height, where) {
  const { data, w, h } = await read(file);
  const out = Buffer.alloc(width * height * 3);
  for (let y = 0; y < height; y += 1) for (let x = 0; x < width; x += 1) {
    const [px, py] = where((x + 0.5) / width, (y + 0.5) / height);
    const fx = clamp(px, 0, w - 1.01); const fy = clamp(py, 0, h - 1.01); const ix = Math.floor(fx); const iy = Math.floor(fy);
    for (let c = 0; c < 3; c += 1) {
      const p = (i, j) => data[((iy + j) * w + ix + i) * 4 + c];
      out[(y * width + x) * 3 + c] = (p(0, 0) * (1 - fx + ix) + p(1, 0) * (fx - ix)) * (1 - fy + iy) + (p(0, 1) * (1 - fx + ix) + p(1, 1) * (fx - ix)) * (fy - iy);
    }
  }
  await sharp(out, { raw: { width, height, channels: 3 } }).webp({ quality: 90 }).toFile(`${to}${name}.webp`);
}
const around = (u, reach) => (u - 0.5) * 2 * reach;
await unwrap('bucket', 'bucket', 1024, 512, (u, v) => { const a = around(u, 1.44); const r = 311 + (266 - 311) * v; return [320 + r * Math.sin(a), 268 + 279 * v + 37 * Math.cos(a)]; });
await unwrap('can', 'can', 512, 640, (u, v) => { const a = around(u, 1.4); return [114.5 + 107 * Math.sin(a), 34 + 502 * v + 7 * Math.cos(a)]; });
await unwrap('chili-side', 'chili', 512, 192, (u, v) => { const a = around(u, 1.35); const r = 188 + (160 - 188) * v; return [224 + r * Math.sin(a), 140 + 145 * v + 46 * Math.cos(a)]; });
const disc = (cx, cy, rx, ry) => (u, v) => { let [x, y] = [u * 2 - 1, v * 2 - 1]; const l = Math.hypot(x, y); if (l > 0.98) { x *= 0.98 / l; y *= 0.98 / l; } return [cx + x * rx, cy + y * ry]; };
await unwrap('cheddar', 'cheddar', 384, 384, disc(222, 80, 196, 68));
await unwrap('chili', 'chili', 384, 384, disc(223, 97, 184, 70));
await unwrap('barbecue', 'barbecue', 512, 512, disc(268, 184, 256, 176));
