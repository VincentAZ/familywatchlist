// Serves /ads.txt, which AdSense requires to authorize this domain to sell ad
// inventory. Built from the configured publisher id so it can't drift; returns
// 404 when AdSense isn't configured. `f08c47fec0942fa0` is Google's fixed
// certification-authority id (the same for every AdSense publisher).
export const dynamic = "force-static";

export function GET(): Response {
  const client = process.env.NEXT_PUBLIC_ADSENSE_CLIENT;
  if (!client) return new Response("Not found", { status: 404 });

  const pub = client.replace(/^ca-/, ""); // ads.txt wants "pub-…", not "ca-pub-…"
  const body = `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n`;
  return new Response(body, {
    headers: { "content-type": "text/plain; charset=utf-8" },
  });
}
