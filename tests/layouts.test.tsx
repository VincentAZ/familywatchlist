import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Board from "@/components/Board";
import AppearanceProvider, {
  useAppearance,
} from "@/components/AppearanceProvider";
import CustomizationProvider from "@/components/CustomizationProvider";
import { DEFAULT_CUSTOMIZATION } from "@/lib/customization";
import { makeTitle } from "./fixtures";
import type { Appearance } from "@/lib/appearance";

const base = [
  makeTitle("a", { title: "First pick", sortOrder: 2000 }),
  makeTitle("b", { title: "Second pick" }),
];
function Controls() {
  const { appearance, openSelector } = useAppearance();
  return (
    <>
      <button onClick={openSelector}>Layout</button>
      <output aria-label="Current layout">{appearance.layout}</output>
    </>
  );
}
const wrap = (
  appearance: Appearance = { layout: "classic", colorMode: "system" },
) =>
  render(
    <CustomizationProvider initial={DEFAULT_CUSTOMIZATION}>
      <AppearanceProvider initial={appearance}>
        <Controls />
        <Board />
      </AppearanceProvider>
    </CustomizationProvider>,
  );
const response = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status });
let request: ReturnType<typeof vi.fn>;
beforeEach(() => {
  localStorage.clear();
  request = vi.fn(async (url: string, init?: RequestInit) => {
    if (url === "/api/titles") return response({ titles: base });
    if (url === "/api/me/appearance")
      return response({ appearance: JSON.parse(init!.body as string) });
    if (url === "/api/lookup") return response({ enabled: false });
    throw new Error(`Unexpected request ${url}`);
  });
  vi.stubGlobal("fetch", request);
});
async function choose(layout: string) {
  fireEvent.click(screen.getByRole("button", { name: "Layout" }));
  fireEvent.click(screen.getByRole("radio", { name: new RegExp(layout, "i") }));
  fireEvent.click(screen.getByRole("button", { name: "Apply" }));
  await waitFor(() =>
    expect(
      screen.queryByRole("dialog", { name: "Make yourself at home" }),
    ).not.toBeInTheDocument(),
  );
}
describe("integrated layout switching", () => {
  it("keeps one title snapshot and query through all four layouts", async () => {
    wrap();
    await screen.findByText("First pick");
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "First" },
    });
    for (const layout of ["Spotlight", "Shelves", "Board", "Classic"]) {
      await choose(layout);
      expect(screen.getByRole("searchbox")).toHaveValue("First");
      expect(screen.queryByText("Second pick")).not.toBeInTheDocument();
    }
    expect(
      request.mock.calls.filter(([url]) => url === "/api/titles"),
    ).toHaveLength(1);
  });
  it("cancel preserves the previous layout and makes no write", async () => {
    wrap();
    await screen.findByText("First pick");
    fireEvent.click(screen.getByRole("button", { name: "Layout" }));
    fireEvent.click(screen.getByRole("radio", { name: /Spotlight/ }));
    expect(screen.getByLabelText("Current layout")).toHaveTextContent(
      "classic",
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(
      request.mock.calls.filter(([url]) => url === "/api/me/appearance"),
    ).toHaveLength(0);
  });
  it("keeps the prior preference after a rejected save and retries the draft", async () => {
    wrap();
    await screen.findByText("First pick");
    request.mockImplementationOnce(async () =>
      response({ error: "Try again later" }, 503),
    );
    fireEvent.click(screen.getByRole("button", { name: "Layout" }));
    fireEvent.click(screen.getByRole("radio", { name: /Shelves/ }));
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    await screen.findByRole("alert");
    expect(screen.getByLabelText("Current layout")).toHaveTextContent(
      "classic",
    );
    expect(screen.getByRole("radio", { name: /Shelves/ })).toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() =>
      expect(screen.getByLabelText("Current layout")).toHaveTextContent(
        "shelves",
      ),
    );
  });
  it("preserves an add draft while switching renderers", async () => {
    wrap();
    await screen.findByText("First pick");
    fireEvent.click(screen.getByRole("button", { name: "+ Add title" }));
    const dialog = screen.getByRole("dialog", { name: "Add a show or movie" });
    const title = dialog.querySelector("input[required]") as HTMLInputElement;
    fireEvent.change(title, { target: { value: "Draft to keep" } });
    // A preference change can also arrive from shared navigation while the form is mounted.
    await choose("Shelves");
    expect(title.isConnected).toBe(true);
    expect(title.value).toBe("Draft to keep");
  });
  it("hides Spotlight's featured pick during filtering", async () => {
    wrap({ layout: "spotlight", colorMode: "light" });
    await screen.findByRole("region", { name: "Featured pick" });
    expect(
      within(screen.getByRole("region", { name: "Featured pick" })).getByText(
        "First pick",
      ),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "First" },
    });
    expect(
      screen.queryByRole("region", { name: "Featured pick" }),
    ).not.toBeInTheDocument();
  });
  it("applies light palette without changing household typography or card choices", async () => {
    const custom = structuredClone(DEFAULT_CUSTOMIZATION);
    custom.theme.font = "serif";
    custom.cards.posterSize = "hidden";
    render(
      <CustomizationProvider initial={custom}>
        <AppearanceProvider
          initial={{ layout: "spotlight", colorMode: "light" }}
        >
          <Board />
        </AppearanceProvider>
      </CustomizationProvider>,
    );
    await screen.findByRole("region", { name: "Featured pick" });
    expect(document.querySelectorAll(".poster-art")).toHaveLength(0);
    expect(document.querySelector(".app-shell")).toHaveAttribute(
      "data-tone",
      "light",
    );
    expect(document.documentElement.style.getPropertyValue("--color-ink")).toBe(
      "",
    );
  });
});

it("opens and keeps a selected season when expansion and selection happen together", async () => {
  const show = makeTitle("show", {
    title: "Fixture series",
    type: "series",
    seasons: [
      {
        id: "s1",
        titleId: "show",
        seasonNumber: 1,
        episodeCount: 8,
        airedEpisodes: 8,
        premiereDate: "2020-01-01",
        finaleDate: "2020-03-01",
        status: "ready",
        statusSource: "user",
        rating: null,
        createdAt: 1,
        updatedAt: 1,
        statusChangedAt: 1,
      },
    ],
  });
  request.mockImplementation(async (url: string) =>
    url === "/api/titles"
      ? response({
          titles: [show],
          watch: { readyWhen: "binge", autoMove: "both" },
        })
      : url === "/api/me/appearance"
        ? response({
            appearance: { layout: "classic", colorMode: "system" },
          })
        : response({}),
  );
  wrap();
  await screen.findByText("Fixture series");
  fireEvent.click(screen.getByRole("button", { name: /^S1:/ }));
  expect(
    screen.getByRole("button", { name: "Hide Fixture series details" }),
  ).toHaveAttribute("aria-expanded", "true");
  expect(screen.getByText("Season 1").closest("[inert]")).toBeNull();
});
