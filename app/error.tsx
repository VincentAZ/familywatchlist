"use client";

export default function ErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <div className="text-5xl">📺</div>
      <h1 className="text-2xl font-semibold text-zinc-100">Something went wrong</h1>
      <p className="max-w-md text-sm text-zinc-400">
        The app hit an unexpected error. Your data is safe — try again, and if it
        keeps happening check the server logs{error.digest ? ` (digest ${error.digest})` : ""}.
      </p>
      <div className="flex gap-3">
        <button onClick={reset} className="btn btn-primary">
          Try again
        </button>
        <a href="/" className="btn btn-ghost">
          Back home
        </a>
      </div>
    </div>
  );
}
