import { normalize } from "./sanitize";

/**
 * Coastal reference points used by the Marinha in Avisos de Mau Tempo.
 * Latitudes are approximate and serve only to decide whether an alert sector
 * geographically contains Bertioga (~23.85° S).
 */
export const COASTAL_POINTS: Record<string, number> = {
  chui: -33.7,
  "rio grande": -32.1,
  mostardas: -31.2,
  tramandai: -30.0,
  torres: -29.3,
  "cabo de santa marta": -28.6,
  laguna: -28.5,
  florianopolis: -27.6,
  itajai: -26.9,
  "sao francisco do sul": -26.2,
  paranagua: -25.5,
  cananeia: -25.0,
  iguape: -24.7,
  peruibe: -24.3,
  santos: -24.0,
  guaruja: -24.0,
  bertioga: -23.85,
  "sao sebastiao": -23.8,
  ilhabela: -23.8,
  ubatuba: -23.4,
  parati: -23.2,
  "angra dos reis": -23.0,
  "arraial do cabo": -22.97,
  "cabo frio": -22.9,
  "rio de janeiro": -23.0,
  "cabo de sao tome": -22.0,
  macae: -22.4,
  vitoria: -20.3,
  caravelas: -17.7,
  ilheus: -14.8,
  salvador: -13.0,
  aracaju: -11.0,
  maceio: -9.7,
  recife: -8.1,
  natal: -5.8,
  "cabo calcanhar": -5.2,
  fortaleza: -3.7,
  "sao luis": -2.5,
  belem: -1.4,
  "cabo orange": 4.4,
};

export const BERTIOGA_LATITUDE = -23.85;

export type SectorMatch = {
  applies: boolean;
  reason: string;
};

/**
 * Decides whether the free text of a Marinha warning covers Bertioga.
 * Handles "ENTRE A E B", "AO SUL DE 25S", "AO NORTE DE 22S" and named areas.
 */
export function navyTextAppliesToBertioga(text: string): SectorMatch {
  const flat = normalize(text);

  if (/\barea\s+charlie\b/.test(flat) || /\bcharlie\b/.test(flat)) {
    return { applies: true, reason: "Área CHARLIE (costeira, de Laguna até Arraial do Cabo)" };
  }
  if (/\barea\s+bravo\b/.test(flat)) {
    return { applies: true, reason: "Área BRAVO (oceânica, de Laguna até Arraial do Cabo)" };
  }

  const between = flat.match(/entre\s+([a-z\s]+?)(?:\/[a-z]{2})?\s+e\s+([a-z\s]+?)(?:\/[a-z]{2})?[\s.,]/);
  if (between) {
    const a = findPointLatitude(between[1]);
    const b = findPointLatitude(between[2]);
    if (a != null && b != null) {
      const south = Math.min(a, b);
      const north = Math.max(a, b);
      if (BERTIOGA_LATITUDE >= south && BERTIOGA_LATITUDE <= north) {
        return {
          applies: true,
          reason: `Setor entre ${between[1].trim().toUpperCase()} e ${between[2]
            .trim()
            .toUpperCase()} inclui Bertioga`,
        };
      }
      return {
        applies: false,
        reason: `Setor entre ${between[1].trim().toUpperCase()} e ${between[2]
          .trim()
          .toUpperCase()} não inclui Bertioga`,
      };
    }
  }

  const southOf = flat.match(/ao\s+sul\s+de\s+(\d{1,2})\s*s/);
  if (southOf) {
    const limit = -Number(southOf[1]);
    return BERTIOGA_LATITUDE <= limit
      ? { applies: true, reason: `Área ao sul de ${southOf[1]}°S inclui Bertioga` }
      : { applies: false, reason: `Área ao sul de ${southOf[1]}°S não inclui Bertioga` };
  }

  const northOf = flat.match(/ao\s+norte\s+de\s+(\d{1,2})\s*s/);
  if (northOf) {
    const limit = -Number(northOf[1]);
    return BERTIOGA_LATITUDE >= limit
      ? { applies: true, reason: `Área ao norte de ${northOf[1]}°S inclui Bertioga` }
      : { applies: false, reason: `Área ao norte de ${northOf[1]}°S não inclui Bertioga` };
  }

  for (const name of ["bertioga", "santos", "sao sebastiao", "guaruja", "litoral paulista"]) {
    if (flat.includes(name)) {
      return { applies: true, reason: `Menção direta a ${name.toUpperCase()}` };
    }
  }

  return { applies: false, reason: "Setor informado não corresponde ao litoral de Bertioga" };
}

function findPointLatitude(fragment: string): number | null {
  const flat = normalize(fragment).trim();
  if (!flat) return null;
  for (const [name, latitude] of Object.entries(COASTAL_POINTS)) {
    if (flat.includes(name)) return latitude;
  }
  return null;
}

/** Ray casting against a GeoJSON polygon ring. */
export function pointInPolygon(
  point: [number, number],
  polygon: Array<Array<[number, number]>>,
): boolean {
  const [x, y] = point;
  let inside = false;
  for (const ring of polygon) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      const intersect =
        yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi + Number.EPSILON) + xi;
      if (intersect) inside = !inside;
    }
  }
  return inside;
}
