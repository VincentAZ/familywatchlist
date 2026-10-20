import { afterEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Modal } from "@/components/ui";
import RatePrompt from "@/components/RatePrompt";
import type { Title } from "@/lib/types";
afterEach(() => vi.unstubAllGlobals());
it("names the modal, contains keyboard focus, and restores the opener", async () => {
  const opener = document.createElement("button");
  document.body.append(opener);
  opener.focus();
  const close = vi.fn();
  const view = render(
    <Modal title="Choose a layout" onClose={close}>
      <button>First choice</button>
      <button>Last choice</button>
    </Modal>,
  );
  expect(
    screen.getByRole("dialog", { name: "Choose a layout" }),
  ).toHaveAttribute("aria-modal", "true");
  screen.getByRole("button", { name: "Last choice" }).focus();
  await userEvent.tab();
  expect(screen.getByRole("button", { name: "Close" })).toHaveFocus();
  fireEvent(
    screen.getByRole("dialog"),
    new Event("cancel", { bubbles: true, cancelable: true }),
  );
  expect(close).toHaveBeenCalledOnce();
  view.unmount();
  expect(opener).toHaveFocus();
  opener.remove();
});
it("retains a rating prompt after HTTP failure and allows retry", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce(
      new Response(JSON.stringify({ error: "Save failed" }), { status: 500 }),
    )
    .mockResolvedValueOnce(new Response("{}"));
  vi.stubGlobal("fetch", fetcher);
  const rated = vi.fn();
  render(
    <RatePrompt
      title={{ id: "fixture", title: "Fixture", status: "finished" } as Title}
      onClose={() => {}}
      onRated={rated}
    />,
  );
  await userEvent.click(screen.getByRole("button", { name: /Liked/ }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Save failed");
  expect(rated).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: /Liked/ }));
  await waitFor(() => expect(rated).toHaveBeenCalledOnce());
});
it("retains a rating prompt on network rejection", async () => {
  vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Offline")));
  const rated = vi.fn();
  render(
    <RatePrompt
      title={{ id: "fixture", title: "Fixture", status: "finished" } as Title}
      onClose={() => {}}
      onRated={rated}
    />,
  );
  await userEvent.click(screen.getByRole("button", { name: /Loved/ }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Offline");
  expect(rated).not.toHaveBeenCalled();
});
