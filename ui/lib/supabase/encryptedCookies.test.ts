import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  createEncryptedAuthCookieMethods,
  decryptAuthCookie,
  encryptAuthCookie,
  getAuthCookieEncryptionKey,
} from "./encryptedCookies";

describe("encrypted Supabase auth cookies", () => {
  const key = Buffer.alloc(32, 7);

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("round-trips an authenticated cookie using AES-GCM", () => {
    const encrypted = encryptAuthCookie("refresh-token-value", key);

    expect(encrypted).not.toContain("refresh-token-value");
    expect(decryptAuthCookie(encrypted, key)).toBe("refresh-token-value");
  });

  it("rejects tampered encrypted cookies", () => {
    const encrypted = encryptAuthCookie("session-value", key);
    const payloadStart = "fp1_".length;
    const changedCharacter = encrypted[payloadStart] === "A" ? "B" : "A";
    const tampered = `${encrypted.slice(0, payloadStart)}${changedCharacter}${encrypted.slice(payloadStart + 1)}`;

    expect(() => decryptAuthCookie(tampered, key)).toThrow();
  });

  it("requires a canonical deployment secret containing at least 32 bytes", () => {
    vi.stubEnv("AUTH_COOKIE_ENCRYPTION_KEY", key.toString("base64"));
    expect(getAuthCookieEncryptionKey()).toEqual(key);

    vi.stubEnv("AUTH_COOKIE_ENCRYPTION_KEY", "not-a-key");
    expect(() => getAuthCookieEncryptionKey()).toThrow(
      "AUTH_COOKIE_ENCRYPTION_KEY must be configured as a base64 secret containing at least 32 bytes.",
    );
  });

  it("accepts deployment whitespace and uses 32 bytes from longer base64 secrets", () => {
    const longerKey = Buffer.alloc(40, 9);
    vi.stubEnv("AUTH_COOKIE_ENCRYPTION_KEY", `${longerKey.toString("base64")}\n`);

    expect(getAuthCookieEncryptionKey()).toEqual(longerKey.subarray(0, 32));
  });

  it("encrypts Supabase session and PKCE cookies and marks them HttpOnly", async () => {
    vi.stubEnv("AUTH_COOKIE_ENCRYPTION_KEY", key.toString("base64"));
    const setAll = vi.fn();
    const methods = createEncryptedAuthCookieMethods(
      () => [
        { name: "sb-project-auth-token", value: encryptAuthCookie("session-data", key) },
        { name: "sb-project-auth-token-code-verifier", value: "pkce-cookie" },
      ],
      setAll,
    );

    await expect(methods.getAll()).resolves.toEqual([
      { name: "sb-project-auth-token", value: "session-data" },
    ]);
    await methods.setAll([
      {
        name: "sb-project-auth-token",
        value: "new-session-data",
        options: { maxAge: 60 },
      },
      {
        name: "sb-project-auth-token-code-verifier",
        value: "new-verifier",
        options: { maxAge: 60 },
      },
    ], {});

    const [cookies] = setAll.mock.calls[0];
    expect(cookies).toHaveLength(2);
    expect(cookies[0].value).not.toContain("new-session-data");
    expect(cookies[0].options).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      path: "/",
    });
    expect(decryptAuthCookie(cookies[1].value, key)).toBe("new-verifier");
  });

  it("splits oversized encrypted sessions into browser-safe cookies and restores them", async () => {
    vi.stubEnv("AUTH_COOKIE_ENCRYPTION_KEY", key.toString("base64"));
    const session = "x".repeat(3180);
    let storedCookies: Array<{ name: string; value: string }> = [];
    const methods = createEncryptedAuthCookieMethods(
      () => storedCookies,
      (cookies) => {
        storedCookies = cookies.map(({ name, value }) => ({ name, value }));
      },
    );

    await methods.setAll([{
      name: "sb-project-auth-token",
      value: session,
      options: { maxAge: 60 },
    }]);

    expect(storedCookies.length).toBeGreaterThan(1);
    expect(storedCookies.every(({ value }) => value.length <= 3005)).toBe(true);
    await expect(methods.getAll()).resolves.toEqual([
      { name: "sb-project-auth-token", value: session },
    ]);

    await methods.setAll([{
      name: "sb-project-auth-token",
      value: "refreshed-session",
      options: { maxAge: 60 },
    }]);

    expect(storedCookies.some(({ name, value }) =>
      name.endsWith(".fp-chunk-0") && value === "",
    )).toBe(true);
    await expect(methods.getAll()).resolves.toEqual([
      { name: "sb-project-auth-token", value: "refreshed-session" },
    ]);
  });
});
