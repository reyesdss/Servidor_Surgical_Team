export type DeviceType = "LAMP" | "MESA";

export interface SurgicalDevice {
  id: string;
  type: DeviceType;
  pin: string;
  pair?: string;
}

export interface DevicesFile {
  updatedAt: string;
  devices: SurgicalDevice[];
}

export interface ViewerUser {
  id: string;
  username: string;
  password: string;
  role: "viewer";
  createdAt: string;
}

export interface UsersFile {
  updatedAt: string;
  users: ViewerUser[];
}

export interface VersionManifest {
  version: string;
  releaseTag: string;
  assetId: number | null;
  apkUrl: string;
  sha256: string;
  notes: string;
  publishedAt: string;
}

export interface SessionPayload {
  username: string;
  role: "admin" | "viewer";
  exp: number;
}

export interface GitHubReleaseAsset {
  id: number;
  name: string;
  size: number;
  browserDownloadUrl: string;
  apiUrl: string;
}

export interface GitHubReleaseItem {
  id: number;
  tagName: string;
  name: string;
  body: string;
  publishedAt: string;
  assets: GitHubReleaseAsset[];
}
