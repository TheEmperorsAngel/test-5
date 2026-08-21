import { cached } from "./cache";
import { COASTLINE, FALLBACK_CENTER, SOURCE_URLS, TTL } from "./config";
import { fetchJson } from "./fetcher";

export type ResolvedLocation = {
  latitude: number;
  longitude: number;
  label: string;
  /** true when the coordinates came from the geocoding service. */
  resolved: boolean;
  source: string;
  resolvedAt: string;
};

type GeocodeResponse = {
  results?: Array<{
    name?: string;
    latitude?: number;
    longitude?: number;
    admin1?: string;
    admin2?: string;
    country_code?: string;
  }>;
};

/**
 * Resolves the coordinates of Riviera de São Lourenço at runtime instead of
 * trusting a hardcoded pair. Falls back to a documented approximate centre,
 * which the UI labels as unresolved.
 */
export async function resolveLocation(): Promise<ResolvedLocation> {
  const { value } = await cached<ResolvedLocation>("geo:riviera", TTL.geocode, async () => {
    const queries = ["Riviera de São Lourenço", "Bertioga"];
    for (const query of queries) {
      try {
        const url = `${SOURCE_URLS.openMeteoGeocoding}?name=${encodeURIComponent(
          query,
        )}&count=10&language=pt&format=json&country=BR`;
        const json = await fetchJson<GeocodeResponse>(url, {
          sourceId: "open-meteo-geocoding",
          sourceLabel: "Open-Meteo Geocoding",
          sourceUrl: SOURCE_URLS.openMeteoGeocoding,
          timeoutMs: 8000,
        });
        const match = (json.results ?? []).find(
          (item) =>
            item.country_code === "BR" &&
            typeof item.latitude === "number" &&
            typeof item.longitude === "number" &&
            item.latitude < -23 &&
            item.latitude > -25 &&
            item.longitude < -45 &&
            item.longitude > -47,
        );
        if (match?.latitude != null && match?.longitude != null) {
          return {
            latitude: Number(match.latitude.toFixed(4)),
            longitude: Number(match.longitude.toFixed(4)),
            label: [match.name, match.admin2, match.admin1].filter(Boolean).join(", "),
            resolved: true,
            source: "Open-Meteo Geocoding",
            resolvedAt: new Date().toISOString(),
          };
        }
      } catch {
        /* try the next query */
      }
    }
    return {
      ...FALLBACK_CENTER,
      resolved: false,
      source: "Coordenada aproximada de referência do aplicativo",
      resolvedAt: new Date().toISOString(),
    };
  });
  return value;
}

export function haversineKm(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const R = 6371;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLon = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.sin(dLon / 2) ** 2 * Math.cos(lat1) * Math.cos(lat2);
  return 2 * R * Math.asin(Math.sqrt(h));
}

/** Latitude of the approximated shoreline at a given longitude. */
export function coastLatitudeAt(lon: number): number {
  const points = COASTLINE;
  if (lon <= points[0][0]) return points[0][1];
  if (lon >= points[points.length - 1][0]) return points[points.length - 1][1];
  for (let i = 0; i < points.length - 1; i += 1) {
    const [lon1, lat1] = points[i];
    const [lon2, lat2] = points[i + 1];
    if (lon >= lon1 && lon <= lon2) {
      const t = (lon - lon1) / (lon2 - lon1);
      return lat1 + t * (lat2 - lat1);
    }
  }
  return points[points.length - 1][1];
}

/**
 * Approximation used only to decide which grid points to request from the
 * marine model. The sea lies south of the Bertioga shoreline.
 */
export function isOffshore(lat: number, lon: number, marginDeg = 0.02): boolean {
  return lat < coastLatitudeAt(lon) - marginDeg;
}

/** True when the wind blows from the sea towards the beach. */
export function isOnshore(windFromDeg: number, coastFacingDeg: number): boolean {
  const diff = Math.abs(((windFromDeg - coastFacingDeg + 540) % 360) - 180);
  return diff > 90;
}
