"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Copy,
  Cpu,
  DownloadCloud,
  Edit3,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Trash2,
  Users,
  X,
} from "lucide-react";
import type {
  DeviceType,
  GitHubReleaseItem,
  SurgicalDevice,
  VersionManifest,
} from "@/lib/types";

interface CurrentUser {
  username: string;
  role: "admin" | "viewer";
}

interface ViewerRow {
  id: string;
  username: string;
  role: "viewer";
  createdAt: string;
}

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<CurrentUser | null>(null);
  const [githubConnected, setGithubConnected] = useState(false);
  const [tab, setTab] = useState<"devices" | "users" | "ota">("devices");
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; type: "ok" | "err" } | null>(null);

  // Equipos
  const [devices, setDevices] = useState<SurgicalDevice[]>([]);
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<"ALL" | DeviceType>("ALL");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Modal Equipo (Admin)
  const [modalOpen, setModalOpen] = useState(false);
  const [editingOriginalId, setEditingOriginalId] = useState<string | null>(null);
  const [formId, setFormId] = useState("");
  const [formType, setFormType] = useState<DeviceType>("LAMP");
  const [formPin, setFormPin] = useState("");
  const [formPair, setFormPair] = useState("");
  const [savingDevice, setSavingDevice] = useState(false);

  // Usuarios (Admin)
  const [users, setUsers] = useState<ViewerRow[]>([]);
  const [newUsername, setNewUsername] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [savingUser, setSavingUser] = useState(false);

  // OTA (Admin)
  const [currentVersion, setCurrentVersion] = useState<VersionManifest | null>(null);
  const [releases, setReleases] = useState<GitHubReleaseItem[]>([]);
  const [otaVersion, setOtaVersion] = useState("");
  const [otaTag, setOtaTag] = useState("");
  const [otaAssetId, setOtaAssetId] = useState<number | null>(null);
  const [otaApkUrl, setOtaApkUrl] = useState("");
  const [otaSha256, setOtaSha256] = useState("");
  const [otaNotes, setOtaNotes] = useState("");
  const [publishingOta, setPublishingOta] = useState(false);

  const showToast = useCallback((msg: string, type: "ok" | "err" = "ok") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const loadDevices = useCallback(async () => {
    const res = await fetch("/api/devices", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setDevices(data.devices || []);
    }
  }, []);

  const loadUsers = useCallback(async () => {
    const res = await fetch("/api/users", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setUsers(data.users || []);
    }
  }, []);

  const loadOta = useCallback(async () => {
    const res = await fetch("/api/ota/releases", { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      setCurrentVersion(data.currentVersion || null);
      setReleases(data.releases || []);
    }
  }, []);

  useEffect(() => {
    async function init() {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (!res.ok) {
          router.replace("/login");
          return;
        }
        const me = await res.json();
        setUser(me.user);
        setGithubConnected(Boolean(me.githubConnected));
        await loadDevices();
        if (me.user.role === "admin") {
          await Promise.all([loadUsers(), loadOta()]);
        }
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [router, loadDevices, loadUsers, loadOta]);

  const isAdmin = user?.role === "admin";

  const filteredDevices = useMemo(() => {
    const q = search.trim().toUpperCase();
    return devices.filter((d) => {
      if (typeFilter !== "ALL" && d.type !== typeFilter) return false;
      if (!q) return true;
      return (
        d.id.toUpperCase().includes(q) ||
        d.type.toUpperCase().includes(q) ||
        d.pin.includes(q) ||
        (d.pair || "").toUpperCase().includes(q)
      );
    });
  }, [devices, search, typeFilter]);

  const lampCount = useMemo(() => devices.filter((d) => d.type === "LAMP").length, [devices]);
  const mesaCount = useMemo(() => devices.filter((d) => d.type === "MESA").length, [devices]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  function handleCopyPin(id: string, pin: string) {
    navigator.clipboard.writeText(pin);
    setCopiedId(id);
    showToast(`PIN de ${id} copiado`);
    setTimeout(() => setCopiedId(null), 1500);
  }

  function openAddModal() {
    setEditingOriginalId(null);
    setFormId("");
    setFormType("LAMP");
    setFormPin("");
    setFormPair("");
    setModalOpen(true);
  }

  function openEditModal(d: SurgicalDevice) {
    setEditingOriginalId(d.id);
    setFormId(d.id);
    setFormType(d.type);
    setFormPin(d.pin);
    setFormPair(d.pair || "");
    setModalOpen(true);
  }

  async function handleSaveDevice(e: React.FormEvent) {
    e.preventDefault();
    setSavingDevice(true);
    try {
      const method = editingOriginalId ? "PUT" : "POST";
      const res = await fetch("/api/devices", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          originalId: editingOriginalId,
          id: formId,
          type: formType,
          pin: formPin,
          pair: formPair,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Error guardando equipo", "err");
        return;
      }
      setModalOpen(false);
      await loadDevices();
      showToast(editingOriginalId ? "Equipo actualizado" : "Equipo agregado");
    } finally {
      setSavingDevice(false);
    }
  }

  async function handleDeleteDevice(id: string) {
    if (!confirm(`¿Eliminar el equipo ${id}?`)) return;
    const res = await fetch(`/api/devices?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Error eliminando equipo", "err");
      return;
    }
    await loadDevices();
    showToast(`Equipo ${id} eliminado`);
  }

  async function handleCreateUser(e: React.FormEvent) {
    e.preventDefault();
    setSavingUser(true);
    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: newUsername, password: newPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Error creando usuario", "err");
        return;
      }
      setNewUsername("");
      setNewPassword("");
      await loadUsers();
      showToast(`Usuario "${data.user.username}" creado (solo lectura)`);
    } finally {
      setSavingUser(false);
    }
  }

  async function handleDeleteUser(u: ViewerRow) {
    if (!confirm(`¿Revocar acceso a "${u.username}"?`)) return;
    const res = await fetch(`/api/users?id=${encodeURIComponent(u.id)}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      showToast("Error revocando usuario", "err");
      return;
    }
    await loadUsers();
    showToast(`Acceso revocado para ${u.username}`);
  }

  function selectRelease(rel: GitHubReleaseItem) {
    const cleanVer = rel.tagName.replace(/^v/i, "");
    const apk = rel.assets[0];
    setOtaVersion(cleanVer);
    setOtaTag(rel.tagName);
    setOtaAssetId(apk ? apk.id : null);
    setOtaApkUrl(apk ? apk.browserDownloadUrl : "");
    setOtaNotes(rel.body || `Actualización ${rel.tagName}`);
    showToast(`Release ${rel.tagName} seleccionado. Pegue el SHA-256 del APK.`);
  }

  async function handlePublishOta(e: React.FormEvent) {
    e.preventDefault();
    setPublishingOta(true);
    try {
      const res = await fetch("/api/ota/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          version: otaVersion,
          releaseTag: otaTag,
          assetId: otaAssetId,
          apkUrl: otaApkUrl,
          sha256: otaSha256,
          notes: otaNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        showToast(data.error || "Error publicando OTA", "err");
        return;
      }
      setCurrentVersion(data.manifest);
      showToast(`Actualización v${data.manifest.version} publicada en dispositivos.`);
    } finally {
      setPublishingOta(false);
    }
  }

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center text-slate-400">
        Cargando panel Surgical Team...
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      {/* HEADER */}
      <header className="bg-[#0E1218] border-b border-white/10 sticky top-0 z-20">
        <div className="max-w-6xl mx-auto px-4 py-3.5 flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="px-3 py-1.5 rounded-lg bg-imss text-white font-extrabold text-xs tracking-wider">
              IMSS BIENESTAR
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-wide text-white leading-tight">
                SURGICAL TEAM
              </h1>
              <p className="text-[11px] text-gold font-semibold">
                Quirófano Automatizado • {githubConnected ? "GitHub DB Activa" : "Modo Local JSON"}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-full border ${
                isAdmin
                  ? "bg-imss/20 border-imss text-emerald-300"
                  : "bg-gold/15 border-gold/40 text-amber-200"
              }`}
            >
              <Shield className="w-3.5 h-3.5" />
              {user.username} ({isAdmin ? "Admin" : "Solo Lectura"})
            </span>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-lg bg-slateCard hover:bg-slate-700 border border-white/10 text-slate-200 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Salir
            </button>
          </div>
        </div>
      </header>

      {/* TOAST */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-xl text-sm font-semibold shadow-2xl border ${
            toast.type === "ok"
              ? "bg-imss border-emerald-400/40 text-white"
              : "bg-crimson border-red-400/40 text-white"
          }`}
        >
          {toast.msg}
        </div>
      )}

      {/* CONTENT */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-6 space-y-6">
        {/* TABS */}
        <div className="flex flex-wrap items-center gap-2 border-b border-white/10 pb-3">
          <button
            onClick={() => setTab("devices")}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-colors ${
              tab === "devices"
                ? "bg-imss text-white"
                : "bg-slateCard/70 text-slate-300 hover:bg-slateCard"
            }`}
          >
            <Cpu className="w-4 h-4" />
            Equipos ({devices.length})
          </button>

          {isAdmin && (
            <>
              <button
                onClick={() => setTab("users")}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-colors ${
                  tab === "users"
                    ? "bg-imss text-white"
                    : "bg-slateCard/70 text-slate-300 hover:bg-slateCard"
                }`}
              >
                <Users className="w-4 h-4" />
                Usuarios ({users.length})
              </button>

              <button
                onClick={() => setTab("ota")}
                className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-colors ${
                  tab === "ota"
                    ? "bg-imss text-white"
                    : "bg-slateCard/70 text-slate-300 hover:bg-slateCard"
                }`}
              >
                <DownloadCloud className="w-4 h-4" />
                Actualizaciones OTA
              </button>
            </>
          )}
        </div>

        {/* ==================== PESTAÑA 1: EQUIPOS ==================== */}
        {tab === "devices" && (
          <section className="space-y-4">
            {/* Resumen */}
            <div className="grid grid-cols-3 gap-3">
              <div className="bg-slateCard border border-white/10 rounded-xl p-4">
                <div className="text-xs text-slate-400 uppercase font-semibold">Total Equipos</div>
                <div className="text-2xl font-extrabold text-white mt-1">{devices.length}</div>
              </div>
              <div className="bg-slateCard border border-white/10 rounded-xl p-4">
                <div className="text-xs text-slate-400 uppercase font-semibold">Lámparas</div>
                <div className="text-2xl font-extrabold text-emerald-400 mt-1">{lampCount}</div>
              </div>
              <div className="bg-slateCard border border-white/10 rounded-xl p-4">
                <div className="text-xs text-slate-400 uppercase font-semibold">Mesas</div>
                <div className="text-2xl font-extrabold text-gold mt-1">{mesaCount}</div>
              </div>
            </div>

            {/* Buscador + Filtros + Botón Agregar (Admin) */}
            <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar por ID (LAMP_RP_01, MESA_RP_01) o PIN..."
                  className="w-full bg-slateSurface border border-white/10 rounded-xl pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-imssBright"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {(["ALL", "LAMP", "MESA"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setTypeFilter(t)}
                    className={`px-3 py-2 rounded-lg text-xs font-bold border transition-colors ${
                      typeFilter === t
                        ? "bg-gold/20 border-gold text-amber-200"
                        : "bg-slateSurface border-white/10 text-slate-300 hover:bg-slateCard"
                    }`}
                  >
                    {t === "ALL" ? "Todos" : t === "LAMP" ? "Lámparas" : "Mesas"}
                  </button>
                ))}

                {isAdmin && (
                  <button
                    onClick={openAddModal}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-imss hover:bg-imssBright text-white text-xs font-bold shadow"
                  >
                    <Plus className="w-4 h-4" />
                    Agregar equipo
                  </button>
                )}
              </div>
            </div>

            {/* Tabla Responsiva */}
            <div className="bg-slateCard border border-white/10 rounded-2xl overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slateSurface text-slate-400 text-xs uppercase tracking-wider border-b border-white/10">
                      <th className="py-3 px-4">ID Equipo</th>
                      <th className="py-3 px-4">Tipo</th>
                      <th className="py-3 px-4">Grupo / Par</th>
                      <th className="py-3 px-4">PIN</th>
                      <th className="py-3 px-4 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-sm">
                    {filteredDevices.map((d) => (
                      <tr key={d.id} className="hover:bg-white/[0.03] transition-colors">
                        <td className="py-3 px-4 font-bold text-white font-mono">{d.id}</td>
                        <td className="py-3 px-4">
                          <span
                            className={`text-xs font-bold px-2.5 py-1 rounded-full ${
                              d.type === "LAMP"
                                ? "bg-imss/25 text-emerald-300"
                                : "bg-gold/20 text-amber-200"
                            }`}
                          >
                            {d.type === "LAMP" ? "LÁMPARA" : "MESA"}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-400 text-xs">{d.pair || "—"}</td>
                        <td className="py-3 px-4 font-mono font-bold text-gold tracking-widest">
                          {d.pin}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => handleCopyPin(d.id, d.pin)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slateSurface hover:bg-slate-700 border border-white/10 text-xs font-semibold text-slate-200"
                              title="Copiar PIN"
                            >
                              {copiedId === d.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                              ) : (
                                <Copy className="w-3.5 h-3.5 text-gold" />
                              )}
                              Copiar
                            </button>

                            {isAdmin && (
                              <>
                                <button
                                  onClick={() => openEditModal(d)}
                                  className="p-1.5 rounded-lg bg-slateSurface hover:bg-slate-700 border border-white/10 text-slate-200"
                                  title="Editar"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  onClick={() => handleDeleteDevice(d.id)}
                                  className="p-1.5 rounded-lg bg-crimson/30 hover:bg-crimson/60 border border-red-500/30 text-red-200"
                                  title="Eliminar"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                    {filteredDevices.length === 0 && (
                      <tr>
                        <td colSpan={5} className="py-8 text-center text-slate-400">
                          No se encontraron equipos con ese filtro.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* ==================== PESTAÑA 2: USUARIOS (SOLO ADMIN) ==================== */}
        {tab === "users" && isAdmin && (
          <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <form
              onSubmit={handleCreateUser}
              className="bg-slateCard border border-white/10 rounded-2xl p-5 space-y-4 h-fit"
            >
              <h2 className="text-base font-extrabold text-white">
                Crear Usuario (Solo Lectura)
              </h2>
              <p className="text-xs text-slate-400">
                Estos usuarios únicamente podrán consultar y copiar las contraseñas de los equipos.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  Usuario
                </label>
                <input
                  type="text"
                  required
                  value={newUsername}
                  onChange={(e) => setNewUsername(e.target.value)}
                  placeholder="Ej. biomedica01"
                  className="w-full bg-slateBg border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-imssBright"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  Contraseña (mín. 4 caracteres)
                </label>
                <input
                  type="text"
                  required
                  minLength={4}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Contraseña de acceso"
                  className="w-full bg-slateBg border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-imssBright"
                />
              </div>

              <button
                type="submit"
                disabled={savingUser}
                className="w-full bg-imss hover:bg-imssBright disabled:opacity-50 text-white font-bold py-2.5 rounded-xl text-sm"
              >
                {savingUser ? "Guardando..." : "Crear usuario"}
              </button>
            </form>

            <div className="lg:col-span-2 bg-slateCard border border-white/10 rounded-2xl overflow-hidden">
              <div className="p-4 border-b border-white/10 flex items-center justify-between">
                <h2 className="text-base font-extrabold text-white">
                  Accesos de Solo Lectura Activos
                </h2>
                <span className="text-xs text-slate-400">{users.length} registrados</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slateSurface text-slate-400 text-xs uppercase border-b border-white/10">
                      <th className="py-3 px-4">Usuario</th>
                      <th className="py-3 px-4">Rol</th>
                      <th className="py-3 px-4">Creado</th>
                      <th className="py-3 px-4 text-right">Revocar</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 text-sm">
                    {users.map((u) => (
                      <tr key={u.id}>
                        <td className="py-3 px-4 font-bold text-white">{u.username}</td>
                        <td className="py-3 px-4">
                          <span className="text-xs px-2.5 py-1 rounded-full bg-gold/20 text-amber-200 font-bold">
                            Solo Lectura
                          </span>
                        </td>
                        <td className="py-3 px-4 text-xs text-slate-400">
                          {new Date(u.createdAt).toLocaleDateString("es-MX")}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            onClick={() => handleDeleteUser(u)}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-crimson/35 hover:bg-crimson/65 border border-red-500/30 text-xs font-bold text-red-200"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Eliminar
                          </button>
                        </td>
                      </tr>
                    ))}
                    {users.length === 0 && (
                      <tr>
                        <td colSpan={4} className="py-8 text-center text-slate-400">
                          Aún no hay usuarios de solo lectura creados.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* ==================== PESTAÑA 3: ACTUALIZACIONES OTA (SOLO ADMIN) ==================== */}
        {tab === "ota" && isAdmin && (
          <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Versión actual + Releases de GitHub */}
            <div className="space-y-5">
              <div className="bg-slateCard border border-white/10 rounded-2xl p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-extrabold text-white">
                    Versión Activa en Dispositivos
                  </h2>
                  <span className="px-3 py-1 rounded-full bg-imss/25 border border-imss text-emerald-300 text-xs font-extrabold">
                    v{currentVersion?.version || "1.0.0"}
                  </span>
                </div>
                <p className="text-xs text-slate-300">
                  {currentVersion?.notes || "Sin notas publicadas."}
                </p>
                <div className="text-[11px] font-mono text-slate-400 break-all bg-slateBg p-2.5 rounded-lg border border-white/5">
                  SHA-256: {currentVersion?.sha256 || "Sin publicar"}
                </div>
              </div>

              <div className="bg-slateCard border border-white/10 rounded-2xl p-5 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="text-base font-extrabold text-white">
                    Últimos GitHub Releases (.apk)
                  </h2>
                  <button
                    onClick={loadOta}
                    className="inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1.5 rounded-lg bg-slateSurface hover:bg-slate-700 border border-white/10 text-slate-200"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Recargar
                  </button>
                </div>

                {releases.length === 0 ? (
                  <p className="text-xs text-slate-400">
                    No se detectaron Releases con archivo .apk todavía. Sube tu APK en GitHub → Releases y presiona Recargar.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {releases.map((r) => (
                      <div
                        key={r.id}
                        className="bg-slateBg border border-white/10 rounded-xl p-3 flex items-center justify-between gap-3"
                      >
                        <div>
                          <div className="text-sm font-bold text-white">
                            {r.name} <span className="text-gold text-xs">({r.tagName})</span>
                          </div>
                          <div className="text-xs text-slate-400">
                            {r.assets.length > 0
                              ? `${r.assets[0].name} (${(r.assets[0].size / 1024 / 1024).toFixed(1)} MB)`
                              : "Sin archivo .apk adjunto"}
                          </div>
                        </div>
                        <button
                          onClick={() => selectRelease(r)}
                          disabled={r.assets.length === 0}
                          className="px-3 py-1.5 rounded-lg bg-imss hover:bg-imssBright disabled:opacity-40 text-xs font-bold text-white"
                        >
                          Usar
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Publicar actualización en version.json */}
            <form
              onSubmit={handlePublishOta}
              className="bg-slateCard border border-white/10 rounded-2xl p-5 space-y-4 h-fit"
            >
              <h2 className="text-base font-extrabold text-white">
                Publicar Actualización OTA Segura
              </h2>
              <p className="text-xs text-slate-400">
                Actualiza <code className="text-gold">data/version.json</code>. Las tablets verificarán el hash SHA-256 antes de abrir el instalador Android.
              </p>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    Versión (ej. 1.1.0)
                  </label>
                  <input
                    type="text"
                    required
                    value={otaVersion}
                    onChange={(e) => setOtaVersion(e.target.value)}
                    placeholder="1.1.0"
                    className="w-full bg-slateBg border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-400 mb-1">
                    Tag de GitHub Release
                  </label>
                  <input
                    type="text"
                    required
                    value={otaTag}
                    onChange={(e) => setOtaTag(e.target.value)}
                    placeholder="v1.1.0"
                    className="w-full bg-slateBg border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  URL del APK en GitHub Releases {otaAssetId ? `(Asset ID #${otaAssetId})` : ""}
                </label>
                <input
                  type="url"
                  value={otaApkUrl}
                  onChange={(e) => setOtaApkUrl(e.target.value)}
                  placeholder="https://github.com/.../releases/download/v1.1.0/SurgicalTeam-release.apk"
                  className="w-full bg-slateBg border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-white font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  Hash SHA-256 del APK (64 caracteres hex)
                </label>
                <input
                  type="text"
                  required
                  value={otaSha256}
                  onChange={(e) => setOtaSha256(e.target.value)}
                  placeholder="Pegue el SHA-256 generado en PowerShell"
                  className="w-full bg-slateBg border border-white/10 rounded-xl px-3.5 py-2.5 text-xs text-gold font-mono"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  Notas de la actualización
                </label>
                <textarea
                  rows={3}
                  value={otaNotes}
                  onChange={(e) => setOtaNotes(e.target.value)}
                  placeholder="Mejoras de estabilidad BLE, ajustes de interfaz..."
                  className="w-full bg-slateBg border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white"
                />
              </div>

              <button
                type="submit"
                disabled={publishingOta}
                className="w-full bg-imss hover:bg-imssBright disabled:opacity-50 text-white font-extrabold py-3 rounded-xl text-sm shadow-lg"
              >
                {publishingOta ? "Publicando en GitHub..." : "Actualizar app en dispositivos"}
              </button>
            </form>
          </section>
        )}
      </main>

      {/* MODAL AGREGAR / EDITAR EQUIPO */}
      {modalOpen && isAdmin && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveDevice}
            className="w-full max-w-md bg-slateCard border border-white/15 rounded-2xl p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-extrabold text-white">
                {editingOriginalId ? `Editar ${editingOriginalId}` : "Agregar Nuevo Equipo"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 rounded-lg hover:bg-white/10 text-slate-400"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">
                ID Bluetooth del Equipo
              </label>
              <input
                type="text"
                required
                value={formId}
                onChange={(e) => setFormId(e.target.value.toUpperCase())}
                placeholder="Ej. LAMP_RP_21 o MESA_RP_11"
                className="w-full bg-slateBg border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white font-mono"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  Tipo
                </label>
                <select
                  value={formType}
                  onChange={(e) => setFormType(e.target.value as DeviceType)}
                  className="w-full bg-slateBg border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white"
                >
                  <option value="LAMP">Lámpara (LAMP)</option>
                  <option value="MESA">Mesa (MESA)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-400 mb-1">
                  PIN (4 dígitos)
                </label>
                <input
                  type="text"
                  required
                  value={formPin}
                  onChange={(e) => setFormPin(e.target.value)}
                  placeholder="1234"
                  className="w-full bg-slateBg border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-gold font-mono font-bold"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-400 mb-1">
                Grupo / Par (opcional)
              </label>
              <input
                type="text"
                value={formPair}
                onChange={(e) => setFormPair(e.target.value)}
                placeholder="Ej. Par 21-22 o Individual"
                className="w-full bg-slateBg border border-white/10 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-slateSurface text-slate-300 text-sm font-semibold"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={savingDevice}
                className="px-5 py-2 rounded-xl bg-imss hover:bg-imssBright text-white text-sm font-bold"
              >
                {savingDevice ? "Guardando..." : "Guardar"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
