import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import VerifyEmail from "@/components/VerifyEmail";

export const dynamic = "force-dynamic";
export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  const user = await getSessionUser();
  if (!user)
    redirect(
      `/login?callbackUrl=${encodeURIComponent(`/verify-email?token=${encodeURIComponent(token ?? "")}`)}`,
    );
  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <div className="card space-y-4 p-6">
        <h1 className="text-xl font-bold">Verify your email</h1>
        <p>{user.email}</p>
        {token ? (
          <VerifyEmail verified={Boolean(user.emailVerifiedAt)} token={token} />
        ) : (
          <p>
            Open the link from your email, or request a new one in Settings.
          </p>
        )}
      </div>
    </main>
  );
}
