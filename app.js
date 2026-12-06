(() => {
  // ==================== CONFIGURACIÓN DEL REPOSITORIO ====================
  const GITHUB_OWNER = 'reyesdss';
  const GITHUB_REPO = 'Servidor_Surgical_Team';
  const GITHUB_BRANCH = 'main';

  // Administrador único
  const ADMIN_USER = 'Reyes';
  const ADMIN_PASS = '220821';

  const STORAGE_SESSION = 'surgical_panel_session_v1';
  const STORAGE_TOKEN = 'surgical_github_pat_v1';

  // ==================== ESTADO EN MEMORIA ====================
  let session = null; // { username, role: 'admin' | 'viewer' }
  let devicesData = { updatedAt: '', devices: [] };
  let usersData = { updatedAt: '', users: [] };
  let versionData = { version: '1.0.0', releaseTag: '', apkUrl: '', sha256: '', notes: '', publishedAt: '' };
  let cachedReleases = [];
  let activeFilter = 'ALL';
  let searchQuery = '';

  // ==================== UTILIDADES ====================
  const $ = (id) => document.getElementById(id);

  function showToast(msg, isError = false) {
    const el = $('toast');
    el.textContent = msg;
    el.className = isError ? 'toast error' : 'toast';
    el.classList.remove('hidden');
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => el.classList.add('hidden'), 3600);
  }

  function getToken() {
    return (localStorage.getItem(STORAGE_TOKEN) || '').trim();
  }

  function setToken(token) {
    if (token && token.trim()) {
      localStorage.setItem(STORAGE_TOKEN, token.trim());
    } else {
      localStorage.removeItem(STORAGE_TOKEN);
    }
    updateTokenBanner();
  }

  function updateTokenBanner() {
    const banner = $('tokenBanner');
    if (session && session.role === 'admin' && !getToken()) {
      banner.classList.remove('hidden');
    } else {
      banner.classList.add('hidden');
    }
  }

  function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    bytes.forEach((b) => (binary += String.fromCharCode(b)));
    return btoa(binary);
  }

  function base64ToUtf8(b64) {
    const binary = atob(b64.replace(/\n/g, ''));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function escapeHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  async function sha256HexFromBuffer(buffer) {
    const hashBuffer = await crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(hashBuffer))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }

  // ==================== LECTURA Y ESCRITURA GITHUB / PAGES ====================
  async function readJsonFile(filename) {
    const token = getToken();
    // Si el admin tiene token, leemos desde la API de GitHub para ver cambios al instante sin esperar rebuild de Pages
    if (session && session.role === 'admin' && token) {
      try {
        const apiUrl = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${filename}?ref=${GITHUB_BRANCH}&t=${Date.now()}`;
        const res = await fetch(apiUrl, {
          headers: {
            Accept: 'application/vnd.github+json',
            Authorization: `Bearer ${token}`,
          },
          cache: 'no-store',
        });
        if (res.ok) {
          const payload = await res.json();
          return JSON.parse(base64ToUtf8(payload.content));
        }
      } catch (_) {
        // Fallback a archivo estático relativo
      }
    }

    const res = await fetch(`./${filename}?t=${Date.now()}`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`No se pudo cargar ${filename} (HTTP ${res.status})`);
    return res.json();
  }

  async function writeJsonFile(filename, dataObject, commitMessage) {
    const token = getToken();
    if (!token) {
      openTokenModal();
      throw new Error('Configura tu Personal Access Token de GitHub para guardar cambios.');
    }

    const apiUrl = `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/contents/${filename}`;
    const headers = {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    };

    // 1. Obtener SHA actual del archivo
    let currentSha = undefined;
    const getRes = await fetch(`${apiUrl}?ref=${GITHUB_BRANCH}&t=${Date.now()}`, {
      headers,
      cache: 'no-store',
    });

    if (getRes.ok) {
      const existing = await getRes.json();
      currentSha = existing.sha;
    } else if (getRes.status === 401 || getRes.status === 403) {
      throw new Error('Token de GitHub inválido o sin permisos de escritura en Contents.');
    } else if (getRes.status !== 404) {
      throw new Error(`Error consultando ${filename} en GitHub (HTTP ${getRes.status}).`);
    }

    // 2. Guardar JSON formateado
    const contentText = JSON.stringify(dataObject, null, 2) + '\n';
    const body = {
      message: commitMessage,
      content: utf8ToBase64(contentText),
      branch: GITHUB_BRANCH,
    };
    if (currentSha) body.sha = currentSha;

    const putRes = await fetch(apiUrl, {
      method: 'PUT',
      headers,
      body: JSON.stringify(body),
    });

    if (!putRes.ok) {
      const errData = await putRes.json().catch(() => ({}));
      throw new Error(errData.message || `Error guardando ${filename} (HTTP ${putRes.status})`);
    }
    return putRes.json();
  }

  // ==================== LOGIN & SESIÓN ====================
  async function handleLogin(e) {
    e.preventDefault();
    const user = $('loginUser').value.trim();
    const pass = $('loginPass').value;
    const errBox = $('loginError');
    errBox.classList.add('hidden');

    if (user === ADMIN_USER && pass === ADMIN_PASS) {
      session = { username: ADMIN_USER, role: 'admin' };
      sessionStorage.setItem(STORAGE_SESSION, JSON.stringify(session));
      await enterApp(true);
      return;
    }

    // Validar contra usuarios.json (solo lectura)
    try {
      const data = await readJsonFile('usuarios.json');
      const list = Array.isArray(data.users) ? data.users : [];
      const found = list.find(
        (u) => u.username === user && u.password === pass
      );
      if (found) {
        session = { username: found.username, role: 'viewer' };
        sessionStorage.setItem(STORAGE_SESSION, JSON.stringify(session));
        await enterApp(false);
        return;
      }
    } catch (err) {
      errBox.textContent = 'No se pudo verificar usuarios.json: ' + err.message;
      errBox.classList.remove('hidden');
      return;
    }

    errBox.textContent = 'Usuario o contraseña incorrectos.';
    errBox.classList.remove('hidden');
  }

  async function enterApp(justLoggedIn = false) {
    $('loginView').classList.add('hidden');
    $('appView').classList.remove('hidden');

    const isAdmin = session.role === 'admin';
    const badge = $('roleBadge');
    badge.textContent = isAdmin
      ? `Administrador · ${session.username}`
      : `Solo lectura · ${session.username}`;
    badge.className = `role-pill ${isAdmin ? 'admin' : 'viewer'}`;

    document.querySelectorAll('.admin-only').forEach((el) => {
      el.classList.toggle('hidden', !isAdmin);
    });
    $('tokenBtn').classList.toggle('hidden', !isAdmin);
    updateTokenBanner();

    switchTab('equipos');
    await loadAllData();

    // Si es Admin y no tiene token guardado, pedirlo la primera vez
    if (isAdmin && justLoggedIn && !getToken()) {
      openTokenModal();
    }
  }

  function logout() {
    session = null;
    sessionStorage.removeItem(STORAGE_SESSION);
    $('appView').classList.add('hidden');
    $('loginView').classList.remove('hidden');
    $('loginPass').value = '';
    $('loginError').classList.add('hidden');
  }

  // ==================== CARGA DE DATOS ====================
  async function loadAllData() {
    try {
      const [eq, us, ver] = await Promise.all([
        readJsonFile('equipos.json'),
        session.role === 'admin' ? readJsonFile('usuarios.json') : Promise.resolve({ users: [] }),
        session.role === 'admin' ? readJsonFile('version.json') : Promise.resolve(versionData),
      ]);

      devicesData = {
        updatedAt: eq.updatedAt || '',
        devices: Array.isArray(eq.devices) ? eq.devices : [],
      };
      renderDevices();

      if (session.role === 'admin') {
        usersData = {
          updatedAt: us.updatedAt || '',
          users: Array.isArray(us.users) ? us.users : [],
        };
        renderUsers();

        versionData = ver || versionData;
        renderOtaCurrent();
      }
    } catch (err) {
      showToast('Error cargando datos: ' + err.message, true);
    }
  }

  // ==================== TABS ====================
  function switchTab(tabName) {
    if (session.role !== 'admin' && tabName !== 'equipos') return;
    document.querySelectorAll('.tab-btn').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    document.querySelectorAll('.tab-panel').forEach((panel) => {
      panel.classList.toggle('hidden', panel.id !== `tab-${tabName}`);
    });
    if (tabName === 'ota' && cachedReleases.length === 0) {
      fetchGithubReleases(true);
    }
  }

  // ==================== TAB 1: EQUIPOS ====================
  function renderDevices() {
    const all = devicesData.devices;
    const lampsCount = all.filter((d) => d.type === 'LAMP').length;
    const mesasCount = all.filter((d) => d.type === 'MESA').length;

    $('statTotal').textContent = all.length;
    $('statLamps').textContent = lampsCount;
    $('statMesas').textContent = mesasCount;

    const q = searchQuery.trim().toUpperCase();
    const filtered = all.filter((d) => {
      if (activeFilter !== 'ALL' && d.type !== activeFilter) return false;
      if (!q) return true;
      return (
        (d.id || '').toUpperCase().includes(q) ||
        (d.type || '').toUpperCase().includes(q) ||
        (d.pairGroup || '').toUpperCase().includes(q)
      );
    });

    const isAdmin = session && session.role === 'admin';
    const tbody = $('devicesTbody');

    if (filtered.length === 0) {
      tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--text-muted);padding:28px;">No se encontraron equipos.</td></tr>`;
      return;
    }

    tbody.innerHTML = filtered
      .map((d) => {
        const safeId = escapeHtml(d.id);
        const safeType = escapeHtml(d.type);
        const safeGroup = escapeHtml(d.pairGroup || '—');
        const safePin = escapeHtml(d.pin);

        const adminBtns = isAdmin
          ? `<button class="btn btn-ghost btn-sm" data-edit="${safeId}" type="button">Editar</button>
             <button class="btn btn-danger btn-sm" data-del="${safeId}" type="button">Eliminar</button>`
          : '';

        return `
          <tr>
            <td style="font-weight:800;">${safeId}</td>
            <td><span class="type-badge ${safeType}">${safeType}</span></td>
            <td style="color:var(--text-muted);">${safeGroup}</td>
            <td><span class="pin-code">${safePin}</span></td>
            <td>
              <div class="actions-cell">
                <button class="btn btn-gold btn-sm" data-copy="${safePin}" type="button">Copiar PIN</button>
                ${adminBtns}
              </div>
            </td>
          </tr>`;
      })
      .join('');
  }

  function openDeviceModal(device = null) {
    $('deviceModalTitle').textContent = device ? `Editar ${device.id}` : 'Agregar equipo';
    $('deviceOriginalId').value = device ? device.id : '';
    $('deviceIdInput').value = device ? device.id : '';
    $('deviceTypeInput').value = device ? device.type : 'LAMP';
    $('devicePinInput').value = device ? device.pin : '';
    $('devicePairInput').value = device ? (device.pairGroup || '') : '';
    $('deviceModal').classList.remove('hidden');
  }

  function closeDeviceModal() {
    $('deviceModal').classList.add('hidden');
  }

  async function saveDevice(e) {
    e.preventDefault();
    const originalId = $('deviceOriginalId').value.trim().toUpperCase();
    const id = $('deviceIdInput').value.trim().toUpperCase();
    const type = $('deviceTypeInput').value;
    const pin = $('devicePinInput').value.trim();
    const pairGroup = $('devicePairInput').value.trim();

    if (!id || !pin) return;

    const btn = $('saveDeviceBtn');
    btn.disabled = true;
    btn.textContent = 'Guardando...';

    try {
      const next = [...devicesData.devices];
      const idx = next.findIndex((d) => d.id.toUpperCase() === (originalId || id));
      const entry = { id, type, pin };
      if (pairGroup) entry.pairGroup = pairGroup;

      if (originalId && idx >= 0) {
        next[idx] = entry;
      } else {
        if (next.some((d) => d.id.toUpperCase() === id)) {
          throw new Error(`El equipo ${id} ya existe.`);
        }
        next.push(entry);
      }

      const payload = {
        updatedAt: new Date().toISOString(),
        devices: next,
      };
      await writeJsonFile('equipos.json', payload, `Actualiza equipo ${id}`);
      devicesData = payload;
      renderDevices();
      closeDeviceModal();
      showToast(`Equipo ${id} guardado en GitHub.`);
    } catch (err) {
      showToast(err.message, true);
    } finally {
      btn.disabled = false;
      btn.textContent = 'Guardar equipo';
    }
  }

  async function deleteDevice(id) {
    if (!confirm(`¿Eliminar el equipo ${id} de equipos.json?`)) return;
    try {
      const next = devicesData.devices.filter((d) => d.id !== id);
      const payload = {
        updatedAt: new Date().toISOString(),
        devices: next,
      };
      await writeJsonFile('equipos.json', payload, `Elimina equipo ${id}`);
      devicesData = payload;
      renderDevices();
      showToast(`Equipo ${id} eliminado.`);
    } catch (err) {
      showToast(err.message, true);
    }
  }

  // ==================== TAB 2: USUARIOS (ADMIN) ====================
  function renderUsers() {
    const tbody = $('usersTbody');
    const list = usersData.users;
    if (list.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:24px;">No hay usuarios de solo lectura creados todavía.</td></tr>`;
      return;
    }

    tbody.innerHTML = list
      .map((u) => {
        const safeUser = escapeHtml(u.username);
        const dateStr = u.createdAt ? new Date(u.createdAt).toLocaleDateString('es-MX') : '—';
        return `
          <tr>
            <td style="font-weight:700;">${safeUser}</td>
            <td><span class="role-pill viewer">Solo lectura</span></td>
            <td style="color:var(--text-muted);">${dateStr}</td>
            <td>
              <button class="btn btn-danger btn-sm" data-del-user="${safeUser}" type="button">Eliminar</button>
            </td>
          </tr>`;
      })
      .join('');
  }

  async function createUser(e) {
    e.preventDefault();
    const username = $('newUsername').value.trim();
    const password = $('newUserPass').value.trim();
    if (!username || !password) return;

    if (username.toLowerCase() === ADMIN_USER.toLowerCase()) {
      showToast('No puedes usar el nombre del Administrador.', true);
      return;
    }

    if (usersData.users.some((u) => u.username.toLowerCase() === username.toLowerCase())) {
      showToast('Ese usuario ya existe.', true);
      return;
    }

    try {
      const next = [
        ...usersData.users,
        {
          username,
          password,
          role: 'viewer',
          createdAt: new Date().toISOString(),
        },
      ];
      const payload = {
        updatedAt: new Date().toISOString(),
        users: next,
      };
      await writeJsonFile('usuarios.json', payload, `Crea usuario ${username}`);
      usersData = payload;
      renderUsers();
      $('newUsername').value = '';
      $('newUserPass').value = '';
      showToast(`Usuario "${username}" creado.`);
    } catch (err) {
      showToast(err.message, true);
    }
  }

  async function deleteUser(username) {
    if (!confirm(`¿Revocar acceso al usuario "${username}"?`)) return;
    try {
      const next = usersData.users.filter((u) => u.username !== username);
      const payload = {
        updatedAt: new Date().toISOString(),
        users: next,
      };
      await writeJsonFile('usuarios.json', payload, `Revoca usuario ${username}`);
      usersData = payload;
      renderUsers();
      showToast(`Acceso revocado para "${username}".`);
    } catch (err) {
      showToast(err.message, true);
    }
  }

  // ==================== TAB 3: ACTUALIZACIONES OTA ====================
  function renderOtaCurrent() {
    $('curOtaVersion').textContent = versionData.version ? `v${versionData.version}` : '—';
    $('curOtaTag').textContent = versionData.releaseTag || '—';
    $('curOtaSha').textContent = versionData.sha256 || 'Sin SHA-256 configurado';
    $('curOtaDate').textContent = versionData.publishedAt
      ? new Date(versionData.publishedAt).toLocaleString('es-MX')
      : '—';

    if (!$('otaVersion').value && versionData.version) $('otaVersion').value = versionData.version;
    if (!$('otaTag').value && versionData.releaseTag) $('otaTag').value = versionData.releaseTag;
    if (!$('otaApkUrl').value && versionData.apkUrl) $('otaApkUrl').value = versionData.apkUrl;
    if (!$('otaSha256').value && versionData.sha256) $('otaSha256').value = versionData.sha256;
    if (!$('otaNotes').value && versionData.notes) $('otaNotes').value = versionData.notes;
  }

  async function fetchGithubReleases(silent = false) {
    const token = getToken();
    const headers = { Accept: 'application/vnd.github+json' };
    if (token) headers.Authorization = `Bearer ${token}`;

    try {
      const res = await fetch(
        `https://api.github.com/repos/${GITHUB_OWNER}/${GITHUB_REPO}/releases?per_page=10`,
        { headers, cache: 'no-store' }
      );
      if (!res.ok) throw new Error(`GitHub Releases HTTP ${res.status}`);
      cachedReleases = await res.json();

      const sel = $('releaseSelect');
      sel.innerHTML = `<option value="">— Selecciona un Release (${cachedReleases.length} encontrados) —</option>`;
      cachedReleases.forEach((rel, idx) => {
        const apk = (rel.assets || []).find((a) => a.name.toLowerCase().endsWith('.apk'));
        const label = `${rel.tag_name} — ${rel.name || 'Sin título'}${apk ? ` (${apk.name})` : ' (sin APK adjunto)'}`;
        const opt = document.createElement('option');
        opt.value = String(idx);
        opt.textContent = label;
        sel.appendChild(opt);
      });

      if (!silent) showToast(`Se detectaron ${cachedReleases.length} releases en GitHub.`);
    } catch (err) {
      if (!silent) showToast('No se pudieron leer releases: ' + err.message, true);
    }
  }

  function onReleaseSelected() {
    const idx = $('releaseSelect').value;
    if (idx === '') return;
    const rel = cachedReleases[Number(idx)];
    if (!rel) return;

    const cleanVersion = (rel.tag_name || '').replace(/^v/i, '');
    const apkAsset = (rel.assets || []).find((a) => a.name.toLowerCase().endsWith('.apk'));

    $('otaVersion').value = cleanVersion;
    $('otaTag').value = rel.tag_name || '';
    if (apkAsset) {
      $('otaApkUrl').value = apkAsset.browser_download_url;
    }
    if (rel.body) {
      $('otaNotes').value = rel.body.trim();
    }
    showToast('Datos del Release cargados. Verifica el SHA-256 antes de publicar.');
  }

  async function onLocalApkPicked(e) {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      showToast('Calculando SHA-256 del APK...');
      const buffer = await file.arrayBuffer();
      const hex = await sha256HexFromBuffer(buffer);
      $('otaSha256').value = hex;
      showToast('SHA-256 calculado correctamente.');
    } catch (err) {
      showToast('Error calculando SHA-256: ' + err.message, true);
    } finally {
      e.target.value = '';
    }
  }

  async function publishOta(e) {
    e.preventDefault();
    const version = $('otaVersion').value.trim();
    const releaseTag = $('otaTag').value.trim();
    const apkUrl = $('otaApkUrl').value.trim();
    const sha256 = $('otaSha256').value.trim().toLowerCase();
    const notes = $('otaNotes').value.trim();

    if (!/^[a-f0-9]{64}$/.test(sha256)) {
      showToast('El hash SHA-256 debe tener exactamente 64 caracteres hexadecimales.', true);
      return;
    }

    const btn = $('publishOtaBtn');
    btn.disabled = true;
    btn.textContent = 'Publicando actualización...';

    try {
      const payload = {
        version,
        releaseTag,
        apkUrl,
        sha256,
        notes,
        publishedAt: new Date().toISOString(),
      };
      await writeJsonFile('version.json', payload, `Publica OTA v${version}`);
      versionData = payload;
      renderOtaCurrent();
      showToast(`OTA v${version} publicada en version.json.`);
    } catch (err) {
      showToast(err.message, true);
    } finally {
      btn.disabled = false;
      btn.textContent = '🚀 Actualizar app en dispositivos';
    }
  }

  // ==================== MODAL TOKEN GITHUB ====================
  function openTokenModal() {
    $('githubTokenInput').value = getToken();
    $('tokenModal').classList.remove('hidden');
  }

  function closeTokenModal() {
    $('tokenModal').classList.add('hidden');
  }

  // ==================== EVENTOS ====================
  $('loginForm').addEventListener('submit', handleLogin);
  $('logoutBtn').addEventListener('click', logout);
  $('refreshBtn').addEventListener('click', () => {
    loadAllData().then(() => showToast('Datos actualizados.'));
  });

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  $('deviceSearch').addEventListener('input', (e) => {
    searchQuery = e.target.value;
    renderDevices();
  });

  document.querySelectorAll('.pill-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.filter;
      document.querySelectorAll('.pill-btn').forEach((b) =>
        b.classList.toggle('active', b === btn)
      );
      renderDevices();
    });
  });

  $('addDeviceBtn').addEventListener('click', () => openDeviceModal(null));
  $('cancelDeviceModal').addEventListener('click', closeDeviceModal);
  $('deviceForm').addEventListener('submit', saveDevice);

  $('devicesTbody').addEventListener('click', async (e) => {
    const copyPin = e.target.dataset.copy;
    const editId = e.target.dataset.edit;
    const delId = e.target.dataset.del;

    if (copyPin) {
      try {
        await navigator.clipboard.writeText(copyPin);
        showToast(`PIN ${copyPin} copiado al portapapeles.`);
      } catch (_) {
        showToast(`PIN: ${copyPin}`);
      }
      return;
    }

    if (editId) {
      const dev = devicesData.devices.find((d) => d.id === editId);
      if (dev) openDeviceModal(dev);
      return;
    }

    if (delId) {
      deleteDevice(delId);
    }
  });

  $('createUserForm').addEventListener('submit', createUser);
  $('usersTbody').addEventListener('click', (e) => {
    const username = e.target.dataset.delUser;
    if (username) deleteUser(username);
  });

  $('loadReleasesBtn').addEventListener('click', () => fetchGithubReleases(false));
  $('releaseSelect').addEventListener('change', onReleaseSelected);
  $('apkFileInput').addEventListener('change', onLocalApkPicked);
  $('otaForm').addEventListener('submit', publishOta);

  $('tokenBtn').addEventListener('click', openTokenModal);
  $('openTokenFromBanner').addEventListener('click', openTokenModal);
  $('cancelTokenModal').addEventListener('click', closeTokenModal);
  $('clearTokenBtn').addEventListener('click', () => {
    setToken('');
    closeTokenModal();
    showToast('Token eliminado de este navegador.');
  });
  $('tokenForm').addEventListener('submit', (e) => {
    e.preventDefault();
    setToken($('githubTokenInput').value);
    closeTokenModal();
    showToast('Token guardado únicamente en este navegador.');
    loadAllData();
  });

  // ==================== INICIO ====================
  const savedSession = sessionStorage.getItem(STORAGE_SESSION);
  if (savedSession) {
    try {
      session = JSON.parse(savedSession);
      if (session && session.username && session.role) {
        enterApp(false);
      }
    } catch (_) {
      sessionStorage.removeItem(STORAGE_SESSION);
    }
  }
})();
