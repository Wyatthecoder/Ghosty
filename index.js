import { Chemical } from "chemicaljs";
import path from "node:path";
import { proxyAssets } from "./proxy-assets.js";
import { createAdminApi } from "./server-admin-api.js";

const server = new Chemical({ port: Number(process.env.PORT) || 8000 });

server.app.use(createAdminApi({ password: process.env.ADMIN_PASSWORD }));

server.app.get("/health", (_req, res) => {
  res.sendStatus(200);
});

server.app.use((req, res, next) => {
  const asset = proxyAssets.get(req.url.split("?")[0]);
  if (!asset) return next();

  if (asset.buildPath === "sw.js") {
    res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
    res.setHeader("Service-Worker-Allowed", "/");
  } else {
    res.setHeader("Cache-Control", "public, max-age=3600");
  }
  res.sendFile(path.resolve(server.staticDir, asset.buildPath), (error) => {
    if (error) next(error);
  });
});

server.app.use((req, res, next) => {
  if (req.method !== "GET" && req.method !== "HEAD") return next();

  const assetPath = req.url.split("?")[0];
  const isImmutable = assetPath.startsWith("/_app/immutable/");
  if (!isImmutable && !assetPath.startsWith("/assets/")) return next();

  res.sendFile(assetPath.slice(1), {
    root: path.resolve(server.staticDir),
    maxAge: isImmutable ? "1y" : "1h",
    immutable: isImmutable
  }, (error) => {
    if (!error) return;
    if (error.status === 404) return next();
    next(error);
  });
});

await server.start();
