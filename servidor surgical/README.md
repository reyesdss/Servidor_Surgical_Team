# Servidor Surgical Team — Panel de Administración y OTA

Sistema web completo en **Next.js (App Router)** para administrar equipos BLE (`LAMP_RP_XX`, `MESA_RP_XX`), usuarios de solo lectura y actualizaciones OTA seguras (con verificación **SHA-256**) para la app **Surgical Team**.

No requiere Firebase, Supabase ni bases de datos externas: todos los datos se almacenan en archivos JSON (`data/devices.json`, `data/users.json`, `data/version.json`) dentro de tu propio repositorio privado de GitHub.

---

## Despliegue rápido en 4 pasos (GitHub + Vercel)

### 1. Sube esta carpeta a un repositorio privado de GitHub
1. Crea un repositorio **privado** en GitHub (por ejemplo `servidor-surgical`).
2. Sube todo el contenido de esta carpeta `servidor surgical` a la rama `main`.

### 2. Crea tu Personal Access Token en GitHub
1. Ve a **GitHub → Settings → Developer settings → Personal access tokens → Fine-grained tokens** (o Classic).
2. Selecciona únicamente tu repositorio `servidor-surgical` y activa:
   * **Contents:** `Read and write`
   * **Metadata:** `Read-only`
3. Copia el token generado (`github_pat_...` o `ghp_...`).

### 3. Configura las Variables de Entorno en Vercel
Importa tu repositorio en [Vercel](https://vercel.com) y pega estas **5 variables** en **Settings → Environment Variables**:

| Variable | Valor |
|---|---|
| `GITHUB_TOKEN` | *(Tu token de GitHub del paso 2)* |
| `GITHUB_OWNER` | *(Tu usuario de GitHub)* |
| `GITHUB_REPO` | `servidor-surgical` *(o el nombre exacto de tu repo)* |
| `GITHUB_BRANCH` | `main` |
| `APP_API_KEY` | `st_live_ff0d649c192b5971514d3b24cd796b18891409d22e22dd41` |
| `SESSION_SECRET` | `23d937df84a34680a2b2401cf94c6d209e5294f2b4727bfed0055635cec98ec4` |

*(Si cambias `APP_API_KEY`, actualiza también la constante `kAppApiKey` en `lib/services/surgical_sync_service.dart` de tu app Flutter).*

### 4. Haz clic en **Deploy**
* Entra a tu URL de Vercel (ej. `https://servidor-surgical.vercel.app`).
* Inicia sesión como Administrador:
  * **Usuario:** `Reyes`
  * **Contraseña:** `220821`

---

## Cómo publicar una actualización OTA (APK)
1. Compila tu `SurgicalTeam-release.apk` firmado con tu llave privada (`D:\Escritorio\INTEGRADORA\keystore\surgical_team.jks`).
2. Obtén su hash SHA-256 en PowerShell:
   ```powershell
   (Get-FileHash 'D:\Escritorio\INTEGRADORA\SurgicalTeam-release.apk' -Algorithm SHA256).Hash.ToLower()
   ```
3. En tu repositorio de GitHub ve a **Releases → Draft a new release**, crea un tag (ej. `v1.1.0`), adjunta `SurgicalTeam-release.apk` y publica el Release.
4. En el panel web ve a la pestaña **Actualizaciones OTA**, selecciona el Release recién creado, pega el **SHA-256**, escribe las notas y presiona **"Actualizar app en dispositivos"**.
5. La próxima vez que las tablets tengan Wi-Fi, mostrarán automáticamente la ventana flotante **"Actualizar app"**, verificarán el SHA-256 antes de instalar y actualizarán conservando equipos y memorias.

---

## Endpoints de solo lectura para la App Android
* `GET /api/app/sync` *(requiere header `x-app-key`)* → devuelve lista de equipos + `version.json`.
* `GET /api/app/download` *(requiere header `x-app-key`)* → redirección firmada 302 al `.apk` del repositorio privado en GitHub Releases (sin exponer el token ni límite de tamaño en Vercel).
