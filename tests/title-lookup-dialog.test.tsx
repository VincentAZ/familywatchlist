import { afterEach, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import TitleDialog from "@/components/TitleDialog";

const film = {
  title: "Remain", imdbId: "tt35621542", year: "2027", type: "movie",
  posterUrl: "https://m.media-amazon.com/images/example.jpg",
};
const imdbUrl = `https://www.imdb.com/title/${film.imdbId}/`;
afterEach(() => vi.unstubAllGlobals());

it("adds the selected film from a pasted IMDb link even when its detail lookup fails", async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json({ results: [film] }))
    .mockRejectedValueOnce(new Error("offline"));
  vi.stubGlobal("fetch", fetcher);
  const onSave = vi.fn().mockResolvedValue(undefined);
  render(<TitleDialog mode="add" initialStatus="staging" onClose={vi.fn()} onSaved={vi.fn()} onSave={onSave} />);
  fireEvent.change(screen.getByLabelText("Search IMDb"), { target: { value: imdbUrl } });
  fireEvent.click(await screen.findByRole("button", { name: /Remain.*2027/i }));
  await waitFor(() => expect(screen.getByLabelText("IMDb link")).toHaveValue(imdbUrl));
  fireEvent.click(screen.getByRole("button", { name: "Add to list" }));
  expect(fetcher.mock.calls[0][0]).toBe(`/api/lookup?q=${encodeURIComponent(imdbUrl)}`);
  expect(fetcher.mock.calls[1][0]).toBe(`/api/lookup?imdbId=${film.imdbId}`);
  expect(onSave).toHaveBeenCalledWith(expect.objectContaining({ ...film, imdbUrl, status: "staging" }));
});

it("ignores a late response after the user changes the search", async () => {
  let finishOldSearch!: (response: Response) => void;
  const fetcher = vi.fn().mockReturnValueOnce(new Promise<Response>((resolve) => { finishOldSearch = resolve; }))
    .mockResolvedValueOnce(Response.json({ results: [film] }));
  vi.stubGlobal("fetch", fetcher);
  render(<TitleDialog mode="add" onClose={vi.fn()} onSaved={vi.fn()} />);
  const search = screen.getByLabelText("Search IMDb");
  fireEvent.change(search, { target: { value: "they" } });
  await waitFor(() => expect(fetcher).toHaveBeenCalledOnce());
  fireEvent.change(search, { target: { value: "remain" } });
  await screen.findByRole("button", { name: /Remain.*2027/i });
  await act(async () => finishOldSearch(Response.json({ results: [] })));
  expect(screen.getByRole("button", { name: /Remain.*2027/i })).toBeVisible();
});
