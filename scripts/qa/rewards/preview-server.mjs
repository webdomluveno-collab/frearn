// Loopback-only disconnected preview. Never adds an application route or auth bypass.
import { createServer } from "vite";
import path from "node:path";
import { fileURLToPath } from "node:url";
const root = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "../../..",
);
const stub = path.join(root, "scripts/qa/rewards/link.tsx");
const server = await createServer({
  configFile: false,
  define: { "process.env": "{}" },
  root,
  publicDir: "public",
  server: { host: "127.0.0.1", port: 3110, strictPort: true },
  resolve: {
    alias: [
      { find: "@", replacement: root },
      { find: "next/link", replacement: stub },
      {
        find: "next/image",
        replacement: path.join(root, "scripts/qa/rewards/image.tsx"),
      },
      { find: "next/navigation", replacement: stub },
    ],
  },
  esbuild: { jsx: "automatic" },
  plugins: [
    {
      name: "isolated-entry",
      configureServer(s) {
        s.middlewares.use((req, res, next) => {
          if (req.url?.split("?")[0] === "/") {
            res.setHeader("Content-Type", "text/html");
            res.end(
              '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Weekly Rewards · Isolated preview</title></head><body><div id="root"></div><script type="module" src="/scripts/qa/rewards/preview.tsx"></script></body></html>',
            );
          } else next();
        });
      },
    },
  ],
});
await server.listen();
console.log("Isolated Weekly Rewards preview: http://127.0.0.1:3110/");
