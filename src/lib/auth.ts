import crypto from "crypto";
import { cookies } from "next/headers";
import type { SessionPayload } from "./types";

const COOKIE_NAME = "surgical_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12; // 12 horas

// Único Administrador con acceso total (validado en backend)
export const ADMIN_USERNAME = "Reyes";
export const ADMIN_PASSWORD = "220821";

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    "23d937df84a34680a2b2401cf94c6d209e5294f2b4727bfed0055635cec98ec4"
  );
}

function sign(payloadB64: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(payloadB64)
    .digest("base64url");
}

export function createSessionToken(username: string, role: "admin" | "viewer"): string {
  const payload: SessionPayload = {
    username,
    role,
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload), "utf-8").toString("base64url");
  const sig = sign(payloadB64);
  return `${payloadB64}.${sig}`;
}

export function verifySessionToken(token: string | undefined): SessionPayload | null {
  if (!token || !token.includes(".")) return null;
  const [payloadB64, sig] = token.split(".");
  if (!payloadB64 || !sig) return null;

  const expectedSig = sign(payloadB64);
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, "base64url").toString("utf-8")
    ) as SessionPayload;
    if (!parsed.exp || parsed.exp < Math.floor(Date.now() / 1000)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export async function getCurrentSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  return verifySessionToken(token);
}

export async function setSessionCookie(username: string, role: "admin" | "viewer"): Promise<void> {
  const cookieStore = await cookies();
  const token = createSessionToken(username, role);
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(COOKIE_NAME);
}

export function verifyAppApiKey(request: Request): boolean {
  const expected =
    process.env.APP_API_KEY?.trim() ||
    "st_live_ff0d649c192b5971514d3b24cd796b18891409d22e22dd41";
  const provided = request.headers.get("x-app-key")?.trim() || "";
  if (!provided) return false;

  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
