// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RootPage from "./page";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  replace: vi.fn(),
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ auth: { getUser: mocks.getUser } }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));

let container: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.clearAllMocks();
  mocks.getUser.mockResolvedValue({
    data: { user: null },
    error: null,
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("root auth-code fallback", () => {
  it("forwards root callback codes to the auth callback", async () => {
    window.history.replaceState({}, "", "/?code=mock-code");

    await act(async () => {
      root.render(<RootPage />);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(mocks.getUser).not.toHaveBeenCalled();
    expect(mocks.replace).toHaveBeenCalledWith("/auth/callback?code=mock-code");
  });

  it("redirects authenticated root pages to the dashboard", async () => {
    mocks.getUser.mockResolvedValue({
      data: { user: { id: "user-123" } },
      error: null,
    });
    window.history.replaceState({}, "", "/");

    await act(async () => {
      root.render(<RootPage />);
      await Promise.resolve();
    });

    expect(mocks.getUser).toHaveBeenCalledOnce();
    expect(mocks.replace).toHaveBeenCalledWith("/dashboard");
  });

  it("redirects unauthenticated root pages to login", async () => {
    window.history.replaceState({}, "", "/");

    await act(async () => {
      root.render(<RootPage />);
      await Promise.resolve();
    });

    expect(mocks.replace).toHaveBeenCalledWith("/login");
  });
});
