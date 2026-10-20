"use client";

import { createContext, useContext, useEffect, useState } from "react";
import {
  DEFAULT_CUSTOMIZATION,
  type CustomizationConfig,
} from "@/lib/customization";

const CustomizationContext = createContext<CustomizationConfig>(
  DEFAULT_CUSTOMIZATION,
);

/** The household's live appearance config (defaults when outside the provider). */
export function useCustomization(): CustomizationConfig {
  return useContext(CustomizationContext);
}

/** Holds household configuration; AppearanceProvider scopes its CSS to the signed-in shell. */
export default function CustomizationProvider({
  initial,
  children,
}: {
  initial: CustomizationConfig;
  children: React.ReactNode;
}) {
  const [config, setConfig] = useState(initial);

  useEffect(() => {
    const onRefresh = () => {
      fetch("/api/customization")
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (j?.config) setConfig(j.config);
        })
        .catch(() => {});
    };
    window.addEventListener("customization:refresh", onRefresh);
    return () => window.removeEventListener("customization:refresh", onRefresh);
  }, []);

  return (
    <CustomizationContext.Provider
      value={{ ...config, theme: DEFAULT_CUSTOMIZATION.theme }}
    >
      {children}
    </CustomizationContext.Provider>
  );
}
