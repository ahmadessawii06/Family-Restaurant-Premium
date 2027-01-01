import {
  BackSide, CylinderGeometry, DirectionalLight, DoubleSide, Euler, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial,
  MeshPhysicalMaterial, MeshStandardMaterial, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion,
  Scene, ShadowMaterial, Sprite, SpriteMaterial, TorusGeometry, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  BUCKET, barbecueTexture, bottleGeometry, bucketTexture, canGeometry, canTexture,
  photoTexture, pileFries, plateGeometry, puffTexture, sauceCup, sauceTops, sauceWallTexture, seeded,
} from './models.js';
import { COLORS, createBackdrop } from './backdrop.js';
import { loadFood } from './food.js';
import { EXTRAS, FLOOR_TILT, FRIES_SLOT, PLATE, SALAD_SLOT, SEATS, SIZES, TABLE, place, standHeight } from './layout.js';
import { body, keepApart } from './space.js';

const TAU = Math.PI * 2;
const PIECES = 17;
// The bucket's mix, dealt in threes. A thigh is the scanned drumstick, shortened and widened.
const MIX = [['drumstick'], ['strip', 'tender'], ['thigh', 'thigh', 'drumstick']];
// Half-length and radius of each kind, for keeping flying pieces apart.
const BULK = { drumstick: [0.52, 0.37], thigh: [0.2, 0.46], strip: [0.6, 0.22], tender: [0.5, 0.25] };
const SERVED = 0.74;
const LYING = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), Math.PI / 2);
const THIGH = new Vector3(1.32, 0.7, 1.2);
const STEAM = 5;
const FRIES = 64;
const LOOSE_FRIES = 16;
const UP = new Vector3(0, 1, 0);
const INTRO = 1.9;
// When each scene's colour floods in, as a share of the whole scroll.
const FLOODS = [[0.1, 0.19], [0.32, 0.41], [0.54, 0.63], [0.77, 0.86]];

const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const ramp = (value, from, to) => { const t = clamp((value - from) / (to - from)); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;
/** Eases through [progress, value] stops. */
function track(progress, stops) {
  let index = 0;
  while (index < stops.length - 2 && progress > stops[index + 1][0]) index += 1;
  const [from, a] = stops[index];
  const [to, b] = stops[index + 1];
  return mix(a, b, ramp(progress, from, to));
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = src;
  });
}

/** Where each piece sits: heaped in the bucket, circling it, and served on a plate. */
function choreograph() {
  const random = seeded(29);
  // Pieces lie across the bucket, heads up, rather than pointing out through its wall.
  const heap = (angle) => {
    const lean = 0.85 + random() * 0.6;
    const aside = angle + (random() < 0.5 ? -1 : 1) * (0.5 + random() * 0.9);
    const along = new Vector3(Math.cos(aside) * Math.sin(lean), Math.cos(lean), Math.sin(aside) * Math.sin(lean));
    return new Quaternion().setFromUnitVectors(UP, along).multiply(new Quaternion().setFromAxisAngle(UP, random() * TAU));
  };
  const dealt = [0, 0, 0];
  const seated = { drumstick: 0, strip: 0, tender: 0, thigh: 0 };
  return Array.from({ length: PIECES }, (_, i) => {
    const group = i % 3;
    const ring = i < 9 ? [0.86, 0.12, 9, i] : i < 15 ? [0.5, 0.5, 6, i - 9] : [0.17, 0.86, 2, i - 15];
    const angle = (ring[3] / ring[2]) * TAU + ring[1];
    const kind = MIX[group][dealt[group]++ % MIX[group].length];
    const seat = SEATS[kind][seated[kind]++];
    const [x, z] = place(seat.slot, TABLE.ring);
    return {
      kind,
      size: 0.86 + random() * 0.2,
      home: new Vector3(Math.cos(angle) * ring[0], BUCKET.height / 2 + ring[1], Math.sin(angle) * ring[0]),
      homeTurn: heap(angle),
      orbit: { angle: (i / PIECES) * TAU * 2 + random(), radius: 1.75 + random() * 0.75, y: -0.9 + (i / PIECES) * 3.3, speed: 0.16 + random() * 0.12 },
      axis: new Vector3(random() - 0.5, random() - 0.5, random() - 0.5).normalize(),
      seat: new Vector3(x + seat.x, seat.y, z + seat.z),
      // Strips lie on their broad side.
      seatTurn: new Quaternion().setFromEuler(new Euler(Math.PI / 2, 0, seat.turn + (random() - 0.5) * 0.08)).multiply(kind === 'strip' || kind === 'tender' ? LYING : new Quaternion()),
      delay: random(),
      hop: 0,
      speed: 0,
      twist: 0,
    };
  });
}

