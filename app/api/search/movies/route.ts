import { NextResponse } from "next/server";
import { searchMulti } from "@/lib/tmdb";

const SEARCH_CACHE_CONTROL =
  "public, s-maxage=45, stale-while-revalidate=15";

/**
 * GET /api/search/movies?q=inception&page=1
 * Multi search (movies + TV) for the live search UI.
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const q = (searchParams.get("q") ?? "").trim();
  const pageRaw = Number(searchParams.get("page") ?? "1");
  const page =
    Number.isFinite(pageRaw) && pageRaw >= 1
      ? Math.min(500, Math.floor(pageRaw))
      : 1;

  if (!q) {
    return NextResponse.json(
      {
        results: [],
        page: 1,
        totalPages: 0,
        totalResults: 0,
      },
      {
        headers: { "Cache-Control": SEARCH_CACHE_CONTROL },
      },
    );
  }

  try {
    const data = await searchMulti(q, page);
    return NextResponse.json(data, {
      headers: { "Cache-Control": SEARCH_CACHE_CONTROL },
    });
  } catch (error) {
    console.error(`Failed to search for "${q}" page ${page}:`, error);
    return NextResponse.json(
      { error: "Failed to search" },
      { status: 502 },
    );
  }
}
