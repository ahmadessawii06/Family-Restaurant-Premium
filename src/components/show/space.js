import { Vector3 } from 'three';

const between = new Vector3();
const axis = new Vector3();

/** Something that must not pass through other things: a capsule along its own height, tested as three balls. */
export const body = (mesh, half, radius, mass = 1) => ({
  mesh, half, radius, mass, grow: 1, weight: 0, offset: new Vector3(), balls: [new Vector3(), new Vector3(), new Vector3()],
});

/**
 * Nudges flying things apart, and off the bucket. Each keeps its nudge between frames and drifts back, so nothing jumps.
 * `weight` runs from 0 (in the bucket or on the table, left alone) to 1 (flying free).
 */
export function keepApart(bodies, bucket, scale, delta) {
  const flying = bodies.filter((item) => item.weight > 0.01);
  const settle = Math.exp(-delta * 1.4);
  const shift = (item, direction, amount) => {
    item.offset.addScaledVector(direction, amount);
    for (const ball of item.balls) ball.addScaledVector(direction, amount);
  };
  for (const item of bodies) if (item.weight <= 0.01) item.offset.setScalar(0);
  for (const item of flying) {
    item.offset.multiplyScalar(settle);
    axis.set(0, item.half * item.grow, 0).applyQuaternion(item.mesh.quaternion);
    item.balls.forEach((ball, i) => ball.copy(item.mesh.position).add(item.offset).addScaledVector(axis, i - 1));
  }
  for (let round = 0; round < 4; round += 1) {
    for (let i = 0; i < flying.length; i += 1) {
      const one = flying[i];
      for (let j = i + 1; j < flying.length; j += 1) {
        const two = flying[j];
        const touch = (one.radius * one.grow + two.radius * two.grow) * 1.04;
        const far = touch + one.half * one.grow + two.half * two.grow;
        if (one.balls[1].distanceToSquared(two.balls[1]) > far * far) continue;
        let deepest = 0;
        for (const p of one.balls) {
          for (const q of two.balls) {
            const gap = p.distanceTo(q);
            if (touch - gap > deepest) { deepest = touch - gap; between.subVectors(p, q).divideScalar(gap || 1); }
          }
        }
        if (!deepest) continue;
        const push = deepest * Math.min(one.weight, two.weight);
        const share = two.mass / (one.mass + two.mass);
        shift(one, between, push * share);
        shift(two, between, -push * (1 - share));
      }
    }
    for (const item of flying) {
      const reach = item.radius * item.grow;
      let deepest = 0;
      for (const ball of item.balls) {
        if (Math.abs(ball.y - bucket.y) > 1.28 * scale + reach) continue;
        axis.set(ball.x - bucket.x, 0, ball.z - bucket.z);
        const out = axis.length();
        const inside = 1.42 * scale + reach - out;
        if (inside > deepest) { deepest = inside; between.copy(axis).divideScalar(out || 1); }
      }
      if (deepest) shift(item, between, deepest * item.weight ** 3);
    }
  }
  for (const item of flying) item.mesh.position.addScaledVector(item.offset, item.weight);
}
