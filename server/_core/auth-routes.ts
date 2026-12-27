import type { Express, Request, Response } from "express";
import { rateLimit } from "express-rate-limit";
import { sdk } from "./sdk";

const authRateLimit = rateLimit({
  windowMs: 60_000,
  limit: 120,
  ipv6Subnet: false,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Too many requests" },
  validate: { xForwardedForHeader: false, forwardedHeader: false },
});

export function registerAuthRoutes(app: Express) {
  app.get("/api/auth/me", authRateLimit, async (req: Request, res: Response) => {
    try {
      const user = await sdk.authenticateRequest(req);
      res.json({
        user: {
          id: user.id,
          openId: user.openId,
          name: user.name,
          email: user.email,
          loginMethod: user.loginMethod,
          lastSignedIn: user.lastSignedIn.toISOString(),
        },
      });
    } catch {
      res.status(401).json({ error: "Not authenticated", user: null });
    }
  });
}
