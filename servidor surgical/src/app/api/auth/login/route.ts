import { NextResponse } from "next/server";
import { ADMIN_PASSWORD, ADMIN_USERNAME, setSessionCookie } from "@/lib/auth";
import { readRepoJson } from "@/lib/github";
import type { UsersFile } from "@/lib/types";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { username?: string; password?: string };
    const username = (body.username || "").trim();
    const password = (body.password || "").trim();

    if (!username || !password) {
      return NextResponse.json(
        { error: "Ingrese usuario y contraseña." },
        { status: 400 }
      );
    }

    // 1. Verificar Administrador único
    if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
      await setSessionCookie(ADMIN_USERNAME, "admin");
      return NextResponse.json({
        ok: true,
        user: { username: ADMIN_USERNAME, role: "admin" },
      });
    }

    // 2. Verificar usuarios de solo lectura en data/users.json
    const { data } = await readRepoJson<UsersFile>("data/users.json");
    const found = (data.users || []).find(
      (u) => u.username.toLowerCase() === username.toLowerCase() && u.password === password
    );

    if (!found) {
      return NextResponse.json(
        { error: "Usuario o contraseña incorrectos." },
        { status: 401 }
      );
    }

    await setSessionCookie(found.username, "viewer");
    return NextResponse.json({
      ok: true,
      user: { username: found.username, role: "viewer" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error interno";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
