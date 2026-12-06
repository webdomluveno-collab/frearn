import { createHash, timingSafeEqual } from "node:crypto";

type TestEnv = Partial<Pick<NodeJS.ProcessEnv, "BITCOTASKS_QA_ORIGIN" | "BITCOTASKS_QA_SECRET" | "BITCOTASKS_QA_SUBID">>;
const allowedOrigin = /^https:\/\/deploy-preview-[1-9]\d*--freearn\.netlify\.app$/;
const qaId = /^btqa_[a-f0-9]{32}$/;
const txId = /^[a-zA-Z0-9_.:@-]{1,64}$/;
const decimal = /^\d{1,12}(?:\.\d{1,8})?$/;
const required = ["subId", "transId", "reward", "status", "debug", "signature"] as const;
const maxBytes = 16_384;
const headers = { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" };

async function readForm(request: Request) {
  if (!request.body) return new URLSearchParams();
  if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !==
    "application/x-www-form-urlencoded") return null;
  const reader = request.body.getReader();
  const decoder = new TextDecoder("utf-8", { fatal: true });
  let raw = "", size = 0;
  try {
    for (;;) {
      const part = await reader.read();
      if (part.done) return new URLSearchParams(raw + decoder.decode());
      size += part.value.byteLength;
      if (size > maxBytes) {
        void reader.cancel().catch(() => undefined);
        return null;
      }
      raw += decoder.decode(part.value, { stream: true });
    }
  } catch {
    return null;
  } finally {
    reader.releaseLock();
  }
}

/** Transport smoke-test only. Never read or write a wallet or call any provider API. */
export async function receiveBitcoTasksTest(request: Request, env: TestEnv) {
  const { BITCOTASKS_QA_ORIGIN: origin, BITCOTASKS_QA_SECRET: secret, BITCOTASKS_QA_SUBID: id } = env;
  if (!origin || !allowedOrigin.test(origin) || !secret || secret.length < 16 || secret.trim() !== secret ||
      !id || !qaId.test(id)) return new Response("Not found", { status: 404, headers });
  const url = new URL(request.url);
  if (request.method !== "POST" || url.origin !== origin || request.headers.get("host")?.toLowerCase() !== new URL(origin).host ||
      url.pathname !== "/api/providers/bitcotasks/test-postback") {
    return new Response("Not found", { status: 404, headers });
  }
  const rejected = (status: number) => new Response("Rejected", { status, headers });
  if (url.search.length > maxBytes) return rejected(400);
  const form = await readForm(request);
  if (!form) return rejected(400);
  const values = {} as Record<(typeof required)[number], string>;
  for (const key of required) {
    const query = url.searchParams.getAll(key);
    const body = form.getAll(key);
    if (query.length > 1 || body.length > 1 || (query.length && body.length && query[0] !== body[0])) return rejected(400);
    const value = body[0] ?? query[0];
    if (!value) return rejected(400);
    values[key] = value;
  }
  const { subId, transId, reward, status, debug, signature } = values;
  if (subId !== id || !txId.test(transId) || !decimal.test(reward) ||
      debug !== "1" || (status !== "1" && status !== "2")) return rejected(400);
  if (!/^[\da-f]{32}$/i.test(signature)) return rejected(403);
  const expected = createHash("md5").update(subId + transId + reward + secret).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"))
    ? new Response("ok", { status: 200, headers })
    : rejected(403);
}
