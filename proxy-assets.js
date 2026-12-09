import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const chemicalEntry = import.meta.resolve("chemicaljs");
const chemicalRoot = path.dirname(fileURLToPath(chemicalEntry));
const chemicalRequire = createRequire(chemicalEntry);
const packageDist = (name) =>
  path.dirname(chemicalRequire.resolve(`@mercuryworkshop/${name}`));

const scramjetDir = packageDist("scramjet");
const controllerDir = packageDist("scramjet-controller");
const utilsDir = packageDist("scramjet-utils");

export const proxyAssets = new Map([
  [
    "/sw.js",
    {
      buildPath: "sw.js",
      sourcePath: path.join(chemicalRoot, "sw.js"),
      contentType: "application/javascript",
    },
  ],
  [
    "/scramjet/scramjet.js",
    {
      buildPath: "scramjet/scramjet.js",
      sourcePath: path.join(scramjetDir, "scramjet.js"),
      contentType: "application/javascript",
    },
  ],
  [
    "/scramjet/scramjet.wasm",
    {
      buildPath: "scramjet/scramjet.wasm",
      sourcePath: path.join(scramjetDir, "scramjet.wasm"),
      contentType: "application/wasm",
    },
  ],
  [
    "/scramjet/scramjet-utils.js",
    {
      buildPath: "scramjet/scramjet-utils.js",
      sourcePath: path.join(utilsDir, "scramjet-utils.js"),
      contentType: "application/javascript",
    },
  ],
  [
    "/controller/controller.api.js",
    {
      buildPath: "controller/controller.api.js",
      sourcePath: path.join(controllerDir, "controller.api.js"),
      contentType: "application/javascript",
    },
  ],
  [
    "/controller/controller.sw.js",
    {
      buildPath: "controller/controller.sw.js",
      sourcePath: path.join(controllerDir, "controller.sw.js"),
      contentType: "application/javascript",
    },
  ],
  [
    "/controller/controller.inject.js",
    {
      buildPath: "controller/controller.inject.js",
      sourcePath: path.join(controllerDir, "controller.inject.js"),
      contentType: "application/javascript",
    },
  ],
]);
