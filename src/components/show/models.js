import {
  BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, CircleGeometry, Color, Euler, Float32BufferAttribute, LatheGeometry, Matrix4, Object3D, Quaternion, SRGBColorSpace, Texture, TorusGeometry, Vector2, Vector3,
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

const RIBS = 44;
const CUP = 0.392;
/** The clear ribbed cup every sauce comes in, traced from the menu's sweet chili. Its wall shows the sauce inside. */
export function sauceCup() {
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
    rim: lathe([[0.392, 0.32], [0.402, 0.35], [0.452, 0.354], [0.458, 0.348], [0.456, 0.334], [0.45, 0.342], [0.408, 0.338], [0.4, 0.318]], 72),
  };
}

/** The tops of the three sauces, each sitting in the same cup. */
export function sauceTops() {
  const peak = (r) => 0.2 * (1 - r * r) ** 1.35 + 0.035 * Math.exp(-((r / 0.09) ** 2));
  return {
    chili: disc(16, 72, (r, angle) => {
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const lumps = 0.005 * Math.sin(x * 4.1 + z * 2.3 + Math.sin(z * 3.7) * 1.6) * (1 - r ** 4);
      return [x * CUP, 0.325 + lumps + r ** 10 * 0.008, z * CUP, (258 + x * 188) / 519, (195 + z * 80) / 519];
    }),
    // Smooth, with the folds a spoon leaves winding in to a soft peak. The menu's photo is laid back over it.
    cheddar: disc(30, 72, (r, angle) => {
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const fold = 0.011 * Math.sin(angle * 2 + r * 15) * Math.sin(Math.PI * Math.min(1, r * 1.05));
      return [x * CUP, 0.326 + (peak(r) * 0.6 + fold) * CUP, z * CUP, (264 + x * 194) / 523, (163 + z * 68 - peak(r) * 187) / 523];
    }),
    // Thick and folded.
    barbecue: disc(44, 128, (r, angle) => {
      const x = Math.cos(angle) * r;
      const z = Math.sin(angle) * r;
      const inner = Math.max(0, 1 - r ** 6);
      const fold = Math.max(0, Math.sin(angle + r * 7.5)) ** 2 * 0.026 * Math.min(1, r * 2.4);
      const lump = 0.007 * Math.sin(x * 5.3 + 1.2) * Math.sin(z * 6.1 + x * 2) + 0.003 * Math.sin(x * 13 - z * 9);
      return [x * CUP, 0.322 + 0.012 * Math.sqrt(inner) + (fold + lump) * inner, z * CUP, 0.5 + x * 0.48, 0.5 + z * 0.48];
    }),
  };
}

/**
 * The chili photo in another sauce's colours, for the wall of its cup: the ribs and the light on them stay.
 * `smear` blends each pixel with those above and below, which wipes out the chili's seeds but not the upright ribs.
 */
export function sauceWallTexture(photo, dark, light, smear, anisotropy) {
  const size = 519;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const c = canvas.getContext('2d', { willReadFrequently: true });
  for (let i = 0; i <= smear * 2; i += 1) {
    c.globalAlpha = 1 / (i + 1);
    c.drawImage(photo, 0, (i - smear) * 2, size, size);
  }
  const image = c.getImageData(0, 0, size, size);
  const { data } = image;
  for (let i = 0; i < data.length; i += 4) {
    // Green runs from the deep red sauce up to the bright seeds and glints.
    const bright = Math.min(1, data[i + 1] / 190);
    for (let k = 0; k < 3; k += 1) data[i + k] = dark[k] + (light[k] - dark[k]) * bright;
  }
  c.putImageData(image, 0, 0);
  return finish(new CanvasTexture(canvas), anisotropy);
}
/** Dark smoky sauce with specks of pepper and spice. */
export function barbecueTexture(anisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const c = canvas.getContext('2d');
  c.fillStyle = '#5a1a08';
  c.fillRect(0, 0, 512, 512);
  const random = seeded(19);
  for (let i = 0; i < 520; i += 1) {
    c.fillStyle = ['rgba(28, 6, 2, .75)', 'rgba(150, 58, 18, .6)', 'rgba(196, 104, 40, .5)'][i % 3];
    c.beginPath();
    c.ellipse(random() * 512, random() * 512, 0.8 + random() * 2.6, 0.7 + random() * 1.5, random() * 3, 0, TAU);
    c.fill();
  }
  return finish(new CanvasTexture(canvas), anisotropy);
}

