import fs from "fs/promises";
import path from "path";
import type { GitHubReleaseItem } from "./types";

const GITHUB_API = "https://api.github.com";

function getGitHubConfig() {
  const token = process.env.GITHUB_TOKEN?.trim() || "";
  const owner = process.env.GITHUB_OWNER?.trim() || "";
  const repo = process.env.GITHUB_REPO?.trim() || "";
  const branch = process.env.GITHUB_BRANCH?.trim() || "main";
  const enabled = Boolean(token && owner && repo);
  return { token, owner, repo, branch, enabled };
}

function githubHeaders(token: string, extra?: Record<string, string>) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    "User-Agent": "servidor-surgical",
    ...extra,
  };
}

/**
 * Lee un archivo JSON desde el repositorio privado de GitHub.
 * Si no hay GITHUB_TOKEN (desarrollo local), lee desde ./data/<archivo>.
 */
export async function readRepoJson<T>(
  repoRelativePath: string
): Promise<{ data: T; sha?: string }> {
  const cfg = getGitHubConfig();

  if (!cfg.enabled) {
    const localPath = path.join(process.cwd(), repoRelativePath);
    const raw = await fs.readFile(localPath, "utf-8");
    return { data: JSON.parse(raw) as T };
  }

  const url = `${GITHUB_API}/repos/${cfg.owner}/${cfg.repo}/contents/${repoRelativePath}?ref=${encodeURIComponent(cfg.branch)}`;
  const res = await fetch(url, {
    headers: githubHeaders(cfg.token),
    cache: "no-store",
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Error leyendo ${repoRelativePath} en GitHub (${res.status}): ${errText}`);
  }

  const json = (await res.json()) as { content: string; sha: string };
  const decoded = Buffer.from(json.content, "base64").toString("utf-8");
  return { data: JSON.parse(decoded) as T, sha: json.sha };
}

/**
 * Escribe un archivo JSON directamente en el repositorio privado de GitHub
 * (o localmente en ./data si estás probando sin token).
 */
export async function writeRepoJson<T>(
  repoRelativePath: string,
  data: T,
  commitMessage: string,
  existingSha?: string
): Promise<void> {
  const cfg = getGitHubConfig();
  const contentStr = JSON.stringify(data, null, 2) + "\n";

  if (!cfg.enabled) {
    const localPath = path.join(process.cwd(), repoRelativePath);
    await fs.writeFile(localPath, contentStr, "utf-8");
    return;
  }

  let sha = existingSha;
  if (!sha) {
    try {
      const current = await readRepoJson<T>(repoRelativePath);
      sha = current.sha;
    } catch {
      sha = undefined;
    }
  }

  const url = `${GITHUB_API}/repos/${cfg.owner}/${cfg.repo}/contents/${repoRelativePath}`;
  const res = await fetch(url, {
    method: "PUT",
    headers: githubHeaders(cfg.token, { "Content-Type": "application/json" }),
    body: JSON.stringify({
      message: commitMessage,
      content: Buffer.from(contentStr, "utf-8").toString("base64"),
      branch: cfg.branch,
      ...(sha ? { sha } : {}),
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Error escribiendo ${repoRelativePath} en GitHub (${res.status}): ${errText}`);
  }
}

/**
 * Lista los últimos Releases de GitHub y sus archivos .apk adjuntos.
 */
export async function listGitHubReleases(): Promise<GitHubReleaseItem[]> {
  const cfg = getGitHubConfig();
  if (!cfg.enabled) {
    return [];
  }

  const url = `${GITHUB_API}/repos/${cfg.owner}/${cfg.repo}/releases?per_page=10`;
  const res = await fetch(url, {
    headers: githubHeaders(cfg.token),
    cache: "no-store",
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Error consultando GitHub Releases (${res.status}): ${errText}`);
  }

  const raw = (await res.json()) as Array<{
    id: number;
    tag_name: string;
    name: string;
    body: string;
    published_at: string;
    assets: Array<{
      id: number;
      name: string;
      size: number;
      browser_download_url: string;
      url: string;
    }>;
  }>;

  return raw.map((r) => ({
    id: r.id,
    tagName: r.tag_name,
    name: r.name || r.tag_name,
    body: r.body || "",
    publishedAt: r.published_at,
    assets: (r.assets || [])
      .filter((a) => a.name.toLowerCase().endsWith(".apk"))
      .map((a) => ({
        id: a.id,
        name: a.name,
        size: a.size,
        browserDownloadUrl: a.browser_download_url,
        apiUrl: a.url,
      })),
  }));
}

/**
 * Obtiene la URL temporal firmada (302) de descarga directa de un asset .apk
 * de un repositorio privado de GitHub, sin exponer GITHUB_TOKEN ni limitar
 * el tamaño del archivo en Vercel.
 */
export async function getSignedReleaseAssetUrl(assetId: number): Promise<string | null> {
  const cfg = getGitHubConfig();
  if (!cfg.enabled) return null;

  const url = `${GITHUB_API}/repos/${cfg.owner}/${cfg.repo}/releases/assets/${assetId}`;
  const res = await fetch(url, {
    method: "GET",
    headers: githubHeaders(cfg.token, { Accept: "application/octet-stream" }),
    redirect: "manual",
    cache: "no-store",
  });

  const location = res.headers.get("location");
  if (location) {
    return location;
  }
  return null;
}

export function isGitHubConfigured(): boolean {
  return getGitHubConfig().enabled;
}
