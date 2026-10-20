import OpenAI from "openai";
import { getSetting } from "@/lib/repo";

// The AI assistant speaks the OpenAI chat-completions protocol, which every
// provider below serves (natively or via a compatibility endpoint). OpenRouter
// is the default gateway; the others are direct connections, each switched on
// by its own API key. Which provider + model to use is a global app setting
// only an admin can change (Settings → AI assistant) — users never pick.

export const CHAT_PROVIDER_SETTING = "chat_provider";
export const CHAT_MODEL_SETTING = "chat_model";
export const DEFAULT_PROVIDER: ProviderId = "openrouter";
export const DEFAULT_CHAT_MODEL = "deepseek/deepseek-v4.1-flash-1017";

export const PROVIDER_IDS = [
  "openrouter",
  "deepseek",
  "anthropic",
  "openai",
  "xai",
  "qwen",
] as const;
export type ProviderId = (typeof PROVIDER_IDS)[number];

type ProviderDef = {
  label: string;
  keyEnv: string;
  baseUrlEnv: string;
  defaultBaseUrl: string;
  /** Prefix of this vendor's models in OpenRouter's catalog (used for pricing). */
  openRouterPrefix: string | null;
};

const PROVIDERS: Record<ProviderId, ProviderDef> = {
  openrouter: {
    label: "OpenRouter",
    keyEnv: "OPENROUTER_API_KEY",
    baseUrlEnv: "OPENROUTER_BASE_URL",
    defaultBaseUrl: "https://openrouter.ai/api/v1",
    openRouterPrefix: null,
  },
  deepseek: {
    label: "DeepSeek",
    keyEnv: "DEEPSEEK_API_KEY",
    baseUrlEnv: "DEEPSEEK_BASE_URL",
    defaultBaseUrl: "https://api.deepseek.com/v1",
    openRouterPrefix: "deepseek/",
  },
  anthropic: {
    label: "Anthropic",
    keyEnv: "ANTHROPIC_API_KEY",
    baseUrlEnv: "ANTHROPIC_BASE_URL",
    defaultBaseUrl: "https://api.anthropic.com/v1",
    openRouterPrefix: "anthropic/",
  },
  openai: {
    label: "OpenAI",
    keyEnv: "OPENAI_API_KEY",
    baseUrlEnv: "OPENAI_BASE_URL",
    defaultBaseUrl: "https://api.openai.com/v1",
    openRouterPrefix: "openai/",
  },
  xai: {
    label: "xAI (Grok)",
    keyEnv: "XAI_API_KEY",
    baseUrlEnv: "XAI_BASE_URL",
    defaultBaseUrl: "https://api.x.ai/v1",
    openRouterPrefix: "x-ai/",
  },
  qwen: {
    label: "Qwen (Alibaba Model Studio)",
    keyEnv: "QWEN_API_KEY",
    baseUrlEnv: "QWEN_BASE_URL",
    defaultBaseUrl: "https://dashscope-intl.aliyuncs.com/compatible-mode/v1",
    openRouterPrefix: "qwen/",
  },
};

export function isProviderId(v: unknown): v is ProviderId {
  return typeof v === "string" && (PROVIDER_IDS as readonly string[]).includes(v);
}

export function providerLabel(p: ProviderId): string {
  return PROVIDERS[p].label;
}

export function providerKeyEnv(p: ProviderId): string {
  return PROVIDERS[p].keyEnv;
}

function baseUrl(p: ProviderId): string {
  return (process.env[PROVIDERS[p].baseUrlEnv] || PROVIDERS[p].defaultBaseUrl).replace(/\/$/, "");
}

export function providerConfigured(p: ProviderId): boolean {
  return Boolean(process.env[PROVIDERS[p].keyEnv]);
}

export function aiClient(p: ProviderId): OpenAI {
  return new OpenAI({
    baseURL: baseUrl(p),
    apiKey: process.env[PROVIDERS[p].keyEnv],
    // Optional OpenRouter attribution headers (shown in their dashboard).
    ...(p === "openrouter"
      ? {
          defaultHeaders: {
            "HTTP-Referer": process.env.AUTH_URL || "http://localhost:3000",
            "X-Title": "Watch List",
          },
        }
      : {}),
  });
}

export type ChatTarget = { provider: ProviderId; model: string };

/**
 * The provider + model every chat request uses: admin setting → env default
 * → built-in. A saved model only counts alongside its saved provider (rows
 * from before providers existed were OpenRouter ids).
 */
export async function resolveChatTarget(): Promise<ChatTarget> {
  const [savedProvider, savedModel] = await Promise.all([
    getSetting(CHAT_PROVIDER_SETTING).catch(() => null),
    getSetting(CHAT_MODEL_SETTING).catch(() => null),
  ]);
  if (savedModel) {
    return {
      provider: isProviderId(savedProvider) ? savedProvider : "openrouter",
      model: savedModel,
    };
  }
  return {
    provider: DEFAULT_PROVIDER,
    model: process.env.OPENROUTER_MODEL || DEFAULT_CHAT_MODEL,
  };
}

/** Is the assistant usable at all right now (the active provider has a key)? */
export async function assistantConfigured(): Promise<boolean> {
  return providerConfigured((await resolveChatTarget()).provider);
}

/* ------------------------------ model catalogs ------------------------------ */

export type CatalogModel = {
  id: string;
  name: string;
  contextLength: number | null;
  /** null = the provider doesn't say; treat as usable. */
  toolCapable: boolean | null;
  /** USD per token as decimal strings, OpenRouter-style; null when unknown. */
  pricing: { prompt: string | null; completion: string | null };
};

