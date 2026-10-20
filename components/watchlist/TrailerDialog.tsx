"use client";
import { Modal } from "@/components/ui";
import type { Title } from "@/lib/types";
export default function TrailerDialog({
  title,
  onClose,
}: {
  title: Title;
  onClose: () => void;
}) {
  return (
    <Modal title={`${title.title} · Trailer`} onClose={onClose} wide>
      <div className="aspect-video overflow-hidden rounded-xl bg-black">
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(title.trailerKey!)}?rel=0&playsinline=1&autoplay=1`}
          title={`${title.title} trailer`}
          className="h-full w-full"
          referrerPolicy="strict-origin-when-cross-origin"
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
        />
      </div>
    </Modal>
  );
}
