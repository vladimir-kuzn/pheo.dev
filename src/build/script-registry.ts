// Astro bundles the renderer separately from its integration hooks. Share only the
// current static build's expected entries across those two Node module instances.
const host = globalThis as typeof globalThis & {
  pheoBuildScripts?: { current?: Map<string, string> };
};
export const buildScripts = (host.pheoBuildScripts ??= {});
