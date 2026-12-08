// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AuthScreen from "./AuthScreen";
import Topbar from "@/components/shell/Topbar";
import PasswordUpdateForm from "@/components/settings/PasswordUpdateForm";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  locationAssign: vi.fn(),
  routerPush: vi.fn(),
  routerReplace: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.routerPush, replace: mocks.routerReplace }),
  usePathname: () => "/workspace",
}));

vi.mock("next/link", () => ({
  default: ({ children, href, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

vi.mock("next/image", () => ({
  default: ({ src, className, alt }: { src: string; className?: string; alt: string }) => (
    <span className={className} data-src={src} aria-label={alt} />
  ),
}));

vi.mock("next/font/google", () => ({
  Plus_Jakarta_Sans: () => ({ variable: "font-plus-jakarta" }),
}));

let container: HTMLDivElement;
let root: Root;

function mockResponse(body: unknown, ok = true) {
  return { ok, json: async () => body } as Response;
}

function render(node: React.ReactNode) {
  act(() => root.render(node));
}

function setInput(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  setter?.call(input, value);
  act(() => input.dispatchEvent(new Event("input", { bubbles: true })));
}

async function submitForm() {
  await act(async () => {
    const form = container.querySelector<HTMLFormElement>(".fp-login-form, .fp-settings-password form")
      ?? container.querySelector<HTMLFormElement>("form");
    form?.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    );
    await Promise.resolve();
  });
}

function completeSignupForm(companyName = "") {
  setInput(container.querySelector<HTMLInputElement>('input[name="fullName"]')!, "New User");
  setInput(container.querySelector<HTMLInputElement>('input[name="email"]')!, "new@example.com");
  setInput(container.querySelector<HTMLInputElement>('input[name="password"]')!, "new-password-123");
  if (companyName) {
    setInput(container.querySelector<HTMLInputElement>('input[name="companyName"]')!, companyName);
  }
  act(() => container.querySelector<HTMLInputElement>('input[name="termsConsent"]')?.click());
}

beforeEach(() => {
  vi.clearAllMocks();
  const actualWindow = window;
  vi.stubGlobal("window", new Proxy(actualWindow, {
    get(target, property) {
      if (property === "location") {
        return { origin: target.location.origin, assign: mocks.locationAssign };
      }
      const value = Reflect.get(target, property, target);
      return typeof value === "function" ? value.bind(target) : value;
    },
  }));
  mocks.fetch.mockImplementation(async (input: RequestInfo | URL) => {
    if (String(input) === "/api/auth/session") {
      return mockResponse({ user: { id: "user-1", name: "Example Person", email: "person@example.com" } });
    }
    if (String(input) === "/api/auth/signup") return mockResponse({ authenticated: true });
    return mockResponse({ updated: true, sent: true, signedOut: true, user: { id: "user-1" } });
  });
  vi.stubGlobal("fetch", mocks.fetch);
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe("Supabase authentication flows", () => {
  it("starts GitHub and Google OAuth through the server-managed auth endpoint", () => {
    render(<AuthScreen mode="login" />);

    const oauthForm = container.querySelector<HTMLFormElement>(".fp-login-oauth");
    expect(oauthForm?.getAttribute("action")).toBe("/api/auth/oauth");
    expect(oauthForm?.getAttribute("method")).toBe("get");
    expect(container.querySelector('[name="provider"][value="google"]')).not.toBeNull();
    expect(container.querySelector('[name="provider"][value="github"]')).not.toBeNull();
  });

  it("passes the current browser origin as the OAuth callback URL", () => {
    render(<AuthScreen mode="signup" />);
    const oauthForm = container.querySelector<HTMLFormElement>(".fp-login-oauth");

    act(() => {
      oauthForm?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });

    expect(container.querySelector<HTMLInputElement>('input[name="redirectTo"]')?.value).toBe(
      `${window.location.origin}/auth/callback`,
    );
  });

  it("signs in with email and password and routes to the dashboard", async () => {
    render(<AuthScreen mode="login" />);
    const email = container.querySelector<HTMLInputElement>('input[name="email"]');
    const password = container.querySelector<HTMLInputElement>('input[name="password"]');
    expect(email).not.toBeNull();
    expect(password).not.toBeNull();
    setInput(email!, "person@example.com");
    setInput(password!, "correct-horse-battery");

    await submitForm();

    expect(mocks.fetch).toHaveBeenCalledWith("/api/auth/login", expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ email: "person@example.com", password: "correct-horse-battery" }),
    }));
    expect(mocks.locationAssign).toHaveBeenCalledWith("/dashboard");
    expect(mocks.routerReplace).not.toHaveBeenCalledWith("/dashboard");
    expect(mocks.routerPush).not.toHaveBeenCalled();
  });

  it("creates an account and routes to the dashboard when Supabase returns a session", async () => {
    render(<AuthScreen mode="signup" />);
    completeSignupForm("Example Co");

    await submitForm();

    expect(mocks.fetch).toHaveBeenCalledWith("/api/auth/signup", expect.objectContaining({
      method: "POST",
      body: JSON.stringify({
        email: "new@example.com",
        password: "new-password-123",
        fullName: "New User",
        companyName: "Example Co",
      }),
    }));
    expect(mocks.locationAssign).toHaveBeenCalledWith("/dashboard");
    expect(mocks.routerReplace).not.toHaveBeenCalledWith("/dashboard");
    expect(mocks.routerPush).not.toHaveBeenCalled();
  });

  it("requires legal consent before creating an account", async () => {
    render(<AuthScreen mode="signup" />);
    setInput(container.querySelector<HTMLInputElement>('input[name="fullName"]')!, "New User");
    setInput(container.querySelector<HTMLInputElement>('input[name="email"]')!, "new@example.com");
    setInput(container.querySelector<HTMLInputElement>('input[name="password"]')!, "new-password-123");

    await submitForm();

    expect(mocks.fetch).not.toHaveBeenCalledWith("/api/auth/signup", expect.anything());
    expect(container.querySelector('[role="alert"]')?.textContent).toContain("Agree to the Terms");
  });

  it("links between login and signup routes and exposes legal links on signup", () => {
    render(<AuthScreen mode="signup" />);

    expect(container.querySelector('a[href="/login"]')?.textContent).toBe("Log In");
    expect(container.querySelector('a[href="https://faultplane-website.vercel.app/terms"]')?.textContent).toBe("Terms of Service");
    expect(container.querySelector('a[href="https://faultplane-website.vercel.app/privacy"]')?.textContent).toBe("Privacy Policy");
    expect(container.querySelector(".fp-login-ecosystem")).not.toBeNull();
    expect(container.querySelectorAll(".fp-login-ecosystem-mark")).toHaveLength(6);
    expect(container.querySelector(".fp-login-footer")?.textContent).not.toContain("Built For Production AI Infrastructure");
    expect(container.querySelector(".fp-login-footer")?.textContent).not.toContain("Back to website");
    expect(container.querySelector('input[name="fullName"]')).not.toBeNull();
    expect(container.querySelector('input[name="companyName"]')).not.toBeNull();
    expect(container.querySelector(".fp-login-brand strong")).toBeNull();
    expect(container.querySelector(".fp-login-logo")?.getAttribute("data-src")).toBe("/icon.png");
  });

  it("confirms signup when email verification is required", async () => {
    mocks.fetch.mockResolvedValueOnce(mockResponse({ authenticated: false }));
    render(<AuthScreen mode="signup" />);
    completeSignupForm();

    await submitForm();

    expect(container.querySelector('[role="status"]')?.textContent).toBe(
      "Check your email inbox to confirm your account, then log in.",
    );
    expect(container.querySelector('[role="status"]')?.className).toContain("success");
    expect(mocks.locationAssign).not.toHaveBeenCalled();
    expect(mocks.routerPush).not.toHaveBeenCalled();
  });

  it("explains why sign-in is disabled without exposing configuration details", () => {
    render(<AuthScreen mode="login" isServerAuthReady={false} />);

    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      "Sign-in is unavailable. The app owner needs to configure Supabase and the server session-encryption secret.",
    );
    expect(container.textContent).not.toContain("Supabase authentication is not configured");
    expect(container.querySelector<HTMLButtonElement>(".fp-login-oauth button")?.disabled).toBe(true);
  });

  it("shows a clear message for callback failures", () => {
    render(<AuthScreen mode="login" authError="Unable to complete sign-in. Please try again." />);

    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      "Unable to complete sign-in. Please try again.",
    );
  });

  it("sends a password reset to the same-origin callback", async () => {
    render(<AuthScreen mode="reset" />);
    setInput(container.querySelector<HTMLInputElement>('input[type="email"]')!, "person@example.com");

    await submitForm();

    expect(mocks.fetch).toHaveBeenCalledWith("/api/auth/reset-password", expect.objectContaining({
      body: JSON.stringify({ email: "person@example.com" }),
    }));
    expect(container.querySelector('[role="status"]')?.textContent).toBe("Check your email for the password reset link.");
  });

  it("updates the password only when the confirmation matches", async () => {
    render(<AuthScreen mode="update" />);
    const passwords = container.querySelectorAll<HTMLInputElement>('input[type="password"]');
    setInput(passwords[0], "new-password-123");
    setInput(passwords[1], "different-password");

    await submitForm();

    expect(mocks.fetch).not.toHaveBeenCalledWith("/api/auth/update-password", expect.anything());
    expect(container.querySelector('[role="alert"]')?.textContent).toBe("The passwords do not match.");
  });

  it("lets a recovery session update its password from settings", async () => {
    render(<PasswordUpdateForm />);
    const passwords = container.querySelectorAll<HTMLInputElement>('input[type="password"]');
    setInput(passwords[0], "new-password-123");
    setInput(passwords[1], "different-password");

    await submitForm();
    expect(mocks.fetch).not.toHaveBeenCalledWith("/api/auth/update-password", expect.anything());

    setInput(passwords[1], "new-password-123");
    await submitForm();

    expect(mocks.fetch).toHaveBeenCalledWith("/api/auth/update-password", expect.objectContaining({
      body: JSON.stringify({ password: "new-password-123" }),
    }));
    expect(container.querySelector('[role="status"]')?.textContent).toBe("Your password has been updated.");
  });
});

