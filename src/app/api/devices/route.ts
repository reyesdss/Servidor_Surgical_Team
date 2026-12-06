import { NextResponse } from "next/server";
import { getCurrentSession } from "@/lib/auth";
import { readRepoJson, writeRepoJson } from "@/lib/github";
import type { DevicesFile, DeviceType, SurgicalDevice } from "@/lib/types";

export async function GET() {
  const session = await getCurrentSession();
  if (!session) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  try {
    const { data } = await readRepoJson<DevicesFile>("data/devices.json");
    return NextResponse.json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error cargando equipos";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const session = await getCurrentSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Solo el Administrador puede agregar equipos." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      id?: string;
      type?: DeviceType;
      pin?: string;
      pair?: string;
    };

    const id = (body.id || "").trim().toUpperCase();
    const pin = (body.pin || "").trim();
    const type: DeviceType =
      body.type === "MESA" || id.includes("MESA") ? "MESA" : "LAMP";
    const pair = (body.pair || "").trim() || (type === "MESA" ? "Individual" : "Personalizado");

    if (!id || !pin) {
      return NextResponse.json({ error: "ID y PIN son obligatorios." }, { status: 400 });
    }

    const { data, sha } = await readRepoJson<DevicesFile>("data/devices.json");
    if (data.devices.some((d) => d.id.toUpperCase() === id)) {
      return NextResponse.json({ error: `El equipo ${id} ya existe.` }, { status: 409 });
    }

    const nuevo: SurgicalDevice = { id, type, pin, pair };
    const updated: DevicesFile = {
      updatedAt: new Date().toISOString(),
      devices: [...data.devices, nuevo],
    };

    await writeRepoJson("data/devices.json", updated, `Agregar equipo ${id}`, sha);
    return NextResponse.json({ ok: true, device: nuevo, updatedAt: updated.updatedAt });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error guardando equipo";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const session = await getCurrentSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Solo el Administrador puede editar equipos." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      originalId?: string;
      id?: string;
      type?: DeviceType;
      pin?: string;
      pair?: string;
    };

    const originalId = (body.originalId || body.id || "").trim().toUpperCase();
    const newId = (body.id || originalId).trim().toUpperCase();
    const pin = (body.pin || "").trim();

    if (!originalId || !newId || !pin) {
      return NextResponse.json({ error: "ID y PIN son obligatorios." }, { status: 400 });
    }

    const { data, sha } = await readRepoJson<DevicesFile>("data/devices.json");
    const index = data.devices.findIndex((d) => d.id.toUpperCase() === originalId);
    if (index === -1) {
      return NextResponse.json({ error: "Equipo no encontrado." }, { status: 404 });
    }

    if (
      newId !== originalId &&
      data.devices.some((d) => d.id.toUpperCase() === newId)
    ) {
      return NextResponse.json({ error: `Ya existe un equipo con ID ${newId}.` }, { status: 409 });
    }

    const type: DeviceType =
      body.type === "MESA" || body.type === "LAMP"
        ? body.type
        : newId.includes("MESA")
        ? "MESA"
        : "LAMP";

    const updatedDevice: SurgicalDevice = {
      id: newId,
      type,
      pin,
      pair: (body.pair ?? data.devices[index].pair ?? "").trim() || (type === "MESA" ? "Individual" : "Personalizado"),
    };

    const nextDevices = [...data.devices];
    nextDevices[index] = updatedDevice;

    const updated: DevicesFile = {
      updatedAt: new Date().toISOString(),
      devices: nextDevices,
    };

    await writeRepoJson("data/devices.json", updated, `Editar equipo ${newId}`, sha);
    return NextResponse.json({ ok: true, device: updatedDevice, updatedAt: updated.updatedAt });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error editando equipo";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const session = await getCurrentSession();
  if (!session || session.role !== "admin") {
    return NextResponse.json({ error: "Solo el Administrador puede eliminar equipos." }, { status: 403 });
  }

  try {
    const { searchParams } = new URL(request.url);
    const id = (searchParams.get("id") || "").trim().toUpperCase();
    if (!id) {
      return NextResponse.json({ error: "Falta el ID del equipo." }, { status: 400 });
    }

    const { data, sha } = await readRepoJson<DevicesFile>("data/devices.json");
    const filtered = data.devices.filter((d) => d.id.toUpperCase() !== id);
    if (filtered.length === data.devices.length) {
      return NextResponse.json({ error: "Equipo no encontrado." }, { status: 404 });
    }

    const updated: DevicesFile = {
      updatedAt: new Date().toISOString(),
      devices: filtered,
    };

    await writeRepoJson("data/devices.json", updated, `Eliminar equipo ${id}`, sha);
    return NextResponse.json({ ok: true, updatedAt: updated.updatedAt });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Error eliminando equipo";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