type CatalogCache = { at: number; models: CatalogModel[] };
const g = globalThis as unknown as {
  __wlAiCatalogs?: Partial<Record<ProviderId, CatalogCache>>;
};
const CATALOG_TTL_MS = 60 * 60_000;

/**
 * Live model catalog from OpenRouter (public endpoint, no key required),
 * cached for an hour. OpenRouter is also the price list for direct providers.
 */
export async function fetchOpenRouterCatalog(): Promise<CatalogModel[]> {
  return cached("openrouter", async () => {
    const res = await fetch(`${baseUrl("openrouter")}/models`, {
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`OpenRouter models request failed (${res.status})`);
    const data = (await res.json()) as { data?: Array<Record<string, unknown>> };
    return (data.data ?? [])
      .map((m) => {
        const pricing = (m.pricing ?? {}) as Record<string, unknown>;
        const supported = Array.isArray(m.supported_parameters)
          ? (m.supported_parameters as unknown[])
          : [];
        return {
          id: String(m.id ?? ""),
          name: String(m.name ?? m.id ?? ""),
          contextLength: typeof m.context_length === "number" ? m.context_length : null,
          toolCapable: supported.includes("tools"),
          pricing: {
            prompt: typeof pricing.prompt === "string" ? pricing.prompt : null,
            completion: typeof pricing.completion === "string" ? pricing.completion : null,
          },
        };
      })
      .filter((m) => m.id);
  });
}

async function cached(p: ProviderId, load: () => Promise<CatalogModel[]>) {
  const hit = g.__wlAiCatalogs?.[p];
  if (hit && Date.now() - hit.at < CATALOG_TTL_MS) return hit.models;
  const models = await load();
  g.__wlAiCatalogs = { ...g.__wlAiCatalogs, [p]: { at: Date.now(), models } };
  return models;
}

/** Same model, different spelling: "claude-sonnet-5-5" ≈ "anthropic/claude-sonnet-5.5". */
function normalizeModelId(id: string): string {
  return id.toLowerCase().replace(/^[^/]+\//, "").replace(/[^a-z0-9]/g, "");
}

/** OpenRouter's listed price for a direct provider's model, when it has one. */
async function referencePricing(
  p: ProviderId,
  model: string,
): Promise<CatalogModel["pricing"] | null> {
  const catalog = await fetchOpenRouterCatalog();
  if (p === "openrouter") return catalog.find((m) => m.id === model)?.pricing ?? null;
  const prefix = PROVIDERS[p].openRouterPrefix;
  if (!prefix) return null;
  const want = normalizeModelId(model);
  const hit = catalog.find(
    (m) => m.id.startsWith(prefix) && normalizeModelId(m.id) === want,
  );
  return hit?.pricing ?? null;
}

/**
 * The models an admin can pick for a provider. OpenRouter's catalog carries
 * prices and tool support; direct providers list ids only, so prices are
 * borrowed from OpenRouter's listing of the same model where one exists.
 */
export async function fetchProviderCatalog(p: ProviderId): Promise<CatalogModel[]> {
  if (p === "openrouter") return fetchOpenRouterCatalog();
  return cached(p, async () => {
    const key = process.env[PROVIDERS[p].keyEnv];
    if (!key) throw new Error(`${PROVIDERS[p].keyEnv} isn't set`);
    const headers: Record<string, string> =
      p === "anthropic"
        ? { "x-api-key": key, "anthropic-version": "2023-06-01" }
        : { Authorization: `Bearer ${key}` };
    const res = await fetch(`${baseUrl(p)}/models?limit=1000`, {
      headers,
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`${PROVIDERS[p].label} models request failed (${res.status})`);
    const data = (await res.json()) as { data?: Array<Record<string, unknown>> };
    const ids = (data.data ?? []).map((m) => String(m.id ?? "")).filter(Boolean);
    let catalog: CatalogModel[] = [];
    try {
      catalog = await fetchOpenRouterCatalog();
    } catch {
      // prices are a nicety here — list the ids without them
    }
    const prefix = PROVIDERS[p].openRouterPrefix;
    return ids.map((id) => {
      const ref = prefix
        ? catalog.find(
            (m) => m.id.startsWith(prefix) && normalizeModelId(m.id) === normalizeModelId(id),
          )
        : undefined;
      return {
        id,
        name: ref?.name ?? id,
        contextLength: ref?.contextLength ?? null,
        toolCapable: ref?.toolCapable ?? null,
        pricing: ref?.pricing ?? { prompt: null, completion: null },
      };
    });
  });
}

const FALLBACK_USD_PER_TOKEN = 20 / 1_000_000; // conservative flat $20/M

/**
 * Prices token counts when the provider didn't report a USD cost (direct
 * providers never do; OpenRouter only misses it on aborted streams). Unknown
 * models bill at a conservative flat rate rather than for free.
 */
export async function estimateCostUsd(
  target: ChatTarget,
  promptTokens: number,
  completionTokens: number,
): Promise<number> {
  try {
    const pricing = await referencePricing(target.provider, target.model);
    const promptRate = Number(pricing?.prompt);
    const completionRate = Number(pricing?.completion);
    if (pricing?.prompt != null && pricing?.completion != null &&
        Number.isFinite(promptRate) && Number.isFinite(completionRate)) {
      return promptTokens * promptRate + completionTokens * completionRate;
    }
  } catch {
    // catalog unreachable — fall through to the flat rate
  }
  return (promptTokens + completionTokens) * FALLBACK_USD_PER_TOKEN;
}
