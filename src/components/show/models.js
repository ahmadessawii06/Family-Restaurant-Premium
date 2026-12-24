import {
  BufferAttribute, CanvasTexture, CircleGeometry, Color, CylinderGeometry, BoxGeometry, IcosahedronGeometry, LatheGeometry,
  SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3, Matrix4, Euler, Quaternion,
} from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';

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

const DEEP = new Color('#421402');
const GOLD = new Color('#b04f04');
const CRUMB = new Color('#f09a22');
const KETCHUP = new Color('#960802');

/** 1 at the middle of a crumb, falling to 0 between crumbs. */
function crumbs(x, y, z) {
  const ix = Math.floor(x); const iy = Math.floor(y); const iz = Math.floor(z);
  let nearest = 9;
  for (let a = -1; a < 2; a += 1) for (let b = -1; b < 2; b += 1) for (let c = -1; c < 2; c += 1) {
    const cx = ix + a; const cy = iy + b; const cz = iz + c;
    const h = Math.sin(cx * 127.1 + cy * 311.7 + cz * 74.7) * 43758.5453;
    const u = h - Math.floor(h);
    const v = (h * 7.13) - Math.floor(h * 7.13);
    const w = (h * 3.77) - Math.floor(h * 3.77);
    const dx = cx + u - x; const dy = cy + v - y; const dz = cz + w - z;
    nearest = Math.min(nearest, dx * dx + dy * dy + dz * dz);
  }
  return Math.max(0, 1 - nearest * 1.25);
}

/** Wraps a body shape in fried crust: clusters of round crumbs, with smoother golden skin between them. */
function crust(shape, detail, seed, { rough = 1, dip } = {}) {
  const base = new IcosahedronGeometry(1, detail);
  base.deleteAttribute('uv');
  base.deleteAttribute('normal');
  const geometry = mergeVertices(base);
  const noise = new SimplexNoise({ random: seeded(seed) });
  const position = geometry.attributes.position;
  const colors = new Float32Array(position.count * 3);
  const direction = new Vector3();
  const point = new Vector3();
  const color = new Color();
  for (let i = 0; i < position.count; i += 1) {
    direction.fromBufferAttribute(position, i);
    shape(point.copy(direction), direction);
    const { x, y, z } = point;
    const lumps = noise.noise3d(x * 2.4, y * 2.4, z * 2.4);
    const patch = Math.min(1, Math.max(0.15, 0.62 + noise.noise3d(x * 3.1 + 7, y * 3.1, z * 3.1) * 0.75));
    const big = crumbs(x * 6 + seed, y * 6, z * 6);
    const fine = crumbs(x * 12.5, y * 12.5 + seed, z * 12.5);
    const grain = (big * big * 0.13 + fine * 0.075) * patch;
    point.addScaledVector(direction, (lumps * 0.05 + grain - 0.05) * rough);
    position.setXYZ(i, point.x, point.y, point.z);
    const tone = Math.min(1, Math.max(0, big * 0.5 + fine * 0.5 * patch + lumps * 0.1 + (1 - patch) * 0.3 - 0.04));
    if (tone < 0.5) color.lerpColors(DEEP, GOLD, tone * 2);
    else color.lerpColors(GOLD, CRUMB, tone * 2 - 1);
    if (dip !== undefined) color.lerp(KETCHUP, Math.min(1, Math.max(0, (dip + lumps * 0.12 - y) * 16)));
    color.toArray(colors, i * 3);
  }
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function drumstick(detail, options) {
  const meat = crust((p) => {
    const along = (p.y + 1) / 2;
    const width = 0.47 * (1 - 0.62 * along ** 1.7);
    p.set(p.x * width, p.y * 0.68 - 0.12, p.z * width);
  }, detail, 11, options);
  const bone = [
    paint(place(new CylinderGeometry(0.075, 0.09, 0.42, 10), [0, 0.7, 0]), '#f3dfba'),
    paint(place(new SphereGeometry(0.105, 12, 8), [0.055, 0.92, 0]), '#f8ead0'),
    paint(place(new SphereGeometry(0.105, 12, 8), [-0.055, 0.92, 0]), '#f8ead0'),
  ];
  return mergeGeometries([meat, ...bone].map(part));
}
const strip = (detail) => part(crust((p) => p.set(p.x * 0.24 + Math.sin(p.y * 2.2) * 0.09, p.y * 0.78, p.z * 0.2), detail, 23));
const thigh = (detail) => part(crust((p) => p.set(p.x * 0.52, p.y * 0.4 + p.x * p.x * 0.12, p.z * 0.4), detail, 37));

/** The drumstick that gets dunked, its tip already red with ketchup. */
export const dippedGeometry = (detail) => drumstick(detail, { dip: -0.34 });
export const pieceGeometries = (detail) => [drumstick(detail), strip(detail), thigh(detail)];

/** What stays in the bucket once the pieces have jumped out. */
export function fillGeometry(detail) {
  return part(crust((p) => p.set(p.x * 1.02, p.y * 0.2, p.z * 1.02), detail, 51, { rough: 2 }));
}

export function friesGeometry() {
  const random = seeded(77);
  const tones = ['#f0a81c', '#f7bd35', '#e8981a', '#fbc94a'];
  return mergeGeometries(Array.from({ length: 58 }, (_, i) => {
    const reach = (1 - i / 80) * 0.44;
    const angle = random() * Math.PI * 2;
    return part(paint(place(
      new BoxGeometry(0.085, 0.6 + random() * 0.32, 0.085),
      [Math.cos(angle) * reach * random(), 0.07 + i * 0.0085, Math.sin(angle) * reach * random()],
      [Math.PI / 2 + (random() - 0.5) * 0.55, 0, random() * Math.PI],
    ), tones[i % 4]));
  }));
}

const lathe = (points, segments = 48) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), segments);

