export default function Loading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div
        className="h-8 w-8 animate-spin rounded-full border-2 border-zinc-700 border-t-violet-400"
        aria-label="Loading"
      />
    </div>
  );
}
