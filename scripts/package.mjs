import { cp, mkdir, rm } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = resolve(root, "dist");
const output = resolve(root, "release", "bt-cyberpunk-red-dv-ruler");
const previousOutput = resolve(root, "release", "cyberpunk-red-dv-ruler");

await rm(output, { recursive: true, force: true });
await rm(previousOutput, { recursive: true, force: true });
await mkdir(output, { recursive: true });

for (const path of ["module.json", "styles", "lang", "README.md", "LICENSE"]) {
	await cp(resolve(root, path), resolve(output, path), { recursive: true });
}

await cp(resolve(source, "dv-measurement.mjs"), resolve(output, "dv-measurement.mjs"));
