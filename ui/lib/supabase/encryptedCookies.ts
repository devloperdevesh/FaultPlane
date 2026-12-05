import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ENCRYPTED_COOKIE_PREFIX = "fp1_";
const AUTH_COOKIE_NAME = /^sb-.+-auth-token(?:-code-verifier)?(?:\.\d+)?$/;
const KEY_ENV_NAME = "AUTH_COOKIE_ENCRYPTION_KEY";

type CookieOptions = {
  domain?: string;
  expires?: Date;
  httpOnly?: boolean;
  maxAge?: number;
  path?: string;
  priority?: "low" | "medium" | "high";
  sameSite?: boolean | "lax" | "strict" | "none";
  secure?: boolean;
};
type CookieToSet = { name: string; value: string; options: CookieOptions };
type GetAllCookies = () => { name: string; value: string }[] | Promise<{ name: string; value: string }[]>;
type SetAllCookies = (cookies: CookieToSet[], headers?: Record<string, string>) => void | Promise<void>;
type EncryptedCookieMethods = {
  getAll: () => Promise<{ name: string; value: string }[]>;
  setAll: SetAllCookies;
};

export function getAuthCookieEncryptionKey() {
  const encodedKey = process.env[KEY_ENV_NAME]?.trim();
  if (!encodedKey) {
    throw new Error(`${KEY_ENV_NAME} must be configured as a base64 secret containing at least 32 bytes.`);
  }

  const key = Buffer.from(encodedKey, "base64");
  if (key.length < 32 || key.toString("base64") !== encodedKey) {
    throw new Error(`${KEY_ENV_NAME} must be configured as a base64 secret containing at least 32 bytes.`);
  }
  return key.subarray(0, 32);
}

export function isSupabaseAuthCookie(name: string) {
  return AUTH_COOKIE_NAME.test(name);
}

export function isEncryptedAuthCookie(value: string) {
  return value.startsWith(ENCRYPTED_COOKIE_PREFIX);
}

export function encryptAuthCookie(value: string, key: Buffer = getAuthCookieEncryptionKey()) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `${ENCRYPTED_COOKIE_PREFIX}${Buffer.concat([iv, authTag, ciphertext]).toString("base64url")}`;
}

export function decryptAuthCookie(value: string, key: Buffer = getAuthCookieEncryptionKey()) {
  if (!value.startsWith(ENCRYPTED_COOKIE_PREFIX)) {
    throw new Error("Supabase auth cookie is not encrypted.");
  }

  const payload = Buffer.from(value.slice(ENCRYPTED_COOKIE_PREFIX.length), "base64url");
  if (payload.length < 29) {
    throw new Error("Supabase auth cookie is invalid.");
  }

  const iv = new Uint8Array(payload.subarray(0, 12));
  const authTag = new Uint8Array(payload.subarray(12, 28));
  const ciphertext = new Uint8Array(payload.subarray(28));
  const decipher = createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);
  return decipher.update(ciphertext).toString("utf8") + decipher.final().toString("utf8");
}

function decryptUntrustedCookie(value: string, key: Buffer) {
  try {
    return decryptAuthCookie(value, key);
  } catch {
    return null;
  }
}

export function createEncryptedAuthCookieMethods(
  getAll: GetAllCookies,
  setAll: SetAllCookies,
): EncryptedCookieMethods {
  return {
    async getAll() {
      const key = getAuthCookieEncryptionKey();
      const cookies = await getAll();
      return cookies.flatMap(({ name, value }) => {
        if (!isSupabaseAuthCookie(name)) return [{ name, value }];
        const decrypted = decryptUntrustedCookie(value, key);
        return decrypted === null ? [] : [{ name, value: decrypted }];
      });
    },
    async setAll(cookiesToSet: CookieToSet[], headers?: Record<string, string>) {
      const key = getAuthCookieEncryptionKey();
      const secure = process.env.NODE_ENV === "production";
      const protectedCookies = cookiesToSet.map(({ name, value, options }) => {
        if (!isSupabaseAuthCookie(name)) return { name, value, options };
        return {
          name,
          value: value ? encryptAuthCookie(value, key) : value,
          options: {
            ...options,
            httpOnly: true,
            secure,
            sameSite: "lax" as const,
            path: "/",
          },
        };
      });
      await setAll(protectedCookies, headers);
    },
  };
}
