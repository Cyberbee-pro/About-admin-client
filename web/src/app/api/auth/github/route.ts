import { NextRequest, NextResponse } from "next/server";
import { getGitHubClientId, toEnvErrorResponse } from "@/lib/env";
import { generateRandomToken } from "@/lib/auth/crypto";
import { COOKIE_OAUTH_STATE, OAUTH_STATE_EXPIRY_SECONDS, setHttpOnlyCookie } from "@/lib/auth/session";
import { getGitHubCallbackUrl } from "@/lib/auth/origin";

export async function GET(request?: NextRequest) {
  try {
    const clientId = getGitHubClientId();
    const state = generateRandomToken();

    const redirectUrl = new URL("https://github.com/login/oauth/authorize");
    redirectUrl.searchParams.set("client_id", clientId);
    redirectUrl.searchParams.set("scope", "read:user");
    redirectUrl.searchParams.set("state", state);

    const callbackUrl = getGitHubCallbackUrl(request);
    if (callbackUrl) {
      redirectUrl.searchParams.set("redirect_uri", callbackUrl);
    }

    const response = NextResponse.redirect(redirectUrl.toString());
    setHttpOnlyCookie(response, COOKIE_OAUTH_STATE, state, OAUTH_STATE_EXPIRY_SECONDS);

    return response;
  } catch (error) {
    const envResponse = toEnvErrorResponse(error);
    if (envResponse) return envResponse;

    console.error("[auth/github] Unexpected error:", error);
    return NextResponse.json(
      {
        title: "Internal Server Error",
        status: 500,
        detail: "Failed to initiate GitHub OAuth flow.",
      },
      { status: 500 }
    );
  }
}
