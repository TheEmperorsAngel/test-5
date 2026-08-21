import type { GridField } from "@/lib/types";

export type Sample = { u: number; v: number; value: number } | null;

/** Bilinear sample of the model grid at a geographic point. */
export function sampleField(field: GridField, lon: number, lat: number): Sample {
  const { bbox, cols, rows, points } = field;
  if (lon < bbox.west || lon > bbox.east || lat < bbox.south || lat > bbox.north) return null;

  const fx = ((lon - bbox.west) / (bbox.east - bbox.west)) * (cols - 1);
  const fy = ((bbox.north - lat) / (bbox.north - bbox.south)) * (rows - 1);
  const x0 = Math.floor(fx);
  const y0 = Math.floor(fy);
  const x1 = Math.min(cols - 1, x0 + 1);
  const y1 = Math.min(rows - 1, y0 + 1);
  const tx = fx - x0;
  const ty = fy - y0;

  const corners = [
    { point: points[y0 * cols + x0], weight: (1 - tx) * (1 - ty) },
    { point: points[y0 * cols + x1], weight: tx * (1 - ty) },
    { point: points[y1 * cols + x0], weight: (1 - tx) * ty },
    { point: points[y1 * cols + x1], weight: tx * ty },
  ];

  let u = 0;
  let v = 0;
  let value = 0;
  let weight = 0;
  for (const corner of corners) {
    if (!corner.point) continue;
    u += (corner.point.u ?? 0) * corner.weight;
    v += (corner.point.v ?? 0) * corner.weight;
    value += (corner.point.value ?? 0) * corner.weight;
    weight += corner.weight;
  }
  if (weight < 0.35) return null;
  return { u: u / weight, v: v / weight, value: value / weight };
}

export type ColorStop = { stop: number; color: [number, number, number] };

export const SCALES: Record<string, { min: number; max: number; stops: ColorStop[]; alpha: number }> = {
  temperature: {
    min: 8,
    max: 40,
    alpha: 0.55,
    stops: [
      { stop: 0, color: [49, 84, 164] },
      { stop: 0.35, color: [76, 168, 176] },
      { stop: 0.55, color: [232, 205, 108] },
      { stop: 0.78, color: [222, 132, 62] },
      { stop: 1, color: [180, 45, 42] },
    ],
  },
  precipitation: {
    min: 0,
    max: 12,
    alpha: 0.75,
    stops: [
      { stop: 0, color: [120, 190, 200] },
      { stop: 0.25, color: [64, 148, 200] },
      { stop: 0.55, color: [46, 96, 190] },
      { stop: 0.8, color: [120, 60, 180] },
      { stop: 1, color: [180, 40, 120] },
    ],
  },
  cloud_cover: {
    min: 0,
    max: 100,
    alpha: 0.45,
    stops: [
      { stop: 0, color: [255, 255, 255] },
      { stop: 1, color: [110, 125, 135] },
    ],
  },
  pressure: {
    min: 995,
    max: 1030,
    alpha: 0.45,
    stops: [
      { stop: 0, color: [140, 70, 160] },
      { stop: 0.5, color: [240, 240, 240] },
      { stop: 1, color: [46, 143, 91] },
    ],
  },
  wind_gusts: {
    min: 0,
    max: 90,
    alpha: 0.5,
    stops: [
      { stop: 0, color: [120, 200, 190] },
      { stop: 0.45, color: [230, 200, 90] },
      { stop: 0.75, color: [226, 121, 59] },
      { stop: 1, color: [184, 50, 44] },
    ],
  },
  wave: {
    min: 0,
    max: 4.5,
    alpha: 0.6,
    stops: [
      { stop: 0, color: [70, 160, 175] },
      { stop: 0.4, color: [90, 190, 150] },
      { stop: 0.7, color: [226, 160, 59] },
      { stop: 1, color: [184, 50, 44] },
    ],
  },
  swell: {
    min: 0,
    max: 4,
    alpha: 0.6,
    stops: [
      { stop: 0, color: [80, 150, 190] },
      { stop: 0.5, color: [120, 190, 200] },
      { stop: 1, color: [200, 90, 60] },
    ],
  },
  sst: {
    min: 14,
    max: 30,
    alpha: 0.6,
    stops: [
      { stop: 0, color: [40, 90, 170] },
      { stop: 0.5, color: [80, 180, 180] },
      { stop: 1, color: [210, 110, 70] },
    ],
  },
};

export function colorFor(scaleId: string, value: number): [number, number, number, number] {
  const scale = SCALES[scaleId];
  if (!scale) return [0, 0, 0, 0];
  const t = Math.max(0, Math.min(1, (value - scale.min) / (scale.max - scale.min)));
  const stops = scale.stops;
  for (let i = 0; i < stops.length - 1; i += 1) {
    const a = stops[i];
    const b = stops[i + 1];
    if (t >= a.stop && t <= b.stop) {
      const local = (t - a.stop) / (b.stop - a.stop || 1);
      return [
        Math.round(a.color[0] + (b.color[0] - a.color[0]) * local),
        Math.round(a.color[1] + (b.color[1] - a.color[1]) * local),
        Math.round(a.color[2] + (b.color[2] - a.color[2]) * local),
        scale.alpha,
      ];
    }
  }
  const last = stops[stops.length - 1];
  return [last.color[0], last.color[1], last.color[2], scale.alpha];
}

export type Particle = { lon: number; lat: number; age: number };

export function seedParticles(count: number, field: GridField): Particle[] {
  const particles: Particle[] = [];
  for (let i = 0; i < count; i += 1) {
    particles.push(randomParticle(field));
  }
  return particles;
}

export function randomParticle(field: GridField): Particle {
  const { bbox } = field;
  return {
    lon: bbox.west + Math.random() * (bbox.east - bbox.west),
    lat: bbox.south + Math.random() * (bbox.north - bbox.south),
    age: Math.random() * 120,
  };
}
