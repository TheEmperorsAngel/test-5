import { EVENT_FEEDS, NEWS_FEEDS, type FeedDef } from "../config";
import { loadRss, loadWordpress, type FeedEntry } from "../feeds";
import { normalize } from "../sanitize";
import type { EventItem, NewsCategory, NewsItem } from "../types";

const CATEGORY_TERMS: Array<{ category: NewsCategory; terms: string[] }> = [
  { category: "emergency", terms: ["emergencia", "defesa civil", "resgate", "acidente", "incendio", "desaparecid"] },
  { category: "weather", terms: ["chuva", "tempo", "temporal", "frente fria", "calor", "vendaval", "clima", "meteorolog"] },
  { category: "ocean", terms: ["ressaca", "mar", "onda", "maritim", "nautic", "barco", "embarcacao", "pesca"] },
  { category: "beaches", terms: ["praia", "balneabilidade", "salva-vidas", "guarda-vidas", "faixa de areia"] },
  { category: "traffic", terms: ["transito", "rodovia", "mogi-bertioga", "sp-055", "rio-santos", "balsa", "congestion"] },
  { category: "environment", terms: ["ambiental", "mata atlantica", "poluicao", "esgoto", "sabesp", "tartaruga", "residuo"] },
  { category: "infrastructure", terms: ["obra", "asfalto", "drenagem", "energia", "abastecimento", "iluminacao"] },
  { category: "public-safety", terms: ["policia", "seguranca", "gcm", "furto", "roubo"] },
  { category: "events", terms: ["festival", "show", "evento", "feira", "carnaval", "reveillon", "corrida"] },
  { category: "tourism", terms: ["turismo", "turista", "temporada", "hotel", "pousada"] },
];

const GEO_TERMS: Array<{ level: NewsItem["geoRelevance"]; terms: string[]; score: number }> = [
  { level: "riviera", terms: ["riviera de sao lourenco", "riviera", "sao lourenco"], score: 100 },
  { level: "bertioga", terms: ["bertioga", "itaguare", "boraceia", "guaratuba", "maitinga", "indaia"], score: 80 },
  { level: "baixada-santista", terms: ["baixada santista", "santos", "guaruja", "sao vicente", "praia grande", "cubatao", "mongagua", "itanhaem", "peruibe"], score: 55 },
  { level: "litoral-sp", terms: ["litoral norte", "litoral paulista", "sao sebastiao", "ilhabela", "ubatuba", "caraguatatuba", "litoral de sao paulo"], score: 40 },
];

function categorize(text: string): NewsCategory {
  const flat = normalize(text);
  for (const entry of CATEGORY_TERMS) {
    if (entry.terms.some((term) => flat.includes(term))) return entry.category;
  }
  return "general";
}

function geoRelevance(text: string): { level: NewsItem["geoRelevance"]; score: number } | null {
  const flat = normalize(text);
  for (const entry of GEO_TERMS) {
    if (entry.terms.some((term) => flat.includes(term))) {
      return { level: entry.level, score: entry.score };
    }
  }
  return null;
}

async function loadFeed(feed: FeedDef): Promise<{ feed: FeedDef; entries: FeedEntry[] }> {
  const entries =
    feed.kind === "wp-json"
      ? await loadWordpress(feed.url, feed.id, feed.name, feed.site)
      : await loadRss(feed.url, feed.id, feed.name, feed.site);
  return { feed, entries };
}

export type NewsBundle = {
  items: NewsItem[];
  feedsOk: string[];
  feedsFailed: { id: string; name: string; error: string }[];
};

