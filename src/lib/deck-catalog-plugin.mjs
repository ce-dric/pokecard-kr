import { loadDeckCatalog } from "./deck-catalog.mjs";

const virtualId = "virtual:deck-catalog";
const resolvedId = "\0virtual:deck-catalog";

export function deckCatalogPlugin() {
  let cache = null;
  return {
    name: "deck-catalog",
    enforce: "pre",
    resolveId(id) {
      if (id === virtualId) return resolvedId;
    },
    load(id) {
      if (id !== resolvedId) return null;
      if (!cache) cache = `export default ${JSON.stringify(loadDeckCatalog())}`;
      return cache;
    },
  };
}
