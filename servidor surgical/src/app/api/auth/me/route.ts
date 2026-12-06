import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { isGitHubConfigured } from "@/lib/github";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }
  return NextResponse.json({
    authenticated: true,
    user: {
      username: session.username,
      role: session.role,
    },
    githubConnected: isGitHubConfigured(),
  });
}
