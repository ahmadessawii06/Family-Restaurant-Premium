import {
  BufferAttribute, BufferGeometry, MeshPhysicalMaterial, MeshStandardMaterial, ObjectSpaceNormalMap, SRGBColorSpace, TextureLoader,
} from 'three';

/** Reads pieces.bin: a JSON list of pieces, then each one's positions, texture coordinates, triangles and normals. */
export function readPieces(buffer) {
  const headSize = new DataView(buffer).getUint32(0, true);
  const list = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, headSize)));
  let offset = 4 + headSize;
  const take = (Type, length) => {
    const data = new Type(buffer, offset, length);
    offset += (data.byteLength + 3) & ~3; // blocks start on four-byte boundaries
    return data;
  };
  return Object.fromEntries(list.map(({ name, vertices, indices, min, size }) => {
    const packed = take(Uint16Array, vertices * 3);
    const uv = take(Uint16Array, vertices * 2);
    const index = take(Uint16Array, indices);
    const normal = take(Int8Array, vertices * 3);
    const position = Float32Array.from(packed, (value, i) => min[i % 3] + (value / 65535) * size[i % 3]);
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(position, 3));
    geometry.setAttribute('normal', new BufferAttribute(normal, 3, true));
    geometry.setAttribute('uv', new BufferAttribute(uv, 2, true));
    geometry.setIndex(new BufferAttribute(index, 1));
    return [name, geometry];
  }));
}

/** The strips were scanned lying down, so their sides have no photo of their own: borrow crust from their face. */
function crustSides(material, { centre, reach, scale }) {
  const vec = ([x, y]) => `vec2(${x.toFixed(3)}, ${y.toFixed(3)})`;
  material.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBody; varying vec3 vFacing;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBody = position; vFacing = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
        varying vec3 vBody; varying vec3 vFacing;
        vec2 fold(vec2 p) { return abs(fract(p * 0.25 + 0.25) * 4.0 - 2.0) - 1.0; }
        vec3 crustAt(vec2 p) { return texture2D(map, ${vec(centre)} + fold(p * ${vec(scale)}) * ${vec(reach)}).rgb; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 facing = abs(normalize(vFacing));
        vec3 side = mix(crustAt(vBody.yx), crustAt(vBody.zx + 0.37), smoothstep(0.55, 0.8, facing.y));
        diffuseColor.rgb = mix(side, diffuseColor.rgb, smoothstep(0.42, 0.72, facing.x));`);
  };
  material.customProgramCacheKey = () => JSON.stringify([centre, reach, scale]);
  return material;
}

const SAUCE_LINE = -0.42;
function dipped(material) {
  const wet = material.clone();
  wet.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBody;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBody = position;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vBody; float sauced;')
      .replace('#include <map_fragment>', `#include <map_fragment>
        float line = ${SAUCE_LINE} + sin(vBody.x * 13.0 + vBody.z * 9.0) * 0.045 + sin(vBody.z * 23.0) * 0.02;
        sauced = 1.0 - smoothstep(line - 0.02, line + 0.02, vBody.y);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.075, 0.012, 0.003) + diffuseColor.rgb * 0.1, sauced);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.2, sauced);');
  };
  wet.customProgramCacheKey = () => 'dipped';
  return wet;
}

/** Loads the scanned food: real chicken and bread, photographed from every side. */
export async function loadFood(base, anisotropy, small) {
  const loader = new TextureLoader();
  const textures = [];
  const texture = async (name, color) => {
    const map = await loader.loadAsync(`${base}${name}.webp`);
    map.flipY = false;
    map.anisotropy = anisotropy;
    if (color) map.colorSpace = SRGBColorSpace;
    textures.push(map);
    return map;
  };
  const pieces = fetch(`${base}pieces.bin`).then((response) => {
    if (!response.ok) throw new Error(`pieces.bin: ${response.status}`);
    return response.arrayBuffer();
  }).then(readPieces);
  const [geometry, drumMap, drumNormal, stripMap, tenderMap, breadMap, breadNormal, friesMap, saladMap] = await Promise.all([
    pieces, texture('drumstick', true), texture('drumstick-normal'), texture('strip', true), texture('tender', true), texture('bread', true), texture('bread-normal'), texture('fries', true), texture('salad', true),
  ]);
  // Freshly fried: a thin film of oil over a rough crust. Phones go without the second layer.
  const oil = small ? {} : { clearcoat: 0.3, clearcoatRoughness: 0.32 };
  const Fried = small ? MeshStandardMaterial : MeshPhysicalMaterial;
  const drumstick = new Fried({ map: drumMap, normalMap: drumNormal, normalMapType: ObjectSpaceNormalMap, roughness: 0.55, ...oil });
  return {
    geometry,
    textures,
    materials: {
      drumstick,
      dipped: dipped(drumstick),
      strip: crustSides(new Fried({ map: stripMap, roughness: 0.55, ...oil }), { centre: [0.45, 0.47], reach: [0.3, 0.2], scale: [1.3, 4.5] }),
      tender: crustSides(new Fried({ map: tenderMap, roughness: 0.55, ...oil }), { centre: [0.42, 0.6], reach: [0.13, 0.13], scale: [4.6, 4.6] }),
      bread: new MeshStandardMaterial({ map: breadMap, normalMap: breadNormal, normalMapType: ObjectSpaceNormalMap, roughness: 0.5 }),
      fries: new MeshStandardMaterial({ map: friesMap, bumpMap: friesMap, bumpScale: 1.5, roughness: 0.5 }),
      salad: new MeshStandardMaterial({ map: saladMap, roughness: 0.6 }),
    },
  };
}
