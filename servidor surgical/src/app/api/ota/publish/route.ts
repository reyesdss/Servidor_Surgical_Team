import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { readRepoJson, writeRepoJson } from "@/lib/github";
import type { VersionManifest } from "@/lib/types";

export async function POST(request: Request) {
  const session = await getCurrentSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Acceso exclusivo de Administrador." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      version?: string;
      releaseTag?: string;
      assetId?: number | null;
      apkUrl?: string;
      sha256?: string;
      notes?: string;
    };

    const version = (body.version || "").trim().replace(/^v/i, "");
    const releaseTag = (body.releaseTag || `v${version}`).trim();
    const assetId = typeof body.assetId === "number" ? body.assetId : null;
    const apkUrl = (body.apkUrl || "").trim();
    const sha256 = (body.sha256 || "").trim().toLowerCase();
    const notes = (body.notes || "").trim();

    if (!version || !/^\d+\.\d+\.\d+$/.test(version)) {
      return NextResponse.json(
        { error: "Versión inválida. Usa formato semántico, ej. 1.1.0" },
        { status: 400 }
      );
    }

    if (!sha256 || !/^[a-f0-9]{64}$/.test(sha256)) {
      return NextResponse.json(
        { error: "El hash SHA-256 debe tener exactamente 64 caracteres hexadecimales." },
        { status: 400 }
      );
    }

    if (!assetId && !apkUrl) {
      return NextResponse.json(
        { error: "Seleccione un APK de GitHub Releases o indique la URL fija del APK." },
        { status: 400 }
      );
    }

    const { sha } = await readRepoJson<VersionManifest>("data/version.json");
    const manifest: VersionManifest = {
      version,
      releaseTag,
      assetId,
      apkUrl,
      sha256,
      notes: notes || `Actualización Surgical Team v${version}`,
      publishedAt: new Date().toISOString(),
    };

    await writeRepoJson(
      "data/version.json",
      manifest,
      `Publicar OTA Surgical Team v${version}`,
      sha
    );

    return NextResponse.json({ ok: true, manifest });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error publicando OTA";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
