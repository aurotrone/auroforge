import packageJson from "../../package.json";

export const AGENT_CANVAS_CLIENT_SOURCE = "agent_canvas";
export const AGENT_CANVAS_CLIENT_VERSION = packageJson.version;
export const AUROFORGE_TYPESCRIPT_CLIENT_VERSION =
  __AUROFORGE_TYPESCRIPT_CLIENT_VERSION__;
export const AUROFORGE_EXTENSIONS_VERSION = __AUROFORGE_EXTENSIONS_VERSION__;

/**
 * Coarse, non-user-identifying request metadata for Cloud observability.
 *
 * Cloud ingress can retain these headers as facets without logging request
 * bodies, API keys, device codes, or conversation content.
 */
export const AUROFORGE_CLIENT_HEADER = "X-Auroforge-Client";
export const AUROFORGE_CLIENT_VERSION_HEADER = "X-Auroforge-Client-Version";
export const AUROFORGE_TELEMETRY_DISTINCT_ID_HEADER =
  "X-Auroforge-Telemetry-Distinct-Id";

export const AGENT_CANVAS_CLIENT_HEADERS: Readonly<Record<string, string>> = {
  [AUROFORGE_CLIENT_HEADER]: AGENT_CANVAS_CLIENT_SOURCE,
  [AUROFORGE_CLIENT_VERSION_HEADER]: AGENT_CANVAS_CLIENT_VERSION,
};
