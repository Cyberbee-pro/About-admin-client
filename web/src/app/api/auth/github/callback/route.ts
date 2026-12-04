import { NextRequest, NextResponse } from "next/server";
import {
  getGitHubClientId,
  getGitHubClientSecret,
  getAdminSessionSecret,
  toEnvErrorResponse,
} from "@/lib/env";
import {
  COOKIE_AUTH_STAGE,
  COOKIE_OAUTH_STATE,
  STAGE_EXPIRY_SECONDS,
  createAuthStageToken,
  setHttpOnlyCookie,
  clearHttpOnlyCookie,
} from "@/lib/auth/session";
import { timingSafeCompare } from "@/lib/auth/crypto";
import { getAppOrigin } from "@/lib/auth/origin";

function errorJsonWithClearedOAuthState(
  title: string,
  status: number,
  detail: string
): NextResponse {
  const response = NextResponse.json({ title, status, detail }, { status });
  clearHttpOnlyCookie(response, COOKIE_OAUTH_STATE);
  return response;
}

export async function GET(request: NextRequest) {
  try {
    // Validate required environment variables first
    const clientId = getGitHubClientId();
    const clientSecret = getGitHubClientSecret();
    getAdminSessionSecret(); // Ensure session secret exists

    const { searchParams } = new URL(request.url);
    const code = searchParams.get("code");
    const state = searchParams.get("state");
    const savedState = request.cookies.get(COOKIE_OAUTH_STATE)?.value;

    // CSRF check
    if (!state || !savedState || !timingSafeCompare(state, savedState)) {
      return errorJsonWithClearedOAuthState(
        "Bad Request",
        400,
        "Invalid or expired OAuth state parameter."
      );
    }

    if (!code) {
      return errorJsonWithClearedOAuthState(
        "Bad Request",
        400,
        "Missing authorization code from GitHub callback."
      );
    }

    // Exchange code for GitHub access token
    const tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code,
      }),
    });

    if (!tokenResponse.ok) {
      return errorJsonWithClearedOAuthState(
        "Bad Gateway",
        502,
        "Failed to exchange authorization code with GitHub."
      );
    }

    const tokenData = await tokenResponse.json();
    if (!tokenData.access_token) {
      console.error(
        "[auth/github/callback] GitHub token exchange returned no access token:",
        tokenData.error || "unknown_error"
      );
      return errorJsonWithClearedOAuthState(
        "Bad Gateway",
        502,
        "GitHub token exchange returned no access token."
      );
    }

    // Fetch user profile from GitHub
    const userResponse = await fetch("https://api.github.com/user", {
      headers: {
        Accept: "application/vnd.github.v3+json",
        Authorization: `Bearer ${tokenData.access_token}`,
        "User-Agent": "About-Admin-Client",
      },
    });

    if (!userResponse.ok) {
      return errorJsonWithClearedOAuthState(
        "Bad Gateway",
        502,
        "Failed to fetch user profile from GitHub."
      );
    }

    const userData = await userResponse.json();

    // Strict Identity Guard: Must strictly match 'Cyberbee-pro'
    if (userData.login !== "Cyberbee-pro") {
      return errorJsonWithClearedOAuthState(
        "Unauthorized",
        401,
        "Access denied: Unauthorized GitHub account."
      );
    }

    // Issue intermediate auth_stage token and redirect to login terminal for password step
    const stageToken = createAuthStageToken("Cyberbee-pro");
    const origin = getAppOrigin(request);
    const redirectUrl = new URL("/login", origin);
    redirectUrl.searchParams.set("stage", "password");

    const response = NextResponse.redirect(redirectUrl.toString());
    setHttpOnlyCookie(response, COOKIE_AUTH_STAGE, stageToken, STAGE_EXPIRY_SECONDS);
    clearHttpOnlyCookie(response, COOKIE_OAUTH_STATE);

    return response;
  } catch (error) {
    const envResponse = toEnvErrorResponse(error);
    if (envResponse) {
      clearHttpOnlyCookie(envResponse, COOKIE_OAUTH_STATE);
      return envResponse;
    }

    console.error("[auth/github/callback] Unexpected error:", error);
    return errorJsonWithClearedOAuthState(
      "Internal Server Error",
      500,
      "GitHub OAuth callback failed."
    );
  }
}
