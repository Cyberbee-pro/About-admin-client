import { NextRequest, NextResponse } from "next/server";
import {
  getAdminPassword,
  getAdminSessionSecret,
  toEnvErrorResponse,
} from "@/lib/env";
import {
  COOKIE_AUTH_STAGE,
  COOKIE_ADMIN_SESSION,
  SESSION_EXPIRY_SECONDS,
  verifyAuthStageToken,
  createAdminSessionToken,
  setHttpOnlyCookie,
  clearHttpOnlyCookie,
} from "@/lib/auth/session";
import { timingSafeCompare } from "@/lib/auth/crypto";
import {
  buildPasswordRateLimitKeys,
  checkPasswordRateLimit,
  recordPasswordFailure,
  resetPasswordRateLimit,
} from "@/lib/auth/rateLimit";

export async function POST(request: NextRequest) {
  try {
    // Validate required environment variables first
    const adminPassword = getAdminPassword();
    getAdminSessionSecret(); // Ensure session secret exists

    // Dual-Auth Requirement: Verify Factor 1 (GitHub OAuth verified as Cyberbee-pro)
    const stageCookie = request.cookies.get(COOKIE_AUTH_STAGE)?.value;
    const stagePayload = verifyAuthStageToken(stageCookie);

    if (!stageCookie || !stagePayload || stagePayload.stage !== "github_verified" || stagePayload.username !== "Cyberbee-pro") {
      return NextResponse.json(
        {
          title: "Unauthorized",
          status: 401,
          detail: "GitHub authentication required before password verification.",
        },
        { status: 401 }
      );
    }

    const rateLimitKeys = buildPasswordRateLimitKeys(request.headers, stageCookie);
    const limitStatus = checkPasswordRateLimit(rateLimitKeys);
    if (limitStatus.limited) {
      const response = NextResponse.json(
        {
          title: "Too Many Requests",
          status: 429,
          detail: "Too many failed password attempts. Please re-authenticate with GitHub.",
        },
        {
          status: 429,
          headers: { "Retry-After": String(limitStatus.retryAfterSeconds) },
        }
      );
      clearHttpOnlyCookie(response, COOKIE_AUTH_STAGE);
      return response;
    }

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        {
          title: "Bad Request",
          status: 400,
          detail: "Invalid JSON request body.",
        },
        { status: 400 }
      );
    }

    const { password } = (body as { password?: string }) || {};

    if (!password || typeof password !== "string") {
      return NextResponse.json(
        {
          title: "Bad Request",
          status: 400,
          detail: "Missing or invalid password in request payload.",
        },
        { status: 400 }
      );
    }

    // Secure constant-time comparison against ADMIN_PASSWORD
    const isPasswordValid = timingSafeCompare(password, adminPassword);

    if (!isPasswordValid) {
      const failure = recordPasswordFailure(rateLimitKeys);
      const response = NextResponse.json(
        {
          title: "Unauthorized",
          status: 401,
          detail: failure.reachedMax
            ? "Maximum password attempts reached. Please re-authenticate with GitHub."
            : "Invalid administrative password.",
        },
        { status: 401 }
      );
      if (failure.reachedMax) {
        clearHttpOnlyCookie(response, COOKIE_AUTH_STAGE);
      }
      return response;
    }

    // Factor 2 succeeded: Reset failure counter, issue session cookie, and clear auth_stage cookie
    resetPasswordRateLimit(rateLimitKeys);
    const sessionToken = createAdminSessionToken("Cyberbee-pro");
    const response = NextResponse.json({
      success: true,
      redirect: "/dashboard",
    });

    setHttpOnlyCookie(response, COOKIE_ADMIN_SESSION, sessionToken, SESSION_EXPIRY_SECONDS);
    clearHttpOnlyCookie(response, COOKIE_AUTH_STAGE);

    return response;
  } catch (error) {
    const envResponse = toEnvErrorResponse(error);
    if (envResponse) return envResponse;

    console.error("[auth/password] Unexpected error:", error);
    return NextResponse.json(
      {
        title: "Internal Server Error",
        status: 500,
        detail: "Password verification failed.",
      },
      { status: 500 }
    );
  }
}
