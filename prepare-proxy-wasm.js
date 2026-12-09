import { copyFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const chemicalRequire = createRequire(import.meta.resolve("chemicaljs"));
const epoxyTransportEntry = chemicalRequire.resolve(
  "@mercuryworkshop/epoxy-transport",
);
const epoxyWasmSource = path.resolve(
  path.dirname(epoxyTransportEntry),
  "../../epoxy-tls/full/epoxy.wasm",
);
const epoxyWasmTarget = path.join(
  path.dirname(epoxyTransportEntry),
  "epoxy.wasm",
);

await copyFile(epoxyWasmSource, epoxyWasmTarget);
