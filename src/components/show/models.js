import {
  BoxGeometry, BufferAttribute, BufferGeometry, CircleGeometry, Color, CylinderGeometry, DoubleSide, Group, LatheGeometry,
  Mesh, MeshPhysicalMaterial, MeshStandardMaterial, MirroredRepeatWrapping, RepeatWrapping, SRGBColorSpace, TorusGeometry, Vector2,
} from 'three';

export const BUCKET = { top: 1.35, bottom: 1.15, height: 1.42 };
export const CAN = { radius: 0.36, height: 1.6 };

export function seeded(seed) {
  let state = seed;
  return () => { state = (state * 16807) % 2147483647; return state / 2147483647; };
}

/** The solids made by scripts/show-models/build.mjs. */
export function readFood(buffer) {
  const length = new DataView(buffer).getUint32(0, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, length)));
  const start = 4 + length;
  return Object.fromEntries(Object.entries(header).map(([name, part]) => {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(new Int16Array(buffer, start + part.position[0], part.position[1]), 3, true));
    geometry.setAttribute('normal', new BufferAttribute(new Int8Array(buffer, start + part.normal[0], part.normal[1]), 3, true));
    geometry.setIndex(new BufferAttribute(new Uint16Array(buffer, start + part.index[0], part.index[1]), 1));
    return [name, { geometry, aspect: part.aspect }];
  }));
}

export function color(texture, wrap) {
  texture.colorSpace = SRGBColorSpace;
  if (wrap) { texture.wrapS = wrap; texture.wrapT = wrap; }
  return texture;
}

// Fine relief taken from the photo itself, so light catches every crumb. The slope is measured in the object's own axes.
const RELIEF = `
  uniform mat3 normalMatrix;
  // Two turned copies of the patch, mixed in blotches, hide that it repeats.
  vec3 patchy(sampler2D from, vec2 p) {
    float blotch = smoothstep(-0.25, 0.25, sin(p.x * 3.1 + 1.7) * sin(p.y * 2.7 + 0.4) + 0.4 * sin(p.x * 5.3 - p.y * 4.1));
    return mix(texture2D(from, p).rgb, texture2D(from, mat2(0.62, 0.55, -0.55, 0.62) * p + 0.37).rgb, blotch);
  }
  float tone(vec3 c) { return sqrt(dot(c, vec3(0.3, 0.59, 0.11))); }
  vec3 reliefNormal(vec3 n, vec3 slope, float facing) { return normalize(normalMatrix * (n - (slope - dot(slope, n) * n))) * facing; }`;

