import bcrypt from "bcryptjs";
import { registerSchema } from "@/lib/validation";
import { createUserWithHousehold, getUserByEmail } from "@/lib/repo";
import { clientIp, rateLimit, tooManyRequests } from "@/lib/ratelimit";

export async function POST(req: Request) {
  if (!rateLimit(`register:${clientIp(req)}`, 5, 15 * 60_000)) {
    return tooManyRequests(
      "Too many sign-up attempts. Try again in a few minutes.",
    );
  }
  const body = await req.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 },
    );
  }
  const { name, email, password } = parsed.data;

  if (await getUserByEmail(email)) {
    return Response.json(
      { error: "An account with this email already exists. Try signing in." },
      { status: 409 },
    );
  }

  const passwordHash = await bcrypt.hash(password, 10);
  try {
    await createUserWithHousehold({ email, name: name || null, passwordHash });
  } catch (error) {
    if ((error as { code?: string }).code === "23505")
      return Response.json(
        { error: "An account with this email already exists. Try signing in." },
        { status: 409 },
      );
    throw error;
  }
  return Response.json({ ok: true });
}
