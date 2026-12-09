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
  window.localStorage.clear();
  container = document.createElement("div");
  document.body.appendChild(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  window.localStorage.clear();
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
        });
      }
      return Response.json({ keys: [] });
    });
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => {
      root.render(<RuntimeApiKeyManager />);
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

  it("persists local developer keys in browser storage and reloads them", async () => {
    const generatedKey = "fp_live_0123456789abcdef01234567";
    const localKey = {
      ...savedKey,
      user_id: "local-dev-user",
      name: "Local runtime key",
      key_prefix: `${generatedKey.slice(0, 14)}...`,
    };
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "POST") {
        return Response.json({
          key: generatedKey,
          keyRecord: localKey,
          localDevelopment: true,
        }, { status: 201 });
      }
      return Response.json({ keys: [], localDevelopment: true });
    });
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => {
      root.render(<RuntimeApiKeyManager showList />);
      await Promise.resolve();
      await Promise.resolve();
    });
    await act(async () => {
      container.querySelector<HTMLButtonElement>(".fp-runtime-key-actions button")?.click();
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.querySelector(".fp-new-key-reveal code")?.textContent).toBe(generatedKey);
    expect(JSON.parse(window.localStorage.getItem("faultplane:local-runtime-keys:v1") ?? "[]"))
      .toEqual([localKey]);

    await act(async () => {
      root.render(null);
      await Promise.resolve();
      root.render(<RuntimeApiKeyManager showList />);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.textContent).toContain("Local runtime key");
    expect(fetchMock).toHaveBeenCalledWith("/api/runtime-api-keys", expect.objectContaining({
      cache: "no-store",
    }));
  });

  it("loads saved keys and revokes them through the user-scoped API", async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => {
      if (init?.method === "DELETE") {
        return Response.json({ ok: true, revoked_at: "2026-12-04T12:05:00.000Z" });
      }
      return Response.json({ keys: [savedKey] });
    });
    vi.stubGlobal("fetch", fetchMock);

    await act(async () => {
      root.render(<RuntimeApiKeyManager showList />);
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

  it("surfaces API errors instead of showing unsaved local keys", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(
      Response.json(
        { error: "Runtime API key storage is not configured." },
        { status: 503 },
      ),
    ));

    await act(async () => {
      root.render(<RuntimeApiKeyManager />);
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(container.querySelector('[role="alert"]')?.textContent).toContain("storage is not configured");
    expect(container.querySelector(".fp-runtime-key-list")).toBeNull();
  });
});