export const CAN = { radius: 0.31, height: 1.6 };
// The print runs from just above the base to the lid's seam, as on the menu's can.
const PRINT = [0.036, 0.9665];
// Where the print sits in each menu photo, on a 640-pixel square: the can's middle and half-width, the print's top and bottom
// at the can's edge, and how far they dip in front when the photo looks down on it. Chat Zero is photographed lying over.
const PRINTS = {
  coke: { turn: 0, middle: 320, half: 109, neck: 97, top: 42, bottom: 589.5, dip: [0, 0] },
  zero: { turn: -38.4, middle: 315, half: 90, neck: 90, top: 98, bottom: 562, dip: [17, 24] },
};
/** A can's print from its menu photo, unrolled so it can be wrapped around the can (once in front, once behind). */
export function canTexture(photo, name, anisotropy) {
  const print = PRINTS[name];
  const upright = document.createElement('canvas');
  upright.width = 640;
  upright.height = 640;
  const u = upright.getContext('2d');
  u.translate(320, 320);
  u.rotate((print.turn * Math.PI) / 180);
  u.drawImage(photo, -320, -320, 640, 640);
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 1024;
  const c = canvas.getContext('2d');
  // The neck is narrower, so its part of the photo is followed separately.
  const shoulder = 26;
  const height = print.bottom - print.top;
  const split = (shoulder / height) * 1024;
  for (let x = 0; x < 512; x += 1) {
    // Stay off the photo's outer edge, where the print is too squeezed to unroll.
    const turn = ((x + 0.5) / 512 - 0.5) * Math.PI;
    const top = print.top + Math.cos(turn) * print.dip[0];
    const bottom = print.bottom + Math.cos(turn) * print.dip[1];
    for (const offset of [0, 512]) {
      c.drawImage(upright, print.middle + Math.sin(turn) * print.neck, top, 1, shoulder, x + offset, 0, 1, split + 1);
      c.drawImage(upright, print.middle + Math.sin(turn) * print.half, top + shoulder, 1, bottom - top - shoulder, x + offset, split, 1, 1024 - split);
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

// The menu's big bottles, traced from their photo (640 pixels square): the middle, then [height in the photo, half-width]
// from the neck down. Above `clear` there is no drink, so the plastic is see-through.
const BOTTLES = {
  sprite: { middle: 171, foot: 577, cap: 70, clear: 0, outline: [[98, 18.5], [116, 18.5], [122, 22], [140, 34], [160, 47], [180, 59], [200, 68], [215, 72], [230, 73], [350, 73], [400, 71], [435, 67], [455, 69], [480, 73], [505, 74], [535, 72], [553, 67], [566, 58], [575, 44]] },
  fanta: { middle: 321, foot: 576, cap: 64, clear: 151, outline: [[91, 18.5], [108, 19.5], [115, 26], [125, 40], [138, 55], [151, 65], [170, 68.5], [190, 67], [215, 59], [240, 51], [258, 49], [275, 52], [300, 64], [325, 71], [360, 73], [500, 73], [530, 71], [550, 65], [564, 56], [574, 42]] },
  coke: { middle: 469.5, foot: 573, cap: 64, clear: 189, outline: [[91, 18.5], [116, 19.5], [122, 23], [140, 33], [160, 45], [176, 57], [189, 64], [205, 71], [225, 73.5], [350, 74], [380, 73], [410, 70], [435, 67.5], [455, 69], [480, 73.5], [505, 75], [530, 74], [549, 68], [562, 59], [571, 45]] },
};
const BOTTLE_HEIGHT = 2.7;
export function bottleGeometry(name) {
  const { middle, foot, cap, clear, outline } = BOTTLES[name];
  const scale = BOTTLE_HEIGHT / (foot - cap);
  const curve = new CatmullRomCurve3(outline.map(([y, half]) => new Vector3(half, y, 0)), false, 'centripetal').getPoints(84);
  const build = (points, floor) => {
    const position = [];
    const uv = [];
    const index = [];
    const steps = 45;
    // Front and back each wear the photo once; the two halves meet at the bottle's sides.
    for (const back of [0, 1]) {
      const start = position.length / 3;
      const rows = floor ? [...points, ...[0.7, 0.35, 0].map((part) => ({ x: points[points.length - 1].x * part, y: foot - 9 - (1 - part) * 9, base: true }))] : points;
      rows.forEach(({ x: half, y, base }, row) => {
        for (let step = 0; step <= steps; step += 1) {
          const turn = (step / steps - 0.5) * Math.PI;
          const angle = Math.PI / 2 - turn + back * Math.PI;
          // Five feet, pinched in between.
          const low = Math.max(0, (y - (foot - 46)) / 46);
          const foothold = 0.5 - 0.5 * Math.cos(angle * 5 + 0.3);
          const r = half * (1 - (base ? 0 : 0.2 * low * foothold));
          const lift = base ? 0 : 7 * low ** 3 * foothold;
          position.push(Math.cos(angle) * r * scale, (foot - y + lift) * scale - BOTTLE_HEIGHT / 2, Math.sin(angle) * r * scale);
          uv.push((middle + Math.sin(turn) * half * 0.94) / 640, 1 - Math.min(y, foot - 14) / 640);
          if (!row || !step) continue;
          const at = start + row * (steps + 1) + step;
          index.push(at - steps - 2, at - 1, at - steps - 1, at - steps - 1, at - 1, at);
        }
      });
    }
    return smoothSides(surface(position, uv, index), steps + 1);
  };
  const full = curve.filter(({ y }) => y >= clear);
  const surfaceHalf = full[0].x * scale;
  return {
    body: build(full, true),
    neck: clear ? build(curve.filter(({ y }) => y <= full[0].y), false) : null,
    level: clear ? new CircleGeometry(surfaceHalf * 0.99, 40).rotateX(-Math.PI / 2).translate(0, (foot - full[0].y) * scale - BOTTLE_HEIGHT / 2 - 0.002, 0) : null,
    capHeight: (foot - cap) * scale - BOTTLE_HEIGHT / 2 - 0.152,
  };
}
// The halves share the points where they meet, so give both the same normal there.
function smoothSides(geometry, across) {
  const { normal } = geometry.attributes;
  const half = normal.count / 2;
  const one = new Vector3();
  const two = new Vector3();
  for (let i = 0; i < half; i += across) {
    for (const [a, b] of [[i, half + i + across - 1], [i + across - 1, half + i]]) {
      one.fromBufferAttribute(normal, a).add(two.fromBufferAttribute(normal, b)).normalize();
      normal.setXYZ(a, one.x, one.y, one.z);
      normal.setXYZ(b, one.x, one.y, one.z);
    }
  }
  return geometry;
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
