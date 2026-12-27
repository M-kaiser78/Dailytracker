import express from "express";
import { once } from "node:events";
import { expect, it, vi } from "vitest";
import { registerAuthRoutes } from "../server/_core/auth-routes";
import { sdk } from "../server/_core/sdk";

vi.mock("../server/db", () => ({}));
vi.mock("../server/_core/sdk", () => ({
  sdk: { authenticateRequest: vi.fn(async () => ({
    id: 1,
    openId: "clerk_fixture",
    name: "Fixture",
    email: null,
    loginMethod: "clerk",
    lastSignedIn: new Date("2026-01-01T00:00:00Z"),
  })) },
}));

it("limits current-user profile reads before auth, then resets without setting a legacy session cookie", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const app = express();
  registerAuthRoutes(app);
  const server = app.listen(0, "127.0.0.1");
  try {
    await once(server, "listening");
    const address = server.address();
    if (!address || typeof address === "string") throw new Error("missing test port");
    const profile = () => fetch(`http://127.0.0.1:${address.port}/api/auth/me`, {
      headers: { Authorization: "Bearer fixture" },
    });

    for (let count = 0; count < 120; count++) {
      const ok = await profile();
      expect(ok.status).toBe(200);
      expect(ok.headers.has("set-cookie")).toBe(false);
      expect(await ok.json()).toMatchObject({ user: { id: 1, openId: "clerk_fixture" } });
    }
    vi.mocked(sdk.authenticateRequest).mockClear();
    const blocked = await profile();
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("retry-after")).toBe("60");
    expect(blocked.headers.has("set-cookie")).toBe(false);
    expect(sdk.authenticateRequest).not.toHaveBeenCalled();
    await blocked.text();

    vi.setSystemTime(Date.now() + 60_000);
    const recovered = await profile();
    expect(recovered.status).toBe(200);
    await recovered.text();
  } finally {
    vi.useRealTimers();
    server.close();
  }
});
