import adapter from "@sveltejs/adapter-static";
import fs from "node:fs";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { ChemicalVitePlugin } from "chemicaljs";
import { defineConfig, loadEnv } from "vite";
import { proxyAssets } from "./proxy-assets.js";
import { localAdminApi } from "./cloudflare/local-admin-api.js";

const serveLocalProxyAssets = () => ({
  name: "serve-local-proxy-assets",
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const asset = proxyAssets.get(req.url.split("?")[0]);
      if (!asset) return next();

      fs.readFile(asset.sourcePath, (error, contents) => {
        if (error) return next(error);
        res.setHeader("Content-Type", asset.contentType);
        if (asset.buildPath === "sw.js") {
          res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
          res.setHeader("Service-Worker-Allowed", "/");
        }
        res.end(contents);
      });
    });
  },
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");

  return {
  plugins: [
    localAdminApi({
      password: env.ADMIN_PASSWORD,
      dataFilePath: env.ADMIN_DATA_FILE,
      trustProxyHops: env.ADMIN_TRUST_PROXY_HOPS,
    }),
    serveLocalProxyAssets(),
    ChemicalVitePlugin(),
    tailwindcss(),
    sveltekit({
      compilerOptions: {
        // Force runes mode for the project, except for libraries. Can be removed in svelte 6.
        runes: ({ filename }) =>
          filename.split(/[/\\]/).includes("node_modules") ? undefined : true,
      },

      // adapter-auto only supports some environments, see https://svelte.dev/docs/kit/adapter-auto for a list.
      // If your environment is not supported, or you settled on a specific environment, switch out the adapter.
      // See https://svelte.dev/docs/kit/adapters for more information about adapters.
      adapter: adapter({
        fallback: "404.html",
      }),
      prerender: {
        handleUnseenRoutes: "ignore",
      },
      paths: {
        relative: false,
      },
    }),
  ],
  };
});