describe("Supabase session controls", () => {
  it("loads the signed-in profile from the protected session endpoint", async () => {
    render(<Topbar />);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });

    act(() => container.querySelector<HTMLButtonElement>('[aria-label="Open profile menu"]')?.click());

    expect(container.textContent).toContain("Example Person");
    expect(container.textContent).toContain("person@example.com");
  });

  it("signs out through the server endpoint before redirecting to login", async () => {
    render(<Topbar />);
    act(() => container.querySelector<HTMLButtonElement>('[aria-label="Open profile menu"]')?.click());
    const signOutButton = Array.from(container.querySelectorAll("button")).find((item) =>
      item.textContent?.includes("Sign out"),
    );

    await act(async () => {
      signOutButton?.click();
      await Promise.resolve();
    });

    expect(mocks.fetch).toHaveBeenCalledWith("/api/auth/sign-out", expect.objectContaining({ method: "POST" }));
    expect(mocks.routerReplace).toHaveBeenCalledWith("/login");
  });

  it("keeps the user signed in and reports a Supabase logout error", async () => {
    mocks.fetch.mockImplementation(async (input: RequestInfo | URL) => {
      if (String(input) === "/api/auth/sign-out") {
        return mockResponse({ error: "Could not revoke session" }, false);
      }
      if (String(input) === "/api/auth/session") {
        return mockResponse({ user: { id: "user-1", name: "Example Person", email: "person@example.com" } });
      }
      return mockResponse({ signedOut: true });
    });
    render(<Topbar />);
    act(() => container.querySelector<HTMLButtonElement>('[aria-label="Open profile menu"]')?.click());
    const signOutButton = Array.from(container.querySelectorAll("button")).find((item) =>
      item.textContent?.includes("Sign out"),
    );

    await act(async () => {
      signOutButton?.click();
      await Promise.resolve();
    });

    expect(container.querySelector('[role="alert"]')?.textContent).toBe("Could not revoke session");
    expect(mocks.routerReplace).not.toHaveBeenCalled();
  });
});
