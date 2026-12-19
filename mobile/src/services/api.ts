import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
export const API_URL =
  process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8787";
let bearer = "";
export class ApiError extends Error {
  constructor(
    public code: string,
    public status = 0,
  ) {
    super(code);
  }
}
export async function api<T = any>(
  path: string,
  body?: unknown,
  method = body === undefined ? "GET" : "POST",
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(API_URL + path, {
      method,
      headers: {
        "Content-Type": "application/json",
        ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      signal: AbortSignal.timeout(18000),
    });
  } catch {
    throw new ApiError("offline");
  }
  const data = await response.json();
  if (!response.ok)
    throw new ApiError(data.error ?? "tryAgain", response.status);
  return data;
}
export async function sessionToken(value?: string) {
  if (value !== undefined) {
    bearer = value;
    if (Platform.OS === "web") {
      if (value) localStorage.setItem("bb-session", value);
      else localStorage.removeItem("bb-session");
    } else if (value) await SecureStore.setItemAsync("bb-session", value);
    else await SecureStore.deleteItemAsync("bb-session");
  } else
    bearer =
      Platform.OS === "web"
        ? (localStorage.getItem("bb-session") ?? "")
        : ((await SecureStore.getItemAsync("bb-session")) ?? "");
  return bearer;
}
