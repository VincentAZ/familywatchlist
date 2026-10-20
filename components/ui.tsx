"use client";

import { useEffect, useId, useRef } from "react";

let scrollLocks = 0;
let previousOverflow = "";

export function Modal({
  title,
  onClose,
  children,
  wide,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const heading = useId();
  const closeRef = useRef(onClose);
  closeRef.current = onClose;
  const opener = useRef(
    typeof document === "undefined"
      ? null
      : (document.activeElement as HTMLElement | null),
  );
  useEffect(() => {
    const element = dialog.current!;
    element.showModal();
    const focus =
      element.querySelector<HTMLElement>("[data-autofocus]") ??
      element.querySelector<HTMLElement>("input:checked") ??
      element.querySelector<HTMLElement>(
        "input:not([type=hidden]), textarea, select",
      ) ??
      element.querySelector<HTMLElement>(
        "[data-dialog-content] button, [data-dialog-content] a[href]",
      );
    focus?.focus();
    if (scrollLocks++ === 0) previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      element.close();
      if (--scrollLocks === 0) document.body.style.overflow = previousOverflow;
      if (opener.current?.isConnected) opener.current.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={heading}
      aria-modal="true"
      className="wl-dialog m-0 h-full max-h-none w-full max-w-none overflow-y-auto border-0 bg-transparent p-4 text-inherit backdrop:bg-black/65 backdrop:backdrop-blur-sm open:flex open:items-start open:justify-center"
      onCancel={(e) => {
        e.preventDefault();
        closeRef.current();
      }}
      onMouseDown={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => {
        if (e.key !== "Tab") return;
        const items = [
          ...e.currentTarget.querySelectorAll<HTMLElement>(
            'button:not(:disabled), a[href], input:not(:disabled):not([type=hidden]), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
          ),
        ].filter((el) => !el.closest("[hidden]") && el.tabIndex >= 0);
        const first = items[0],
          last = items[items.length - 1];
        if (!first) {
          e.preventDefault();
          return;
        }
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }}
    >
      <div
        className={`card w-full ${wide ? "max-w-2xl" : "max-w-lg"} my-8 bg-panel-2 shadow-2xl`}
      >
        <div className="flex items-center justify-between border-b border-wl-line px-5 py-3">
          <h2 id={heading} className="text-base font-semibold text-wl-strong">
            {title}
          </h2>
          <button
            className="btn btn-ghost btn-sm text-wl-muted"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>
        <div className="p-5" data-dialog-content>
          {children}
        </div>
      </div>
    </dialog>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-wl-line border-t-gold ${className}`}
      aria-label="Loading"
    />
  );
}
