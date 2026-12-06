import { NextResponse } from "next/server";
import { verifyAppApiKey } from "@/lib/auth";
import { readRepoJson } from "@/lib/github";
import type { DevicesFile, VersionManifest } from "@/lib/types";

export async function GET(request: Request) {
  if (!verifyAppApiKey(request)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const [{ data: devicesData }, { data: versionData }] = await Promise.all([
      readRepoJson<DevicesFile>("data/devices.json"),
      readRepoJson<VersionManifest>("data/version.json"),
    ]);

    const origin = new URL(request.url).origin;
    const downloadUrl =
      versionData.assetId || versionData.apkUrl
        ? `${origin}/api/app/download`
        : "";

    return NextResponse.json(
      {
        updatedAt: devicesData.updatedAt,
        devices: devicesData.devices,
        ota: {
          version: versionData.version,
          releaseTag: versionData.releaseTag,
          downloadUrl,
          sha256: versionData.sha256,
          notes: versionData.notes,
          publishedAt: versionData.publishedAt,
        },
      },
      {
        headers: {
          "Cache-Control": "no-store, max-age=0",
        },
      }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Sync error";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
