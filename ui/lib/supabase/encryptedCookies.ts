import "server-only";

import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

const ENCRYPTED_COOKIE_PREFIX = "fp1_";
const ENCRYPTED_COOKIE_CHUNK_PREFIX = "fp1c_";
const AUTH_COOKIE_NAME = /^sb-.+-auth-token(?:-code-verifier)?(?:\.\d+)?$/;
const AUTH_COOKIE_FRAGMENT = /^(.*)\.fp-chunk-(\d+)$/;
const MAX_AUTH_COOKIE_VALUE_LENGTH = 3000;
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
  const fragment = name.match(AUTH_COOKIE_FRAGMENT);
  return AUTH_COOKIE_NAME.test(name) || Boolean(fragment && AUTH_COOKIE_NAME.test(fragment[1]));
}

export function isEncryptedAuthCookie(value: string) {
  return value.startsWith(ENCRYPTED_COOKIE_PREFIX) || value.startsWith(ENCRYPTED_COOKIE_CHUNK_PREFIX);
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
      const fragments = new Map<string, Map<number, string>>();
      for (const { name, value } of cookies) {
        const fragment = name.match(AUTH_COOKIE_FRAGMENT);
        if (!fragment || !AUTH_COOKIE_NAME.test(fragment[1])) continue;
        const index = Number(fragment[2]);
        const valuePart = value.startsWith(ENCRYPTED_COOKIE_CHUNK_PREFIX)
          ? value.slice(ENCRYPTED_COOKIE_CHUNK_PREFIX.length)
          : null;
        if (valuePart === null || !Number.isSafeInteger(index)) continue;
        const group = fragments.get(fragment[1]) ?? new Map<number, string>();
        group.set(index, valuePart);
        fragments.set(fragment[1], group);
      }

      const decryptedFragments = new Map<string, string>();
      for (const [name, group] of fragments) {
        const indices = [...group.keys()].sort((left, right) => left - right);
        if (indices.some((index, position) => index !== position)) continue;
        const encrypted = `${ENCRYPTED_COOKIE_PREFIX}${indices.map((index) => group.get(index)).join("")}`;
        const decrypted = decryptUntrustedCookie(encrypted, key);
        if (decrypted !== null) decryptedFragments.set(name, decrypted);
      }

      const result = cookies.flatMap(({ name, value }) => {
        const fragment = name.match(AUTH_COOKIE_FRAGMENT);
        if (fragment && AUTH_COOKIE_NAME.test(fragment[1])) return [];
        if (!isSupabaseAuthCookie(name)) return [{ name, value }];
        if (decryptedFragments.has(name)) return [];
        const decrypted = decryptUntrustedCookie(value, key);
        return decrypted === null ? [] : [{ name, value: decrypted }];
      });
      decryptedFragments.forEach((value, name) => result.push({ name, value }));
      return result;
    },
    async setAll(cookiesToSet: CookieToSet[], headers?: Record<string, string>) {
      const key = getAuthCookieEncryptionKey();
      const secure = process.env.NODE_ENV === "production";
      const existingCookies = await getAll();
      const protectedCookies: CookieToSet[] = [];

      for (const { name, value, options } of cookiesToSet) {
        if (!isSupabaseAuthCookie(name)) {
          protectedCookies.push({ name, value, options });
          continue;
        }

        const protectedOptions: CookieOptions = {
          ...options,
          httpOnly: true,
          secure,
          sameSite: "lax",
          path: "/",
        };
        const encrypted = value ? encryptAuthCookie(value, key) : "";
        const chunks = encrypted.length > MAX_AUTH_COOKIE_VALUE_LENGTH
          ? Array.from(
              { length: Math.ceil((encrypted.length - ENCRYPTED_COOKIE_PREFIX.length) / MAX_AUTH_COOKIE_VALUE_LENGTH) },
              (_, index) => encrypted
                .slice(ENCRYPTED_COOKIE_PREFIX.length + index * MAX_AUTH_COOKIE_VALUE_LENGTH,
                  ENCRYPTED_COOKIE_PREFIX.length + (index + 1) * MAX_AUTH_COOKIE_VALUE_LENGTH),
            )
          : [];
        const fragmentNames = new Set(
          chunks.map((_, index) => `${name}.fp-chunk-${index}`),
        );

        if (chunks.length > 0) {
          protectedCookies.push({
            name,
            value: "",
            options: { ...protectedOptions, maxAge: 0, expires: new Date(0) },
          });
          chunks.forEach((chunk, index) => {
            protectedCookies.push({
              name: `${name}.fp-chunk-${index}`,
              value: `${ENCRYPTED_COOKIE_CHUNK_PREFIX}${chunk}`,
              options: protectedOptions,
            });
          });
        } else {
          protectedCookies.push({
            name,
            value: encrypted,
            options: protectedOptions,
          });
        }

        existingCookies.forEach((cookie) => {
          const fragment = cookie.name.match(AUTH_COOKIE_FRAGMENT);
          if (
            fragment &&
            fragment[1] === name &&
            !fragmentNames.has(cookie.name)
          ) {
            protectedCookies.push({
              name: cookie.name,
              value: "",
              options: { ...protectedOptions, maxAge: 0, expires: new Date(0) },
            });
          }
        });
      }
      await setAll(protectedCookies, headers);
    },
  };
}
