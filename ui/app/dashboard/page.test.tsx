import { describe, expect, it, vi } from "vitest";
import DashboardPage from "./page";
import PersonalizedControlPlane from "@/components/dashboard/PersonalizedControlPlane";

const mocks = vi.hoisted(() => ({
  getUser: vi.fn(),
  redirect: vi.fn(),
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => ({ auth: { getUser: mocks.getUser } }),
}));

vi.mock("next/navigation", () => ({
  redirect: mocks.redirect,
}));

describe("dashboard landing page", () => {
  it("shows the authenticated user's control plane without the demo overview", async () => {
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

    const page = await DashboardPage();

    expect(page.type).toBe(PersonalizedControlPlane);
    expect(page.props.initialUser).toEqual({
      id: "user-123",
      email: "engineer@example.com",
      name: "Example Engineer",
    });
  });
});
