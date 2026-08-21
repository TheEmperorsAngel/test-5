import { NextResponse } from "next/server";
import { cached } from "@/lib/cache";
import { TTL } from "@/lib/config";
import { fetchCivilDefenceNotices } from "@/lib/providers/defesa-civil";
import { fetchInmetAlerts } from "@/lib/providers/inmet";
import { fetchNavyWarnings } from "@/lib/providers/marinha";
import type { OfficialAlert } from "@/lib/types";
import { apiCacheHeaders } from "@/lib/http-cache";

export const dynamic = "force-dynamic";

export async function GET() {
  const [navy, inmet, civil] = await Promise.allSettled([
    cached("alerts:navy", TTL.alerts, fetchNavyWarnings),
    cached("alerts:inmet", TTL.alerts, fetchInmetAlerts),
    cached("alerts:civil", TTL.alerts, fetchCivilDefenceNotices),
  ]);

  const items: OfficialAlert[] = [];
  const failures: { source: string; error: string }[] = [];

  if (navy.status === "fulfilled") items.push(...navy.value.value.alerts);
  else failures.push({ source: "Marinha do Brasil — CHM", error: String(navy.reason) });

  if (inmet.status === "fulfilled") items.push(...inmet.value.value);
  else failures.push({ source: "INMET", error: String(inmet.reason) });

  if (civil.status === "fulfilled") items.push(...civil.value.value);
  else failures.push({ source: "Defesa Civil / Prefeitura", error: String(civil.reason) });

  return NextResponse.json(
    {
      local: items.filter((alert) => alert.appliesLocally).sort((a, b) => a.tier - b.tier),
      other: items.filter((alert) => !alert.appliesLocally),
      failures,
      retrievedAt: new Date().toISOString(),
    },
    { headers: apiCacheHeaders(120) },
  );
}
