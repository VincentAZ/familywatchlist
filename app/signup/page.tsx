import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/session";
import { googleEnabled } from "@/auth";
import AuthForm from "@/components/AuthForm";

export const dynamic = "force-dynamic";

export default async function SignupPage() {
  // DB-backed: a token whose user row is gone renders this page instead of
  // bouncing to /board (whose layout would send it straight back here).
  if (await getSessionUser()) redirect("/board");
  return <AuthForm mode="signup" googleEnabled={googleEnabled()} />;
}
