import { NextResponse } from "next/server";
import { buildOverview } from "@/lib/services/overview";
import { apiCacheHeaders, NO_CACHE } from "@/lib/http-cache";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET() {
  try {
    const overview = await buildOverview();
    return NextResponse.json(overview, {
      headers: apiCacheHeaders(120),
    });
  } catch (error) {
    return NextResponse.json(
      {
        error: "overview_unavailable",
        message: error instanceof Error ? error.message : "Unknown error",
        generatedAt: new Date().toISOString(),
      },
      { status: 503, headers: NO_CACHE },
    );
  }
}
