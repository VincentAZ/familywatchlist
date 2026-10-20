"use client";
import {
  createContext,
  useContext,
  useState,
  useSyncExternalStore,
  type CSSProperties,
} from "react";
import {
  COLOR_MODES,
  DEFAULT_APPEARANCE,
  LAYOUTS,
  LAYOUT_META,
  type Appearance,
} from "@/lib/appearance";
import { displayTheme } from "@/lib/display-theme";
import { useCustomization } from "@/components/CustomizationProvider";
import { Modal, Spinner } from "@/components/ui";
import { usePathname } from "next/navigation";

type AppearanceContextValue = {
  appearance: Appearance;
  openSelector: () => void;
  tone: "light" | "dark";
};
const AppearanceContext = createContext<AppearanceContextValue>({
  appearance: DEFAULT_APPEARANCE,
  openSelector: () => {},
  tone: "dark",
});
export const useAppearance = () => useContext(AppearanceContext);
export const COLOR_LABELS = {
  light: "Light",
  dark: "Dark",
  system: "System",
};

function subscribeSystemTheme(onChange: () => void) {
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}
function readSystemTheme() {
  return window.matchMedia("(prefers-color-scheme: dark)").matches;
}

export default function AppearanceProvider({
  initial,
  children,
}: {
  initial: Appearance;
  children: React.ReactNode;
}) {
  const custom = useCustomization();
  const pathname = usePathname();
  const [appearance, setAppearance] = useState(initial);
  const [draft, setDraft] = useState<Appearance | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const systemDark = useSyncExternalStore(
    subscribeSystemTheme,
    readSystemTheme,
    () => true,
  );
  const resolvedMode =
    appearance.colorMode === "system"
      ? systemDark
        ? "dark"
        : "light"
      : appearance.colorMode;
  const { vars, tone } = displayTheme(custom, resolvedMode, appearance.layout);
  const previewTone =
    draft?.colorMode === "system"
      ? systemDark
        ? "dark"
        : "light"
      : (draft?.colorMode ?? tone);
  // CSS resolves System on the first paint, before hydration or matchMedia runs.
  // Every value comes from our fixed palettes, never user-provided CSS.
  const systemCss = (["light", "dark"] as const)
    .map((mode) => {
      const palette = displayTheme(custom, mode, appearance.layout).vars;
      return `@media (prefers-color-scheme: ${mode}) { .app-shell[data-color-mode="system"] { ${Object.entries(
        palette,
      )
        .map(([key, value]) => `${key}:${value} !important;`)
        .join("")} color-scheme:${mode} !important; } }`;
    })
    .join("\n");
  function close() {
    if (!saving) {
      setDraft(null);
      setError(null);
    }
  }
  async function apply() {
    if (!draft || saving) return;
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/me/appearance", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const result = await response.json().catch(() => null);
      if (!response.ok || !result?.appearance)
        throw new Error(
          result?.error ?? "Couldn't save your display. Please try again.",
        );
      setAppearance(result.appearance);
      setDraft(null);
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Connection lost. Please try again.",
      );
    } finally {
      setSaving(false);
    }
  }
  return (
    <AppearanceContext.Provider
      value={{
        appearance,
        tone,
        openSelector: () => {
          setError(null);
          setDraft({ ...appearance });
        },
      }}
    >
      <div
        className="app-shell flex min-h-screen flex-col"
        data-layout={appearance.layout}
        data-page={pathname === "/board" ? "board" : "shared"}
        data-tone={tone}
        data-color-mode={appearance.colorMode}
        data-density={custom.theme.density}
        style={{ ...vars, colorScheme: tone } as CSSProperties}
      >
        {appearance.colorMode === "system" && <style>{systemCss}</style>}
        {children}
        {draft && (
          <Modal title="Make yourself at home" onClose={close} wide>
            <p className="mb-5 text-sm text-wl-muted">
              Choose how you like to browse. These preferences affect only your
              account, on every device.
            </p>
            <fieldset disabled={saving}>
              <legend className="mb-2 text-sm font-semibold text-wl-strong">
                Layout
              </legend>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {LAYOUTS.map((layout) => (
                  <label
                    key={layout}
                    className={`layout-choice cursor-pointer overflow-hidden rounded-xl border transition ${draft.layout === layout ? "border-gold ring-2 ring-gold/30" : "border-wl-line hover:border-gold/60"}`}
                  >
                    {/* Captured from the integrated layouts with the same example collection. */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={`/layouts/${layout}-${previewTone}.jpg`}
                      alt={`${LAYOUT_META[layout].name} layout preview`}
                      className="aspect-[4/3] w-full border-b border-wl-line object-cover object-top"
                    />
                    <div className="p-3">
                      <div className="flex items-center gap-2">
                        <input
                          type="radio"
                          name="layout"
                          value={layout}
                          checked={draft.layout === layout}
                          onChange={() => setDraft({ ...draft, layout })}
                          className="accent-gold"
                        />
                        <span className="font-semibold text-wl-strong">
                          {LAYOUT_META[layout].name}
                        </span>
                        {layout === "board" && (
                          <span className="text-xs text-wl-muted">
                            Argon · #3
                          </span>
                        )}
                        {appearance.layout === layout && (
                          <span className="ml-auto text-[10px] text-wl-muted">
                            Current
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-xs leading-relaxed text-wl-muted">
                        {LAYOUT_META[layout].description}
                      </p>
                    </div>
                  </label>
                ))}
              </div>
              <p className="mt-2 text-xs text-wl-subtle">
                Example collection. Your posters and card preferences may look
                different.
              </p>
              {draft.layout === "board" && (
                <p className="mt-2 text-sm text-wl-muted">
                  Board is design #3, Argon. Dark uses its navy-and-amber
                  appearance.
                </p>
              )}
              <fieldset className="mt-5">
                <legend className="mb-2 text-sm font-semibold text-wl-strong">
                  Appearance
                </legend>
                <div className="flex flex-wrap gap-2">
                  {COLOR_MODES.map((colorMode) => (
                    <label key={colorMode} className="btn">
                      <input
                        type="radio"
                        name="appearance"
                        value={colorMode}
                        checked={draft.colorMode === colorMode}
                        onChange={() => setDraft({ ...draft, colorMode })}
                        className="accent-gold"
                      />
                      {COLOR_LABELS[colorMode]}
                    </label>
                  ))}
                </div>
                <p className="mt-2 text-xs text-wl-subtle">
                  Appearance changes colors only. System follows your device’s
                  light or dark setting.
                </p>
              </fieldset>
            </fieldset>
            {error && (
              <p className="mt-3 text-sm text-wl-danger" role="alert">
                {error} Your previous layout is still active.
              </p>
            )}
            <div className="mt-5 flex justify-end gap-2">
              <button className="btn" disabled={saving} onClick={close}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                disabled={saving}
                onClick={apply}
              >
                {saving && <Spinner />}
                {error ? "Retry" : "Apply"}
              </button>
            </div>
          </Modal>
        )}
      </div>
    </AppearanceContext.Provider>
  );
}

export function YourDisplay() {
  const { appearance, openSelector } = useAppearance();
  return (
    <section className="card p-5">
      <h2 className="text-base font-semibold text-wl-strong">Your display</h2>
      <p className="mt-1 text-sm text-wl-muted">
        {LAYOUT_META[appearance.layout].name} ·{" "}
        {COLOR_LABELS[appearance.colorMode]}. Just for your account, across your
        devices.
      </p>
      <button className="btn mt-3" onClick={openSelector}>
        Choose layout & appearance
      </button>
    </section>
  );
}
