import { XMLParser } from "fast-xml-parser";
import { fetchText } from "./fetcher";
import { safeLink, toPlainText } from "./sanitize";

export type FeedEntry = {
  title: string;
  link: string;
  publishedAt: string | null;
  summary: string;
  categories: string[];
  raw?: unknown;
};

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  trimValues: true,
  parseTagValue: false,
});

function asArray<T>(value: T | T[] | undefined): T[] {
  if (value == null) return [];
  return Array.isArray(value) ? value : [value];
}

function pickText(value: unknown): string {
  if (value == null) return "";
  if (typeof value === "string") return value;
  if (typeof value === "object" && value !== null && "#text" in value) {
    return String((value as { "#text": unknown })["#text"] ?? "");
  }
  return String(value);
}

function parseDate(value: unknown): string | null {
  const text = pickText(value);
  if (!text) return null;
  const parsed = new Date(text);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

export function parseRss(xml: string, fallbackLink: string): FeedEntry[] {
  const doc = parser.parse(xml) as Record<string, unknown>;
  const rss = doc.rss as { channel?: Record<string, unknown> } | undefined;
  const atom = doc.feed as Record<string, unknown> | undefined;

  if (rss?.channel) {
    const items = asArray(rss.channel.item as Record<string, unknown> | Record<string, unknown>[]);
    return items.map((item) => ({
      title: toPlainText(pickText(item.title), 240),
      link: safeLink(pickText(item.link), fallbackLink),
      publishedAt: parseDate(item.pubDate ?? item["dc:date"]),
      summary: toPlainText(
        pickText(item.description) || pickText(item["content:encoded"]),
        600,
      ),
      categories: asArray(item.category as string | string[]).map((category) =>
        toPlainText(pickText(category), 60),
      ),
      raw: item,
    }));
  }

  if (atom) {
    const entries = asArray(atom.entry as Record<string, unknown> | Record<string, unknown>[]);
    return entries.map((entry) => {
      const linkNode = asArray(entry.link as Record<string, unknown> | Record<string, unknown>[])[0];
      const href = linkNode ? String(linkNode["@_href"] ?? "") : "";
      return {
        title: toPlainText(pickText(entry.title), 240),
        link: safeLink(href, fallbackLink),
        publishedAt: parseDate(entry.updated ?? entry.published),
        summary: toPlainText(pickText(entry.summary) || pickText(entry.content), 600),
        categories: [],
        raw: entry,
      };
    });
  }

  return [];
}

export async function loadRss(
  url: string,
  sourceId: string,
  sourceLabel: string,
  fallbackLink: string,
): Promise<FeedEntry[]> {
  const xml = await fetchText(url, {
    sourceId,
    sourceLabel,
    sourceUrl: url,
    accept: "application/rss+xml, application/xml, text/xml, */*",
    timeoutMs: 12000,
  });
  return parseRss(xml, fallbackLink);
}

type WpPost = {
  id?: number;
  link?: string;
  date_gmt?: string;
  date?: string;
  title?: { rendered?: string };
  excerpt?: { rendered?: string };
  content?: { rendered?: string };
  _embedded?: { "wp:term"?: Array<Array<{ name?: string }>> };
};

export async function loadWordpress(
  url: string,
  sourceId: string,
  sourceLabel: string,
  fallbackLink: string,
): Promise<FeedEntry[]> {
  const text = await fetchText(url, {
    sourceId,
    sourceLabel,
    sourceUrl: url,
    accept: "application/json",
    timeoutMs: 12000,
  });
  let posts: WpPost[];
  try {
    const parsed: unknown = JSON.parse(text);
    posts = Array.isArray(parsed) ? (parsed as WpPost[]) : [];
  } catch {
    return [];
  }
  return posts
    .filter((post) => typeof post === "object" && post !== null)
    .map((post) => ({
      title: toPlainText(post.title?.rendered, 240),
      link: safeLink(post.link, fallbackLink),
      publishedAt: post.date_gmt
        ? new Date(`${post.date_gmt}Z`).toISOString()
        : post.date
          ? new Date(post.date).toISOString()
          : null,
      summary: toPlainText(post.excerpt?.rendered ?? post.content?.rendered, 600),
      categories: (post._embedded?.["wp:term"] ?? [])
        .flat()
        .map((term) => toPlainText(term?.name, 60))
        .filter(Boolean),
      raw: post,
    }))
    .filter((entry) => entry.title.length > 0);
}

export const xmlParser = parser;
