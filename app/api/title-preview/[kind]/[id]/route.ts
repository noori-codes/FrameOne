import { NextResponse } from "next/server";
import { buildTitlePreview } from "@/lib/title-preview";
import type { MediaKind } from "@/lib/tmdb";

type RouteContext = {
  params: Promise<{ kind: string; id: string }>;
};

function isMediaKind(value: string): value is MediaKind {
  return value === "movie" || value === "tv";
}

/**
 * GET /api/title-preview/movie/550
 * Compact payload for the in-app title preview sheet.
 */
export async function GET(_request: Request, context: RouteContext) {
  const { kind, id } = await context.params;
  if (!isMediaKind(kind)) {
    return NextResponse.json({ error: "Invalid kind" }, { status: 400 });
  }

  const titleId = Number(id);
  if (!Number.isSafeInteger(titleId) || titleId <= 0) {
    return NextResponse.json({ error: "Invalid id" }, { status: 400 });
  }

  try {
    const payload = await buildTitlePreview(kind, titleId);
    if (!payload) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }

    return NextResponse.json(payload, {
      headers: {
        "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=3600",
      },
    });
  } catch (error) {
    console.error(`Title preview ${kind}/${titleId} failed:`, error);
    return NextResponse.json(
      { error: "Failed to load preview" },
      {
        status: 502,
        headers: { "Cache-Control": "no-store" },
      },
    );
  }
}
