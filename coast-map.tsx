"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as maplibregl from "maplibre-gl";
import type { Map as MapLibreMap, MapLayerMouseEvent } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { AREA_BBOX, COASTLINE, MAP_VIEW } from "@/lib/config";
import { formatDateTime } from "@/lib/format";
import { useI18n } from "@/lib/i18n";
import { degToCompass } from "@/lib/units";
import type { GridField, OfficialAlert } from "@/lib/types";
import { colorFor, randomParticle, sampleField, SCALES, type Particle } from "./field";

type ScalarLayer =
  | "none"
  | "temperature"
  | "precipitation"
  | "cloud_cover"
  | "pressure"
  | "wind_gusts"
  | "wave"
  | "swell"
  | "sst";
type VectorLayer = "none" | "wind" | "current";
type BaseId = "chart" | "osm" | "satellite";

const LEVELS = ["10m", "850hPa", "700hPa", "500hPa"] as const;

/**
 * Above this zoom the model grid carries no real detail, so the scalar layer
 * is hidden rather than stretched into a misleading flat wash.
 */
const MAX_FIELD_ZOOM = 10.5;

const HEIGHTS = {
  compact: { pt: "Compacto", en: "Compact", className: "h-[340px]" },
  standard: { pt: "Padrão", en: "Standard", className: "h-[520px]" },
  tall: { pt: "Alto", en: "Tall", className: "h-[76vh]" },
} as const;
type HeightId = keyof typeof HEIGHTS;

const BASE_LAYERS: Record<BaseId, { url: string; attribution: string; pt: string; en: string }> = {
  chart: {
    url: "https://basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png",
    attribution: '© <a href="https://carto.com/attributions">CARTO</a> © OpenStreetMap contributors',
    pt: "Carta",
    en: "Chart",
  },
  osm: {
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    pt: "Mapa OSM",
    en: "OSM map",
  },
  satellite: {
    url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
    attribution: "Imagery © Esri, Maxar, Earthstar Geographics",
    pt: "Satélite",
    en: "Satellite",
  },
};

const SCALAR_LABEL: Record<ScalarLayer, { pt: string; en: string; unit: string }> = {
  none: { pt: "Nenhuma", en: "None", unit: "" },
  temperature: { pt: "Temperatura", en: "Temperature", unit: "°C" },
  precipitation: { pt: "Precipitação", en: "Precipitation", unit: "mm/h" },
  cloud_cover: { pt: "Nuvens", en: "Cloud cover", unit: "%" },
  pressure: { pt: "Pressão", en: "Pressure", unit: "hPa" },
  wind_gusts: { pt: "Rajadas", en: "Wind gusts", unit: "km/h" },
  wave: { pt: "Altura de onda", en: "Wave height", unit: "m" },
  swell: { pt: "Ondulação", en: "Swell", unit: "m" },
  sst: { pt: "Temperatura do mar", en: "Sea surface temp.", unit: "°C" },
};

type RadarFrame = { time: string; path: string; kind: "observed" | "nowcast" };
type RadarPayload = {
  host: string;
  frames: RadarFrame[];
  latestObservedAt: string | null;
  retrievedAt?: string;
  stale?: boolean;
  error?: string;
};

type GridResponse = {
  field: GridField;
  times: string[];
  timeIndex: number;
  retrievedAt: string;
  source: string;
  note?: string;
  error?: string;
};

async function loadGrid(
  variable: string,
  level: string,
  timeIndex: number,
): Promise<GridResponse | null> {
  const response = await fetch(
    `/api/grid?variable=${variable}&level=${level}&t=${timeIndex}`,
    { cache: "no-store" },
  );
  if (!response.ok) return null;
  return (await response.json()) as GridResponse;
}

