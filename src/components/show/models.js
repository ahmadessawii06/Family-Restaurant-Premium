import {
  BufferAttribute, BufferGeometry, CanvasTexture, Color, Euler, Float32BufferAttribute, LatheGeometry, Matrix4, Object3D, Quaternion, SRGBColorSpace, Texture, TorusGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const BUCKET = { top: 1.36, bottom: 1.02, height: 2.45 };

/** A small seeded generator, so the pile looks the same on every visit. */
export function seeded(seed) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 2147483647;
  };
}

const paint = (geometry, color) => {
  const { r, g, b } = new Color(color);
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  for (let i = 0; i < colors.length; i += 3) { colors[i] = r; colors[i + 1] = g; colors[i + 2] = b; }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  return geometry;
};
// Only the attributes every part shares, un-indexed, so any parts can be merged.
const part = (geometry) => {
  const flat = geometry.index ? geometry.toNonIndexed() : geometry;
  flat.deleteAttribute('uv');
  return flat;
};
const place = (geometry, position, rotation = [0, 0, 0]) => geometry.applyMatrix4(
  new Matrix4().compose(new Vector3(...position), new Quaternion().setFromEuler(new Euler(...rotation)), new Vector3(1, 1, 1)),
);

const lathe = (points, segments = 48) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), segments);

