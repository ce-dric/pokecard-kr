import sitemap from "@astrojs/sitemap";
import { defineConfig } from "astro/config";
import { deckCatalogPlugin } from "./src/lib/deck-catalog-plugin.mjs";
import { searchIndexPlugin } from "./src/lib/search-index-plugin.mjs";

const site = process.env.SITE_URL || "https://ce-dric.github.io";
const base = process.env.BASE_PATH || "/pokecard-kr";

export default defineConfig({
  site,
  base,
  trailingSlash: "always",
  redirects: { "/game": `${base.replace(/\/$/, "")}/game/rules/` },
  integrations: [sitemap()],
  vite: {
    plugins: [searchIndexPlugin(), deckCatalogPlugin()],
  },
});
