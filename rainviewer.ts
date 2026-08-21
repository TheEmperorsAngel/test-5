import { fetchJson } from "../fetcher";

/**
 * RainViewer publishes a free, key-less catalogue of radar mosaic tiles.
 * The frames are OBSERVED radar (plus a short nowcast, flagged separately).
 * Radar coverage over the São Paulo coast comes from third-party mosaics and
 * may be partial — the UI states this next to the layer.
 */
const CATALOGUE_URL = "https://api.rainviewer.com/public/weather-maps.json";

export type RadarFrame = {
  /** ISO time of the frame. */
  time: string;
  /** Tile path fragment returned by the provider. */
  path: string;
  kind: "observed" | "nowcast";
};

export type RadarCatalogue = {
  host: string;
  frames: RadarFrame[];
  generatedAt: string;
  latestObservedAt: string | null;
};

type RawFrame = { time?: number; path?: string };
type RawCatalogue = {
  generated?: number;
  host?: string;
  radar?: { past?: RawFrame[]; nowcast?: RawFrame[] };
};

function normalise(frames: RawFrame[] | undefined, kind: RadarFrame["kind"]): RadarFrame[] {
  if (!Array.isArray(frames)) return [];
  return frames
    .filter((frame) => typeof frame?.time === "number" && typeof frame?.path === "string")
    .map((frame) => ({
      time: new Date((frame.time as number) * 1000).toISOString(),
      // Only keep the provider-supplied path; never build tile URLs from user input.
      path: String(frame.path).replace(/[^A-Za-z0-9/_-]/g, ""),
      kind,
    }));
}

export async function fetchRadarCatalogue(): Promise<RadarCatalogue> {
  const raw = await fetchJson<RawCatalogue>(CATALOGUE_URL, {
    sourceId: "rainviewer",
    sourceLabel: "RainViewer (mosaico de radar)",
    sourceUrl: "https://www.rainviewer.com/api.html",
    timeoutMs: 8000,
  });

  const host = typeof raw.host === "string" && raw.host.startsWith("https://tilecache.rainviewer.com")
    ? raw.host
    : "https://tilecache.rainviewer.com";

  const past = normalise(raw.radar?.past, "observed");
  const nowcast = normalise(raw.radar?.nowcast, "nowcast");
  const frames = [...past, ...nowcast];
  if (frames.length === 0) throw new Error("Empty radar catalogue");

  return {
    host,
    frames,
    generatedAt: raw.generated
      ? new Date(raw.generated * 1000).toISOString()
      : new Date().toISOString(),
    latestObservedAt: past.length ? past[past.length - 1].time : null,
  };
}
