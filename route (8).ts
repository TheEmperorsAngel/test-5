import { NextResponse } from "next/server";
import { getStatuses } from "@/lib/source-status";

export const dynamic = "force-dynamic";

/** Developer panel data. Never exposes credentials — none are used client-side. */
export async function GET() {
  return NextResponse.json(
    {
      sources: getStatuses(),
      runtime: {
        node: process.version,
        uptimeSeconds: Math.round(process.uptime()),
        generatedAt: new Date().toISOString(),
      },
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
