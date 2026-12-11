// Trust only the client address from the Netlify Edge runtime, never a request header.
const CPX_IPV4 = "157.90.97.92";
const CPX_IPV6 = "[2a01:4f8:d0a:30ff::2]";
const CPX_IPV4_MAPPED = "[::ffff:9d5a:615c]";

function isCpxAddress(ip: string | undefined): boolean {
  if (ip === CPX_IPV4) return true;
  if (!ip || !ip.includes(":") || !/^[0-9a-f:.]+$/i.test(ip)) return false;
  try {
    // WHATWG URL canonicalizes expanded IPv6 and IPv4-mapped IPv6.
    const normalized = new URL(`http://[${ip}]/`).hostname;
    return normalized === CPX_IPV6 || normalized === CPX_IPV4_MAPPED;
  } catch {
    return false;
  }
}

export default function protectCpxPostback(
  _request: Request,
  context: { ip?: string },
): Response | undefined {
  // Returning undefined continues the request chain and the existing CPX signature check.
  if (isCpxAddress(context.ip)) return;
  return new Response("0", {
    status: 403,
    headers: { "content-type": "text/plain", "cache-control": "no-store" },
  });
}

// Disallow a trailing-slash variation too. Keep this policy off all other routes.
export const config = {
  pattern: "^/api/providers/cpx/postback/?$",
  onError: "fail",
} as const;
