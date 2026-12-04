// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import PersonalizedControlPlane from "./PersonalizedControlPlane";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: () => ({ auth: { getUser: mocks.getUser } }),
}));

let container: HTMLDivElement;
let root: Root;

async function renderControlPlane() {
  await act(async () => {
    root.render(<PersonalizedControlPlane />);
    await Promise.resolve();
    await Promise.resolve();
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  mocks.getUser.mockResolvedValue({
    data: {
      user: {
        id: "user-123",
        email: "engineer@example.com",
        user_metadata: { full_name: "Example Engineer" },
      },
    },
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

describe("personalized dashboard setup", () => {
  it("shows the authenticated name and saves checklist state under that user's ID", async () => {
    window.localStorage.setItem("faultplane:setup:v1:user-123", JSON.stringify(["daemon"]));

    await renderControlPlane();

    expect(container.querySelector("h1")?.textContent).toBe(
      "Hey Example Engineer, let's configure your FaultPlane runtime",
    );
    const daemon = container.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
    expect(daemon?.textContent).toContain("Connect Go Daemon");

    const standby = Array.from(container.querySelectorAll<HTMLButtonElement>(".fp-setup-item"))
      .find((button) => button.textContent?.includes("Configure Standby Worker"));
    act(() => standby?.click());

    expect(window.localStorage.getItem("faultplane:setup:v1:user-123")).toBe(
      JSON.stringify(["daemon", "standby"]),
    );
  });

  it("does not display invented values for unavailable user-scoped telemetry", async () => {
    await renderControlPlane();

    expect(container.textContent).toContain("Active Sessions");
    expect(container.textContent).toContain("Checkpoints Saved");
    expect(container.querySelectorAll('[aria-label$=": unavailable"]')).toHaveLength(4);
    expect(container.textContent).toContain(
      "These measurements will appear when user-scoped runtime telemetry is available.",
    );
  });
});
