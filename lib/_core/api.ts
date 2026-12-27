import { getClerkToken } from "./clerk-token";
import { getApiBaseUrl } from "@/constants/oauth";

type ApiOptions = RequestInit & { token?: string | null };

export async function apiCall<T>(endpoint: string, options: ApiOptions = {}): Promise<T> {
  const { token: explicitToken, ...requestOptions } = options;
  const token = explicitToken ?? (await getClerkToken());
  const headers = new Headers(requestOptions.headers);
  if (!headers.has("Content-Type") && requestOptions.body) headers.set("Content-Type", "application/json");
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const baseUrl = getApiBaseUrl().replace(/\/$/, "");
  const cleanEndpoint = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  const url = baseUrl ? `${baseUrl}${cleanEndpoint}` : cleanEndpoint;
  const response = await fetch(url, { ...requestOptions, headers });
  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Request failed (${response.status}).`);
  }
  if (response.status === 204) return undefined as T;
  return (await response.json()) as T;
}

export async function getMe(token: string): Promise<{
  id: number;
  openId: string;
  name: string | null;
  email: string | null;
  loginMethod: string | null;
  lastSignedIn: string;
} | null> {
  try {
    const baseUrl = getApiBaseUrl().replace(/\/$/, "");
    const response = await fetch(`${baseUrl}/api/auth/me`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (response.status === 401) return null;
    if (!response.ok) return null;
    const result = (await response.json()) as { user?: any };
    return result.user ?? null;
  } catch {
    return null;
  }
}
