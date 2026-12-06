import crypto from "crypto";
import { NextResponse } from "next/server";
import { ADMIN_USERNAME, getCurrentSession } from "@/lib/auth";
import { readRepoJson, writeRepoJson } from "@/lib/github";
import type { UsersFile, ViewerUser } from "@/lib/types";

export async function GET() {
  const session = await getCurrentSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Acceso exclusivo de Administrador." }, { status: 403 });
  }

  try {
    const { data } = await readRepoJson<UsersFile>("data/users.json");
    return NextResponse.json({
      updatedAt: data.updatedAt,
      users: (data.users || []).map((u) => ({
        id: u.id,
        username: u.username,
        role: u.role,
        createdAt: u.createdAt,
      })),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error cargando usuarios";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getCurrentSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Acceso exclusivo de Administrador." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as { username?: string; password?: string };
    const username = (body.username || "").trim();
    const password = (body.password || "").trim();

    if (!username || password.length < 4) {
      return NextResponse.json(
        { error: "Usuario obligatorio y contraseña de al menos 4 caracteres." },
        { status: 400 }
      );
    }

    if (username.toLowerCase() === ADMIN_USERNAME.toLowerCase()) {
      return NextResponse.json(
        { error: "Ese nombre está reservado para el Administrador." },
        { status: 409 }
      );
    }

    const { data, sha } = await readRepoJson<UsersFile>("data/users.json");
    if ((data.users || []).some((u) => u.username.toLowerCase() === username.toLowerCase())) {
      return NextResponse.json({ error: `El usuario "${username}" ya existe.` }, { status: 409 });
    }

    const nuevo: ViewerUser = {
      id: crypto.randomUUID(),
      username,
      password,
      role: "viewer",
      createdAt: new Date().toISOString(),
    };

    const updated: UsersFile = {
      updatedAt: new Date().toISOString(),
      users: [...(data.users || []), nuevo],
    };

    await writeRepoJson("data/users.json", updated, `Crear usuario de solo lectura ${username}`, sha);
    return NextResponse.json({
      ok: true,
      user: {
        id: nuevo.id,
        username: nuevo.username,
        role: nuevo.role,
        createdAt: nuevo.createdAt,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error creando usuario";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const session = await getCurrentSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Acceso exclusivo de Administrador." }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = (searchParams.get("id") || "").trim();
    if (!id) {
      return NextResponse.json({ error: "Falta el ID del usuario." }, { status: 400 });
    }

    const { data, sha } = await readRepoJson<UsersFile>("data/users.json");
    const filtered = (data.users || []).filter((u) => u.id !== id);
    if (filtered.length === (data.users || []).length) {
      return NextResponse.json({ error: "Usuario no encontrado." }, { status: 404 });
    }

    const updated: UsersFile = {
      updatedAt: new Date().toISOString(),
      users: filtered,
    };

    await writeRepoJson("data/users.json", updated, `Revocar acceso usuario ${id}`, sha);
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error eliminando usuario";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
