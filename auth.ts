import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import Google from "next-auth/providers/google";
import bcrypt from "bcryptjs";
import { ensureOAuthUser, getUserByEmail } from "@/lib/repo";
import { clearKey, clientIp, hitCount, recordHit } from "@/lib/ratelimit";

export function googleEnabled(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET,
  );
}

// Refuse to run in production with the dev fallback secret — a known signing
// key would let anyone forge sessions. (Skipped during `next build`, where no
// runtime env is available yet.)
if (
  !process.env.AUTH_SECRET &&
  process.env.NODE_ENV === "production" &&
  process.env.NEXT_PHASE !== "phase-production-build"
) {
  throw new Error(
    "AUTH_SECRET is not set. Generate one with `openssl rand -base64 32` and set it in the environment.",
  );
}

// Failures are counted per email *and* IP, so a stranger hammering someone's
// address can't lock the owner out; a looser per-IP ceiling still stops one
// client from spraying many addresses.
const LOGIN_FAIL_LIMIT = 10;
const LOGIN_FAIL_IP_LIMIT = 50;
const LOGIN_FAIL_WINDOW_MS = 15 * 60_000;

const providers = [
  Credentials({
    name: "Email & password",
    credentials: {
      email: { label: "Email", type: "email" },
      password: { label: "Password", type: "password" },
    },
    authorize: async (credentials, request) => {
      const email = String(credentials?.email ?? "")
        .trim()
        .toLowerCase();
      const password = String(credentials?.password ?? "");
      if (!email || !password) return null;
      const ip = clientIp(request);
      const failKey = `loginfail:${email}:${ip}`;
      const ipKey = `loginfail-ip:${ip}`;
      if (
        hitCount(failKey) >= LOGIN_FAIL_LIMIT ||
        hitCount(ipKey) >= LOGIN_FAIL_IP_LIMIT
      )
        return null;
      const user = await getUserByEmail(email);
      const ok = user?.passwordHash
        ? await bcrypt.compare(password, user.passwordHash)
        : false;
      if (!ok || !user) {
        recordHit(failKey, LOGIN_FAIL_WINDOW_MS);
        recordHit(ipKey, LOGIN_FAIL_WINDOW_MS);
        return null;
      }
      clearKey(failKey);
      return {
        id: user.id,
        email: user.email,
        name: user.name,
        image: user.image,
      };
    },
  }),
  ...(googleEnabled()
    ? [
        Google({
          clientId: process.env.GOOGLE_CLIENT_ID,
          clientSecret: process.env.GOOGLE_CLIENT_SECRET,
        }),
      ]
    : []),
];

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers,
  session: { strategy: "jwt" },
  pages: { signIn: "/login", error: "/login" },
  trustHost: true,
  secret: process.env.AUTH_SECRET ?? "dev-only-secret-never-used-in-production",
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== "google") return true;
      if (profile?.email_verified !== true || typeof profile.email !== "string")
        return false;
      const existing = await getUserByEmail(profile.email);
      if (existing?.passwordHash && !existing.emailVerifiedAt)
        return "/login?error=EmailVerificationRequired";
      return true;
    },
    async jwt({ token, user, account, profile }) {
      // OAuth sign-in: lazily create/fetch our own user record (no DB adapter).
      if (
        account?.provider === "google" &&
        token.email &&
        profile?.email_verified === true
      ) {
        const dbUser = await ensureOAuthUser({
          verifiedEmail: true,
          email: token.email,
          name: (user?.name ?? token.name) || null,
          image: (user?.image ?? token.picture) || null,
        });
        token.uid = dbUser.id;
      } else if (user && "id" in user && user.id) {
        token.uid = user.id;
      }
      return token;
    },
    async session({ session, token }) {
      if (typeof token.uid === "string") session.user.id = token.uid;
      return session;
    },
  },
});
