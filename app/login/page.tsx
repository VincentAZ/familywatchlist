import { redirect } from "next/navigation";
import { auth, googleEnabled } from "@/auth";
import AuthForm from "@/components/AuthForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  const session = await auth();
  if (session?.user?.id) redirect("/board");
  return <AuthForm mode="login" googleEnabled={googleEnabled()} />;
}
