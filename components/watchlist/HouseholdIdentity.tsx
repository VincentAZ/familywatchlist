"use client";
import { createContext, useContext } from "react";

export type HouseholdIdentity = {
  householdName: string;
  name: string;
  image: string | null;
  role: "owner" | "member";
  plan: "free" | "plus" | "premium";
  billingOn: boolean;
  members: { id: string; name: string }[];
};
const Context = createContext<HouseholdIdentity>({
  householdName: "Your household",
  name: "You",
  image: null,
  role: "member",
  plan: "free",
  billingOn: false,
  members: [],
});
export const useHouseholdIdentity = () => useContext(Context);
export default function HouseholdIdentityProvider({
  value,
  children,
}: {
  value: HouseholdIdentity;
  children: React.ReactNode;
}) {
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
