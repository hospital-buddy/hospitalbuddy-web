// MapLibre draws the map with a Web Worker that it loads from a URL at runtime. Bundlers can't
// see that file, so before `dev` and `build` we copy it into public/vendor/ under a versioned
// name (safe to cache forever). components/HospitalMap.tsx points MapLibre at the same name.
// The copy is generated, so public/vendor/ is git-ignored.

import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";

const require = createRequire(import.meta.url);
const pkgPath = require.resolve("maplibre-gl/package.json");
const { version } = JSON.parse(readFileSync(pkgPath, "utf8"));
const outDir = join(process.cwd(), "public", "vendor");
const name = `maplibre-gl-worker-${version}.mjs`;

mkdirSync(outDir, { recursive: true });
for (const f of readdirSync(outDir)) {
  if (f.startsWith("maplibre-gl-worker-") && f !== name) rmSync(join(outDir, f)); // old versions
}
copyFileSync(join(dirname(pkgPath), "dist", "maplibre-gl-worker.mjs"), join(outDir, name));
console.log(`copied ${name} to public/vendor/`);
