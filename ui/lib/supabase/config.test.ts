import { describe, expect, it } from "vitest";
import { getSupabaseConfig } from "./config";

describe("getSupabaseConfig", () => {
  it("rejects missing public Supabase configuration", () => {
    expect(() => getSupabaseConfig({})).toThrow("Supabase authentication is not configured.");
  });

  it("rejects malformed or insecure remote URLs", () => {
    for (const url of ["not a url", "http://project.supabase.co", "https://project.supabase.co/path"]) {
      expect(() => getSupabaseConfig({
        NEXT_PUBLIC_SUPABASE_URL: url,
        NEXT_PUBLIC_SUPABASE_ANON_KEY: "public-key",
      })).toThrow("Supabase authentication URL is invalid.");
    }
  });

  it("accepts HTTPS projects and local HTTP development URLs", () => {
    expect(getSupabaseConfig({
      NEXT_PUBLIC_SUPABASE_URL: "https://project.supabase.co/",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "public-key",
    })).toEqual({ url: "https://project.supabase.co", anonKey: "public-key" });

    expect(getSupabaseConfig({
      NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "public-key",
    })).toEqual({ url: "http://127.0.0.1:54321", anonKey: "public-key" });
  });

  it("trims trailing whitespace from public Supabase environment values", () => {
    expect(getSupabaseConfig({
      NEXT_PUBLIC_SUPABASE_URL: "https://project.supabase.co/\n",
      NEXT_PUBLIC_SUPABASE_ANON_KEY: "public-key\n",
    })).toEqual({ url: "https://project.supabase.co", anonKey: "public-key" });
  });
});
