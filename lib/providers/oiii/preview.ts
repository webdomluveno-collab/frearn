import "server-only";
import { createHash, createHmac, timingSafeEqual } from "node:crypto";

type PreviewEnv = Partial<Pick<NodeJS.ProcessEnv,
  "NODE_ENV" | "OIII_PREVIEW_ENABLED" | "OIII_PREVIEW_ORIGIN" |
  "OIII_PLACEMENT_KEY" | "OIII_POSTBACK_SECRET"
>>;

export function getOiiiPreviewConfig(host: string | null, env: PreviewEnv = process.env) {
  const origin = env.OIII_PREVIEW_ORIGIN;
  const placement = env.OIII_PLACEMENT_KEY;
  const secret = env.OIII_POSTBACK_SECRET;
  if (env.OIII_PREVIEW_ENABLED !== "true" || !origin || !host ||
      !placement || !/^[a-zA-Z0-9_-]{1,32}$/.test(placement) ||
      !secret || secret.length < 16 || secret.trim() !== secret) return null;

  // Require one exact preview origin, not merely a flag that could be copied to production.
  const allowedPreview = /^https:\/\/deploy-preview-[1-9]\d*--[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.netlify\.app$/;
  const allowedLocal = /^http:\/\/localhost:[1-9]\d{0,4}$/;
  if (!allowedPreview.test(origin) &&
      !(env.NODE_ENV === "development" && allowedLocal.test(origin))) return null;
  if (new URL(origin).host !== host.toLowerCase()) return null;

  return { origin, placement, secret };
}

export function buildOiiiPreview(placement: string, secret: string, adminId: string) {
  // Do not share a Freearn account ID, email, or S2S signing secret with the wall.
  const subId = "preview_" + createHmac("sha256", secret)
    .update("oiii-admin-preview:" + adminId)
    .digest("hex").slice(0, 40);
  return { subId, url: new URL(`/offerwall/${placement}/${subId}`, "https://oiii.si").href };
}

const MAX_BODY_BYTES = 16_384;
const REQUIRED = ["subId", "transId", "reward", "status", "debug", "signature"] as const;
const safeId = /^[a-zA-Z0-9_.@:-]{1,64}$/;

async function readForm(request: Request) {
  if (!request.body) return new URLSearchParams();
  if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !==
      "application/x-www-form-urlencoded") return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let size = 0;
  let raw = "";
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        void reader.cancel().catch(() => undefined);
        return null;
      }
      raw += decoder.decode(value, { stream: true });
    }
    return new URLSearchParams(raw + decoder.decode());
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

export async function inspectOiiiTestPostback(request: Request, secret: string) {
  const url = new URL(request.url);
  if (url.search.length > MAX_BODY_BYTES) return 400;
  const body = await readForm(request);
  if (!body) return 400;
  const values = {} as Record<(typeof REQUIRED)[number], string>;
  for (const key of REQUIRED) {
    const queryValues = url.searchParams.getAll(key);
    const bodyValues = body.getAll(key);
    if (queryValues.length > 1 || bodyValues.length > 1 ||
        (queryValues.length && bodyValues.length && queryValues[0] !== bodyValues[0])) return 400;
    const value = queryValues[0] ?? bodyValues[0];
    if (!value) return 400;
    values[key] = value;
  }

  const { subId, transId, reward, status, debug, signature } = values;
  if (debug !== "1" || !/^preview_[0-9a-f]{40}$/.test(subId) ||
      !safeId.test(transId) || !/^\d{1,12}(?:\.\d{1,8})?$/.test(reward) ||
      !["1", "2"].includes(status)) return 400;
  if (!/^[a-f0-9]{32}$/i.test(signature)) return 403;
  const expected = createHash("md5").update(subId + transId + reward + secret).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex")) ? 200 : 403;
}