export async function fetchNews(limit = 24): Promise<NewsBundle> {
  const results = await Promise.allSettled(NEWS_FEEDS.map(loadFeed));
  const feedsOk: string[] = [];
  const feedsFailed: { id: string; name: string; error: string }[] = [];
  const items: (NewsItem & { score: number })[] = [];
  const seen = new Set<string>();

  results.forEach((result, index) => {
    const definition = NEWS_FEEDS[index];
    if (result.status === "rejected") {
      feedsFailed.push({
        id: definition.id,
        name: definition.name,
        error:
          result.reason instanceof Error ? result.reason.message : String(result.reason),
      });
      return;
    }
    feedsOk.push(definition.name);
    for (const entry of result.value.entries) {
      if (!entry.title || seen.has(entry.link)) continue;
      const haystack = `${entry.title} ${entry.summary}`;
      const geo = geoRelevance(haystack);
      // Official municipal sources are local by definition.
      const relevance =
        geo ??
        (definition.priority === 1
          ? { level: "bertioga" as const, score: 70 }
          : null);
      if (!relevance) continue;
      seen.add(entry.link);
      const ageHours = entry.publishedAt
        ? (Date.now() - new Date(entry.publishedAt).getTime()) / 3600000
        : 999;
      items.push({
        id: entry.link,
        title: entry.title,
        publisher: definition.name,
        publisherPriority: definition.priority,
        publishedAt: entry.publishedAt,
        summary: entry.summary,
        category: categorize(haystack),
        link: entry.link,
        geoRelevance: relevance.level,
        score: relevance.score - definition.priority * 5 - Math.min(ageHours / 12, 40),
      });
    }
  });

  items.sort((a, b) => b.score - a.score);
  return {
    items: items.slice(0, limit).map(({ score, ...item }) => {
      void score;
      return item;
    }),
    feedsOk,
    feedsFailed,
  };
}

const MONTHS_PT: Record<string, number> = {
  janeiro: 0, fevereiro: 1, marco: 2, abril: 3, maio: 4, junho: 5,
  julho: 6, agosto: 7, setembro: 8, outubro: 9, novembro: 10, dezembro: 11,
};

/** Extracts an explicit date from the text; returns null when absent. */
function extractDate(text: string): string | null {
  const flat = normalize(text);
  const numeric = flat.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  const now = new Date();
  if (numeric) {
    const year = numeric[3]
      ? Number(numeric[3].length === 2 ? `20${numeric[3]}` : numeric[3])
      : now.getFullYear();
    const date = new Date(year, Number(numeric[2]) - 1, Number(numeric[1]), 12);
    if (!Number.isNaN(date.getTime())) return date.toISOString();
  }
  const written = flat.match(/\b(\d{1,2})\s+de\s+([a-z]+)\b/);
  if (written && MONTHS_PT[written[2]] != null) {
    const date = new Date(now.getFullYear(), MONTHS_PT[written[2]], Number(written[1]), 12);
    if (!Number.isNaN(date.getTime())) return date.toISOString();
  }
  return null;
}

function extractTime(text: string): string | null {
  const match = normalize(text).match(/\b(\d{1,2})\s*h(?:\s*(\d{2}))?\b/);
  if (!match) return null;
  return `${match[1].padStart(2, "0")}h${match[2] ?? "00"}`;
}

export type EventsBundle = {
  items: EventItem[];
  feedsFailed: { id: string; name: string; error: string }[];
};

/**
 * Bertioga has no machine-readable event calendar; events are extracted from
 * the municipality's own publications and always link back to the source.
 */
export async function fetchEvents(limit = 20): Promise<EventsBundle> {
  const results = await Promise.allSettled(EVENT_FEEDS.map(loadFeed));
  const feedsFailed: { id: string; name: string; error: string }[] = [];
  const items: EventItem[] = [];

  results.forEach((result, index) => {
    const definition = EVENT_FEEDS[index];
    if (result.status === "rejected") {
      feedsFailed.push({
        id: definition.id,
        name: definition.name,
        error:
          result.reason instanceof Error ? result.reason.message : String(result.reason),
      });
      return;
    }
    for (const entry of result.value.entries) {
      const haystack = `${entry.title} ${entry.summary}`;
      const startsAt = extractDate(haystack);
      if (!startsAt) continue;
      const flat = normalize(haystack);
      items.push({
        id: entry.link,
        title: entry.title,
        location: flat.includes("riviera")
          ? "Riviera de São Lourenço"
          : flat.includes("bertioga")
            ? "Bertioga"
            : null,
        startsAt,
        startTimeLabel: extractTime(haystack),
        category: categorize(haystack),
        distanceKm: null,
        source: definition.name,
        link: entry.link,
      });
    }
  });

  items.sort((a, b) => (a.startsAt ?? "").localeCompare(b.startsAt ?? ""));
  return { items: items.slice(0, limit), feedsFailed };
}
