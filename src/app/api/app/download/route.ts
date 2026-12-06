import { NextResponse } from "next/server";
import { verifyAppApiKey } from "@/lib/auth";
import { getSignedReleaseAssetUrl, readRepoJson } from "@/lib/github";
import type { VersionManifest } from "@/lib/types";

export async function GET(request: Request) {
  if (!verifyAppApiKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { data: versionData } = await readRepoJson<VersionManifest>("data/version.json");

    // 1. Si hay assetId de un repositorio privado de GitHub, pedir URL firmada 302
    if (versionData.assetId) {
      const signedUrl = await getSignedReleaseAssetUrl(versionData.assetId);
      if (signedUrl) {
        return NextResponse.redirect(signedUrl, 302);
      }
    }

    // 2. Fallback a URL fija (si el release es público)
    if (versionData.apkUrl) {
      return NextResponse.redirect(versionData.apkUrl, 302);
    }

    return NextResponse.json({ error: "No hay APK publicado aún." }, { status: 404 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error de descarga";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
