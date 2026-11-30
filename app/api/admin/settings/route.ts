import { z } from "zod";
import { forbidden, getSessionUser, unauthorized } from "@/lib/session";
import { getSetting, setSettings } from "@/lib/repo";
import {
  CHAT_MODEL_SETTING,
  CHAT_PROVIDER_SETTING,
  DEFAULT_CHAT_MODEL,
  DEFAULT_PROVIDER,
  PROVIDER_IDS,
  fetchProviderCatalog,
  isProviderId,
  providerConfigured,
  providerKeyEnv,
  providerLabel,
  resolveChatTarget,
  type CatalogModel,
  type ProviderId,
} from "@/lib/ai-providers";

// Global (all-households) settings. Admin-only — the assistant's provider and
// model are never user-selectable.

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (!user.isAdmin) return forbidden();

  const [target, saved] = await Promise.all([
    resolveChatTarget(),
    getSetting(CHAT_MODEL_SETTING),
  ]);
  const source = saved ? "setting" : process.env.OPENROUTER_MODEL ? "env" : "default";

  // ?provider= browses another provider's catalog before switching to it.
  const asked = new URL(req.url).searchParams.get("provider");
  const browse: ProviderId = isProviderId(asked) ? asked : target.provider;

  let models: CatalogModel[] = [];
  let catalogError: string | null = null;
  if (browse === "openrouter" || providerConfigured(browse)) {
    try {
      // Tool use is required for the assistant's agentic loop; direct
      // providers don't report it, so their models are all listed.
      models = (await fetchProviderCatalog(browse)).filter((m) => m.toolCapable !== false);
      // Cheap, capable defaults first: DeepSeek, then Anthropic, then the rest.
      const rank = (id: string) =>
        id.startsWith("deepseek/") ? 0 : id.startsWith("anthropic/") ? 1 : 2;
      models.sort((a, b) =>
        browse === "openrouter"
          ? rank(a.id) - rank(b.id) || a.id.localeCompare(b.id)
          : a.id.localeCompare(b.id),
      );
    } catch {
      catalogError = `Couldn't load the model list from ${providerLabel(browse)} — you can still type a model id.`;
    }
  } else {
    catalogError = `${providerKeyEnv(browse)} isn't set, so ${providerLabel(browse)} can't be used yet.`;
  }

  return Response.json({
    provider: target.provider,
    chatModel: target.model,
    source,
    defaultProvider: DEFAULT_PROVIDER,
    defaultModel: DEFAULT_CHAT_MODEL,
    providers: PROVIDER_IDS.map((id) => ({
      id,
      label: providerLabel(id),
      configured: providerConfigured(id),
      keyEnv: providerKeyEnv(id),
    })),
    browsing: browse,
    models,
    catalogError,
  });
}

const patchSchema = z.object({
  provider: z.enum(PROVIDER_IDS),
  chatModel: z
    .string()
    .trim()
    .min(1, "Pick a model")
    .max(200)
    .regex(/^[\w.:@/-]+$/, "That doesn't look like a model id"),
});

export async function PATCH(req: Request) {
  const user = await getSessionUser();
  if (!user) return unauthorized();
  if (!user.isAdmin) return forbidden();

  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 }
    );
  }
  const { provider, chatModel } = parsed.data;
  if (!providerConfigured(provider)) {
    return Response.json(
      { error: `Set ${providerKeyEnv(provider)} before switching to ${providerLabel(provider)}.` },
      { status: 400 }
    );
  }

  await setSettings(
    [
      [CHAT_PROVIDER_SETTING, provider],
      [CHAT_MODEL_SETTING, chatModel],
    ],
    user.id,
  );
  return Response.json({ ok: true, provider, chatModel });
}
