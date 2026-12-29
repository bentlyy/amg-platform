import {
  ensureSsoClient,
  getCoreDb,
  platformConfig,
  seedCatalog,
  upsertProduct,
} from "@amg/platform";

function cleanUrl(value: string | undefined): string | null {
  if (!value) return null;
  return value.replace(/\/+$/, "");
}

function ensureProductClient(input: {
  slug: string;
  name: string;
  description: string;
  tagline: string;
  appUrl: string;
  callbackPath: string;
  sortOrder: number;
}) {
  const appUrl = input.appUrl.replace(/\/+$/, "");
  upsertProduct({
    slug: input.slug,
    name: input.name,
    description: input.description,
    tagline: input.tagline,
    price: 0,
    billingPeriod: "monthly",
    status: "active",
    appUrl,
    sortOrder: input.sortOrder,
  });
  ensureSsoClient(input.slug, {
    name: input.name,
    redirectUris: [`${appUrl}${input.callbackPath}`],
  });
  return appUrl;
}

async function main() {
  getCoreDb();

  const hubUrl = cleanUrl(
    process.env.AMG_HUB_URL ?? process.env.PORTAFOLIO_URL ?? process.env.APP_URL,
  );
  if (!hubUrl) {
    throw new Error("Falta AMG_HUB_URL (o PORTAFOLIO_URL/APP_URL) para el cliente SSO del portafolio.");
  }

  const products = seedCatalog();

  const hub = ensureProductClient({
    slug: "portafolio",
    name: "Portafolio AMG",
    description: "Hub privado de proyectos y demos AMG.",
    tagline: "Acceso a los proyectos AMG",
    appUrl: hubUrl,
    callbackPath: process.env.AMG_HUB_CALLBACK_PATH ?? "/auth/callback",
    sortOrder: 0,
  });

  const agrobotUrl = cleanUrl(process.env.AGROBOT_URL);
  const agrobot = agrobotUrl
    ? ensureProductClient({
        slug: "agrobot",
        name: "AgroBot Alert",
        description: "Monitoreo y alertas operativas para el agro.",
        tagline: "Sensores, reglas y avisos en un solo lugar",
        appUrl: agrobotUrl,
        callbackPath: process.env.AGROBOT_CALLBACK_PATH ?? "/auth/callback",
        sortOrder: -10,
      })
    : null;

  console.log("seed-prod ok", {
    coreUrl: platformConfig.coreUrl,
    catalog: products.map((product) => product.slug),
    hub,
    agrobot,
  });
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
