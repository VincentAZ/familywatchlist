import { db, dbReady } from "@/lib/db";
import { billingEnabled } from "@/lib/billing";
import { assistantConfigured } from "@/lib/ai-providers";
import { meteringEnabled } from "@/lib/credits";

export const dynamic = "force-dynamic";

// GET /api/health — liveness/readiness probe for Docker & uptime monitors.
export async function GET() {
  try {
    await dbReady();
    await db.execute("SELECT 1");
    return Response.json({
      ok: true,
      db: "up",
      authSecret: Boolean(process.env.AUTH_SECRET),
      assistant: await assistantConfigured(),
      imdb: Boolean(process.env.OMDB_API_KEY),
      tmdb: Boolean(process.env.TMDB_API_KEY),
      inviteEmail: Boolean(process.env.GMAIL_USER && process.env.GMAIL_APP_PASSWORD),
      billing: billingEnabled(),
      billingWebhook: Boolean(process.env.STRIPE_WEBHOOK_SECRET),
      aiCredits: meteringEnabled(),
      adsense: Boolean(process.env.NEXT_PUBLIC_ADSENSE_CLIENT),
    });
  } catch {
    return Response.json({ ok: false, db: "down" }, { status: 503 });
  }
}
