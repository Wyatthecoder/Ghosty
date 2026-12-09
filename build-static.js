import fs from "node:fs/promises";
import path from "node:path";
import { proxyAssets } from "./proxy-assets.js";

const DIST = path.resolve("build");

await fs.mkdir(DIST, { recursive: true });
for (const asset of proxyAssets.values()) {
  const target = path.join(DIST, asset.buildPath);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.copyFile(asset.sourcePath, target);
}
