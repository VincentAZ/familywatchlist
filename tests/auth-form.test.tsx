import { beforeEach, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
const mocks = vi.hoisted(() => ({ signIn: vi.fn() }));
vi.mock("next-auth/react", () => ({ signIn: mocks.signIn }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));
import AuthForm from "@/components/AuthForm";

beforeEach(() => {
  mocks.signIn.mockReset();
  window.history.replaceState({}, "", "/login");
});

it("makes a failed OAuth callback recoverable with a fresh Google sign-in", async () => {
  window.history.replaceState({}, "", "/login?error=Configuration");
  render(<AuthForm mode="login" googleEnabled />);
  expect(await screen.findByRole("alert")).toHaveTextContent("We couldn't complete sign-in");
  fireEvent.click(screen.getByRole("button", { name: "Continue with Google" }));
  expect(mocks.signIn).toHaveBeenCalledWith("google", { callbackUrl: "/board" });
  expect(screen.queryByRole("alert")).toBeNull();
});

it("prevents repeated Google clicks from replacing an in-flight PKCE cookie", async () => {
  mocks.signIn.mockResolvedValue(undefined);
  render(<AuthForm mode="login" googleEnabled />);
  const button = screen.getByRole("button", { name: "Continue with Google" });
  fireEvent.click(button);
  fireEvent.click(button);
  await waitFor(() => expect(button).toBeDisabled());
  fireEvent.click(button);
  expect(mocks.signIn).toHaveBeenCalledTimes(1);
});

it("allows retry when starting Google sign-in fails", async () => {
  mocks.signIn.mockRejectedValueOnce(new Error("network unavailable"));
  render(<AuthForm mode="login" googleEnabled />);
  const button = screen.getByRole("button", { name: "Continue with Google" });
  fireEvent.click(button);
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't connect to Google");
  expect(button).toBeEnabled();
  fireEvent.click(button);
  expect(mocks.signIn).toHaveBeenCalledTimes(2);
});

it("preserves the verification requirement for an existing password account", async () => {
  window.history.replaceState({}, "", "/login?error=EmailVerificationRequired");
  render(<AuthForm mode="login" googleEnabled />);
  expect(await screen.findByRole("alert")).toHaveTextContent("verify your email in Settings");
});
