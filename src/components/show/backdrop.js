import { Color, Mesh, PlaneGeometry, ShaderMaterial, Vector2 } from 'three';

// Raw screen colours: this layer skips tone mapping so it matches the CSS exactly.
const raw = (hex) => new Color().setStyle(hex, 'srgb-linear');
const BUTTER = raw('#ffd45c');
const HONEY = raw('#f6b93b');
const TOMATO = raw('#c3200f');
const NAVY = raw('#1a1e5a');
const SKY = raw('#a9cff5');
const WHITE = raw('#ffffff');
export const COLORS = [BUTTER, TOMATO, HONEY, TOMATO, NAVY, SKY, WHITE];

/** A painted studio wall, lit behind the food. The next scene's colour washes up over it. */
export function createBackdrop() {
  const uniforms = {
    uSize: { value: new Vector2(1, 1) },
    uPixel: { value: 1 },
    uBase: { value: BUTTER },
    uNext: { value: TOMATO },
    uFlood: { value: 0 },
    uDown: { value: 1 },
    uCheck: { value: 88 },
    uCloth: { value: new Vector2() },
    // Where the light falls, and how strongly each of the two colours is lit.
    uLight: { value: new Vector2() },
    uLit: { value: new Vector2() },
  };
  const material = new ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms,
    vertexShader: 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `
      uniform vec2 uSize, uCloth, uLight, uLit;
      uniform vec3 uBase, uNext;
      uniform float uFlood, uDown, uCheck, uPixel;
      // Lines up with the CSS gingham of the section that follows the stage.
      vec3 cloth(vec3 color, vec2 px, float on) {
        vec2 cell = step(fract(vec2((px.x - (uSize.x - uCheck) * 0.5) / uCheck, -px.y / uCheck)), vec2(0.5));
        color = mix(color, vec3(1.0), 0.34 * cell.y * on);
        return mix(color, vec3(1.0), 0.34 * cell.x * on);
      }
      vec3 light(vec3 color, float glow, float on) {
        // Squaring the colour deepens it without turning yellow into mud.
        vec3 lit = mix(color * color, color, smoothstep(0.0, 0.75, glow));
        lit += (vec3(1.0) - lit) * color * 0.3 * smoothstep(0.55, 1.0, glow);
        return mix(color, lit, on);
      }
      void main() {
        vec2 px = gl_FragCoord.xy / uPixel;
        vec2 p = (px - uSize * 0.5) / min(uSize.x, uSize.y);
        float glow = exp(-dot(p - uLight, p - uLight) * 1.7);
        float y = px.y / uSize.y;
        y = mix(y, 1.0 - y, uDown) + (p.x * p.x) * 0.12;
        float inside = 1.0 - smoothstep(-0.22, 0.0, y - uFlood * 1.75);
        inside *= step(0.0001, uFlood);
        vec3 color = mix(light(cloth(uBase, px, uCloth.x), glow, uLit.x), light(cloth(uNext, px, uCloth.y), glow, uLit.y), inside);
        // A little noise keeps the soft gradients from banding.
        color += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) / 255.0 * max(uLit.x, uLit.y);
        gl_FragColor = vec4(color, 1.0);
      }`,
  });
  const mesh = new Mesh(new PlaneGeometry(2, 2), material);
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return { mesh, uniforms };
}