/**
 * Runs the show on a canvas inside `stage`. `onScene` reports the scene whose words should be visible.
 * Returns the controls the page needs: shake(), hold() and release() to freeze the show, and dispose().
 */
export async function startShow({ canvas, stage, track: scroller, logo, photos, models, onScene, onLost }) {
  const small = Math.min(window.innerWidth, window.innerHeight) < 600;
  const [food, image, canPhoto, zeroPhoto, bottlePhoto, cheddarPhoto, chiliPhoto] = await Promise.all([loadFood(models, small ? 4 : 8, small), ...[logo, photos.can, photos.zero, photos.bottles, photos.cheddar, photos.chili].map(loadImage)]);
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.toneMapping = NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = !small;
  renderer.shadowMap.type = PCFShadowMap;
  let ratio = Math.min(window.devicePixelRatio || 1, small ? 1.6 : 1.75);

  const scene = new Scene();
  const camera = new PerspectiveCamera(30, 1, 0.1, 60);
  camera.position.z = 13;
  const generator = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = generator.fromScene(room, 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.5;
  room.dispose();
  generator.dispose();

  const key = new DirectionalLight('#fff3df', 2.9);
  key.position.set(-3.5, 6, 7);
  key.castShadow = !small;
  key.shadow.mapSize.set(2048, 2048);
  Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 20 });
  key.shadow.bias = -0.0006;
  key.shadow.normalBias = 0.03;
  key.shadow.radius = 5;
  // A warm light from behind picks out the edges of the crust.
  const back = new DirectionalLight('#ffd7a1', 2.2);
  back.position.set(5, 4, -6);
  scene.add(key, back, new HemisphereLight('#ffffff', '#ffb27a', 0.45));

  const backdrop = createBackdrop();
  scene.add(backdrop.mesh);

  const world = new Group();
  scene.add(world);
  const shadowed = (mesh) => { mesh.castShadow = true; mesh.receiveShadow = true; return mesh; };
  const smooth = new MeshStandardMaterial({ vertexColors: true, roughness: 0.42 });

  function chicken(kind, size) {
    const scan = kind === 'thigh' ? 'drumstick' : kind;
    const mesh = shadowed(new Mesh(food.geometry[scan], food.materials[scan]));
    sizeChicken(mesh, kind, size);
    return mesh;
  }
  function sizeChicken(mesh, kind, size) {
    if (kind === 'thigh') mesh.scale.copy(THIGH).multiplyScalar(size);
    else mesh.scale.setScalar(size);
  }

  // Bucket
  const bucket = new Group();
  const wrap = bucketTexture(image, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  const wall = new CylinderGeometry(BUCKET.top, BUCKET.bottom, BUCKET.height, 72, 1, true);
  const shell = shadowed(new Mesh(wall, new MeshStandardMaterial({ map: wrap, roughness: 0.38 })));
  const paper = new MeshStandardMaterial({ color: '#f3e6d0', roughness: 0.9 });
  const inside = new Mesh(wall.clone().scale(0.985, 1, 0.985), paper.clone());
  inside.material.side = BackSide;
  inside.receiveShadow = true;
  const rim = shadowed(new Mesh(new TorusGeometry(BUCKET.top + 0.015, 0.06, 12, 72).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: '#ffffff', roughness: 0.4 })));
  rim.position.y = BUCKET.height / 2;
  const base = new Mesh(new CylinderGeometry(BUCKET.bottom, BUCKET.bottom, 0.04, 48), paper);
  base.position.y = -BUCKET.height / 2;
  // Below the pieces that jump out, more chicken lies flat, over a dark floor that hides the empty half of the bucket.
  const fill = new Group();
  const gloom = new Mesh(new CylinderGeometry(1.14, 1.14, 0.02, 40), new MeshStandardMaterial({ color: '#3a1405', roughness: 1 }));
  gloom.position.y = -0.3;
  fill.add(gloom);
  const pile = seeded(61);
  for (let i = 0; i < 11; i += 1) {
    const piece = chicken(['drumstick', 'thigh', 'tender'][i % 3], 0.8);
    const angle = i < 8 ? (i / 8) * TAU : (i / 3) * TAU + 0.4;
    const reach = i < 8 ? 0.68 : 0.22;
    piece.position.set(Math.cos(angle) * reach, (i < 8 ? 0 : 0.16) + pile() * 0.12, Math.sin(angle) * reach);
    piece.rotation.set(Math.PI / 2, 0, angle + (pile() - 0.5) * 0.7);
    piece.rotation.order = 'YXZ';
    fill.add(piece);
  }
  fill.position.y = BUCKET.height / 2 - 0.42;
  bucket.add(shell, inside, rim, base, fill);
  world.add(bucket);

  // Something to stand on: the real shadow, plus a soft dark patch that also works where shadows are off.
  const floor = new Group();
  const ground = new Mesh(new PlaneGeometry(26, 14).rotateX(-Math.PI / 2), new ShadowMaterial({ color: '#1d0500', opacity: 0.34 }));
  ground.receiveShadow = true;
  const smudge = puffTexture('24, 4, 0');
  const patch = new Mesh(new PlaneGeometry(1, 1).rotateX(-Math.PI / 2), new MeshBasicMaterial({ map: smudge, transparent: true, depthWrite: false }));
  patch.scale.set(5.6, 1, 4.4);
  patch.position.y = 0.005;
  floor.add(ground, patch);
  world.add(floor);

  // Steam
  const mist = puffTexture('255, 246, 235');
  const steam = Array.from({ length: STEAM }, () => {
    const puff = new Sprite(new SpriteMaterial({ map: mist, transparent: true, depthWrite: false, opacity: 0 }));
    world.add(puff);
    return puff;
  });

  // Table
  const table = new Group();
  const disc = shadowed(new Mesh(new CylinderGeometry(TABLE.radius, TABLE.radius, 0.16, 96), new MeshStandardMaterial({ color: '#9c160a', roughness: 0.7, envMapIntensity: 0.35 })));
  disc.position.y = -0.1;
  const band = new Mesh(new TorusGeometry(TABLE.radius - 0.13, 0.014, 6, 120).rotateX(Math.PI / 2), new MeshStandardMaterial({ color: '#ffb3a8' }));
  band.position.y = -0.01;
  table.add(disc, band);
  const plates = shadowed(new InstancedMesh(plateGeometry(), smooth, TABLE.plates));
  const matrix = new Matrix4();
  for (let slot = 0; slot < TABLE.plates; slot += 1) {
    const [x, z] = place(slot, TABLE.ring);
    plates.setMatrixAt(slot, matrix.makeScale(PLATE.scale, PLATE.scale, PLATE.scale).setPosition(x, 0, z));
  }
  table.add(plates);
  const cuts = Object.keys(food.geometry).filter((name) => name.startsWith('fry')).map((name) => food.geometry[name]);
  const cutSizes = cuts.map((cut) => {
    cut.computeBoundingBox();
    const { min, max } = cut.boundingBox;
    return { length: max.y - min.y, thick: (max.x - min.x + max.z - min.z) * 0.4 };
  });
  const fries = new Group();
  const heaped = pileFries(cutSizes, FRIES);
  cuts.forEach((cut, i) => {
    const mine = heaped.filter(([fry]) => fry === i);
    const batch = shadowed(new InstancedMesh(cut, food.materials.fries, mine.length));
    mine.forEach(([, where], n) => batch.setMatrixAt(n, where));
    fries.add(batch);
  });
  const [friesX, friesZ] = place(FRIES_SLOT, TABLE.ring);
  fries.position.set(friesX, 0.01, friesZ);
  const salad = shadowed(new Mesh(food.geometry.salad, food.materials.salad));
  const [saladX, saladZ] = place(SALAD_SLOT, TABLE.ring);
  salad.position.set(saladX, 0.03, saladZ);
  table.add(fries, salad);
  world.add(table);

  // Chicken
  const pieces = choreograph();
  // Every piece is its own mesh: the crust detail is stored per object, which instancing cannot turn with the piece.
  for (const piece of pieces) {
    piece.mesh = chicken(piece.kind, piece.size);
    piece.mesh.frustumCulled = false;
    piece.body = body(piece.mesh, ...BULK[piece.kind]);
    world.add(piece.mesh);
  }

  // A few fries fly round the bucket with the chicken.
  const flick = seeded(83);
  const loose = Array.from({ length: LOOSE_FRIES }, (_, i) => {
    const mesh = shadowed(new Mesh(cuts[i % cuts.length], food.materials.fries));
    world.add(mesh);
    const { length } = cutSizes[i % cuts.length];
    return {
      mesh, body: body(mesh, length / 2 - 0.05, 0.07, 0.15), angle: (i / LOOSE_FRIES) * TAU + flick(), radius: 1.6 + flick() * 1.1, y: -1.1 + flick() * 3.5, speed: 0.2 + flick() * 0.2, delay: flick(),
      axis: new Vector3(flick() - 0.5, flick() - 0.5, flick() - 0.5).normalize(),
    };
  });

  // The extras travel with the bucket from the first scene to the table.
  const maxAnisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const canWraps = [canTexture(canPhoto, 'coke', maxAnisotropy), canTexture(zeroPhoto, 'zero', maxAnisotropy)];
  const barbecuePrint = barbecueTexture(maxAnisotropy);
  const [bottlePrint, cheddarPrint, chiliPrint] = [bottlePhoto, cheddarPhoto, chiliPhoto].map((photo) => photoTexture(photo, maxAnisotropy));
  const cheddarWall = sauceWallTexture(chiliPhoto, [214, 128, 8], [255, 214, 92], 12, maxAnisotropy);
  const barbecueWall = sauceWallTexture(chiliPhoto, [38, 8, 3], [150, 62, 26], 2, maxAnisotropy);
  const metal = new MeshStandardMaterial({ color: '#d9dce0', metalness: 1, roughness: 0.27, envMapIntensity: 1.7 });
  // Groups each item's parts and centres it on its own height.
  function item(height, ...meshes) {
    const inner = new Group();
    inner.add(...meshes.map(shadowed));
    inner.position.y = -height / 2;
    const group = new Group();
    group.add(inner);
    return group;
  }
  const canParts = canGeometry();
  const [can, zero] = canWraps.map((map) => item(
    0,
    new Mesh(canParts.wall, new MeshPhysicalMaterial({ map, roughness: 0.4, clearcoat: 0.35, clearcoatRoughness: 0.15 })),
    new Mesh(canParts.base, metal),
    new Mesh(food.geometry.lid, metal),
  ));
  const plastic = () => new MeshPhysicalMaterial({ map: bottlePrint, color: '#e2e2e2', roughness: 0.22, clearcoat: 0.55, clearcoatRoughness: 0.06, envMapIntensity: 0.6 });
  const clearPlastic = new MeshStandardMaterial({ color: '#f4f8fa', transparent: true, opacity: 0.28, roughness: 0.08, envMapIntensity: 1.6, side: DoubleSide, depthWrite: false });
  const bottle = (name, capColor, drink) => {
    const parts = bottleGeometry(name);
    const cap = new Mesh(food.geometry.cap, new MeshStandardMaterial({ color: capColor, roughness: 0.45 }));
    cap.position.y = parts.capHeight;
    const group = item(0, new Mesh(parts.body, plastic()), cap);
    if (parts.neck) {
      const neck = new Mesh(parts.neck, clearPlastic);
      group.children[0].add(neck, new Mesh(parts.level, new MeshStandardMaterial({ color: drink, roughness: 0.15 })));
    }
    return group;
  };
  // Sauces reflect little of the room, so their own colour stays strong.
  const wet = (extra) => new MeshPhysicalMaterial({ roughness: 0.3, specularIntensity: 0.4, clearcoat: 0.25, clearcoatRoughness: 0.08, envMapIntensity: 0.45, shadowSide: DoubleSide, ...extra });
  const cup = sauceCup();
  const tops = sauceTops();
  const clear = new MeshStandardMaterial({ color: '#ffffff', transparent: true, opacity: 0.42, roughness: 0.12, side: DoubleSide, depthWrite: false });
  const sauce = (top, wall, surface) => {
    const group = item(cup.height, new Mesh(cup.wall, wet({ clearcoat: 0.5, ...wall })), new Mesh(top, wet(surface)), new Mesh(cup.rim, clear));
    group.children[0].children[2].castShadow = false;
    return group;
  };
  const chili = sauce(tops.chili, { map: chiliPrint, color: '#d6c6be' }, { map: chiliPrint, color: '#a88c84' });
  const cheddar = sauce(tops.cheddar, { map: cheddarWall }, { map: cheddarPrint, color: '#c9b287' });
  const barbecue = sauce(tops.barbecue, { map: barbecueWall }, { map: barbecuePrint, color: '#b58a80', roughness: 0.2, clearcoat: 0.45 });
  const bun = (turn) => { const roll = new Mesh(food.geometry.bread, food.materials.bread); roll.rotation.y = turn; return item(0, roll); };
  const objects = {
    can, zero, cheddar, chili, barbecue,
    coke: bottle('coke', '#d8101c', '#2a0a05'), fanta: bottle('fanta', '#ff6a10', '#b04200'), sprite: bottle('sprite', '#0b8f45'),
    bunA: bun(0.6), bunB: bun(3.4),
  };
  const extras = EXTRAS.map((extra) => {
    const object = objects[extra.name];
    const { radius, height } = SIZES[extra.size];
    return { ...extra, object, body: body(object, Math.max(0, height / 2 - radius), radius, 3) };
  });
  const flyers = [...pieces, ...loose, ...extras].map((thing) => thing.body);
  for (const { object } of extras) world.add(object);
  const dunker = shadowed(new Mesh(food.geometry.drumstick, food.materials.dipped));
  world.add(dunker);

  const view = { width: 1, height: 1, wide: 1, tall: 1, landscape: true };
  function resize() {
    view.width = stage.clientWidth;
    view.height = stage.clientHeight;
    view.landscape = view.width > view.height * 1.05;
    renderer.setPixelRatio(ratio);
    renderer.setSize(view.width, view.height, false);
    camera.aspect = view.width / view.height;
    camera.updateProjectionMatrix();
    view.tall = 2 * camera.position.z * Math.tan((camera.fov * Math.PI) / 360);
    view.wide = view.tall * camera.aspect;
    backdrop.uniforms.uSize.value.set(view.width, view.height);
    backdrop.uniforms.uPixel.value = ratio;
    backdrop.uniforms.uCheck.value = clamp(window.innerWidth * 0.07, 52, 104);
  }
  resize();
  const sizes = new ResizeObserver(resize);
  sizes.observe(stage);

  // Pointer: the bucket leans to it, and a sideways drag spins the bucket.
  const pointer = { x: 0, y: 0, active: 0, drag: null, moved: 0 };
  const lean = { x: 0, y: 0 };
  let spin = 0;
  let spinSpeed = 0;
  function onMove(event) {
    const box = stage.getBoundingClientRect();
    const unit = Math.min(box.width, box.height);
    pointer.x = (event.clientX - box.left - box.width / 2) / unit;
    pointer.y = -(event.clientY - box.top - box.height / 2) / unit;
    pointer.active = 1;
    if (pointer.drag !== event.pointerId) return;
    const step = event.clientX - pointer.last;
    pointer.last = event.clientX;
    pointer.moved += Math.abs(step);
    spinSpeed = mix(spinSpeed, step * 0.55, 0.5);
    spin += step * 0.0085;
  }
  function onDown(event) {
    if ((event.pointerType === 'mouse' && event.button !== 0) || event.target.closest('a, button, nav')) return;
    pointer.drag = event.pointerId;
    pointer.last = event.clientX;
    pointer.moved = 0;
    stage.classList.add('is-dragging');
    onMove(event);
  }
  function onUp(event) {
    if (event.type === 'pointerup' && pointer.drag === event.pointerId && pointer.moved < 6) shake(0.6);
    pointer.drag = null;
    stage.classList.remove('is-dragging');
    if (event.pointerType !== 'mouse') pointer.active = 0;
  }
  const onLeave = () => { pointer.active = 0; };
  stage.addEventListener('pointerdown', onDown);
  window.addEventListener('pointermove', onMove, { passive: true });
  window.addEventListener('pointerup', onUp);
  window.addEventListener('pointercancel', onUp);
  document.documentElement.addEventListener('pointerleave', onLeave);

  let jolt = 0;
  function shake(force = 1) {
    jolt = force;
    for (const piece of pieces) {
      piece.speed = (3.2 + Math.random() * 3.4) * force * (piece.home.y > BUCKET.height / 2 + 0.3 ? 1 : 0.6);
      piece.twist = (Math.random() - 0.5) * 10 * force;
    }
  }

  const scratch = { a: new Vector3(), b: new Vector3(), c: new Vector3(), qa: new Quaternion(), qb: new Quaternion(), qc: new Quaternion() };
  const turned = new Euler();
  let progress = 0;
  let clock = 0;
  let shown = -1;
  let first = true;
  let held = false;

  function readProgress() {
    const box = scroller.getBoundingClientRect();
    return clamp(-box.top / Math.max(1, box.height - view.height));
  }

  function draw(delta) {
    clock += delta;
    const target = held ? progress : readProgress();
    progress = first ? target : mix(progress, target, 1 - Math.exp(-delta * 7));
    if (first) { first = false; if (target > 0.02) clock = INTRO; }
    const p = progress;
    const arrive = ramp(clock, INTRO * 0.35, INTRO + 0.5);
    const { wide, tall, landscape } = view;
    const fit = Math.min(1, wide / (landscape ? 3.7 : 4), tall / 6.4);

    // Backdrop
    const u = backdrop.uniforms;
    let index = 0;
    let flood = clamp(clock / INTRO);
    flood = flood * flood * (3 - 2 * flood);
    if (flood >= 1) {
      index = 1;
      flood = 0;
      FLOODS.forEach(([from, to], i) => {
        if (p >= to) index = i + 2;
        else if (p >= from) flood = (p - from) / (to - from);
      });
    }
    u.uBase.value = COLORS[index];
    u.uNext.value = COLORS[index + 1];
    u.uFlood.value = flood;
    u.uDown.value = index === 0 ? 1 : 0;
    u.uCloth.value.set(index === 5 ? 1 : 0, index === 4 ? 1 : 0);
    // The first and last colours have to meet the page exactly, so they stay flat.
    const flat = (i) => (i === 0 || i >= 5 ? 0 : 1);
    u.uLit.value.set(flat(index), flat(index + 1));

    // Words
    const active = p < 0.13 ? 0 : p > 0.17 && p < 0.34 ? 1 : p > 0.39 && p < 0.56 ? 2 : p > 0.61 && p < 0.79 ? 3 : p > 0.85 ? 4 : -1;
    if (active !== shown) { shown = active; onScene(active); }

    // Bucket
    if (pointer.drag === null) { spin += spinSpeed * delta; spinSpeed *= Math.exp(-delta * 1.6); }
    lean.x = mix(lean.x, pointer.active * pointer.y, 1 - Math.exp(-delta * 4));
    lean.y = mix(lean.y, pointer.active * pointer.x, 1 - Math.exp(-delta * 4));
    jolt *= Math.exp(-delta * 4.5);
    const served = ramp(p, 0.79, 0.93);
    const burst = ramp(p, 0.12, 0.22) * (1 - ramp(p, 0.31, 0.38));
    const side = wide * 0.22;
    // On wide screens the bucket and everything beside it fit between the two words.
    const heroSize = landscape ? Math.min(fit, wide * 0.082) : fit * 1.04;
    const spinSize = fit * (landscape ? 1.02 : 0.82);
    const left = landscape ? -side : 0;
    // While the sauces have the stage, the bucket waits below it.
    const away = ramp(p, 0.33, 0.42) * (1 - ramp(p, 0.54, 0.63));
    bucket.position.set(
      track(p, [[0, 0], [0.1, 0], [0.2, left], [0.79, left], [0.91, 0]]),
      track(p, [[0, landscape ? -0.55 : -0.72], [0.1, landscape ? -0.55 : -0.72], [0.2, landscape ? -0.75 : -1.45], [0.56, landscape ? -0.45 : -1.25], [0.79, landscape ? -0.45 : -1.25], [0.91, BUCKET.height * 0.21]]) * (landscape ? fit : 1)
        - (1 - arrive) * tall - away * tall * 1.1,
      0,
    );
    const scale = track(p, [[0, heroSize], [0.1, heroSize], [0.2, fit * 0.82], [0.45, fit * 0.82], [0.56, spinSize], [0.79, spinSize], [0.91, 0.46]]);
    bucket.scale.setScalar(scale);
    bucket.rotation.set(
      0.14 * (1 - served) - lean.x * 0.25,
      -Math.PI / 2 + track(p, [[0, 0], [0.1, 0.25], [0.24, Math.PI], [0.32, Math.PI + 0.3], [0.62, TAU], [0.78, TAU], [0.93, TAU + Math.PI]]) + spin + lean.y * 0.5 + (1 - arrive) * -2.4 + Math.sin(clock * 0.6) * 0.07,
      Math.sin(clock * 34) * 0.11 * jolt + Math.sin(clock * 0.9) * 0.018 * (1 - served),
      'XYZ',
    );
    bucket.updateMatrix();
    const unit = Math.min(wide, tall);
    u.uLight.value.set(bucket.position.x / unit, (landscape ? 0.06 : -0.08));
    const standing = (1 - ramp(p, 0.1, 0.17)) * arrive + ramp(p, 0.56, 0.64) * (1 - ramp(p, 0.77, 0.81));
    floor.visible = standing > 0.01;
    floor.position.set(bucket.position.x, bucket.position.y - (BUCKET.height / 2 + 0.01) * scale, 0);
    floor.rotation.x = FLOOR_TILT;
    floor.scale.setScalar(scale);
    ground.material.opacity = 0.34 * standing;
    patch.material.opacity = 0.62 * standing;
    steam.forEach((puff, i) => {
      const life = (clock * 0.16 + i / STEAM) % 1;
      const drift = Math.sin(clock * 0.5 + i * 2.1);
      puff.visible = standing > 0.01;
      puff.position.set(bucket.position.x + (drift * 0.35 + (i % 3 - 1) * 0.5) * scale, bucket.position.y + (2 + life * 1.9) * scale, 0.4);
      puff.scale.set((1 + life * 1.3) * scale, (1.5 + life * 1.6) * scale, 1);
      puff.material.rotation = drift * 0.5;
      puff.material.opacity = Math.sin(life * Math.PI) * 0.17 * standing;
    });

    // Table: rises flat while the view swings overhead.
    const tableSize = Math.min(1, (wide * (landscape ? 0.5 : 1.08)) / (TABLE.radius * 2), (tall * 0.63) / (TABLE.radius * 2));
    world.scale.setScalar(mix(1, tableSize, served));
    world.position.y = mix(0, landscape ? -0.1 : 0, served);
    world.rotation.x = mix(0, 1.02, served);
    table.visible = p > 0.77;
    table.position.y = mix(-7, -0.02, served);
    table.rotation.y = (1 - served) * 1.6 + spin + clock * 0.05;
    table.updateMatrix();
    const grown = ramp(p, 0.88, 0.95);
    fries.scale.setScalar(Math.max(0.001, 0.94 * grown * (1 + Math.sin(grown * Math.PI) * 0.18)));
    salad.scale.setScalar(Math.max(0.001, grown));

    // Chicken
    const { a, b, c, qa, qb, qc } = scratch;
    const roam = landscape ? 1 : Math.min(1, wide / 5);
    for (const piece of pieces) {
      if (piece.speed || piece.hop) {
        piece.speed -= 15 * delta;
        piece.hop += piece.speed * delta;
        if (piece.hop <= 0) { piece.hop = 0; piece.speed = piece.speed < -2 ? -piece.speed * 0.28 : 0; if (!piece.speed) piece.twist = 0; }
      }
      a.copy(piece.home);
      a.y += piece.hop;
      a.applyMatrix4(bucket.matrix);
      qa.setFromAxisAngle(piece.axis, piece.hop * piece.twist * 0.35).premultiply(piece.homeTurn).premultiply(bucket.quaternion);

      const { orbit } = piece;
      const angle = orbit.angle + clock * orbit.speed + p * 7 + spin * 0.6;
      b.set(
        bucket.position.x + Math.cos(angle) * orbit.radius * roam,
        bucket.position.y + (orbit.y + Math.sin(clock * 0.8 + orbit.angle) * 0.12) * fit,
        Math.sin(angle) * orbit.radius * 0.8 * roam,
      );
      qb.setFromAxisAngle(piece.axis, clock * 0.5 + p * 14 + orbit.angle);

      const out = clamp(burst * 1.35 - piece.delay * 0.35);
      a.lerp(b, out);
      a.y += Math.sin(out * Math.PI) * 1.1 * fit;
      qa.slerp(qb, out);

      const down = ramp(p, 0.8 + piece.delay * 0.05, 0.9 + piece.delay * 0.05);
      if (down > 0) {
        c.copy(piece.seat).applyMatrix4(table.matrix);
        qc.copy(table.quaternion).multiply(piece.seatTurn);
        a.lerp(c, down);
        a.y += Math.sin(down * Math.PI) * 2.2;
        qa.slerp(qc, down);
      }
      piece.mesh.position.copy(a);
      piece.mesh.quaternion.copy(qa);
      const grow = mix(piece.size * mix(scale, scale * 0.94, out), SERVED, down);
      sizeChicken(piece.mesh, piece.kind, grow);
      piece.body.grow = grow;
      piece.body.weight = out * (1 - down);
    }

    // Loose fries leave the bucket and drop back into it.
    for (const { mesh, body: bulk, angle, radius, y, speed, delay, axis } of loose) {
      const out = clamp(burst * 1.35 - delay * 0.35);
      mesh.visible = out > 0.001;
      bulk.weight = out;
      bulk.grow = scale;
      if (!mesh.visible) continue;
      const now = angle + clock * speed + p * 7 + spin * 0.6;
      a.set(0, BUCKET.height / 2 - 0.2, 0).applyMatrix4(bucket.matrix);
      b.set(bucket.position.x + Math.cos(now) * radius * roam, bucket.position.y + (y + Math.sin(clock + angle) * 0.1) * fit, Math.sin(now) * radius * 0.8 * roam);
      mesh.position.copy(a.lerp(b, out));
      mesh.position.y += Math.sin(out * Math.PI) * 0.9 * fit;
      mesh.quaternion.setFromAxisAngle(axis, clock * 0.7 + p * 16 + angle * 3);
      mesh.scale.setScalar(scale * mix(0.6, 1, out));
    }

    // Extras
    const dipSize = fit * (landscape ? 1.12 : 0.92);
    const dipX = landscape ? side : 0;
    const dipY = landscape ? -0.3 : -0.8;
    extras.forEach(({ object, body: bulk, size, stand, orbit, dip: pose, serve, upright }, i) => {
      const lag = i * 0.008;
      a.set(stand[0], standHeight(size, stand[1], stand[2]) + stand[4], stand[1]).multiplyScalar(scale).add(bucket.position);
      qa.setFromEuler(turned.set(0.1 - lean.x * 0.2, (stand[0] > 0 ? -0.2 : 0.2) + lean.y * 0.5 + Math.sin(clock * 0.7 + i) * 0.1, stand[3]));
      let grow = scale * stand[2];

      const float = ramp(p, 0.11 + lag, 0.2 + lag);
      const settle = ramp(p, 0.31 + lag, 0.41 + lag);
      const back = ramp(p, 0.54 + lag, 0.63 + lag);
      const down = ramp(p, 0.8 + lag, 0.91 + lag);
      if (float > 0 && settle < 1) {
        const angle = orbit[0] + clock * 0.2 + p * 7 + spin * 0.6;
        b.set(bucket.position.x + Math.cos(angle) * 2.25 * roam, (landscape ? -0.6 : -1.45) + (orbit[1] + Math.sin(clock * 0.9 + i) * 0.14) * fit, Math.sin(angle) * 1.7 * roam);
        a.lerp(b, float);
        qa.slerp(qb.setFromEuler(turned.set(0.35 + Math.sin(clock * 0.6 + i) * 0.25, Math.sin(clock * 0.4 + i * 2) * 0.6, Math.sin(clock * 0.5 + i * 1.7) * 0.4)), float);
        grow = mix(grow, fit * 0.95, float);
      }
      if (settle > 0 && back < 1) {
        const stay = settle * (1 - back);
        b.set(dipX + pose[0] * dipSize, dipY + (pose[1] + Math.sin(clock * 1.1 + i * 1.3) * 0.03) * dipSize, pose[2] * dipSize);
        a.lerp(b, stay);
        qa.slerp(qb.setFromEuler(turned.set(pose[4] - lean.x * 0.2, spin + lean.y * 0.5, pose[5])), stay);
        grow = mix(grow, dipSize * pose[3], stay);
      }
      if (down > 0) {
        const [x, z] = place(serve[0], serve[1]);
        c.set(x, TABLE.top + (SIZES[size].height * serve[2]) / 2, z).applyMatrix4(table.matrix);
        a.lerp(c, down);
        a.y += Math.sin(down * Math.PI) * 1.6;
        // The can keeps facing the visitor while the table turns.
        qa.slerp(qb.setFromEuler(turned.set(0, upright ? 0 : table.rotation.y, 0)), down);
        grow = mix(grow, serve[2], down);
      }
      object.position.copy(a);
      object.quaternion.copy(qa);
      object.scale.setScalar(grow);
      bulk.grow = grow;
      bulk.weight = float * (1 - settle);
    });
    keepApart(flyers, bucket.position, scale, delta);

    // A drumstick dunks into the barbecue sauce.
    const dunk = ramp(p, 0.37, 0.43) * (1 - ramp(p, 0.53, 0.58));
    dunker.visible = dunk > 0.001;
    if (dunker.visible) {
      const lift = 0.5 + 0.5 * Math.cos(clock * 1.7);
      dunker.position.set(dipX + 0.1 * dipSize, dipY + mix(0.02, 0.95, lift * lift * (3 - 2 * lift)) * dipSize + (1 - dunk) * tall * 0.8, 1.05 * dipSize);
      dunker.rotation.set(0.1, clock * 0.5 + spin, -0.16 + Math.sin(clock * 0.85) * 0.1);
      dunker.scale.setScalar(dipSize * 1.12);
    }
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
      if (pace.time / 45 > 0.03 && ratio > 0.8) {
        ratio = Math.max(0.75, ratio * 0.75);
        if (ratio < 1) key.castShadow = false;
        resize();
      }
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
  canvas.addEventListener('webglcontextlost', lost);

  function dispose() {
    cancelAnimationFrame(frame);
    watcher.disconnect();
    sizes.disconnect();
    canvas.removeEventListener('webglcontextlost', lost);
    document.removeEventListener('visibilitychange', update);
    stage.removeEventListener('pointerdown', onDown);
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', onUp);
    document.documentElement.removeEventListener('pointerleave', onLeave);
    scene.traverse((object) => {
      object.geometry?.dispose();
      object.material?.dispose();
      if (object.isInstancedMesh) object.dispose();
    });
    for (const texture of [wrap, ...canWraps, bottlePrint, barbecuePrint, barbecueWall, cheddarPrint, cheddarWall, chiliPrint, smudge, mist, ...food.textures]) texture.dispose();
    environment.dispose();
    renderer.dispose();
  }

  try {
    draw(0);
  } catch (error) {
    dispose();
    throw error;
  }
  update();
  const hold = () => { held = true; };
  function release() {
    held = false;
    // Out of sight, the show may simply be where the page is by now.
    if (scroller.getBoundingClientRect().bottom <= 1) first = true;
  }
  return { shake, hold, release, dispose };
}
