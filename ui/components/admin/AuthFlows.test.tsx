// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AuthScreen from "./AuthScreen";
import Topbar from "@/components/shell/Topbar";
import PasswordUpdateForm from "@/components/settings/PasswordUpdateForm";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const mocks = vi.hoisted(() => ({
  createClient: vi.fn(),
  signInWithOAuth: vi.fn(),
  signInWithPassword: vi.fn(),
  signUp: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
  signOut: vi.fn(),
  onAuthStateChange: vi.fn(),
  routerPush: vi.fn(),
  routerReplace: vi.fn(),
  unsubscribe: vi.fn(),
}));

vi.mock("@/lib/supabase/client", () => ({
  createClient: mocks.createClient,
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
let authStateListener: ((event: string, session: unknown) => void) | undefined;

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
    container.querySelector("form")?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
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
  mocks.createClient.mockReturnValue({ auth: mocks });
  mocks.signInWithOAuth.mockResolvedValue({ error: null });
  mocks.signInWithPassword.mockResolvedValue({ error: null });
  mocks.signUp.mockResolvedValue({ data: { session: { access_token: "mock-token" } }, error: null });
  mocks.resetPasswordForEmail.mockResolvedValue({ error: null });
  mocks.updateUser.mockResolvedValue({ error: null });
  mocks.signOut.mockResolvedValue({ error: null });
  mocks.onAuthStateChange.mockImplementation((callback) => {
    authStateListener = callback;
    return { data: { subscription: { unsubscribe: mocks.unsubscribe } } };
  });
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

describe("Supabase authentication flows", () => {
  it("initiates GitHub and Google OAuth with the direct auth callback", async () => {
    render(<AuthScreen mode="login" />);

    for (const [provider, label] of [["google", "Google"], ["github", "GitHub"]] as const) {
      const button = Array.from(container.querySelectorAll("button")).find((item) => item.textContent?.includes(label));
      expect(button).toBeDefined();
      await act(async () => {
        button?.click();
        await Promise.resolve();
      });
      expect(mocks.signInWithOAuth).toHaveBeenLastCalledWith({
        provider,
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
    }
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

    expect(mocks.signInWithPassword).toHaveBeenCalledWith({
      email: "person@example.com",
      password: "correct-horse-battery",
    });
    expect(mocks.routerReplace).toHaveBeenCalledWith("/dashboard");
    expect(mocks.routerPush).not.toHaveBeenCalled();
  });

  it("creates an account and routes to the dashboard when Supabase returns a session", async () => {
    render(<AuthScreen mode="signup" />);
    completeSignupForm("Example Co");

    await submitForm();

    expect(mocks.signUp).toHaveBeenCalledWith({
      email: "new@example.com",
      password: "new-password-123",
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback`,
        data: { full_name: "New User", company_name: "Example Co" },
      },
    });
    expect(mocks.routerReplace).toHaveBeenCalledWith("/dashboard");
    expect(mocks.routerPush).not.toHaveBeenCalled();
  });

  it("requires legal consent before creating an account", async () => {
    render(<AuthScreen mode="signup" />);
    setInput(container.querySelector<HTMLInputElement>('input[name="fullName"]')!, "New User");
    setInput(container.querySelector<HTMLInputElement>('input[name="email"]')!, "new@example.com");
    setInput(container.querySelector<HTMLInputElement>('input[name="password"]')!, "new-password-123");

    await submitForm();

    expect(mocks.signUp).not.toHaveBeenCalled();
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

  it("always lands on the dashboard after a successful email sign-in", async () => {
    render(<AuthScreen mode="login" />);
    const githubButton = Array.from(container.querySelectorAll("button")).find((item) =>
      item.textContent?.includes("GitHub"),
    );

    await act(async () => {
      githubButton?.click();
      await Promise.resolve();
    });

    expect(mocks.signInWithOAuth).toHaveBeenCalledWith({
      provider: "github",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });

    setInput(container.querySelector<HTMLInputElement>('input[name="email"]')!, "person@example.com");
    setInput(container.querySelector<HTMLInputElement>('input[name="password"]')!, "correct-horse-battery");
    await submitForm();
    expect(mocks.routerReplace).toHaveBeenCalledWith("/dashboard");
  });

  it("confirms signup when email verification is required", async () => {
    mocks.signUp.mockResolvedValue({ data: { session: null }, error: null });
    render(<AuthScreen mode="signup" />);
    completeSignupForm();

    await submitForm();

    expect(container.querySelector('[role="status"]')?.textContent).toContain("Check your email");
    expect(mocks.routerPush).not.toHaveBeenCalled();
  });

  it("shows actual Supabase OAuth errors", async () => {
    mocks.signInWithOAuth.mockResolvedValue({ error: { message: "Provider unavailable" } });
    render(<AuthScreen mode="login" />);
    const button = Array.from(container.querySelectorAll("button")).find((item) =>
      item.textContent?.includes("GitHub"),
    );

    await act(async () => {
      button?.click();
      await Promise.resolve();
    });

    expect(container.querySelector('[role="alert"]')?.textContent).toBe("Provider unavailable");
  });

  it("explains why sign-in is disabled without exposing configuration details", () => {
    mocks.createClient.mockImplementation(() => {
      throw new Error("Supabase authentication is not configured.");
    });
    render(<AuthScreen mode="login" />);

    expect(container.querySelector('[role="alert"]')?.textContent).toBe(
      "Sign-in is unavailable in this environment. The app owner needs to configure Supabase authentication.",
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

    expect(mocks.resetPasswordForEmail).toHaveBeenCalledWith("person@example.com", {
      redirectTo: `${window.location.origin}/auth/callback?next=/settings`,
    });
    expect(container.querySelector('[role="status"]')?.textContent).toBe("Check your email for the password reset link.");
  });

  it("updates the password only when the confirmation matches", async () => {
    render(<AuthScreen mode="update" />);
    const passwords = container.querySelectorAll<HTMLInputElement>('input[type="password"]');
    setInput(passwords[0], "new-password-123");
    setInput(passwords[1], "different-password");

    await submitForm();

    expect(mocks.updateUser).not.toHaveBeenCalled();
    expect(container.querySelector('[role="alert"]')?.textContent).toBe("The passwords do not match.");
  });

  it("lets a recovery session update its password from settings", async () => {
    render(<PasswordUpdateForm />);
    const passwords = container.querySelectorAll<HTMLInputElement>('input[type="password"]');
    setInput(passwords[0], "new-password-123");
    setInput(passwords[1], "different-password");

    await submitForm();
    expect(mocks.updateUser).not.toHaveBeenCalled();

    setInput(passwords[1], "new-password-123");
    await submitForm();

    expect(mocks.updateUser).toHaveBeenCalledWith({ password: "new-password-123" });
    expect(container.querySelector('[role="status"]')?.textContent).toBe("Your password has been updated.");
  });
});

describe("Supabase session controls", () => {
  it("restores the signed-in profile from the auth state listener", async () => {
    render(<Topbar />);
    await act(async () => {
      authStateListener?.("INITIAL_SESSION", {
        user: { email: "person@example.com", user_metadata: { full_name: "Example Person" } },
      });
    });

    act(() => container.querySelector<HTMLButtonElement>('[aria-label="Open profile menu"]')?.click());

    expect(container.textContent).toContain("Example Person");
    expect(container.textContent).toContain("person@example.com");
  });

  it("signs out through Supabase before redirecting to login", async () => {
    render(<Topbar />);
    act(() => container.querySelector<HTMLButtonElement>('[aria-label="Open profile menu"]')?.click());
    const signOutButton = Array.from(container.querySelectorAll("button")).find((item) =>
      item.textContent?.includes("Sign out"),
    );

    await act(async () => {
      signOutButton?.click();
      await Promise.resolve();
    });

    expect(mocks.signOut).toHaveBeenCalledOnce();
    expect(mocks.routerReplace).toHaveBeenCalledWith("/login");
  });

  it("keeps the user signed in and reports a Supabase logout error", async () => {
    mocks.signOut.mockResolvedValue({ error: { message: "Could not revoke session" } });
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
