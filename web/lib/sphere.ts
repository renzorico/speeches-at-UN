/** The map data is drawn from above the North Pole. This puts it back on a sphere. */

export type Vector = [number, number, number];

const DEGREES_PER_UNIT = 150 / 1000;
const RADIANS = Math.PI / 180;

/** From the flat polar map to a point on a sphere of radius 1. */
export function toSphere(x: number, y: number): Vector {
  const latitude = (90 - Math.hypot(x, y) * DEGREES_PER_UNIT) * RADIANS;
  const longitude = Math.atan2(x, y);
  return [
    Math.cos(latitude) * Math.sin(longitude),
    Math.sin(latitude),
    Math.cos(latitude) * Math.cos(longitude),
  ];
}

/** And back. */
export function toPolar([x, y, z]: Vector): [number, number] {
  const distance = (90 - Math.asin(Math.max(-1, Math.min(1, y))) / RADIANS) / DEGREES_PER_UNIT;
  const longitude = Math.atan2(x, z);
  return [distance * Math.sin(longitude), distance * Math.cos(longitude)];
}

/** Longitude and latitude in radians. */
export const toAngles = ([x, y, z]: Vector): [number, number] => [Math.atan2(x, z), Math.asin(y)];

/** Turns the sphere so that a longitude and a latitude face the viewer. z then points at them. */
export function turn([x, y, z]: Vector, longitude: number, latitude: number): Vector {
  const [cosLon, sinLon] = [Math.cos(longitude), Math.sin(longitude)];
  const [cosLat, sinLat] = [Math.cos(latitude), Math.sin(latitude)];
  const across = x * cosLon - z * sinLon;
  const depth = x * sinLon + z * cosLon;
  return [across, y * cosLat - depth * sinLat, y * sinLat + depth * cosLat];
}

export function turnBack([x, y, z]: Vector, longitude: number, latitude: number): Vector {
  const [cosLon, sinLon] = [Math.cos(longitude), Math.sin(longitude)];
  const [cosLat, sinLat] = [Math.cos(latitude), Math.sin(latitude)];
  const depth = z * cosLat - y * sinLat;
  return [x * cosLon + depth * sinLon, y * cosLat + z * sinLat, depth * cosLon - x * sinLon];
}

/** The rings of an outline such as "M0,1L2,3Z". */
export function ringsOf(outline: string): Vector[][] {
  return outline
    .split("M")
    .filter(Boolean)
    .map((ring) =>
      ring
        .replace("Z", "")
        .split("L")
        .map((pair) => {
          const [x, y] = pair.split(",").map(Number);
          return toSphere(x, y);
        }),
    );
}
