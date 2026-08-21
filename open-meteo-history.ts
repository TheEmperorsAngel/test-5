import { SOURCE_URLS } from "../config";
import { fetchJson } from "../fetcher";

type ArchiveResponse = {
  daily?: Record<string, Array<number | null> | string[]>;
};

export type HistoryComparison = {
  yesterday: { date: string; tempMax: number | null; tempMin: number | null; rain: number | null } | null;
  lastWeekMeanMax: number | null;
  climatologyMonthlyMeanMax: number | null;
  climatologyYears: number;
  climatologyMonth: number;
  /** ERA5 reanalysis, not a local station observation. */
  note: string;
};

function iso(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export async function fetchHistory(
  latitude: number,
  longitude: number,
  timezone: string,
): Promise<HistoryComparison> {
  const now = new Date();
  const end = new Date(now.getTime() - 2 * 86400000);
  const start = new Date(now.getTime() - 9 * 86400000);

  const recent = await fetchJson<ArchiveResponse>(
    `${SOURCE_URLS.openMeteoArchive}?${new URLSearchParams({
      latitude: latitude.toFixed(4),
      longitude: longitude.toFixed(4),
      start_date: iso(start),
      end_date: iso(end),
      daily: "temperature_2m_max,temperature_2m_min,precipitation_sum",
      timezone,
    }).toString()}`,
    {
      sourceId: "open-meteo-archive",
      sourceLabel: "Open-Meteo — Reanálise ERA5",
      sourceUrl: SOURCE_URLS.openMeteoArchive,
      timeoutMs: 15000,
    },
  );

  const dates = (recent.daily?.time as string[] | undefined)?.map(String) ?? [];
  const maxima = (recent.daily?.temperature_2m_max as Array<number | null> | undefined) ?? [];
  const minima = (recent.daily?.temperature_2m_min as Array<number | null> | undefined) ?? [];
  const rain = (recent.daily?.precipitation_sum as Array<number | null> | undefined) ?? [];

  const lastIndex = dates.length - 1;
  const yesterday =
    lastIndex >= 0
      ? {
          date: dates[lastIndex],
          tempMax: maxima[lastIndex] ?? null,
          tempMin: minima[lastIndex] ?? null,
          rain: rain[lastIndex] ?? null,
        }
      : null;

  const weekValues = maxima.filter((value): value is number => value != null);
  const lastWeekMeanMax =
    weekValues.length > 0
      ? Number((weekValues.reduce((sum, value) => sum + value, 0) / weekValues.length).toFixed(1))
      : null;

  const years = 10;
  const month = now.getMonth() + 1;
  const climStart = `${now.getFullYear() - years}-01-01`;
  const climEnd = `${now.getFullYear() - 1}-12-31`;

  let climatologyMonthlyMeanMax: number | null = null;
  try {
    const climate = await fetchJson<ArchiveResponse>(
      `${SOURCE_URLS.openMeteoArchive}?${new URLSearchParams({
        latitude: latitude.toFixed(4),
        longitude: longitude.toFixed(4),
        start_date: climStart,
        end_date: climEnd,
        daily: "temperature_2m_max",
        timezone,
      }).toString()}`,
      {
        sourceId: "open-meteo-archive",
        sourceLabel: "Open-Meteo — Reanálise ERA5",
        sourceUrl: SOURCE_URLS.openMeteoArchive,
        timeoutMs: 25000,
      },
    );
    const climDates = (climate.daily?.time as string[] | undefined) ?? [];
    const climMax = (climate.daily?.temperature_2m_max as Array<number | null> | undefined) ?? [];
    const sameMonth = climDates
      .map((date, index) => ({ date, value: climMax[index] }))
      .filter((item) => Number(item.date.slice(5, 7)) === month)
      .map((item) => item.value)
      .filter((value): value is number => value != null);
    if (sameMonth.length > 0) {
      climatologyMonthlyMeanMax = Number(
        (sameMonth.reduce((sum, value) => sum + value, 0) / sameMonth.length).toFixed(1),
      );
    }
  } catch {
    climatologyMonthlyMeanMax = null;
  }

  return {
    yesterday,
    lastWeekMeanMax,
    climatologyMonthlyMeanMax,
    climatologyYears: years,
    climatologyMonth: month,
    note:
      "Reanálise ERA5 no ponto de grade mais próximo — não é observação de estação meteorológica local.",
  };
}
