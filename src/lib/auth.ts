import { createAuthClient } from "better-auth/react";
import { expoClient } from "@better-auth/expo/client";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import { storage } from "@/lib/storage";

// The `auth` and `api` rows of `newly services list`. Here and not in app.json:
// anything under `expo.extra` is a native input and costs a full native build.
export const AUTH_URL: string = "https://auth-607304eb-c9a0-43e5-81da-53dd783f24f7-dev2.api.newlyapp.com";
export const API_URL: string = "https://api-607304eb-c9a0-43e5-81da-53dd783f24f7-dev2.api.newlyapp.com";

export const BEARER_TOKEN_KEY = "expobase_bearer_token";

// SecureStore can refuse to store anything at all: an iOS build installed
// without the keychain entitlement throws
// `KeyChainException: A required entitlement isn't present` on every write.
// Degrade to the app's on-device store so sign-in keeps working instead of
// red-boxing, and the player stays signed in after the app is closed.
const FALLBACK_PREFIX = "auth-fallback:";
const memoryStore = {
  get: (key: string) => storage.getString(FALLBACK_PREFIX + key),
  set: (key: string, value: string) => storage.set(FALLBACK_PREFIX + key, value),
  delete: (key: string) => storage.remove(FALLBACK_PREFIX + key),
};

// Better Auth's expo client calls all four of getItem, getItemAsync, setItem
// and setItemAsync (its `ExpoClientStorage` type). Leave one out and sign-up
// throws "undefined is not a function".
const nativeStorage = {
  getItem: (key: string): string | null => {
    try {
      const value = SecureStore.getItem(key);
      if (value != null) return value;
    } catch {}
    return memoryStore.get(key) ?? null;
  },
  getItemAsync: async (key: string): Promise<string | null> => nativeStorage.getItem(key),
  setItem: (key: string, value: string): void => {
    try {
      SecureStore.setItem(key, value);
      memoryStore.delete(key);
    } catch {
      memoryStore.set(key, value);
    }
  },
  setItemAsync: async (key: string, value: string): Promise<void> => nativeStorage.setItem(key, value),
  deleteItem: async (key: string) => {
    memoryStore.delete(key);
    try {
      await SecureStore.deleteItemAsync(key);
    } catch {}
  },
};

const webStorage = {
  getItem: (key: string): string | null => localStorage.getItem(key),
  getItemAsync: async (key: string): Promise<string | null> => localStorage.getItem(key),
  setItem: (key: string, value: string): void => localStorage.setItem(key, value),
  setItemAsync: async (key: string, value: string): Promise<void> => localStorage.setItem(key, value),
  deleteItem: async (key: string) => localStorage.removeItem(key),
};

// localStorage on web, keychain with an on-device fallback on native.
export const tokenStorage = Platform.OS === "web" ? webStorage : nativeStorage;

export const authClient = createAuthClient({
  baseURL: AUTH_URL,
  plugins: [
    expoClient({
      scheme: "expobase",
      storagePrefix: "expobase",
      storage: tokenStorage,
    }),
  ],
  fetchOptions: {
    // Better Auth's jwt() plugin attaches the JWT to every session-returning
    // response as `set-auth-jwt`. The api-service verifies that JWT via JWKS.
    // `session.data.session.token` is the opaque session id, not a JWT, and
    // storing it as the bearer 401s every api-service call.
    onSuccess: async (ctx: { response: Response }) => {
      const jwt = ctx.response.headers.get("set-auth-jwt");
      if (jwt) {
        await setBearerToken(jwt);
      }
    },
    ...(Platform.OS === "web" && {
      credentials: "include",
      auth: {
        type: "Bearer" as const,
        token: () => localStorage.getItem(BEARER_TOKEN_KEY) || "",
      },
    }),
  },
});

export async function setBearerToken(token: string) {
  tokenStorage.setItem(BEARER_TOKEN_KEY, token);
}

export async function clearAuthTokens() {
  await tokenStorage.deleteItem(BEARER_TOKEN_KEY);
}
