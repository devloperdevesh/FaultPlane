// @vitest-environment jsdom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import RuntimeApiKeyManager from "./RuntimeApiKeyManager";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let container: HTMLDivElement;
let root: Root;

const savedKey = {
  id: "123e4567-e89b-12d3-a456-426614174000",
  user_id: "user-123",
  name: "Production runtime key",
  key_prefix: "fp_live_abcdef...",
  created_at: "2026-12-04T12:00:00.000Z",
  revoked_at: null,
};

beforeEach(() => {
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

describe("runtime API key manager", () => {
  it("reveals a newly generated full key in a copyable one-time banner", async () => {
    const generatedKey = "fp_live_0123456789abcdef01234567";
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST") {
        return Response.json({
          key: generatedKey,
          keyRecord: { ...savedKey, key_prefix: `${generatedKey.slice(0, 14)}...` },
          fallback: false,
        });
      }
      return Response.json({ keys: [], fallback: false });
    });
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => {
      root.render(<RuntimeApiKeyManager userId="user-123" />);
      await Promise.resolve();
      await Promise.resolve();
    });

    await act(async () => {
      container.querySelector<HTMLButtonElement>(".fp-runtime-key-actions button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.querySelector(".fp-new-key-reveal code")?.textContent).toBe(generatedKey);
    expect(container.querySelector(".fp-new-key-reveal button")?.textContent).toContain("Copy key");
    expect(container.textContent).toContain("Full key is shown once.");
  });

  it("loads saved keys and revokes them through the user-scoped API", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "DELETE") {
        return Response.json({ ok: true, fallback: false, revoked_at: "2026-12-04T12:05:00.000Z" });
      }
      return Response.json({ keys: [savedKey], fallback: false });
    });
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => {
      root.render(<RuntimeApiKeyManager userId="user-123" showList />);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toContain("Production runtime key");
    const revokeButton = container.querySelector<HTMLButtonElement>('[aria-label="Revoke Production runtime key"]');
    expect(revokeButton).not.toBeNull();

    await act(async () => {
      revokeButton?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(fetchMock).toHaveBeenCalledWith("/api/runtime-api-keys", expect.objectContaining({
      method: "DELETE",
      body: JSON.stringify({ id: savedKey.id }),
    }));
    expect(container.textContent).toContain("Revoked");
    expect(container.querySelector('[aria-label="Revoke Production runtime key"]')).toBeNull();
  });

  it("keeps local fallback details out of the dashboard quickstart", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      Response.json({ keys: [], fallback: true }),
    ));

    await act(async () => {
      root.render(<RuntimeApiKeyManager userId="user-123" />);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).not.toContain("Local fallback");
    expect(container.textContent).not.toContain("Supabase table");
  });
});
