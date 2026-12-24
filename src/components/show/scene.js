import {
  BufferAttribute, BufferGeometry, Color, DirectionalLight, DynamicDrawUsage, Euler, Group, HalfFloatType, HemisphereLight, InstancedMesh, LinearFilter,
  LinearMipmapLinearFilter, Matrix4, Mesh, MeshBasicMaterial, LinearToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator,
  Points, Quaternion, Scene, ShaderMaterial, ShadowMaterial, SphereGeometry, BackSide, Texture, Vector2, Vector3, WebGLRenderer, WebGLRenderTarget,
} from 'three';
import {
  BUCKET, bucketModel, canModel, foodMaterial, fryGeometry, fryMaterial, ketchupModel, plateModel, readFood, sauceCup, sealedCup, seeded,
} from './models.js';

const FRAMES = 60;
const LENS = 28;
const SEEN = 2 * Math.tan((LENS * Math.PI) / 360); // World height in view, per unit of distance.
const PICTURES = ['drum', 'thigh', 'strip', 'bun', 'crust', 'bake', 'fry', 'bucket', 'can', 'cheddar', 'chili', 'chili-side', 'barbecue'];

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const ramp = (value, from, to) => { const t = clamp((value - from) / (to - from)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
const radians = (degrees) => (degrees * Math.PI) / 180;
/** Falls, lands and gives a little. */
const land = (t) => (t < 0.72 ? (t / 0.72) ** 2 : 1 - Math.sin(((t - 0.72) / 0.28) * Math.PI) * 0.045);

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}
function asTexture(image, anisotropy = 1) {
  const texture = new Texture(image);
  texture.minFilter = LinearMipmapLinearFilter;
  texture.magFilter = LinearFilter;
  texture.anisotropy = anisotropy;
  texture.needsUpdate = true;
  return texture;
}

const premultiplied = { transparent: true, premultipliedAlpha: true, depthTest: false, depthWrite: false };

/** The soft dark patch right under something that stands on the floor. */
function contactShadow(radius) {
  const mesh = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new ShaderMaterial({
    ...premultiplied,
    depthTest: true,
    uniforms: { uOpacity: { value: 1 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uOpacity; varying vec2 vUv; void main() { float d = length(vUv - 0.5) * 2.0; gl_FragColor = vec4(0.04, 0.0, 0.0, 1.0) * pow(max(0.0, 1.0 - d * d), 1.6) * uOpacity * 0.8; }',
  }));
  mesh.scale.setScalar(radius * 2.7);
  mesh.renderOrder = 2;
  return mesh;
}

function steamMesh() {
  return new Mesh(new PlaneGeometry(1, 1), new ShaderMaterial({
    ...premultiplied,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float uTime, uOpacity; varying vec2 vUv;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { v += a * noise(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }
      void main() {
        vec2 p = vUv;
        float sway = (fbm(vec2(p.y * 2.0 - uTime * 0.22, uTime * 0.08)) - 0.5) * 0.5 * p.y;
        float curl = fbm(vec2((p.x + sway) * 5.0, p.y * 2.2 - uTime * 0.34) + fbm(p * 3.0 - vec2(0.0, uTime * 0.2)) * 1.4);
        float wisps = pow(smoothstep(0.42, 0.8, curl), 1.5);
        float shape = smoothstep(0.0, 0.18, p.y) * (1.0 - smoothstep(0.35, 1.0, p.y)) * (1.0 - smoothstep(0.12, 0.48, abs(p.x + sway - 0.5)));
        float a = wisps * shape * uOpacity;
        gl_FragColor = vec4(vec3(1.0, 0.93, 0.88) * a, a * 0.55);
      }`,
  }));
}

/** Loose crumbs, each a scrap of the drumstick photo. */
function crumbPoints(map, count) {
  const random = seeded(17);
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i += 1) seeds[i] = random();
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
  geometry.setAttribute('seed', new BufferAttribute(seeds, 4));
  const material = new ShaderMaterial({
    ...premultiplied,
    uniforms: { uMap: { value: map }, uSpread: { value: 0 }, uTime: { value: 0 }, uOpacity: { value: 0 }, uPixels: { value: 1 }, uOrigin: { value: [0, 0] }, uWide: { value: 4 } },
    vertexShader: `
      attribute vec4 seed; uniform float uSpread, uTime, uPixels, uWide; uniform vec2 uOrigin; varying vec4 vSeed; varying float vTurn;
      void main() {
        vSeed = seed; vTurn = uTime * (seed.x - 0.5) * 1.4 + uSpread * seed.y * 9.0;
        float angle = seed.x * 6.283; float far = uSpread * (0.35 + seed.y);
        vec3 p = vec3(uOrigin.x + cos(angle) * far * uWide, uOrigin.y + abs(sin(angle)) * far * 3.6 - far * far * 1.3, seed.z * far * 7.0);
        p.y += sin(uTime * 0.7 + seed.w * 20.0) * 0.07;
        vec4 view = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * view;
        gl_PointSize = min(uPixels * (0.03 + seed.w * seed.w * 0.09) / -view.z, uPixels * 0.012);
      }`,
    fragmentShader: `
      uniform sampler2D uMap; uniform float uOpacity; varying vec4 vSeed; varying float vTurn;
      void main() {
        vec2 q = gl_PointCoord - 0.5; float c = cos(vTurn), s = sin(vTurn); q = mat2(c, -s, s, c) * q;
        float edge = 0.36 + 0.05 * sin(atan(q.y, q.x) * 2.0 + vSeed.x * 9.0) + 0.05 * sin(atan(q.y, q.x) * 5.0 + vSeed.y * 9.0);
        float a = (1.0 - smoothstep(edge - 0.07, edge, length(q))) * uOpacity;
        vec3 color = texture2D(uMap, vec2(0.56 + vSeed.y * 0.18, 0.24 + vSeed.z * 0.2) + q * 0.09).rgb * (1.05 - 0.6 * dot(q, vec2(-0.4, 0.9)));
        gl_FragColor = vec4(color * a, a);
      }`,
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  return points;
}

// The show is one large floor with three spots on it; the camera travels between them.
const FRIES = 15;
const COLA = -15;
/** Where the camera is at each point of the scroll. `h`/`w`: how much world must fit; `sx`/`sy`: where the subject sits off centre. */
const WIDE = [
  [0, { x: 0, y: 1.2, h: 4.5, w: 8.1, pitch: 7, yaw: 0, sx: 0, sy: 0.03 }],
  [0.1, { x: 0, y: 1.25, h: 4.4, w: 7.9, pitch: 8, yaw: 6, sx: 0, sy: 0.03 }],
  [0.2, { x: 0, y: 1.5, h: 5.4, w: 8.6, pitch: 9, yaw: 20, sx: -0.2, sy: 0.05 }],
  [0.31, { x: 0, y: 1.6, h: 5, w: 8, pitch: 14, yaw: 38, sx: -0.2, sy: 0.05 }],
  [0.39, { x: FRIES, y: 0.2, h: 6.2, w: 11.2, pitch: 74, yaw: -12, sx: 0.19, sy: -0.03 }],
  [0.55, { x: FRIES, y: 0.25, h: 5.6, w: 10.2, pitch: 54, yaw: 6, sx: 0.19, sy: -0.05 }],
  [0.62, { x: COLA, y: 1.32, h: 3.8, w: 6.4, pitch: 3, yaw: 0, sx: -0.24, sy: 0 }],
  [0.77, { x: COLA, y: 1.32, h: 3.7, w: 6.2, pitch: 3, yaw: 0, sx: -0.24, sy: 0 }],
  [0.85, { x: 0, y: 0.75, h: 6.4, w: 11, pitch: 30, yaw: -26, sx: 0, sy: 0.03 }],
  [1, { x: 0, y: 0.8, h: 5.6, w: 9.8, pitch: 22, yaw: 5, sx: 0, sy: 0.015 }],
];
const TALL = [
  [0, { x: 0, y: 1.2, h: 6.4, w: 3.05, pitch: 9, yaw: 0, sx: 0, sy: 0.09 }],
  [0.1, { x: 0, y: 1.2, h: 6.4, w: 3.05, pitch: 9, yaw: 6, sx: 0, sy: 0.09 }],
  [0.2, { x: 0, y: 1.3, h: 7.6, w: 3.6, pitch: 9, yaw: 20, sx: 0, sy: 0.12 }],
  [0.31, { x: 0, y: 1.4, h: 7.2, w: 3.4, pitch: 14, yaw: 38, sx: 0, sy: 0.12 }],
  [0.39, { x: FRIES, y: 0.2, h: 8.2, w: 3.9, pitch: 74, yaw: -10, sx: 0, sy: -0.01 }],
  [0.55, { x: FRIES, y: 0.25, h: 7.6, w: 3.7, pitch: 58, yaw: 6, sx: 0, sy: -0.02 }],
  [0.62, { x: COLA, y: 2.1, h: 6.2, w: 2.8, pitch: 3, yaw: 0, sx: -0.33, sy: 0 }],
  [0.77, { x: COLA, y: 2.1, h: 6.1, w: 2.8, pitch: 3, yaw: 0, sx: -0.33, sy: 0 }],
  [0.85, { x: 0, y: 0.6, h: 10.4, w: 5.3, pitch: 46, yaw: -18, sx: 0, sy: 0 }],
  [1, { x: 0, y: 0.7, h: 8.6, w: 5.05, pitch: 38, yaw: 4, sx: 0, sy: -0.015 }],
];
function poseAt(poses, p) {
  let i = 0;
  while (i < poses.length - 2 && p > poses[i + 1][0]) i += 1;
  const [from, a] = poses[i];
  const [to, b] = poses[i + 1];
  const t = ramp(p, from, to);
  return Object.fromEntries(Object.keys(a).map((key) => [key, mix(a[key], b[key], t)]));
}

/** The heap in the bucket: piece, size, position above the rim, rotation. */
const HEAP = [
  ['drum', 1.5, 0.16, 0.36, 0.52, -0.25, 0.05, 0.05], ['thigh', 1.3, -0.56, 0.14, 0.56, 0.3, -0.35, 0.1], ['thigh', 1.2, 0.72, 0.18, 0.36, 0.2, 0.5, -0.3],
  ['thigh', 1.3, 0.56, 0.42, -0.35, 0.4, 0.6, 0.35], ['thigh', 1.35, -0.62, 0.38, -0.2, 0.2, -0.7, -0.2], ['drum', 1.4, -0.1, 0.5, -0.5, 0.2, 2.6, 0.3],
  ['thigh', 1.4, 0, 0.1, -0.85, -0.3, 3.1, 0], ['drum', 1.5, 0.25, 0.05, 0.05, 1.2, 0.3, 1.2], ['thigh', 1.15, 0.12, -0.02, 0.86, 0.5, 0, 0.1],
  ['thigh', 1.2, 0.72, 0.02, -0.55, 0.9, 1.3, 0.2], ['thigh', 1.2, -0.8, 0.04, 0.02, 0.8, -1.5, 0.1], ['drum', 1.35, 0.5, 0.3, 0.02, 0.9, -0.9, 0.2],
  ['thigh', 1.15, -0.32, -0.06, 0.84, 0.7, 0.2, -0.2], ['thigh', 1.1, 0.66, -0.06, 0.72, 0.7, 0.6, 0.1],
];
/** Pieces that leap out: piece, size, where they hang, turns while rising. */
const FLIGHT = [
  ['drum', 1.4, -0.2, 3.35, 0.2, 2.2], ['strip', 1.35, 1.75, 2.95, 0.3, -2.6], ['thigh', 1.15, -1.75, 2.9, -0.2, 2.8], ['drum', 1.5, 1.75, 1.2, 1.5, -1.8],
  ['strip', 1.3, -1.95, 1.35, 0.9, 2.4], ['drum', 1.3, 0.95, 2.35, -1.1, -3.1], ['thigh', 1.05, -0.95, 2.45, 1.35, 3], ['thigh', 1.1, 2.25, 2.1, -0.6, -2.2],
  ['drum', 1.25, -1.2, 0.95, 2.3, -2.7], ['strip', 1.2, 0.55, 2.1, 2.1, 2.1],
];

/** Runs the show in `stage`: `back` holds the room and the filmed cola, `front` the 3D food, so words can sit between them. */
export async function startShow({ back, front, stage, track: scroller, base, onScene, onLost }) {
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const [food, ...images] = await Promise.all([
    fetch(`${base}food.bin`).then((response) => { if (!response.ok) throw new Error('food.bin'); return response.arrayBuffer(); }).then(readFood),
    ...PICTURES.map((name) => loadImage(`${base}${name}.webp`)),
  ]);
  const renderer = new WebGLRenderer({ canvas: front, alpha: true, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0, 0);
  renderer.toneMapping = LinearToneMapping;
  renderer.toneMappingExposure = 0.8;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  renderer.shadowMap.autoUpdate = false;
  let ratio = Math.min(window.devicePixelRatio || 1, 2);
  const paint = back.getContext('2d', { alpha: false });
  const veil = document.createElement('canvas');
  const veilPaint = veil.getContext('2d');
  const sharpness = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const pictures = Object.fromEntries(PICTURES.map((name, i) => [name, asTexture(images[i], sharpness)]));

  const scene = new Scene();
  const camera = new PerspectiveCamera(LENS, 1, 0.3, 80);
  const props = new Group(); // Everything that stands on the floor and is mirrored in it.
  scene.add(props);

  // A photographer's red studio: two large soft lamps, a strip light behind, red walls bouncing back.
  const studio = new Scene();
  studio.add(new Mesh(new SphereGeometry(20, 32, 16), new MeshBasicMaterial({ color: new Color(0.34, 0.26, 0.22), side: BackSide })));
  const lamp = (w, h, x, y, z, power) => {
    const panel = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(power, power * 0.95, power * 0.88) }));
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    studio.add(panel);
  };
  lamp(9, 9, -9, 9, 8, 7);
  lamp(5, 9, 11, 4, 5, 4);
  lamp(12, 3, 0, 8, -11, 6);
  const mirrorMaker = new PMREMGenerator(renderer);
  const surroundings = mirrorMaker.fromScene(studio, 0.03);
  scene.environment = surroundings.texture;
  scene.environmentIntensity = 0.75;
  mirrorMaker.dispose();
  const key = new DirectionalLight('#fff6ea', 2.7);
  key.castShadow = true;
  key.shadow.mapSize.setScalar(small ? 1024 : 2048);
  Object.assign(key.shadow.camera, { left: -4.6, right: 4.6, top: 5, bottom: -4, near: 1, far: 22 });
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.025;
  key.shadow.radius = 6;
  const edge = new DirectionalLight('#ffd0a0', 1.3);
  scene.add(key, key.target, edge, edge.target, new HemisphereLight('#fff6ec', '#a8483a', 0.5));

  // Food
  const skins = {};
  for (const name of ['drum', 'thigh', 'strip']) skins[name] = foodMaterial({ photo: pictures[name], sides: pictures.crust, aspect: food[name].aspect });
  skins.bun = foodMaterial({ photo: pictures.bun, sides: pictures.bake, aspect: food.bun.aspect, relief: 0.012, roughness: 0.5, clearcoat: 0.3, color: '#fff3e0' });
  const piece = (name, size) => {
    const mesh = new Mesh(food[name].geometry, skins[name]);
    mesh.scale.setScalar(size);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };
  const bucket = new Group();
  bucket.add(bucketModel(pictures.bucket));
  for (const [name, size, x, y, z, ...turn] of HEAP) {
    const mesh = piece(name, size);
    mesh.position.set(x, BUCKET.height + y, z);
    mesh.rotation.set(...turn);
    bucket.add(mesh);
  }
  const bucketShadow = contactShadow(BUCKET.bottom * 1.08);
  props.add(bucket);
  scene.add(bucketShadow);
  const flight = FLIGHT.map(([name, size]) => { const mesh = piece(name, size); props.add(mesh); return mesh; });

  // Fries
  const dry = { value: 0 };
  const wet = { value: 0 };
  const potato = fryMaterial(pictures.fry, dry);
  const matrix = new Matrix4();
  const spin = new Quaternion();
  const tilt = new Euler();
  const at = new Vector3();
  const size = new Vector3();
  function friesHeap(count, radius, seed) {
    const random = seeded(seed);
    const mesh = new InstancedMesh(fryGeometry(seed), potato, count);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    const tone = new Color();
    const rest = Array.from({ length: count }, (_, i) => {
      const layer = i / count;
      const angle = random() * Math.PI * 2;
      const reach = radius * (1 - layer * 0.72) * Math.sqrt(random()) * 0.72;
      mesh.setColorAt(i, tone.setHSL(0.115 + random() * 0.03, 0.9, 0.74 + random() * 0.14));
      return { x: Math.cos(angle) * reach, y: 0.13 + layer * radius * 0.52 + random() * 0.05, z: Math.sin(angle) * reach, turn: random() * Math.PI * 2, lift: (random() - 0.5) * 0.62, roll: random() * 3, size: radius * (0.72 + random() * 0.26), spin: (random() - 0.5) * 7 };
    });
    /** `fallen` tells how far each fry has come down, from 0 to 1. */
    mesh.arrange = (fallen) => {
      rest.forEach((fry, i) => {
        const t = fallen(i / count);
        const up = 1 - land(t);
        tilt.set(fry.roll + up * fry.spin, fry.turn + up * fry.spin * 0.6, fry.lift + up * fry.spin * 0.8, 'YZX');
        matrix.compose(at.set(fry.x * (1 + up * 0.8), fry.y + up * 7, fry.z * (1 + up * 0.8)), spin.setFromEuler(tilt), size.setScalar(t > 0 ? fry.size : 0));
        mesh.setMatrixAt(i, matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };
    mesh.arrange(() => 1);
    return mesh;
  }
  const friesPlate = new Group();
  friesPlate.position.set(FRIES, 0, 0);
  const pile = friesHeap(small ? 84 : 110, 1.45, 77);
  friesPlate.add(plateModel(1.62, 0.24), pile);
  const dish = new Group();
  dish.position.set(FRIES + 1.95, 0, 1.75);
  const dip = ketchupModel(0.66);
  dip.position.y = 0.16;
  dish.add(plateModel(0.84, 0.26), dip);
  const dipper = new Mesh(fryGeometry(5), fryMaterial(pictures.fry, wet));
  dipper.castShadow = true;
  dipper.scale.setScalar(1.25);
  const cheese = sauceCup(pictures.cheddar, {});
  cheese.position.set(FRIES + 2.4, 0, -0.55);
  cheese.scale.setScalar(1.15);
  const onTheSide = piece('strip', 1.5);
  onTheSide.rotation.set(-1.25, 0, 0.5);
  props.add(friesPlate, dish, dipper, cheese, onTheSide);
  const friesShadows = [[FRIES, 0, 1.25], [FRIES + 1.95, 1.75, 0.7], [FRIES + 2.4, -0.55, 0.45]].map(([x, z, r]) => { const mesh = contactShadow(r); mesh.position.set(x, 0.006, z); return mesh; });
  scene.add(...friesShadows);

  // The can beside the filmed glass
  const cola = canModel(pictures.can);
  props.add(cola);
  const colaShadow = contactShadow(0.4);
  scene.add(colaShadow);

  // The table: object, contact radius, then [x, z, turn] on wide and on tall screens, in landing order.
  const resting = (mesh, y, ...turn) => { const holder = new Group(); mesh.position.y = y; mesh.rotation.set(...turn); holder.add(mesh); return holder; };
  const smallPlate = new Group();
  smallPlate.add(plateModel(1.12, 0.18), friesHeap(58, 1, 41));
  const ketchup = new Group();
  const ketchupTop = ketchupModel(0.52);
  ketchupTop.position.y = 0.12;
  ketchup.add(plateModel(0.66, 0.2), ketchupTop);
  const TABLE = [
    [smallPlate, 0.95, [-2.7, 0.1, 0.4], [-0.95, 2.3, 0.4]],
    [canModel(pictures.can), 0.42, [1.95, 0.25, -0.12], [1.72, 0.35, -0.1]],
    [resting(piece('bun', 1.2), 0.42, -0.35, 0.3, 0.75), 0.55, [3.15, -0.35, 0.1], [-1.75, 0.45, 0.1]],
    [resting(piece('bun', 1.15), 0.4, -0.35, 0.2, 0.75), 0.55, [3.35, 0.85, 0.5], [-1.5, -0.95, 0.5]],
    [ketchup, 0.55, [-1.25, 1.95, 0], [0.85, 2.05, 0]],
    [sauceCup(pictures.cheddar, {}), 0.38, [1.0, 1.95, 0.2], [1.85, 1.55, 0.2]],
    [sauceCup(pictures.chili, { side: pictures['chili-side'] }), 0.38, [1.95, 1.6, -0.2], [0.75, 3.2, -0.2]],
    [sealedCup(pictures.barbecue), 0.38, [2.85, 1.85, -0.1], [1.7, 2.85, -0.1]],
    [resting(piece('strip', 1.35), 0.17, -1.2, 0, 0.45), 0.4, [-2.45, 1.75, -0.4], [-0.7, 3.65, -0.2]],
  ].map(([object, radius, wide, tall]) => { const shadow = contactShadow(radius); props.add(object); scene.add(shadow); return { object, shadow, wide, tall }; });

  // The floor: soft shadows, and a faint blurred reflection.
  const floor = new Mesh(new PlaneGeometry(90, 40).rotateX(-Math.PI / 2), new ShadowMaterial({ color: '#2a0002', opacity: 0.62 }));
  floor.receiveShadow = true;
  floor.renderOrder = 1;
  scene.add(floor);
  const mirror = small ? null : new WebGLRenderTarget(2, 2, { type: HalfFloatType });
  const gloss = mirror && new Mesh(new PlaneGeometry(90, 40).rotateX(-Math.PI / 2), new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uMirror: { value: mirror.texture }, uSize: { value: new Vector2(1, 1) }, uOpacity: { value: 0.3 } },
    vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D uMirror; uniform vec2 uSize; uniform float uOpacity;
      void main() {
        vec2 at = gl_FragCoord.xy / uSize; vec4 sum = vec4(0.0);
        for (int i = -2; i <= 2; i++) for (int j = -2; j <= 2; j++) sum += texture2D(uMirror, at + vec2(float(i), float(j)) * vec2(0.0011, 0.0026));
        sum /= 25.0;
        gl_FragColor = vec4(sum.rgb / max(sum.a, 0.001), sum.a * uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  if (gloss) { gloss.position.y = 0.003; gloss.renderOrder = 1.5; scene.add(gloss); }

  const steam = steamMesh();
  steam.renderOrder = 40;
  const crumbs = crumbPoints(asTexture(images[PICTURES.indexOf('crust')]), small ? 60 : 120);
  crumbs.renderOrder = 41;
  scene.add(steam, crumbs);

  // The filmed cola. Every tenth frame comes first, so scrubbing works before the rest has arrived.
  const folder = stage.clientWidth > stage.clientHeight ? 'cola' : 'cola-tall';
  const film = [];
  let stopped = false;
  async function loadFilm() {
    const order = Array.from({ length: FRAMES }, (_, i) => i).sort((a, b) => (a % 10 ? 1 : 0) - (b % 10 ? 1 : 0) || a - b);
    const worker = async () => {
      while (order.length && !stopped) {
        const i = order.shift();
        try {
          const image = await loadImage(`${base}${folder}/${String(i + 1).padStart(2, '0')}.webp`);
          await image.decode?.();
          film[i] = image;
        } catch { /* The nearest loaded frame stands in for a missing one. */ }
      }
    };
    await Promise.all(Array.from({ length: 6 }, worker));
  }
  function nearest(index) {
    for (let step = 0; step < FRAMES; step += 1) {
      const image = film[index - step] || film[index + step];
      if (image) return image;
    }
    return null;
  }

  const view = { width: 1, height: 1, landscape: true };
  function resize() {
    view.width = stage.clientWidth;
    view.height = stage.clientHeight;
    view.landscape = view.width > view.height * 1.05;
    renderer.setPixelRatio(ratio);
    renderer.setSize(view.width, view.height, false);
    const backRatio = Math.min(ratio, 1.5);
    back.width = Math.round(view.width * backRatio);
    back.height = Math.round(view.height * backRatio);
    veil.width = back.width;
    veil.height = back.height;
    if (mirror) {
      mirror.setSize(Math.round(view.width * ratio * 0.5), Math.round(view.height * ratio * 0.5));
      gloss.material.uniforms.uSize.value.set(front.width, front.height);
    }
    camera.aspect = view.width / view.height;
    crumbs.material.uniforms.uPixels.value = (view.height * ratio) / SEEN;
    crumbs.material.uniforms.uWide.value = view.landscape ? 4 : 2.4;
    for (const item of TABLE) {
      const [x, z, turn] = view.landscape ? item.wide : item.tall;
      item.object.position.set(x, 0, z);
      item.object.rotation.y = turn;
      item.shadow.position.set(x, 0.006, z);
    }
  }

  /** Paints the red room behind the food. `edgeAt`: where the floor meets the wall; `above`: how far the camera looks down. */
  function paintRoom(edgeAt, above, centre) {
    const { width: w, height: h } = back;
    const wall = paint.createRadialGradient(w * 0.5, h * 0.5, 0, w * 0.5, h * 0.5, Math.max(w, h) * 0.62);
    wall.addColorStop(0, '#ee130c');
    wall.addColorStop(0.45, '#d40a08');
    wall.addColorStop(1, '#7d0204');
    paint.fillStyle = wall;
    paint.fillRect(0, 0, w, h);
    const top = clamp(edgeAt, -1, 1.5) * h;
    if (top >= h) return;
    const from = Math.max(0, top);
    const ground = paint.createLinearGradient(0, top, 0, h);
    ground.addColorStop(0, '#93060a');
    ground.addColorStop(0.35, '#7d0406');
    ground.addColorStop(1, '#4e0103');
    paint.fillStyle = ground;
    paint.fillRect(0, from, w, h - from);
    if (above > 0) {
      const pool = paint.createRadialGradient(w * centre, h * 0.55, 0, w * centre, h * 0.55, Math.max(w, h) * 0.62);
      pool.addColorStop(0, `rgba(222,20,12,${above})`);
      pool.addColorStop(0.5, `rgba(176,10,9,${above * 0.92})`);
      pool.addColorStop(1, `rgba(92,2,5,${above * 0.85})`);
      paint.fillStyle = pool;
      paint.fillRect(0, from, w, h - from);
    }
    if (top <= 0) return;
    const soft = h * 0.014;
    const seam = paint.createLinearGradient(0, top - soft, 0, top + soft);
    seam.addColorStop(0, 'rgba(120,4,6,0)');
    seam.addColorStop(0.5, 'rgba(120,4,6,.6)');
    seam.addColorStop(1, 'rgba(120,4,6,0)');
    paint.fillStyle = seam;
    paint.fillRect(0, top - soft, w, soft * 2);
  }

  /** Draws the filmed cola over the room, blending neighbouring frames so slow scrolling stays smooth. */
  function drawFilm(share, opacity) {
    const index = clamp(share) * (FRAMES - 1);
    const image = nearest(Math.floor(index));
    if (!image) return;
    const { width: w, height: h } = back;
    // On a phone the film leaves room above it for the words.
    const lowered = !view.landscape;
    const scale = Math.max(w / image.naturalWidth, (h * (lowered ? 0.8 : 1)) / image.naturalHeight);
    const drawn = [image.naturalWidth * scale, image.naturalHeight * scale];
    const x = (w - drawn[0]) / 2;
    const y = h - drawn[1];
    veilPaint.globalCompositeOperation = 'source-over';
    veilPaint.globalAlpha = 1;
    veilPaint.clearRect(0, 0, w, h);
    veilPaint.drawImage(image, x, y, ...drawn);
    const next = nearest(Math.min(FRAMES - 1, Math.floor(index) + 1));
    veilPaint.globalAlpha = index % 1;
    if (next !== image && index % 1 > 0.02) veilPaint.drawImage(next, x, y, ...drawn);
    if (lowered) {
      const fade = veilPaint.createLinearGradient(0, y, 0, y + h * 0.16);
      fade.addColorStop(0, '#000');
      fade.addColorStop(1, 'rgba(0,0,0,0)');
      veilPaint.globalAlpha = 1;
      veilPaint.globalCompositeOperation = 'destination-out';
      veilPaint.fillStyle = fade;
      veilPaint.fillRect(0, 0, w, y + h * 0.16);
    }
    paint.globalAlpha = opacity;
    paint.drawImage(veil, 0, 0);
    paint.globalAlpha = 1;
  }
  /** Darkens the side the words are on. */
  function shadeWords(side, opacity) {
    if (opacity <= 0) return;
    const { width: w, height: h } = back;
    const shade = view.landscape
      ? paint.createLinearGradient(side > 0 ? w : 0, 0, side > 0 ? w * 0.42 : w * 0.58, 0)
      : paint.createLinearGradient(0, 0, 0, h * 0.42);
    shade.addColorStop(0, `rgba(45,0,2,${0.7 * opacity})`);
    shade.addColorStop(0.5, `rgba(45,0,2,${0.4 * opacity})`);
    shade.addColorStop(1, 'rgba(45,0,2,0)');
    paint.fillStyle = shade;
    paint.fillRect(0, 0, w, h);
  }

  resize();
  const sizes = new ResizeObserver(resize);
  sizes.observe(stage);

  // The camera leans towards the pointer or the finger.
  const pointer = { x: 0, y: 0 };
  const lean = { x: 0, y: 0 };
  function onMove(event) {
    const box = stage.getBoundingClientRect();
    pointer.x = clamp(((event.clientX - box.left) / box.width) * 2 - 1, -1, 1);
    pointer.y = clamp(((event.clientY - box.top) / box.height) * 2 - 1, -1, 1);
  }
  const onLeave = () => { pointer.x = 0; pointer.y = 0; };
  const onUp = (event) => { if (event.pointerType !== 'mouse') onLeave(); };
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  document.documentElement.addEventListener('pointerleave', onLeave);

  let progress = 0;
  let clock = 0;
  let shown = -1;
  let first = true;
  const random = seeded(41);
  const phases = FLIGHT.map(() => random() * 6);
  const probe = new Vector3();
  const toLens = new Vector3();
  const right = new Vector3();

  function aim(p) {
    const pose = poseAt(view.landscape ? WIDE : TALL, p);
    // A phone on its side: the last heading needs room above the table.
    if (view.height < 500 && view.landscape) { const late = ramp(p, 0.78, 0.86); pose.h *= 1 + late * 0.22; pose.sy += late * 0.075; }
    const distance = Math.max(pose.h, pose.w / camera.aspect) / SEEN;
    const yaw = radians(pose.yaw + lean.x * 7);
    const pitch = radians(clamp(pose.pitch + lean.y * 4, 1.5, 84));
    camera.position.set(pose.x + Math.sin(yaw) * Math.cos(pitch) * distance, pose.y + Math.sin(pitch) * distance, Math.cos(yaw) * Math.cos(pitch) * distance);
    camera.lookAt(pose.x, pose.y, 0);
    camera.setViewOffset(view.width, view.height, -pose.sx * view.width, -pose.sy * view.height, view.width, view.height);
    camera.updateMatrixWorld();
    key.position.set(pose.x - 4.2, 8.5, 5.2);
    key.target.position.set(pose.x, 0.4, 0);
    edge.position.set(pose.x + 5, 4, -6);
    edge.target.position.set(pose.x, 1, 0);
    // Where the floor would meet a wall well behind the food.
    probe.set(pose.x - Math.sin(yaw) * 7, 0, -Math.cos(yaw) * 7).project(camera);
    return { edgeAt: probe.z < 1 ? 0.5 - probe.y / 2 : -1, above: ramp(pose.pitch, 9, 30), centre: 0.5 + pose.sx, yaw };
  }

  function draw(delta) {
    clock += delta;
    const box = scroller.getBoundingClientRect();
    const target = clamp(-box.top / Math.max(1, box.height - view.height));
    progress = first ? target : mix(progress, target, 1 - Math.exp(-delta * 8));
    if (first) { first = false; if (target > 0.02) clock = 3; }
    const p = progress;
    const { landscape } = view;
    lean.x = mix(lean.x, pointer.x, 1 - Math.exp(-delta * 4));
    lean.y = mix(lean.y, pointer.y, 1 - Math.exp(-delta * 4));

    const active = p < 0.12 ? 0 : p > 0.18 && p < 0.33 ? 1 : p > 0.415 && p < 0.56 ? 2 : p > 0.615 && p < 0.775 ? 3 : p > 0.87 ? 4 : -1;
    if (active !== shown) { shown = active; onScene(active); }

    const look = aim(p);
    const filmed = ramp(p, 0.575, 0.61) * (1 - ramp(p, 0.775, 0.81));
    paintRoom(look.edgeAt, look.above, look.centre);
    if (filmed > 0) drawFilm((p - 0.59) / 0.19, filmed);
    shadeWords(1, (ramp(p, 0.13, 0.19) * (1 - ramp(p, 0.33, 0.37))) * 0.7 + filmed * 0.6);
    shadeWords(-1, ramp(p, 0.37, 0.41) * (1 - ramp(p, 0.55, 0.59)) * 0.6);

    // The bucket arrives with a small drop
    const arrive = ramp(clock, 0.1, 1);
    const drop = (1 - land(clamp(clock / 1.1))) * 1.6;
    bucket.position.y = drop;
    bucket.rotation.y = Math.sin(clock * 0.5) * 0.04;
    bucketShadow.position.set(0, 0.005, 0);
    bucketShadow.material.uniforms.uOpacity.value = 1 - clamp(drop);
    steam.visible = p < 0.34 || p > 0.88;
    steam.position.set(0, BUCKET.height + 2.1, 0);
    steam.rotation.y = look.yaw;
    steam.scale.set(3.1, 3.2, 1);
    steam.material.uniforms.uTime.value = clock;
    steam.material.uniforms.uOpacity.value = p < 0.5 ? 0.55 * arrive * (1 - ramp(p, 0.22, 0.33)) : 0.4 * ramp(p, 0.9, 0.97);

    // Chicken in flight, tumbling, then rushing past the lens
    const squeeze = landscape ? 1 : 0.7;
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    flight.forEach((mesh, i) => {
      const [, , x, y, z, turns] = FLIGHT[i];
      const out = ramp(p, 0.1 + i * 0.006, 0.23 + i * 0.007);
      const gone = ramp(p, 0.3 + (i % 5) * 0.008, 0.375 + (i % 5) * 0.005);
      mesh.visible = out > 0.001 && gone < 0.999;
      if (!mesh.visible) return;
      mesh.position.set(x * squeeze * out, mix(BUCKET.height - 0.1, landscape ? y : 0.7 + y * 0.72, out) + Math.sin(out * Math.PI) * 0.8 + Math.sin(clock * 0.8 + phases[i]) * 0.06 * out, z * out);
      if (gone > 0) {
        toLens.copy(camera.position).addScaledVector(right, (i % 2 ? 1 : -1) * (1.3 + (i % 3) * 0.5));
        toLens.y += ((i % 4) - 1.5) * 0.7;
        mesh.position.lerp(toLens, gone * 1.15);
        // Gone before the lens would cut into it.
        if (probe.copy(mesh.position).applyMatrix4(camera.matrixWorldInverse).z > -1.9) mesh.visible = false;
      }
      const angle = turns * out + (p - 0.2) * turns * 7 + clock * 0.12 * Math.sign(turns);
      mesh.rotation.set(angle * 0.55 + phases[i], angle, angle * 0.3 + phases[i] * 0.5);
    });
    crumbs.visible = p > 0.1 && p < 0.39;
    crumbs.material.uniforms.uSpread.value = ramp(p, 0.1, 0.27) * 0.8 + ramp(p, 0.28, 0.4) * 1.1;
    crumbs.material.uniforms.uTime.value = clock;
    crumbs.material.uniforms.uOpacity.value = ramp(p, 0.105, 0.14) * (1 - ramp(p, 0.31, 0.345));
    crumbs.material.uniforms.uOrigin.value = [0, BUCKET.height];

    // Fries rain onto the plate, then one is dunked in ketchup
    friesPlate.visible = p > 0.32 && p < 0.62;
    dish.visible = friesPlate.visible;
    cheese.visible = friesPlate.visible && landscape;
    onTheSide.visible = friesPlate.visible;
    dipper.visible = friesPlate.visible;
    friesShadows.forEach((shadow, i) => { shadow.visible = friesPlate.visible && (i < 2 || landscape); });
    if (friesPlate.visible) {
      pile.arrange((i) => clamp((p - 0.335 - i * 0.07) / 0.045));
      const down = ramp(p, 0.445, 0.48) * (1 - ramp(p, 0.5, 0.535));
      wet.value = p > 0.488 ? 1 : 0;
      const lifted = ramp(p, 0.5, 0.55);
      dish.position.x = FRIES + (landscape ? 1.95 : 0.95);
      dish.position.z = landscape ? 1.75 : 2.42;
      friesShadows[1].position.set(dish.position.x, 0.006, dish.position.z);
      onTheSide.position.set(FRIES + (landscape ? 0.05 : -1), 0.2, landscape ? 2.2 : 2.3);
      dipper.position.set(dish.position.x - 0.12 - lifted * 0.5, mix(3.6, 0.62, down) - lifted * 1.6, dish.position.z - 0.25 - lifted * 0.2);
      dipper.rotation.set(0.35, 0.5 + lifted * 0.6, mix(-1.05, -0.75, lifted), 'YXZ');
    }

    // The can turns to face the visitor beside the filmed glass
    cola.visible = p > 0.565 && p < 0.84;
    colaShadow.visible = cola.visible;
    const turned = ramp(p, 0.58, 0.68);
    cola.position.set(COLA, (1 - ramp(p, 0.58, 0.625)) * 1.4, 0);
    cola.rotation.y = (1 - turned) * -4.4 + (p - 0.68) * 2 - 0.1;
    colaShadow.position.set(COLA, 0.005, 0);

    // The table
    TABLE.forEach(({ object, shadow }, i) => {
      const down = clamp((p - 0.8 - i * 0.009) / 0.07);
      object.visible = down > 0;
      shadow.visible = down > 0;
      object.position.y = (1 - land(down)) * 5;
      shadow.material.uniforms.uOpacity.value = ramp(down, 0.4, 0.75);
    });

    floor.visible = filmed < 0.5;
    if (gloss) {
      gloss.material.uniforms.uOpacity.value = 0.34 * (1 - look.above * 0.45);
      const extras = [floor, gloss, steam, crumbs, bucketShadow, colaShadow, ...friesShadows, ...TABLE.map((item) => item.shadow)];
      const seen = extras.map((extra) => extra.visible);
      extras.forEach((extra) => { extra.visible = false; });
      props.scale.y = -1;
      renderer.setRenderTarget(mirror);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.setRenderTarget(null);
      props.scale.y = 1;
      extras.forEach((extra, i) => { extra.visible = seen[i]; });
    }
    renderer.shadowMap.needsUpdate = true;
    renderer.render(scene, camera);
  }

  // Draw only while the stage can be seen, and lower the resolution if frames are slow.
  let frame = 0;
  let last = 0;
  let visible = true;
  const pace = { time: 0, frames: 0 };
  function tick(now) {
    frame = requestAnimationFrame(tick);
    const elapsed = last ? (now - last) / 1000 : 1 / 60;
    last = now;
    draw(Math.min(elapsed, 0.05));
    pace.time += elapsed;
    pace.frames += 1;
    if (pace.frames === 45) {
      if (pace.time / 45 > 0.03 && ratio > 1) { ratio = Math.max(1, ratio * 0.75); resize(); }
      pace.time = 0;
      pace.frames = 0;
    }
  }
  function update() {
    const run = visible && !document.hidden;
    if (run && !frame) { last = 0; pace.time = 0; pace.frames = 0; frame = requestAnimationFrame(tick); }
    if (!run && frame) { cancelAnimationFrame(frame); frame = 0; }
  }
  const watcher = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; update(); });
  watcher.observe(stage);
  document.addEventListener('visibilitychange', update);
  const lost = (event) => { event.preventDefault(); onLost(); };
  front.addEventListener('webglcontextlost', lost);

  function dispose() {
    stopped = true;
    cancelAnimationFrame(frame);
    watcher.disconnect();
    sizes.disconnect();
    front.removeEventListener('webglcontextlost', lost);
    document.removeEventListener('visibilitychange', update);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    document.documentElement.removeEventListener('pointerleave', onLeave);
    for (const world of [scene, studio]) world.traverse((object) => { object.geometry?.dispose(); object.material?.dispose(); });
    for (const picture of Object.values(pictures)) picture.dispose();
    crumbs.material.uniforms.uMap.value.dispose();
    surroundings.dispose();
    mirror?.dispose();
    key.shadow.map?.dispose();
    renderer.dispose();
  }

  try {
    draw(0);
  } catch (error) {
    dispose();
    throw error;
  }
  update();
  loadFilm();
  return { dispose };
}
