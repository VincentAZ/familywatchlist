import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="text-5xl">🎬</div>
      <h1 className="text-2xl font-semibold text-zinc-100">Scene missing</h1>
      <p className="max-w-md text-sm text-zinc-400">
        That page isn&apos;t in our library. Maybe it was moved, or the link is off.
      </p>
      <Link href="/" className="btn btn-primary">
        Back home
      </Link>
    </div>
  );
}
