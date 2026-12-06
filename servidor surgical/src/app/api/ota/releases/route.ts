import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { isGitHubConfigured, listGitHubReleases, readRepoJson } from "@/lib/github";
import type { VersionManifest } from "@/lib/types";

export async function GET() {
  const session = await getCurrentSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Acceso exclusivo de Administrador." }, { status: 403 });
  }

  try {
    const { data: currentVersion } = await readRepoJson<VersionManifest>("data/version.json");
    const releases = isGitHubConfigured() ? await listGitHubReleases() : [];
    return NextResponse.json({
      currentVersion,
      releases,
      githubConnected: isGitHubConfigured(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error consultando OTA";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
