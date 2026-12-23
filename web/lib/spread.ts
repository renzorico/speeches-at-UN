export interface Spot {
  x: number;
  y: number;
}

export interface Disc extends Spot {
  radius: number;
}

export interface Room {
  width: number;
  height: number;
  /** The top left corner, which is kept free for the year. */
  corner: { width: number; height: number };
}

const ROUNDS = 400;
const PULL = 0.03;
/** The last rounds only separate, so that nothing is pulled back into its neighbour. */
const SETTLE = 240;
/** How much of a position comes from the order of the points. The rest is the real distance. */
const EVEN = 0.7;
const HALVINGS = 30;

/** The place of every value between the smallest (0) and the largest (1). */
function places(values: number[], even: number): number[] {
  const smallest = Math.min(...values);
  const range = Math.max(...values) - smallest;
  const order = values.map((_, index) => index).sort((one, other) => values[one] - values[other]);
  const rank = new Array<number>(values.length);
  order.forEach((index, position) => (rank[index] = values.length > 1 ? position / (values.length - 1) : 0.5));
  return values.map((value, index) => even * rank[index] + (1 - even) * (range ? (value - smallest) / range : 0.5));
}

/** Stretches crowded parts and shrinks empty ones, from 0 to 1. Left stays left and up stays up. */
export function evenOut(spots: Spot[]): Spot[] {
  const across = places(spots.map((spot) => spot.x), EVEN);
  const up = places(spots.map((spot) => spot.y), EVEN);
  return spots.map((_, index) => ({ x: across[index], y: up[index] }));
}

/** Radii whose areas follow the amounts and together cover `share` of the area, within the limits. */
export function radiiFor(amounts: number[], area: number, share: number, smallest: number, largest: number): number[] {
  const radii = (scale: number) =>
    amounts.map((amount) => Math.min(largest, Math.max(smallest, scale * Math.sqrt(amount))));
  let [low, high] = [0, largest];
  for (let step = 0; step < HALVINGS; step++) {
    const middle = (low + high) / 2;
    const covered = radii(middle).reduce((total, radius) => total + Math.PI * radius ** 2, 0);
    if (covered < area * share) low = middle;
    else high = middle;
  }
  return radii(low);
}

/** Moves discs apart until none overlap, while each stays as near to its own place as it can. */
export function separate(discs: Disc[], { width, height, corner }: Room, gap: number): Spot[] {
  const spots = discs.map(({ x, y }) => ({ x, y }));
  for (let round = 0; round < ROUNDS; round++) {
    if (round < ROUNDS - SETTLE) {
      spots.forEach((spot, index) => {
        spot.x += (discs[index].x - spot.x) * PULL;
        spot.y += (discs[index].y - spot.y) * PULL;
      });
    }
    for (let one = 0; one < spots.length; one++) {
      for (let other = one + 1; other < spots.length; other++) {
        const [a, b] = [spots[one], spots[other]];
        const wanted = discs[one].radius + discs[other].radius + gap;
        let [stepX, stepY] = [b.x - a.x, b.y - a.y];
        if (Math.abs(stepX) >= wanted || Math.abs(stepY) >= wanted) continue;
        // Two on the same spot leave in a direction of their own.
        if (stepX === 0 && stepY === 0) [stepX, stepY] = [Math.cos(other), Math.sin(other)];
        const distance = Math.hypot(stepX, stepY);
        if (distance >= wanted) continue;
        const push = (wanted - distance) / 2 / distance;
        a.x -= stepX * push;
        a.y -= stepY * push;
        b.x += stepX * push;
        b.y += stepY * push;
      }
    }
    spots.forEach((spot, index) => {
      const edge = discs[index].radius + gap;
      const [right, below] = [corner.width + edge - spot.x, corner.height + edge - spot.y];
      if (right > 0 && below > 0) {
        if (right < below) spot.x += right;
        else spot.y += below;
      }
      spot.x = Math.max(edge, Math.min(width - edge, spot.x));
      spot.y = Math.max(edge, Math.min(height - edge, spot.y));
    });
  }
  return spots;
}