function finish(texture, anisotropy) {
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

/** A menu photo worn directly by a model whose texture coordinates point into it. */
export function photoTexture(photo, anisotropy) {
  const texture = finish(new Texture(photo), anisotropy);
  texture.needsUpdate = true;
  return texture;
}

const TAU = Math.PI * 2;
/** A round surface from its middle out. `shape(r, angle)` gives [x, y, z] and, for a photo, [u, v] measured from its top left. */
function disc(rings, segments, shape) {
  const position = [];
  const uv = [];
  const index = [];
  const add = (r, angle) => {
    const [x, y, z, u = 0, v = 0] = shape(r, angle);
    position.push(x, y, z);
    uv.push(u, 1 - v);
  };
  add(0, 0);
  for (let ring = 1; ring <= rings; ring += 1) {
    for (let s = 0; s < segments; s += 1) {
      add(ring / rings, (s / segments) * TAU);
      const here = 1 + (ring - 1) * segments;
      const next = (s + 1) % segments;
      if (ring === 1) index.push(0, here + next, here + s);
      else index.push(here - segments + s, here - segments + next, here + s, here - segments + next, here + next, here + s);
    }
  }
  return surface(position, uv, index);
}
function surface(position, uv, index) {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(position, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return geometry;
}

/** The menu's cheddar: a black cup, and the sauce piled into a soft peak. Its photo is laid back over the same shape. */
export function cheddarCup() {
  const radius = 0.395;
  const peak = (r) => 0.2 * (1 - r * r) ** 1.35 + 0.035 * Math.exp(-((r / 0.09) ** 2));
  return {
    height: 0.4,
    cup: part(paint(lathe([[0, 0], [0.27, 0], [0.295, 0.015], [0.305, 0.04], [0.375, 0.345], [0.42, 0.352], [0.436, 0.366], [0.436, 0.384], [0.424, 0.396], [0.406, 0.396], [0.392, 0.38], [0.385, 0.34]], 72), '#1b1b1c')),
    sauce: disc(30, 72, (r, angle) => {
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      // Folds left by the spoon, winding in to the peak.
      const fold = 0.011 * Math.sin(angle * 2 + r * 15) * Math.sin(Math.PI * Math.min(1, r * 1.05));
      return [x * radius, 0.374 + (peak(r) + fold) * radius, z * radius, (264 + x * 194) / 523, (163 + z * 68 - peak(r) * 187) / 523];
    }),
  };
}

const RIBS = 44;
/** The menu's sweet chili: a clear ribbed cup, so its wall shows the sauce with the seeds and pepper in it. */
export function chiliCup() {
  const rows = 8;
  const segments = RIBS * 6;
  const position = [];
  const uv = [];
  const index = [];
  for (let row = 0; row <= rows; row += 1) {
    const t = row / rows;
    for (let s = 0; s < segments; s += 1) {
      const angle = (s / segments) * TAU;
      const rounded = t > 0.8 ? 1 - ((t - 0.8) / 0.2) ** 2 * 0.07 : 1;
      const r = (0.4 - t * 0.055) * rounded * (1 + Math.cos(angle * RIBS) * 0.011);
      position.push(Math.cos(angle) * r, 0.33 * (1 - t), Math.sin(angle) * r);
      // The photo shows the front half; the back repeats it mirrored, so there is no seam.
      const turn = Math.asin(Math.sin(angle - Math.PI / 2)) * 0.86;
      uv.push((257 + Math.sin(turn) * (180 - t * 30)) / 519, 1 - (232 + Math.cos(turn) * 58 + t * (133 + Math.cos(turn) * 4)) / 519);
      if (row === rows) continue;
      const a = row * segments + s;
      const b = row * segments + ((s + 1) % segments);
      index.push(a, b, a + segments, b, b + segments, a + segments);
    }
  }
  // Close the bottom, so the cup throws a whole shadow.
  const last = rows * segments;
  for (let s = 1; s < segments - 1; s += 1) index.push(last, last + s, last + s + 1);
  return {
    height: 0.36,
    wall: surface(position, uv, index),
    sauce: disc(16, 72, (r, angle) => {
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const lumps = 0.005 * Math.sin(x * 4.1 + z * 2.3 + Math.sin(z * 3.7) * 1.6) * (1 - r ** 4);
      return [x * 0.392, 0.325 + lumps + r ** 10 * 0.008, z * 0.392, (258 + x * 188) / 519, (195 + z * 80) / 519];
    }),
    rim: lathe([[0.392, 0.32], [0.402, 0.35], [0.452, 0.354], [0.458, 0.348], [0.456, 0.334], [0.45, 0.342], [0.408, 0.338], [0.4, 0.318]], 72),
  };
}

// The barbecue lid's outline: [angle in degrees, distance], round except for the tab that peels it open.
const LID = [[0, 0.985], [22, 0.985], [33, 1.04], [44, 1.23], [52, 1.41], [58, 1.47], [66, 1.4], [74, 1.2], [80, 1.07], [90, 0.985], [360, 0.985]];
export function barbecueCup() {
  const reach = (angle) => {
    const degrees = (angle / TAU) * 360;
    const i = LID.findIndex(([at]) => at > degrees);
    const [from, a] = LID[i - 1];
    const [to, b] = LID[i];
    const t = (degrees - from) / (to - from);
    return a + (b - a) * t * t * (3 - 2 * t);
  };
  return {
    height: 0.36,
    cup: part(paint(lathe([[0, 0], [0.29, 0], [0.325, 0.02], [0.35, 0.07], [0.41, 0.33], [0.462, 0.338], [0.466, 0.35]], 72), '#f4f1ea')),
    lid: disc(26, 144, (share, angle) => {
      const r = share * reach(angle);
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const seal = 0.006 * Math.exp(-(((r - 0.91) / 0.035) ** 2));
      const foil = 0.0016 * Math.sin(x * 23 + z * 9) * Math.sin(z * 19 - x * 6);
      const bend = r > 1 ? (r - 1) ** 1.4 * 0.22 : 0;
      return [x * 0.475, 0.354 + seal + foil - bend, z * 0.475, (320 + x * 266) / 640, (291 + z * 187) / 640];
    }),
  };
}

/** Ketchup in an ordinary dish, white enamel with a navy rim like the site's plates. */
export function ketchupDish() {
  return {
    height: 0.27,
    dish: mergeGeometries([
      part(paint(lathe([[0, 0], [0.34, 0], [0.38, 0.03], [0.6, 0.23], [0.64, 0.25], [0.6, 0.265], [0.5, 0.17], [0.38, 0.09], [0, 0.08]], 72), '#ffffff')),
      part(paint(place(new TorusGeometry(0.625, 0.022, 10, 64), [0, 0.255, 0], [Math.PI / 2, 0, 0]), '#1a1e5a')),
    ]),
    // Thick and poured: an uneven edge that stands up from the dish, and folds where it was spooned.
    sauce: disc(44, 128, (r, angle) => {
      const edge = 0.485 + 0.012 * Math.sin(angle * 3 + 1) + 0.008 * Math.sin(angle * 5 + 2.4) + 0.005 * Math.sin(angle * 9);
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const inner = Math.max(0, 1 - r ** 5);
      const fold = Math.max(0, Math.sin(angle + r * 7.5)) ** 2 * 0.034 * Math.min(1, r * 2.4);
      const lump = 0.009 * Math.sin(x * 5.3 + 1.2) * Math.sin(z * 6.1 + x * 2) + 0.004 * Math.sin(x * 13 - z * 9);
      return [x * edge, 0.148 + 0.066 * Math.sqrt(inner) + (fold + lump) * inner, z * edge];
    }),
  };
}

export const CAN = { radius: 0.31, height: 1.6 };
// The print runs from just above the base to the lid's seam, as on the menu's can.
const PRINT = [0.036, 0.9665];
/** The can from the menu photo, unrolled so it can be wrapped around the can (once in front, once behind). */
export function canTexture(photo, anisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const c = canvas.getContext('2d');
  const scale = photo.naturalWidth / 621;
  const top = 41;
  const shoulder = 66;
  const bottom = 572;
  const split = ((shoulder - top) / (bottom - top)) * 1024;
  for (let x = 0; x < 512; x += 1) {
    // Stay off the photo's outer edge, where the print is too squeezed to unroll, and follow the narrower neck.
    const turn = Math.sin(((x + 0.5) / 512 - 0.5) * Math.PI);
    for (const offset of [0, 512]) {
      c.drawImage(photo, (310.5 + turn * 94) * scale, top * scale, scale, (shoulder - top) * scale, x + offset, 0, 1, split + 1);
      c.drawImage(photo, (310.5 + turn * 106) * scale, shoulder * scale, scale, (bottom - shoulder) * scale, x + offset, split, 1, 1024 - split);
    }
  }
  return finish(new CanvasTexture(canvas), anisotropy);
}
// Radius up the can, measured from the model its lid comes from.
const CAN_WALL = [[0.036, 0.957], [0.041, 0.975], [0.046, 0.992], [0.056, 1], [0.12, 1], [0.93, 1], [0.936, 0.995], [0.945, 0.98], [0.952, 0.968], [0.96, 0.95], [0.9665, 0.935]];
const CAN_BASE = [[0.033, 0], [0.033, 0.2], [0.023, 0.45], [0.008, 0.63], [0, 0.71], [0, 0.79], [0.006, 0.85], [0.019, 0.9], [0.036, 0.957]];
export function canGeometry() {
  const line = (points) => points.map(([y, r]) => [r * CAN.radius, (y - 0.5) * CAN.height]);
  const wall = lathe(line(CAN_WALL), 72);
  const { position, uv } = wall.attributes;
  for (let i = 0; i < uv.count; i += 1) uv.setY(i, (position.getY(i) / CAN.height + 0.5 - PRINT[0]) / (PRINT[1] - PRINT[0]));
  return { wall: wall.rotateY(-Math.PI / 2), base: lathe(line(CAN_BASE), 72) };
}

/**
 * Drops fries on a plate one at a time. Each lies on whatever is already under it, so the heap has no fries passing through others.
 * Returns [fry, matrix] pairs.
 */
export function pileFries(sizes, count) {
  const random = seeded(411);
  const cells = 48;
  const width = 1.5;
  const heap = new Float32Array(cells * cells);
  const cell = (x, z) => {
    const i = Math.floor((x / width + 0.5) * cells);
    const j = Math.floor((z / width + 0.5) * cells);
    return i < 0 || j < 0 || i >= cells || j >= cells ? -1 : j * cells + i;
  };
  const steps = Array.from({ length: 13 }, (_, i) => i / 6 - 1);
  const dummy = new Object3D();
  dummy.rotation.order = 'YXZ';
  return Array.from({ length: count }, (_, n) => {
    const fry = n % sizes.length;
    const { length, thick } = sizes[fry];
    let best = null;
    for (let attempt = 0; attempt < 14; attempt += 1) {
      const angle = random() * TAU;
      const out = Math.sqrt(random()) * (0.54 - 0.34 * (n / count));
      const x = Math.cos(angle) * out;
      const z = Math.sin(angle) * out;
      const yaw = random() * TAU;
      const under = steps.map((s) => heap[cell(x + Math.sin(yaw) * s * length * 0.5, z + Math.cos(yaw) * s * length * 0.5)] || 0);
      const high = (from, to) => Math.max(...under.slice(from, to));
      const pitch = Math.max(-0.5, Math.min(0.5, Math.atan2(high(7, 13) - high(0, 6), length * 0.62)));
      const y = Math.max(...under.map((h, i) => h - Math.tan(pitch) * steps[i] * length * 0.5));
      if (!best || y < best.y) best = { x, z, yaw, pitch, y };
    }
    const { x, z, yaw, pitch, y } = best;
    for (const s of steps) {
      for (const side of [-0.4, 0, 0.4]) {
        const at = cell(
          x + Math.sin(yaw) * s * length * 0.5 + Math.cos(yaw) * side * thick,
          z + Math.cos(yaw) * s * length * 0.5 - Math.sin(yaw) * side * thick,
        );
        if (at >= 0) heap[at] = Math.max(heap[at], y + Math.tan(pitch) * s * length * 0.5 + thick * 0.52);
      }
    }
    dummy.position.set(x, y + thick * 0.45, z);
    // The fry's length runs up its own Y axis; lay it down, point it, then tip it to rest on its neighbours.
    dummy.rotation.set(Math.PI / 2 - pitch, yaw, 0);
    dummy.updateMatrix();
    return [fry, dummy.matrix.clone().multiply(new Matrix4().makeRotationY(random() < 0.5 ? 0 : Math.PI))];
  });
}

export function plateGeometry() {
  const profile = [[0.93, 0.1], [0.74, 0.04], [0.66, 0], [0, 0]].map(([x, y]) => new Vector2(x, y));
  return mergeGeometries([
    part(paint(new LatheGeometry(profile, 56), '#ffffff')),
    part(paint(place(new TorusGeometry(0.94, 0.035, 10, 64), [0, 0.1, 0], [Math.PI / 2, 0, 0]), '#1a1e5a')),
  ]);
}

/** A soft round smudge, for the shadow under the bucket and for steam. */
export function puffTexture(color) {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const c = canvas.getContext('2d');
  const shade = c.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (let i = 0; i <= 8; i += 1) shade.addColorStop(i / 8, `rgba(${color}, ${(1 - i / 8) ** 2})`);
  c.fillStyle = shade;
  c.fillRect(0, 0, 128, 128);
  return new CanvasTexture(canvas);
}

/** The printed wrap: white fronts with the logo, red sides, butter ribbons — as on the restaurant's own bucket. */
export function bucketTexture(logo, anisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 680;
  const { width: w, height: h } = canvas;
  const c = canvas.getContext('2d');
  c.fillStyle = '#fffdf8';
  c.fillRect(0, 0, w, h);
  const side = (center, half, waist, color) => {
    c.fillStyle = color;
    c.beginPath();
    c.moveTo(center - half, 0);
    c.quadraticCurveTo(center - waist, h * 0.5, center - half * 0.86, h);
    c.lineTo(center + half * 0.86, h);
    c.quadraticCurveTo(center + waist, h * 0.5, center + half, 0);
    c.fill();
  };
  // The seam sits in the middle of a red side, where it cannot be seen.
  for (const center of [0, w / 2, w]) {
    side(center, 262, 118, '#ffd45c');
    side(center, 226, 88, '#d42a1a');
  }
  const size = h * 0.86;
  for (const center of [w * 0.25, w * 0.75]) c.drawImage(logo, center - size / 2, (h - size) / 2 + 6, size, size);
  return finish(new CanvasTexture(canvas), anisotropy);
}
