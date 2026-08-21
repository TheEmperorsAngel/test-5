import { NEWS_FEEDS, SOURCE_URLS } from "../config";
import { loadRss, loadWordpress, type FeedEntry } from "../feeds";
import { normalize } from "../sanitize";
import type { AlertSeverity, OfficialAlert } from "../types";

const ALERT_TERMS = [
  "alerta",
  "aviso",
  "emergencia",
  "estado de atencao",
  "defesa civil",
  "ressaca",
  "temporal",
  "chuva forte",
  "chuvas intensas",
  "vendaval",
  "deslizamento",
  "alagamento",
  "enchente",
  "interdicao",
  "interditada",
  "evacuacao",
  "ppdc",
];

const HIGH_TERMS = ["emergencia", "evacuacao", "calamidade", "interdicao", "deslizamento"];

const WINDOW_HOURS = 72;

function severityFor(text: string): AlertSeverity {
  const flat = normalize(text);
  if (HIGH_TERMS.some((term) => flat.includes(term))) return "severe";
  if (flat.includes("alerta")) return "moderate";
  return "minor";
}

function isRecent(publishedAt: string | null): boolean {
  if (!publishedAt) return false;
  const age = Date.now() - new Date(publishedAt).getTime();
  return age >= 0 && age <= WINDOW_HOURS * 3600 * 1000;
}

async function loadFeed(id: string): Promise<FeedEntry[]> {
  const feed = NEWS_FEEDS.find((item) => item.id === id);
  if (!feed) return [];
  return feed.kind === "wp-json"
    ? loadWordpress(feed.url, feed.id, feed.name, feed.site)
    : loadRss(feed.url, feed.id, feed.name, feed.site);
}

/**
 * Civil-defence notices are published as news items on the official municipal
 * and state channels — there is no public CAP feed. Items are surfaced as
 * "comunicado oficial", never as a formal warning product.
 */
export async function fetchCivilDefenceNotices(): Promise<OfficialAlert[]> {
  const results = await Promise.allSettled([
    loadFeed("bertioga-rss"),
    loadFeed("defesacivil-sp"),
  ]);

  if (results.every((result) => result.status === "rejected")) {
    // Every official channel failed: surface that instead of an empty (and
    // therefore reassuring) list of notices.
    const reason = results
      .map((result) =>
        result.status === "rejected"
          ? result.reason instanceof Error
            ? result.reason.message
            : String(result.reason)
          : "",
      )
      .filter(Boolean)[0];
    throw new Error(`Defesa Civil sources unavailable: ${reason ?? "unknown error"}`);
  }

  const entries: { entry: FeedEntry; source: string; local: boolean }[] = [];
  results.forEach((result, index) => {
    if (result.status !== "fulfilled") return;
    const source =
      index === 1 ? "Defesa Civil do Estado de São Paulo" : "Prefeitura de Bertioga";
    const local = index !== 1;
    for (const entry of result.value) entries.push({ entry, source, local });
  });

  const seen = new Set<string>();
  const alerts: OfficialAlert[] = [];

  for (const { entry, source, local } of entries) {
    const haystack = normalize(`${entry.title} ${entry.summary}`);
    if (!ALERT_TERMS.some((term) => haystack.includes(term))) continue;
    if (!isRecent(entry.publishedAt)) continue;
    if (seen.has(entry.link)) continue;
    seen.add(entry.link);

    const mentionsRegion =
      local ||
      haystack.includes("bertioga") ||
      haystack.includes("baixada santista") ||
      haystack.includes("litoral");

    alerts.push({
      id: `dc-${entry.link}`,
      authority: local ? "prefeitura" : "defesa-civil",
      authorityLabel: source,
      tier: 4,
      type: "Comunicado de Defesa Civil",
      title: entry.title,
      description: entry.summary,
      severity: severityFor(haystack),
      startsAt: entry.publishedAt,
      endsAt: null,
      issuedAt: entry.publishedAt,
      areas: [local ? "Bertioga" : "Estado de São Paulo"],
      appliesLocally: mentionsRegion,
      localityReason: local
        ? "Publicado no canal oficial da Prefeitura de Bertioga"
        : mentionsRegion
          ? "Comunicado estadual que cita o litoral/Baixada Santista"
          : "Comunicado estadual sem menção ao litoral",
      recommendedAction: "Em emergência, acione a Defesa Civil pelo 199 ou o Corpo de Bombeiros pelo 193.",
      link: entry.link,
      geometry: null,
    });
  }

  return alerts;
}

export const CIVIL_DEFENCE_SOURCES = [SOURCE_URLS.bertioga, SOURCE_URLS.defesaCivilSp];
