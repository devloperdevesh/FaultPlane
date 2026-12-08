import { afterEach, describe, expect, it, vi } from "vitest";
import DashboardPage from "./page";
import PersonalizedControlPlane from "@/components/dashboard/PersonalizedControlPlane";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  redirect: vi.fn(),
  headers: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: mocks.getUser } }),
}));

vi.mock("next/navigation", () => ({
  redirect: (path: string) => {
    mocks.redirect(path);
    throw new Error(`NEXT_REDIRECT:${path}`);
  },
}));

vi.mock("next/headers", () => ({
  headers: mocks.headers,
}));

describe("dashboard landing page", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("uses the local developer profile for unauthenticated localhost development", async () => {
    vi.stubEnv("NODE_ENV", "development");
    mocks.headers.mockResolvedValue(new Headers({ host: "localhost:3000" }));
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });

    const page = await DashboardPage();

    expect(page.props.initialUser).toEqual({
      id: "local-dev-user",
      email: "local@faultplane.dev",
      name: "Devesh Chauhan",
      workspaceName: "FaultPlane workspace",
    });
  });

  it("does not use the local profile outside development", async () => {
    vi.stubEnv("NODE_ENV", "production");
    mocks.headers.mockResolvedValue(new Headers({ host: "localhost:3000" }));
    mocks.getUser.mockResolvedValue({ data: { user: null }, error: null });

    await expect(DashboardPage()).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(mocks.redirect).toHaveBeenCalledWith("/login");
  });

  it("shows the authenticated user's control plane without the demo overview", async () => {
    mocks.headers.mockResolvedValue(new Headers({ host: "faultplane.test" }));
    mocks.getUser.mockResolvedValue({
      data: {
        user: {
          id: "user-123",
          email: "engineer@example.com",
          user_metadata: { full_name: "Example Engineer", company_name: "FaultPlane Studio" },
        },
      },
      error: null,
    });

    const page = await DashboardPage();

    expect(page.type).toBe(PersonalizedControlPlane);
    expect(page.props.initialUser).toEqual({
      id: "user-123",
      email: "engineer@example.com",
      name: "Example Engineer",
      workspaceName: "FaultPlane Studio",
    });
  });

  it("falls back to the profile name metadata before the email prefix", async () => {
    mocks.headers.mockResolvedValue(new Headers({ host: "faultplane.test" }));
    mocks.getUser.mockResolvedValue({
      data: {
        user: {
          id: "user-456",
          email: "builder@example.com",
          user_metadata: { name: "Workspace Builder" },
        },
      },
      error: null,
    });

    const page = await DashboardPage();

    expect(page.props.initialUser.name).toBe("Workspace Builder");
  });
});