/** Wears the photo on its front and back and a patch of the same crust around the sides. */
export function foodMaterial({ photo, sides, aspect, tile = 0.5, relief = 0.024, ...rest }) {
  const material = new MeshPhysicalMaterial({ roughness: 0.62, clearcoat: 0.22, clearcoatRoughness: 0.38, envMapIntensity: 0.7, color: '#fff3dc', ...rest });
  color(photo);
  color(sides, MirroredRepeatWrapping);
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, { uPhoto: { value: photo }, uSides: { value: sides }, uAspect: { value: new Vector2(...aspect) } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vAt, vOut;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position; vOut = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vAt, vOut; uniform sampler2D uPhoto, uSides; uniform vec2 uAspect;${RELIEF}`)
      .replace('#include <map_fragment>', `
        vec3 way = abs(normalize(vOut));
        vec2 onPhoto = vAt.xy / uAspect + 0.5;
        vec3 front = texture2D(uPhoto, onPhoto).rgb;
        vec2 sideX = vAt.zy / ${tile.toFixed(2)}; vec2 sideY = vAt.xz / ${tile.toFixed(2)};
        vec3 onX = patchy(uSides, sideX); vec3 onY = patchy(uSides, sideY);
        float share = way.x / (way.x + way.y + 0.001);
        float ahead = smoothstep(0.3, 0.65, way.z);
        vec3 skin = mix(mix(onY, onX, share), front, ahead);
        diffuseColor.rgb *= skin;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        const float e = 0.008;
        vec3 slope = ahead * vec3(tone(texture2D(uPhoto, onPhoto + vec2(e / uAspect.x, 0.0)).rgb), tone(texture2D(uPhoto, onPhoto + vec2(0.0, e / uAspect.y)).rgb), tone(front)) - ahead * tone(front);
        float s = e / ${tile.toFixed(2)};
        float x0 = tone(onX), y0 = tone(onY);
        slope += (1.0 - ahead) * share * vec3(0.0, tone(patchy(uSides, sideX + vec2(0.0, s))) - x0, tone(patchy(uSides, sideX + vec2(s, 0.0))) - x0);
        slope += (1.0 - ahead) * (1.0 - share) * vec3(tone(patchy(uSides, sideY + vec2(s, 0.0))) - y0, 0.0, tone(patchy(uSides, sideY + vec2(0.0, s))) - y0);
        normal = reliefNormal(normalize(vOut), slope / e * ${relief.toFixed(3)}, faceDirection);`);
  };
  material.customProgramCacheKey = () => `food${tile}${relief}`;
  return material;
}

const lathe = (points, segments = 72) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), segments);
const plastic = (options) => new MeshPhysicalMaterial({ roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.2, envMapIntensity: 0.6, ...options });
/** A print that shows on the front and again on the back. */
const wrapped = (texture) => { color(texture, RepeatWrapping); texture.repeat.x = 2; texture.offset.x = 0.5; return texture; };
function group(...parts) {
  const all = new Group();
  all.add(...parts);
  all.traverse((part) => { if (part.isMesh) { part.castShadow = true; part.receiveShadow = true; } });
  return all;
}

export function bucketModel(print) {
  const { top, bottom, height } = BUCKET;
  const paper = plastic({ color: '#fff8f0', roughness: 0.5, clearcoat: 0.15, side: DoubleSide });
  const wall = new Mesh(new CylinderGeometry(top, bottom, height, 96, 1, true).translate(0, height / 2, 0), plastic({ map: wrapped(print), color: new Color(1.22, 1.18, 1.16), roughness: 0.5, clearcoat: 0.25 }));
  const inside = new Mesh(new CylinderGeometry(top - 0.03, bottom - 0.03, height, 64, 1, true).translate(0, height / 2, 0), paper);
  const rim = new Mesh(new TorusGeometry(top + 0.012, 0.045, 14, 96).rotateX(Math.PI / 2).translate(0, height, 0), paper);
  // What can be seen between the pieces.
  const depth = new Mesh(new CircleGeometry(top - 0.03, 48).rotateX(-Math.PI / 2).translate(0, height - 0.12, 0), new MeshStandardMaterial({ color: '#3b1503', roughness: 1 }));
  return group(wall, inside, rim, depth);
}

export function canModel(print) {
  const { radius: r, height: h } = CAN;
  const steel = new MeshStandardMaterial({ color: '#dfe3e8', metalness: 1, roughness: 0.28 });
  return group(
    new Mesh(new CylinderGeometry(r, r, h - 0.16, 72, 1, true).translate(0, h / 2, 0), new MeshPhysicalMaterial({ map: wrapped(print), color: new Color(1.3, 1.15, 1.15), roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.12, envMapIntensity: 0.45 })),
    new Mesh(lathe([[0, 0.05], [r * 0.7, 0.04], [r * 0.8, 0], [r * 0.86, 0.01], [r, 0.08]]), steel),
    new Mesh(lathe([[r, h - 0.08], [r * 0.88, h - 0.015], [r * 0.9, h], [r * 0.86, h + 0.005], [r * 0.83, h - 0.03], [0, h - 0.03]]), steel),
    new Mesh(new TorusGeometry(0.07, 0.016, 8, 24).rotateX(Math.PI / 2).scale(1, 1, 1.5).translate(0, h - 0.012, 0.06), steel),
  );
}

const CUP = [[0, 0], [0.33, 0], [0.355, 0.02], [0.43, 0.42], [0.47, 0.43], [0.475, 0.455], [0.445, 0.465], [0.42, 0.45]];
/** A menu sauce in its own cup: `top` is the sauce seen from above, `side` the photo of a see-through wall. */
export function sauceCup(top, { side, wall = '#0b0b0d' }) {
  const cup = lathe(CUP, 96);
  if (side) {
    const p = cup.attributes.position;
    for (let i = 0; i < p.count; i += 1) {
      if (p.getY(i) > 0.4 || p.getY(i) < 0.01) continue;
      const push = 1 + Math.cos(Math.atan2(p.getZ(i), p.getX(i)) * 28) * 0.022;
      p.setX(i, p.getX(i) * push);
      p.setZ(i, p.getZ(i) * push);
    }
    cup.computeVertexNormals();
  }
  const surface = new CircleGeometry(0.43, 64, 0, Math.PI * 2).rotateX(-Math.PI / 2).translate(0, 0.44, 0);
  const parts = [new Mesh(cup, side ? plastic({ map: wrapped(side), roughness: 0.2 }) : plastic({ color: wall }))];
  if (side) parts.push(new Mesh(new TorusGeometry(0.455, 0.02, 10, 72).rotateX(Math.PI / 2).translate(0, 0.45, 0), plastic({ color: '#fff4ee', roughness: 0.15 })));
  parts.push(new Mesh(surface, plastic({ map: color(top), color: side ? '#ff9c84' : '#ffffff', roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.3, envMapIntensity: 0.35 })));
  return group(...parts);
}
export function sealedCup(lid) {
  return group(
    new Mesh(lathe(CUP), plastic({ color: '#f4efe8' })),
    new Mesh(new CylinderGeometry(0.5, 0.5, 0.014, 72).translate(0, 0.47, 0), plastic({ color: '#3a211c' })),
    new Mesh(new CircleGeometry(0.498, 72).rotateX(-Math.PI / 2).translate(0, 0.479, 0), plastic({ map: color(lid), roughness: 0.5, clearcoat: 0.2, envMapIntensity: 0.35 })),
  );
}

/** White enamel with a navy rim, like the site's plates. */
export function plateModel(radius, depth) {
  const enamel = plastic({ color: '#fffdf9', roughness: 0.22, clearcoat: 0.8, side: DoubleSide });
  const r = radius;
  return group(
    new Mesh(lathe([[0, 0.03], [r * 0.6, 0.03], [r * 0.72, 0.06], [r * 0.95, depth], [r, depth + 0.02], [r * 0.985, depth - 0.01], [r * 0.74, 0.01], [r * 0.6, 0], [0, 0]], 96), enamel),
    new Mesh(new TorusGeometry(r, 0.028, 12, 128).rotateX(Math.PI / 2).translate(0, depth + 0.018, 0), plastic({ color: '#1a1e5a' })),
  );
}

export const KETCHUP = new Color('#b30a02');
/** Ketchup spooned into a dish: soft spiral folds, wet surface. */
export function ketchupModel(radius) {
  const rings = 40; const around = 96;
  const points = []; const index = [];
  for (let i = 0; i <= rings; i += 1) for (let j = 0; j < around; j += 1) {
    const share = i / rings; const angle = (j / around) * Math.PI * 2;
    const fold = Math.sin(share * 13 - angle) * 0.5 + 0.5;
    const height = 0.05 * (1 - share ** 6) + fold ** 1.6 * 0.045 * Math.sin(Math.PI * Math.min(1, share * 1.05)) + (1 - share) ** 3 * 0.09;
    points.push(Math.cos(angle) * share * radius, height, Math.sin(angle) * share * radius);
    if (i < rings) { const a = i * around + j; const b = i * around + ((j + 1) % around); index.push(a, b, a + around, b, b + around, a + around); }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(points), 3));
  geometry.setIndex(index);
  geometry.computeVertexNormals();
  return group(new Mesh(geometry, new MeshPhysicalMaterial({ color: KETCHUP, roughness: 0.3, clearcoat: 0.9, clearcoatRoughness: 0.1, envMapIntensity: 0.28, side: DoubleSide })));
}

/** One fry, lying along x, one unit long. */
export function fryGeometry(seed) {
  const random = seeded(seed);
  const bend = (random() - 0.5) * 0.16;
  const geometry = new BoxGeometry(1, 1, 1, 18, 4, 4);
  const p = geometry.attributes.position; const uv = geometry.attributes.uv;
  const wave = [random() * 6, random() * 6, random() * 6];
  for (let i = 0; i < p.count; i += 1) {
    const x = p.getX(i); let y = p.getY(i) * 2; let z = p.getZ(i) * 2;
    const round = (Math.abs(y) ** 5 + Math.abs(z) ** 5) ** 0.2 || 1; const most = Math.max(Math.abs(y), Math.abs(z)) || 1;
    y *= most / round; z *= most / round;
    const end = Math.max(0, Math.abs(x) - 0.44) / 0.06;
    const thick = 0.074 * (1 - end * end * 0.28) * (1 + Math.sin(x * 9 + wave[0]) * 0.07 + Math.sin(x * 23 + wave[1]) * 0.035);
    uv.setXY(i, x + 0.5, (Math.atan2(z, y) / Math.PI) * 1.0 + 0.5);
    p.setXYZ(i, x, y * thick + bend * (0.25 - x * x) + Math.sin(y * 7 + x * 31) * 0.002, z * thick * (1 + Math.sin(x * 7 + wave[2]) * 0.06));
  }
  geometry.computeVertexNormals();
  return geometry;
}
/** `dip` runs from 0 to 1 and coats the far end in ketchup. */
export function fryMaterial(map, dip) {
  color(map, MirroredRepeatWrapping);
  const material = new MeshPhysicalMaterial({ map, roughness: 0.6, clearcoat: 0.15, clearcoatRoughness: 0.5, envMapIntensity: 0.8 });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uDip = dip;
    shader.uniforms.uKetchup = { value: KETCHUP };
    shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vAt; uniform float uDip; uniform vec3 uKetchup;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        float wet = uDip * smoothstep(0.17, 0.185, vAt.x + sin(vAt.z * 70.0) * 0.02 + sin(vAt.y * 50.0) * 0.015);
        diffuseColor.rgb = mix(diffuseColor.rgb * mix(vec3(1.0), vec3(1.0, 0.72, 0.42), smoothstep(0.4, 0.5, abs(vAt.x))), uKetchup, wet);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.2, wet);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>');
  };
  return material;
}
