import { Color, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3 } from 'three';

export const DROPS = 7;
// Raw screen colours: this layer skips tone mapping so it matches the CSS exactly.
const raw = (hex) => new Color().setStyle(hex, 'srgb-linear');
const BUTTER = raw('#ffd45c');
const TOMATO = raw('#d42a1a');
const NAVY = raw('#1a1e5a');
const SKY = raw('#a9cff5');
const WHITE = raw('#ffffff');
export const COLORS = [BUTTER, TOMATO, BUTTER, TOMATO, NAVY, SKY, WHITE];

/** The backdrop: sauce drops in the next scene's colour, and the flood that brings that scene in. */
export function createSauce() {
  const uniforms = {
    uSize: { value: new Vector2(1, 1) },
    uBase: { value: BUTTER },
    uNext: { value: TOMATO },
    uFlood: { value: 0 },
    uPour: { value: 1 },
    uTime: { value: 0 },
    uCheck: { value: 88 },
    uCloth: { value: new Vector2() },
    uDrops: { value: Array.from({ length: DROPS }, () => new Vector3()) },
  };
  const material = new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms,
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      uniform vec2 uSize, uCloth;
      uniform vec3 uBase, uNext, uDrops[${DROPS}];
      uniform float uFlood, uPour, uTime, uCheck, uPixel;
      // Lines up with the CSS gingham of the section that follows the stage.
      vec3 cloth(vec3 color, vec2 px, float on) {
        vec2 cell = step(fract(vec2((px.x - (uSize.x - uCheck) * 0.5) / uCheck, -px.y / uCheck)), vec2(0.5));
        color = mix(color, vec3(1.0), 0.34 * cell.y * on);
        return mix(color, vec3(1.0), 0.34 * cell.x * on);
      }
      void main() {
        vec2 px = gl_FragCoord.xy / uPixel;
        vec2 p = (px - uSize * 0.5) / min(uSize.x, uSize.y);
        float field = 0.0;
        for (int i = 0; i < ${DROPS}; i++) {
          vec2 d = p - uDrops[i].xy;
          field += uDrops[i].z * uDrops[i].z / (dot(d, d) + 0.0004);
        }
        float x = p.x * 3.0;
        float wave = sin(x * 1.7 + uTime * 0.9) * 0.05 + sin(x * 3.9 - uTime * 0.7) * 0.03;
        float drips = pow(0.5 + 0.5 * sin(x * 4.1 + 1.0), 3.0) * 0.26 + pow(0.5 + 0.5 * sin(x * 6.7), 4.0) * 0.16;
        float y = px.y / uSize.y;
        float level = mix(-0.45, 1.5, uFlood) + mix(wave, drips * sin(uFlood * 3.1416), uPour);
        field += exp(clamp((level - mix(y, 1.0 - y, uPour)) * 10.0, -20.0, 5.0));
        float edge = fwidth(field) + 0.001;
        float inside = smoothstep(1.0 - edge, 1.0 + edge, field);
        // A wet highlight on the upper edge of the sauce.
        vec2 slope = vec2(dFdx(field), dFdy(field));
        float shine = smoothstep(0.55, 0.95, dot(-slope / (length(slope) + 1e-5), normalize(vec2(-0.5, 0.85))));
        shine *= smoothstep(1.12, 1.3, field) * (1.0 - smoothstep(1.5, 1.9, field));
        vec3 next = mix(cloth(uNext, px, uCloth.y), vec3(1.0), shine * 0.32);
        gl_FragColor = vec4(mix(cloth(uBase, px, uCloth.x), next, inside), 1.0);
      }`,
  });
  uniforms.uPixel = { value: 1 };
  const mesh = new Mesh(new PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return { mesh, uniforms };
}
