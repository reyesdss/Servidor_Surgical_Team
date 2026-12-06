# Servidor Surgical Team (GitHub Pages)

Panel web estático de administración para el **Quirófano Automatizado "Surgical Team"** (IMSS Bienestar / BIRMEX).
Funciona 100% en **GitHub Pages** (HTML + CSS + JS puro, sin servidores externos, sin Vercel, sin Firebase ni compilación).

- **Repositorio:** `https://github.com/reyesdss/Servidor_Surgical_Team`
- **URL pública:** `https://reyesdss.github.io/Servidor_Surgical_Team/`

## Estructura de archivos
- `index.html`, `styles.css`, `app.js` — Panel web completo (Login, Equipos, Usuarios y Actualizaciones OTA).
- `equipos.json` — Base de datos de lámparas y mesas con sus PINs (leída directamente por la app Flutter).
- `usuarios.json` — Usuarios de solo lectura creados por el administrador.
- `version.json` — Manifiesto OTA con versión, URL del APK en GitHub Releases y hash SHA-256.
- `.nojekyll` — Desactiva el procesamiento Jekyll en GitHub Pages.

## Cómo publicar en GitHub Pages
1. Sube todo el contenido de esta carpeta a la rama `main` de `https://github.com/reyesdss/Servidor_Surgical_Team`.
2. En GitHub ve a **Settings → Pages → Build and deployment**:
   - **Source:** `Deploy from a branch`
   - **Branch:** `main` / `/ (root)`
3. Guarda y espera 1 minuto. Tu panel quedará activo en:
   `https://reyesdss.github.io/Servidor_Surgical_Team/`

## Acceso de Administrador y Token de GitHub
- **Usuario:** `Reyes`
- **Contraseña:** `220821`
- La primera vez que inicies sesión como Administrador, el panel te pedirá tu **GitHub Personal Access Token** (con permiso de lectura/escritura en `Contents` para el repositorio `Servidor_Surgical_Team`).
- El token se guarda **únicamente en el `localStorage` de tu navegador**; nunca se escribe en el código ni se sube a GitHub.

## Flujo de Actualización OTA
1. Compila tu APK firmado (`Surgical Team-release.apk`) usando `keystore/surgical_team.jks`.
2. Crea un nuevo **Release** en GitHub (`Releases → Draft a new release`) y adjunta el APK.
3. Entra al panel como Administrador → pestaña **Actualizaciones OTA**:
   - Selecciona el Release detectado (o pega la URL del APK).
   - Opcionalmente arrastra tu archivo `.apk` local al calculador para generar el **SHA-256** al instante.
   - Presiona **"Actualizar app en dispositivos"**.
4. La próxima vez que una tablet con internet abra **Surgical Team**, descargará automáticamente `equipos.json` y mostrará el aviso flotante de actualización validando el SHA-256 antes de instalar.