export default function CoastMap({
  alerts = [],
  compact = false,
  timeIndex,
  onTimesLoaded,
}: {
  alerts?: OfficialAlert[];
  compact?: boolean;
  timeIndex: number;
  onTimesLoaded?: (times: string[]) => void;
}) {
  const { lang, t } = useI18n();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const scalarCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const particleCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const particlesRef = useRef<Particle[]>([]);
  const frameRef = useRef<number | null>(null);
  const vectorFieldRef = useRef<GridField | null>(null);
  const scalarFieldRef = useRef<GridField | null>(null);
  const bufferRef = useRef<HTMLCanvasElement | null>(null);

  const [base, setBase] = useState<BaseId>("chart");
  const [scalar, setScalar] = useState<ScalarLayer>("temperature");
  const [vector, setVector] = useState<VectorLayer>("wind");
  const [level, setLevel] = useState<(typeof LEVELS)[number]>("10m");
  const [playing, setPlaying] = useState(true);
  const [ready, setReady] = useState(false);
  const [meta, setMeta] = useState<{ time: string; source: string; note?: string } | null>(null);
  const [height, setHeight] = useState<HeightId>(compact ? "tall" : "standard");
  const [radarOn, setRadarOn] = useState(false);
  const [radar, setRadar] = useState<RadarPayload | null>(null);
  const [radarIndex, setRadarIndex] = useState(0);
  const [radarError, setRadarError] = useState<string | null>(null);
  const [zoom, setZoom] = useState(MAP_VIEW.zoom);
  const [error, setError] = useState<string | null>(null);

  const alertGeoJson = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: alerts
        .filter((alert) => alert.geometry)
        .map((alert) => ({
          type: "Feature" as const,
          geometry: alert.geometry as GeoJSON.Geometry,
          properties: {
            title: alert.title,
            authority: alert.authorityLabel,
            severity: alert.severity,
            starts: alert.startsAt ?? "",
            ends: alert.endsAt ?? "",
            description: alert.description.slice(0, 400),
            action: alert.recommendedAction ?? "",
            link: alert.link,
          },
        })),
    }),
    [alerts],
  );

  // --- map bootstrap -------------------------------------------------------
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: Object.fromEntries(
          Object.entries(BASE_LAYERS).map(([id, config]) => [
            id,
            {
              type: "raster",
              tiles: [config.url],
              tileSize: 256,
              attribution: config.attribution,
            },
          ]),
        ) as never,
        layers: Object.keys(BASE_LAYERS).map((id) => ({
          id: `base-${id}`,
          type: "raster" as const,
          source: id,
          layout: { visibility: id === "chart" ? ("visible" as const) : ("none" as const) },
        })),
      },
      center: [-46.0, -23.9],
      zoom: compact ? MAP_VIEW.zoom - 0.6 : MAP_VIEW.zoom,
      minZoom: MAP_VIEW.minZoom,
      maxZoom: MAP_VIEW.maxZoom,
      maxBounds: [
        [AREA_BBOX.west - 1.6, AREA_BBOX.south - 1.4],
        [AREA_BBOX.east + 1.6, AREA_BBOX.north + 1.4],
      ],
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), "top-right");
    map.addControl(new maplibregl.FullscreenControl(), "top-right");
    map.addControl(new maplibregl.ScaleControl({ unit: "metric" }), "bottom-left");

    map.on("load", () => {
      map.addSource("shoreline", {
        type: "geojson",
        data: {
          type: "Feature",
          properties: {},
          geometry: { type: "LineString", coordinates: COASTLINE },
        },
      });
      map.addLayer({
        id: "shoreline-line",
        type: "line",
        source: "shoreline",
        paint: {
          "line-color": "#3fc0d6",
          "line-width": 1.5,
          "line-dasharray": [3, 2],
          "line-opacity": 0.7,
        },
      });

      map.addSource("alerts", { type: "geojson", data: alertGeoJson });
      map.addLayer({
        id: "alerts-fill",
        type: "fill",
        source: "alerts",
        paint: { "fill-color": "#e0554e", "fill-opacity": 0.18 },
      });
      map.addLayer({
        id: "alerts-line",
        type: "line",
        source: "alerts",
        paint: { "line-color": "#e0554e", "line-width": 1.5 },
      });

      map.addSource("riviera", {
        type: "geojson",
        data: {
          type: "Feature",
          properties: { name: "Riviera de São Lourenço" },
          geometry: { type: "Point", coordinates: [-45.9958, -23.8083] },
        },
      });
      map.addLayer({
        id: "riviera-point",
        type: "circle",
        source: "riviera",
        paint: {
          "circle-radius": 6,
          "circle-color": "#3fc0d6",
          "circle-stroke-width": 2,
          "circle-stroke-color": "#ffffff",
        },
      });

      map.on("click", "alerts-fill", (event: MapLayerMouseEvent) => {
        const feature = event.features?.[0];
        if (!feature) return;
        const props = feature.properties as Record<string, string>;
        new maplibregl.Popup({ maxWidth: "300px" })
          .setLngLat(event.lngLat)
          .setHTML(
            `<div style="font-family:system-ui;font-size:12px;line-height:1.45">
              <strong>${escapeHtml(props.authority ?? "")}</strong><br/>
              <span>${escapeHtml(props.title ?? "")}</span><br/>
              <span>${escapeHtml(props.severity ?? "")}</span><br/>
              <span>${escapeHtml(props.starts ?? "")} → ${escapeHtml(props.ends ?? "")}</span>
              <p>${escapeHtml(props.description ?? "")}</p>
              <p>${escapeHtml(props.action ?? "")}</p>
              <a href="${encodeURI(props.link ?? "#")}" target="_blank" rel="noreferrer">fonte</a>
            </div>`,
          )
          .addTo(map);
      });

      setReady(true);
    });

    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [compact, alertGeoJson]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const source = map.getSource("alerts") as maplibregl.GeoJSONSource | undefined;
    source?.setData(alertGeoJson);
  }, [alertGeoJson, ready]);

  // --- canvases ------------------------------------------------------------
  const resizeCanvases = useCallback(() => {
    const map = mapRef.current;
    if (!map) return;
    const { clientWidth, clientHeight } = map.getContainer();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    for (const canvas of [scalarCanvasRef.current, particleCanvasRef.current]) {
      if (!canvas) continue;
      canvas.width = clientWidth * ratio;
      canvas.height = clientHeight * ratio;
      canvas.style.width = `${clientWidth}px`;
      canvas.style.height = `${clientHeight}px`;
      const context = canvas.getContext("2d");
      context?.setTransform(ratio, 0, 0, ratio, 0, 0);
    }
  }, []);

  /**
   * Scalar layers are drawn once into a small offscreen buffer in grid space
   * and then stretched over the projected bbox. The previous version called
   * map.unproject() for every 8-pixel cell — roughly ten thousand calls per
   * frame — which made panning and zooming stutter.
   *
   * The layer is also hidden past MAX_FIELD_ZOOM: the model grid is ~15 km
   * wide, so at street zoom the whole screen sits inside a single cell and the
   * overlay becomes a flat wash that implies detail the model does not have.
   */
  const drawScalar = useCallback(() => {
    const map = mapRef.current;
    const canvas = scalarCanvasRef.current;
    const field = scalarFieldRef.current;
    if (!map || !canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;
    const width = map.getContainer().clientWidth;
    const height = map.getContainer().clientHeight;
    context.clearRect(0, 0, width, height);
    if (!field || !SCALES[field.variable]) return;
    if (map.getZoom() > MAX_FIELD_ZOOM) return;

    const scale = 10;
    const bw = Math.max(2, field.cols * scale);
    const bh = Math.max(2, field.rows * scale);

    let buffer = bufferRef.current;
    if (!buffer) {
      buffer = document.createElement("canvas");
      bufferRef.current = buffer;
    }
    if (buffer.width !== bw || buffer.height !== bh) {
      buffer.width = bw;
      buffer.height = bh;
    }
    const bctx = buffer.getContext("2d");
    if (!bctx) return;

    const image = bctx.createImageData(bw, bh);
    const { west, east, south, north } = field.bbox;
    for (let y = 0; y < bh; y += 1) {
      const lat = north - ((north - south) * (y + 0.5)) / bh;
      for (let x = 0; x < bw; x += 1) {
        const lon = west + ((east - west) * (x + 0.5)) / bw;
        const sample = sampleField(field, lon, lat);
        const offset = (y * bw + x) * 4;
        if (!sample) continue;
        if (field.variable === "precipitation" && sample.value < 0.05) continue;
        const [r, g, b, a] = colorFor(field.variable, sample.value);
        image.data[offset] = r;
        image.data[offset + 1] = g;
        image.data[offset + 2] = b;
        image.data[offset + 3] = Math.round(a * 255);
      }
    }
    bctx.putImageData(image, 0, 0);

    const topLeft = map.project([west, north]);
    const bottomRight = map.project([east, south]);
    context.save();
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(
      buffer,
      topLeft.x,
      topLeft.y,
      bottomRight.x - topLeft.x,
      bottomRight.y - topLeft.y,
    );
    context.restore();
  }, []);

  // Changing the frame height resizes the canvas element, so the map and both
  // overlay canvases have to be measured again.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const timer = setTimeout(() => {
      map.resize();
      resizeCanvases();
      drawScalar();
    }, 220);
    return () => clearTimeout(timer);
  }, [height, ready, resizeCanvases, drawScalar]);

  // Hiding the layer past MAX_FIELD_ZOOM has to be re-evaluated on zoom.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const onZoom = () => setZoom(map.getZoom());
    map.on("zoomend", onZoom);
    setZoom(map.getZoom());
    return () => {
      map.off("zoomend", onZoom);
    };
  }, [ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    for (const id of Object.keys(BASE_LAYERS)) {
      map.setLayoutProperty(`base-${id}`, "visibility", id === base ? "visible" : "none");
    }
  }, [base, ready]);

  // --- data ----------------------------------------------------------------
  useEffect(() => {
    let cancelled = false;
    if (vector === "none") {
      vectorFieldRef.current = null;
      return;
    }
    void (async () => {
      try {
        const payload = await loadGrid(vector, vector === "wind" ? level : "10m", timeIndex);
        if (cancelled) return;
        if (!payload) {
          setError(t("unavailable"));
          vectorFieldRef.current = null;
          return;
        }
        vectorFieldRef.current = payload.field;
        particlesRef.current = Array.from({ length: 1200 }, () => randomParticle(payload.field));
        setMeta({ time: payload.field.time, source: payload.source, note: payload.note });
        setError(null);
        onTimesLoaded?.(payload.times);
      } catch {
        if (!cancelled) setError(t("unavailable"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [vector, level, timeIndex, t, onTimesLoaded]);

  useEffect(() => {
    let cancelled = false;
    if (scalar === "none") {
      scalarFieldRef.current = null;
      drawScalar();
      return;
    }
    void (async () => {
      try {
        const payload = await loadGrid(scalar, scalar === "temperature" ? level : "10m", timeIndex);
        if (cancelled) return;
        scalarFieldRef.current = payload?.field ?? null;
        drawScalar();
      } catch {
        if (!cancelled) scalarFieldRef.current = null;
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scalar, level, timeIndex, ready]);

  // --- radar mosaic (observed) --------------------------------------------
  useEffect(() => {
    if (!radarOn || radar) return;
    let cancelled = false;
    void (async () => {
      try {
        const response = await fetch("/api/radar", { cache: "no-store" });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const payload = (await response.json()) as RadarPayload;
        if (cancelled) return;
        if (!payload.frames?.length) throw new Error("no frames");
        setRadar(payload);
        const lastObserved = payload.frames.map((f) => f.kind).lastIndexOf("observed");
        setRadarIndex(lastObserved >= 0 ? lastObserved : payload.frames.length - 1);
        setRadarError(null);
      } catch {
        if (!cancelled) setRadarError(t("unavailable"));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [radarOn, radar, t]);

  useEffect(() => {
    if (!radarOn || !radar || !playing) return;
    const timer = setInterval(() => {
      setRadarIndex((index) => (index + 1) % radar.frames.length);
    }, 850);
    return () => clearInterval(timer);
  }, [radarOn, radar, playing]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    const frame = radarOn && radar ? radar.frames[radarIndex] : null;

    if (!frame) {
      if (map.getLayer("radar-layer")) map.removeLayer("radar-layer");
      if (map.getSource("radar-source")) map.removeSource("radar-source");
      return;
    }

    const url = `${radar!.host}${frame.path}/256/{z}/{x}/{y}/4/1_1.png`;
    const existing = map.getSource("radar-source") as maplibregl.RasterTileSource | undefined;
    if (existing) {
      existing.setTiles([url]);
      return;
    }
    map.addSource("radar-source", {
      type: "raster",
      tiles: [url],
      tileSize: 256,
      attribution: '© <a href="https://www.rainviewer.com/">RainViewer</a>',
    });
    map.addLayer(
      {
        id: "radar-layer",
        type: "raster",
        source: "radar-source",
        paint: { "raster-opacity": 0.65 },
      },
      map.getLayer("shoreline-line") ? "shoreline-line" : undefined,
    );
  }, [radarOn, radar, radarIndex, ready]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !ready) return;
    resizeCanvases();
    drawScalar();
    const onMove = () => {
      drawScalar();
    };
    map.on("move", onMove);
    map.on("resize", () => {
      resizeCanvases();
      drawScalar();
    });
    window.addEventListener("resize", resizeCanvases);
    return () => {
      map.off("move", onMove);
      window.removeEventListener("resize", resizeCanvases);
    };
  }, [ready, resizeCanvases, drawScalar]);

  useEffect(() => {
    if (!ready) return;
    const map = mapRef.current;
    const canvas = particleCanvasRef.current;
    if (!map || !canvas) return;
    const context = canvas.getContext("2d");
    if (!context) return;

    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const tick = () => {
      const field = vectorFieldRef.current;
      const width = map.getContainer().clientWidth;
      const height = map.getContainer().clientHeight;
      context.globalCompositeOperation = "destination-out";
      context.fillStyle = "rgba(0,0,0,0.12)";
      context.fillRect(0, 0, width, height);
      context.globalCompositeOperation = "source-over";

      if (field && (playing || prefersReduced)) {
        const isCurrent = field.variable === "current";
        context.lineWidth = isCurrent ? 1.6 : 1.1;
        context.strokeStyle = isCurrent ? "rgba(96, 220, 190, 0.85)" : "rgba(255, 255, 255, 0.8)";
        const scale = isCurrent ? 0.06 : 0.012;

        for (const particle of particlesRef.current) {
          const sample = sampleField(field, particle.lon, particle.lat);
          if (!sample || particle.age > 90) {
            Object.assign(particle, randomParticle(field));
            continue;
          }
          const nextLon = particle.lon + sample.u * scale;
          const nextLat = particle.lat + sample.v * scale;
          const from = map.project([particle.lon, particle.lat]);
          const to = map.project([nextLon, nextLat]);
          if (
            from.x > -50 &&
            from.x < width + 50 &&
            from.y > -50 &&
            from.y < height + 50
          ) {
            context.beginPath();
            context.moveTo(from.x, from.y);
            context.lineTo(to.x, to.y);
            context.stroke();
          }
          particle.lon = nextLon;
          particle.lat = nextLat;
          particle.age += 1;
        }
      }
      frameRef.current = requestAnimationFrame(tick);
    };

    frameRef.current = requestAnimationFrame(tick);
    return () => {
      if (frameRef.current) cancelAnimationFrame(frameRef.current);
    };
  }, [ready, playing]);

  const scale = scalar !== "none" ? SCALES[scalar] : null;

  return (
    <div className="card overflow-hidden">
      <div className="relative">
        <div
          ref={containerRef}
          className={`${HEIGHTS[height].className} w-full transition-[height] duration-200`}
          role="application"
          aria-label={lang === "pt" ? "Mapa costeiro interativo" : "Interactive coastal map"}
        />
        <canvas
          ref={scalarCanvasRef}
          className="pointer-events-none absolute inset-0"
          aria-hidden
        />
        <canvas
          ref={particleCanvasRef}
          className="pointer-events-none absolute inset-0"
          aria-hidden
        />

        {meta ? (
          <div className="pointer-events-none absolute left-2 top-2 rounded-lg bg-surface/90 px-2 py-1 text-[11px] text-muted backdrop-blur">
            <span className="readout text-ink">{formatDateTime(meta.time, lang)}</span> ·{" "}
            {meta.source}
          </div>
        ) : null}

        {scalar !== "none" && zoom > MAX_FIELD_ZOOM ? (
          <div className="pointer-events-none absolute bottom-2 left-2 right-2 rounded-lg bg-surface/92 px-3 py-2 text-[11px] text-muted backdrop-blur sm:right-auto sm:max-w-sm">
            {lang === "pt"
              ? "Camada oculta neste zoom: a grade do modelo tem cerca de 15 km, sem detalhe nesta escala. Afaste para voltar a exibi-la."
              : "Layer hidden at this zoom: the model grid is about 15 km wide and carries no detail at this scale. Zoom out to show it again."}
          </div>
        ) : null}

        {error ? (
          <div className="absolute right-2 top-2 rounded-lg bg-status-severe px-2 py-1 text-[11px] font-semibold text-white">
            {error}
          </div>
        ) : null}
      </div>

      <div className="space-y-3 border-t border-line p-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="eyebrow">{lang === "pt" ? "Tamanho" : "Size"}</span>
          {(Object.keys(HEIGHTS) as HeightId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setHeight(id)}
              aria-pressed={height === id}
              className={`focus-ring rounded-full border px-3 py-1 text-xs ${
                height === id
                  ? "border-accent bg-accent-soft text-ink"
                  : "border-line text-muted hover:border-accent"
              }`}
            >
              {HEIGHTS[id][lang]}
            </button>
          ))}
          <span className="readout text-[11px] text-muted">
            {lang === "pt" ? "zoom" : "zoom"} {zoom.toFixed(1)}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="eyebrow">{lang === "pt" ? "Base" : "Base"}</span>
          {(Object.keys(BASE_LAYERS) as BaseId[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setBase(id)}
              aria-pressed={base === id}
              className={`focus-ring rounded-full border px-3 py-1 text-xs ${
                base === id
                  ? "border-accent bg-accent-soft text-ink"
                  : "border-line text-muted hover:border-accent"
              }`}
            >
              {BASE_LAYERS[id][lang]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="eyebrow">{lang === "pt" ? "Camada" : "Layer"}</span>
          {(Object.keys(SCALAR_LABEL) as ScalarLayer[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setScalar(id)}
              aria-pressed={scalar === id}
              className={`focus-ring rounded-full border px-3 py-1 text-xs ${
                scalar === id
                  ? "border-accent bg-accent-soft text-ink"
                  : "border-line text-muted hover:border-accent"
              }`}
            >
              {SCALAR_LABEL[id][lang]}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="eyebrow">{lang === "pt" ? "Fluxo" : "Flow"}</span>
          {(["wind", "current", "none"] as VectorLayer[]).map((id) => (
            <button
              key={id}
              type="button"
              onClick={() => setVector(id)}
              aria-pressed={vector === id}
              className={`focus-ring rounded-full border px-3 py-1 text-xs ${
                vector === id
                  ? "border-accent bg-accent-soft text-ink"
                  : "border-line text-muted hover:border-accent"
              }`}
            >
              {id === "wind"
                ? lang === "pt"
                  ? "Vento"
                  : "Wind"
                : id === "current"
                  ? lang === "pt"
                    ? "Corrente oceânica"
                    : "Ocean current"
                  : lang === "pt"
                    ? "Sem fluxo"
                    : "None"}
            </button>
          ))}
          <button
            type="button"
            onClick={() => setPlaying((value) => !value)}
            aria-pressed={playing}
            className="focus-ring rounded-full border border-line px-3 py-1 text-xs text-muted hover:border-accent"
          >
            {playing ? t("pause") : t("play")}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="eyebrow">{lang === "pt" ? "Radar" : "Radar"}</span>
          <button
            type="button"
            onClick={() => setRadarOn((value) => !value)}
            aria-pressed={radarOn}
            className={`focus-ring rounded-full border px-3 py-1 text-xs ${
              radarOn
                ? "border-accent bg-accent-soft text-ink"
                : "border-line text-muted hover:border-accent"
            }`}
          >
            {lang === "pt" ? "Mosaico de radar" : "Radar mosaic"}
          </button>
          {radarOn && radar ? (
            <span className="readout text-[11px] text-muted">
              {formatDateTime(radar.frames[radarIndex]?.time ?? null, lang)}
              {radar.frames[radarIndex]?.kind === "nowcast"
                ? lang === "pt"
                  ? " · nowcast"
                  : " · nowcast"
                : lang === "pt"
                  ? " · observado"
                  : " · observed"}
            </span>
          ) : null}
          {radarOn && radarError ? (
            <span className="text-[11px] text-severe">{radarError}</span>
          ) : null}
        </div>

        {radarOn ? (
          <p className="rounded-lg bg-surface-2 p-2 text-[11px] text-muted">
            {lang === "pt"
              ? "Mosaico de radar do RainViewer. A cobertura de radar sobre o litoral paulista é de terceiros e pode ser parcial ou intermitente — ausência de eco não significa ausência de chuva."
              : "RainViewer radar mosaic. Radar coverage over the São Paulo coast comes from third parties and may be partial or intermittent — no echo does not mean no rain."}
          </p>
        ) : null}

        {vector === "wind" ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="eyebrow">{lang === "pt" ? "Nível" : "Level"}</span>
            {LEVELS.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setLevel(id)}
                aria-pressed={level === id}
                className={`focus-ring rounded-full border px-3 py-1 text-xs ${
                  level === id
                    ? "border-accent bg-accent-soft text-ink"
                    : "border-line text-muted hover:border-accent"
                }`}
              >
                {id === "10m" ? (lang === "pt" ? "Superfície 10 m" : "Surface 10 m") : id}
              </button>
            ))}
          </div>
        ) : null}

        {scale ? (
          <div className="flex items-center gap-3">
            <span className="eyebrow shrink-0">
              {SCALAR_LABEL[scalar][lang]} ({SCALAR_LABEL[scalar].unit})
            </span>
            <div
              aria-hidden
              className="h-2 flex-1 rounded-full"
              style={{
                backgroundImage: `linear-gradient(to right, ${scale.stops
                  .map(
                    (stop) =>
                      `rgb(${stop.color[0]},${stop.color[1]},${stop.color[2]}) ${stop.stop * 100}%`,
                  )
                  .join(", ")})`,
              }}
            />
            <span className="readout shrink-0 text-[11px] text-muted">
              {scale.min} – {scale.max}
            </span>
          </div>
        ) : null}

        {vector === "current" ? (
          <p className="rounded-lg bg-surface-2 p-2 text-[11px] text-muted">
            {lang === "pt"
              ? "Correntes oceânicas de modelo global: precisão reduzida junto à costa, sem qualidade náutica."
              : "Ocean currents from a global model: reduced accuracy near the shore, not navigation-grade."}
          </p>
        ) : null}
      </div>
    </div>
  );
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function windLegendLabel(direction: number | null): string {
  return degToCompass(direction);
}