// The swirled surface of a sauce, from the rim of its cup to the middle.
const swirl = (radius, y, color) => paint(lathe(Array.from({ length: 24 }, (_, i) => {
  const r = 1 - i / 23;
  return [r * radius, y + (1 - r) * 0.05 + Math.sin(r * 15) * 0.012];
})), color);

const CUP = [[0, 0], [0.3, 0], [0.33, 0.03], [0.41, 0.4], [0.45, 0.41], [0.45, 0.44], [0.39, 0.44], [0.37, 0.33]];
/** The menu's open sauce cups: [cup, sauce]. A ribbed cup is the clear one, coloured by what is inside it. */
export function dipGeometry(cup, sauce, ribbed = false) {
  const wall = lathe(CUP, 96);
  if (ribbed) {
    const p = wall.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      if (p.getY(i) > 0.4) continue;
      const push = 1 + Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * 24) * 0.03;
      p.setX(i, p.getX(i) * push);
      p.setZ(i, p.getZ(i) * push);
    }
    wall.computeVertexNormals();
  }
  return [part(paint(wall, cup)), part(swirl(0.385, 0.375, sauce))];
}
/** The sealed barbecue cup; its lid is printed with the menu photo. */
export const sealedCup = () => part(paint(lathe(CUP), '#ffffff'));
export const lidGeometry = () => new CircleGeometry(0.47, 48).rotateX(-Math.PI / 2);
export function lidTexture(photo, anisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const k = photo.naturalWidth / 400;
  // The photo shows the round lid at an angle, so stretch it back into a circle.
  canvas.getContext('2d').drawImage(photo, 44 * k, 75 * k, 312 * k, 212 * k, 0, 0, 512, 512);
  return finish(new CanvasTexture(canvas), anisotropy);
}

/** Ketchup in an ordinary dish, white enamel with a navy rim like the site's plates. */
export function ketchupDish() {
  return [
    mergeGeometries([
      part(paint(lathe([[0, 0], [0.34, 0], [0.38, 0.03], [0.6, 0.23], [0.64, 0.25], [0.6, 0.27], [0.5, 0.19]], 64), '#ffffff')),
      part(paint(place(new TorusGeometry(0.625, 0.022, 10, 64), [0, 0.255, 0], [Math.PI / 2, 0, 0]), '#1a1e5a')),
    ]),
    part(swirl(0.53, 0.2, '#8a0602')),
  ];
}

export function bunGeometry(seed) {
  const noise = new SimplexNoise({ random: seeded(seed) });
  const bun = new SphereGeometry(0.52, 56, 36);
  const p = bun.attributes.position;
  const colors = new Float32Array(p.count * 3);
  const crumb = new Color('#eebb70');
  const baked = new Color('#b4560c');
  const color = new Color();
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i); const y = p.getY(i); const z = p.getZ(i);
    const dent = noise.noise3d(x * 2.6, y * 2.6, z * 2.6) * 0.03;
    p.setXYZ(i, x * (1 + dent), y * (y > 0 ? 0.72 : 0.5) + dent * 0.4, z * (1 + dent));
    const bake = Math.min(1, Math.max(0, 0.32 + y * 1.9 + noise.noise3d(x * 4, y * 4, z * 4) * 0.12));
    color.lerpColors(crumb, baked, bake).toArray(colors, i * 3);
  }
  bun.setAttribute('color', new BufferAttribute(colors, 3));
  bun.computeVertexNormals();
  return part(bun);
}

function finish(texture, anisotropy) {
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = anisotropy;
  return texture;
}

export const CAN = { radius: 0.31, height: 1.36 };
/** The can from the menu photo, unrolled so it can be wrapped around a cylinder (once in front, once behind). */
export function canTexture(photo, anisotropy) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 720;
  const c = canvas.getContext('2d');
  const scale = photo.naturalWidth / 621;
  for (let x = 0; x < 512; x += 1) {
    // Stay off the photo's outer edge, where the print is too squeezed to unroll.
    const across = 310 + Math.sin(((x + 0.5) / 512 - 0.5) * Math.PI) * 106;
    for (const offset of [0, 512]) c.drawImage(photo, across * scale, 64 * scale, scale, 504 * scale, x + offset, 0, 1, 720);
  }
  return finish(new CanvasTexture(canvas), anisotropy);
}
export function canMetal() {
  const { radius: r, height: h } = CAN;
  const steel = (points) => part(paint(lathe(points), '#d5d9de'));
  return mergeGeometries([
    steel([[0, -h / 2 - 0.05], [r * 0.78, -h / 2 - 0.08], [r * 0.86, -h / 2 - 0.06], [r, -h / 2]]),
    steel([[r, h / 2], [r * 0.9, h / 2 + 0.07], [r * 0.9, h / 2 + 0.1], [r * 0.84, h / 2 + 0.1], [r * 0.82, h / 2 + 0.06], [0, h / 2 + 0.06]]),
    part(paint(place(new TorusGeometry(0.06, 0.018, 8, 20).rotateX(Math.PI / 2).scale(1, 1, 1.5), [0, h / 2 + 0.075, 0.05]), '#b9bec6')),
  ]);
}

export function plateGeometry() {
  const profile = [[0.93, 0.1], [0.74, 0.04], [0.66, 0], [0, 0]].map(([x, y]) => new Vector2(x, y));
  return mergeGeometries([
    part(paint(new LatheGeometry(profile, 56), '#ffffff')),
    part(paint(place(new TorusGeometry(0.94, 0.035, 10, 64), [0, 0.1, 0], [Math.PI / 2, 0, 0]), '#1a1e5a')),
  ]);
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
