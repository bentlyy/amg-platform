import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { startPlatform } from "@amg/platform";

const here = dirname(fileURLToPath(import.meta.url));
startPlatform({ staticDir: resolve(here, "..", "public") });
