import { AXIOS_TIMEOUT_MS } from "../../shared/const.js";
import { ForbiddenError } from "../../shared/_core/errors.js";
import axios, { type AxiosInstance } from "axios";
import type { Request } from "express";
import { jwtVerify } from "jose";
import type { User } from "../../drizzle/schema";
import * as db from "../db";
import { ENV } from "./env";
import { currentSessionCookie } from "./cookies";
import { createClerkClient, verifyToken } from "@clerk/backend";
import type {
  GetUserInfoWithJwtRequest,
  GetUserInfoWithJwtResponse,
} from "./types/manusTypes";
// Utility function
const isNonEmptyString = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0;

const GET_USER_INFO_WITH_JWT_PATH = `/webdev.v1.WebDevAuthPublicService/GetUserInfoWithJwt`;

const createCronHttpClient = (): AxiosInstance =>
  axios.create({
    baseURL: ENV.oAuthServerUrl,
    timeout: AXIOS_TIMEOUT_MS,
  });

class SDKServer {
  private readonly client: AxiosInstance;

  constructor(client: AxiosInstance = createCronHttpClient()) {
    this.client = client;
  }

  private deriveLoginMethod(
    platforms: unknown,
    fallback: string | null | undefined,
  ): string | null {
    if (fallback && fallback.length > 0) return fallback;
    if (!Array.isArray(platforms) || platforms.length === 0) return null;
    const set = new Set<string>(platforms.filter((p): p is string => typeof p === "string"));
    if (set.has("REGISTERED_PLATFORM_EMAIL")) return "email";
    if (set.has("REGISTERED_PLATFORM_GOOGLE")) return "google";
    if (set.has("REGISTERED_PLATFORM_APPLE")) return "apple";
    if (set.has("REGISTERED_PLATFORM_MICROSOFT") || set.has("REGISTERED_PLATFORM_AZURE"))
      return "microsoft";
    if (set.has("REGISTERED_PLATFORM_GITHUB")) return "github";
    const first = Array.from(set)[0];
    return first ? first.toLowerCase() : null;
  }

  private getSessionSecret() {
    return new TextEncoder().encode(ENV.cookieSecret);
  }

  async verifyCronSession(
    cookieValue: string | undefined | null,
  ): Promise<{ openId: string; appId: string; name: string } | null> {
    if (!cookieValue) return null;

    try {
      const secretKey = this.getSessionSecret();
      const { payload } = await jwtVerify(cookieValue, secretKey, {
        algorithms: ["HS256"],
      });
      const { openId, appId, name } = payload as Record<string, unknown>;

      if (!isNonEmptyString(openId) || !isNonEmptyString(appId) || !isNonEmptyString(name)) {
        return null;
      }

      return {
        openId,
        appId,
        name,
      };
    } catch {
      return null;
    }
  }

  async getUserInfoWithJwt(jwtToken: string): Promise<GetUserInfoWithJwtResponse> {
    const payload: GetUserInfoWithJwtRequest = {
      jwtToken,
      projectId: ENV.appId,
    };

    const { data } = await this.client.post<GetUserInfoWithJwtResponse>(
      GET_USER_INFO_WITH_JWT_PATH,
      payload,
    );

    const loginMethod = this.deriveLoginMethod(
      (data as any)?.platforms,
      (data as any)?.platform ?? data.platform ?? null,
    );
    return {
      ...(data as any),
      platform: loginMethod,
      loginMethod,
    } as GetUserInfoWithJwtResponse;
  }

  async authenticateRequest(req: Request): Promise<AuthenticatedUser> {
    const authHeader = req.headers.authorization || req.headers.Authorization;
    let token: string | undefined;
    if (typeof authHeader === "string" && authHeader.startsWith("Bearer ")) {
      token = authHeader.slice("Bearer ".length).trim();
    }
    const sessionToken = token || currentSessionCookie(req);
    if (!sessionToken) throw ForbiddenError("Missing Clerk session token");

    // Scheduled callbacks still use Manus-signed internal JWTs; ordinary app users must use Clerk.
    let clerkSubject: string | null = null;
    if (ENV.clerkSecretKey) {
      try {
        const claims = await verifyToken(sessionToken, { secretKey: ENV.clerkSecretKey });
        if (typeof claims.sub === "string" && claims.sub.length > 0 && claims.sub.length <= 64) {
          clerkSubject = claims.sub;
        }
      } catch {
        // Try the isolated cron-token path below; normal Manus user sessions are no longer accepted.
      }
    }

    if (clerkSubject) {
      const signedInAt = new Date();
      let user = await db.getUserByOpenId(clerkSubject);
      if (!user) {
        try {
          const clerk = createClerkClient({ secretKey: ENV.clerkSecretKey });
          const profile = await clerk.users.getUser(clerkSubject);
          const primaryEmail = profile.emailAddresses.find(
            (address) => address.id === profile.primaryEmailAddressId,
          )?.emailAddress ?? profile.emailAddresses[0]?.emailAddress ?? null;
          const name = profile.fullName || profile.username || [profile.firstName, profile.lastName].filter(Boolean).join(" ") || null;
          await db.upsertUser({
            openId: clerkSubject,
            name,
            email: primaryEmail,
            loginMethod: "clerk",
            lastSignedIn: signedInAt,
          });
          user = await db.getUserByOpenId(clerkSubject);
        } catch {
          throw ForbiddenError("Could not load Clerk account profile");
        }
      }
      if (!user) throw ForbiddenError("Could not create Clerk account profile");
      await db.upsertUser({ openId: user.openId, lastSignedIn: signedInAt });
      return user;
    }

    const legacySession = await this.verifyCronSession(sessionToken);
    if (legacySession?.openId.startsWith(CRON_OPEN_ID_PREFIX)) {
      const userInfo = await this.getUserInfoWithJwt(sessionToken);
      const taskUid = userInfo.taskUid ?? null;
      if (!taskUid) {
        throw ForbiddenError("Cron session missing task_uid");
      }
      return buildCronUser(userInfo);
    }
    throw ForbiddenError("Invalid Clerk session");
  }
}

const CRON_OPEN_ID_PREFIX = "cron_";

/** Result of `sdk.authenticateRequest`. Cron callbacks set `isCron=true` and `taskUid`; see `/home/ubuntu/skills/webdev-periodic-updates/SKILL.md`. */
export type AuthenticatedUser = User & {
  taskUid?: string;
  isCron?: boolean;
};

function buildCronUser(userInfo: GetUserInfoWithJwtResponse): AuthenticatedUser {
  const now = new Date();
  return {
    id: -1,
    openId: userInfo.openId,
    name: userInfo.name || "Manus Scheduled Task",
    email: null,
    loginMethod: null,
    role: "user",
    createdAt: now,
    updatedAt: now,
    lastSignedIn: now,
    taskUid: userInfo.taskUid ?? undefined,
    isCron: true,
  } as AuthenticatedUser;
}

export const sdk = new SDKServer();
