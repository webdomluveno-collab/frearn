import { providerAgeDenial } from "@/lib/auth/age-server";
import { NextResponse } from "next/server";
import { getSessionUser, isAdminEmail } from "@/lib/auth/server";
import { buildOfferwallggPreviewUrl, buildOfferwallggSignedUserUrl, isOfferwallggPreviewEnabled } from "@/lib/providers/offerwallgg/server";
import { isOfferwallggLiveEnabled } from "@/lib/providers/offerwallgg/financial";

/** Signed user URL only when every financial gate is enabled. Admin preview otherwise. */
const WALL_HEADERS = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

export async function GET(request: Request) {
  const openingDirectly = new URL(request.url).searchParams.get("open") === "1";
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthenticated" }, { status: 401 });
  const ageDenial = await providerAgeDenial(user);
  if (ageDenial) return ageDenial;
  if (isOfferwallggLiveEnabled()) {
    try {
      // Sign on the user's actual click, not when the dashboard was opened.
      // The target comes only from the fixed Offerwall.GG URL builder.
      const url = buildOfferwallggSignedUserUrl(user.id);
      if (openingDirectly) return NextResponse.redirect(url, { status: 303, headers: WALL_HEADERS });
      return NextResponse.json({ url, previewOnly: false }, { headers: WALL_HEADERS });
    } catch {
      return NextResponse.json({ error: "wall_unavailable" }, { status: 503 });
    }
  }
  if (openingDirectly) return NextResponse.json({ error: "wall_unavailable" }, { status: 503, headers: WALL_HEADERS });
  if (!isAdminEmail(user.email)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!isOfferwallggPreviewEnabled()) {
    return NextResponse.json({ error: "preview_unavailable" }, { status: 503 });
  }
  try {
    return NextResponse.json(
      { url: buildOfferwallggPreviewUrl(), previewOnly: true },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch {
    return NextResponse.json({ error: "preview_unavailable" }, { status: 503 });
  }
}
