/* ============================================================
   Fuengirola Rugby Club — App Logic (app.js)
   Multi-equipo, multi-rol: admin / coach / pending
   ============================================================ */

'use strict';

// ── Firebase Configuration ──────────────────────────────────
const firebaseConfig = {
  apiKey: "AIzaSyB-2Pb7LW7y8_N_MfmtehBsKe1zjzZvjM4",
  authDomain: "rugby-attendance-509fc.firebaseapp.com",
  databaseURL: "https://rugby-attendance-509fc-default-rtdb.europe-west1.firebasedatabase.app",
  projectId: "rugby-attendance-509fc",
  storageBucket: "rugby-attendance-509fc.firebasestorage.app",
  messagingSenderId: "346795737660",
  appId: "1:346795737660:web:f0cbee02d3e7e50c59b939"
};

let db   = null;
let auth = null;

try {
  firebase.initializeApp(firebaseConfig);
  db   = firebase.database();
  auth = firebase.auth();
  console.log('✅ Firebase initialized');
} catch (e) {
  console.error('Firebase init failed:', e);
}

// ── Constants ────────────────────────────────────────────────
const DB_CLUB = 'clubs/fuengirola-rc';

const TEAMS = [
  { id: 'senior-masculino', name: 'Senior Masculino', color: '#1565C0' },
  { id: 'senior-femenino',  name: 'Senior Femenino',  color: '#AD1457' },
  { id: 'm-18',             name: 'M-18',             color: '#00897B' },
  { id: 'm-16',             name: 'M-16',             color: '#F57F17' },
  { id: 'm-14',             name: 'M-14',             color: '#6A1B9A' },
  { id: 'm-12',             name: 'M-12',             color: '#2E7D32' },
  { id: 'm-10',             name: 'M-10',             color: '#E65100' },
  { id: 'm-8',              name: 'M-8',              color: '#37474F' },
  { id: 'm-6',              name: 'M-6',              color: '#C62828' },
];

const STATUSES = ['present', 'sick', 'injured', 'travel', 'study', 'unknown'];

const STATUS_EMOJI = {
  present: '✅', sick: '🤕', injured: '🤕', travel: '✈️', study: '📚', unknown: '❓',
};

const DEFAULT_SESSIONS = [
  { days: [1, 3], start: 18, end: 20, label: 'Lun/Mié 18:00–20:00' },
  { days: [5],    start: 20, end: 21, label: 'Vie 20:00–21:00' },
];

// ── State ────────────────────────────────────────────────────
let currentUser    = null;
let userProfile    = null;  // { role, name, email, teams: { teamId: true } }
let selectedTeam   = null;  // { id, name, color }
let roster         = [];
let records        = {};
let currentDate    = todayStr();
let teamCounts     = {};    // { teamId: playerCount }
let editingUid     = null;  // UID del usuario que se está editando en admin

// ── Helpers ──────────────────────────────────────────────────
function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function formatDateDisplay(dateStr) {
  const d = new Date(dateStr + 'T12:00:00');
  return d.toLocaleDateString('es-ES', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({ '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;' })[m]);
}

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function uniqueId() {
  return 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

// ── Screen Management ────────────────────────────────────────
function showScreen(id) {
  const screens = ['screen-login','screen-register','screen-pending','screen-teams','screen-attendance','screen-admin'];
  screens.forEach(s => {
    const el = document.getElementById(s);
    if (el) el.hidden = (s !== id);
  });
}

// ── Toast ────────────────────────────────────────────────────
function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast ${type === 'success' ? '' : type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.animation = 'toast-out 0.25s ease forwards';
    toast.addEventListener('animationend', () => toast.remove());
  }, 2800);
}

// ── Auth ─────────────────────────────────────────────────────
function initAuth() {
  // Restaurar email recordado
  const saved = localStorage.getItem('frc_saved_email');
  if (saved) {
    const emailInput = document.getElementById('login-email');
    if (emailInput) emailInput.value = saved;
    const cb = document.getElementById('remember-email');
    if (cb) cb.checked = true;
  }

  auth.onAuthStateChanged(async user => {
    if (user) {
      currentUser = user;
      await loadUserProfile(user.uid);
      routeAfterLogin();
    } else {
      currentUser = null;
      userProfile = null;
      showScreen('screen-login');
    }
  });
}

async function loadUserProfile(uid) {
  const snap = await db.ref(`users/${uid}`).once('value');
  userProfile = snap.val();

  if (!userProfile) {
    // Primer usuario → admin automáticamente
    const usersSnap = await db.ref('users').once('value');
    const isFirst = !usersSnap.val();
    userProfile = {
      role:  isFirst ? 'admin' : 'pending',
      name:  currentUser.displayName || currentUser.email.split('@')[0],
      email: currentUser.email,
      teams: {}
    };
    await db.ref(`users/${uid}`).set(userProfile);
    if (isFirst) showToast('¡Bienvenido! Has sido configurado como Administrador.');
  }
}

function routeAfterLogin() {
  if (!userProfile || userProfile.role === 'pending') {
    showScreen('screen-pending');
    return;
  }
  loadTeamsScreen();
  showScreen('screen-teams');
}

async function handleForgotPassword() {
  const email = document.getElementById('login-email').value.trim();
  const errorEl = document.getElementById('login-error');

  if (!email) {
    showLoginError(errorEl, 'Introduce tu email y pulsa "¿Olvidaste tu contraseña?"');
    return;
  }

  try {
    await auth.sendPasswordResetEmail(email);
    errorEl.hidden = false;
    errorEl.style.color = 'var(--accent-green)';
    errorEl.textContent = '✅ Email enviado. Revisa tu bandeja de entrada.';
  } catch (err) {
    showLoginError(errorEl, getAuthErrorMessage(err.code));
  }
}

async function handleLogin() {
  const email = document.getElementById('login-email').value.trim();
  const password = document.getElementById('login-password').value;
  const errorEl = document.getElementById('login-error');
  const btn = document.getElementById('login-btn');

  if (!email || !password) {
    showLoginError(errorEl, 'Por favor, introduce email y contraseña.');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Iniciando sesión…';
  errorEl.hidden = true;

  try {
    await auth.setPersistence(firebase.auth.Auth.Persistence.LOCAL).catch(() => {});
    await auth.signInWithEmailAndPassword(email, password);

    const remember = document.getElementById('remember-email').checked;
    if (remember) localStorage.setItem('frc_saved_email', email);
    else localStorage.removeItem('frc_saved_email');
  } catch (err) {
    showLoginError(errorEl, getAuthErrorMessage(err.code));
  } finally {
    btn.disabled = false;
    btn.textContent = '🔐 Iniciar Sesión';
  }
}

async function handleRegister() {
  const name  = document.getElementById('reg-name').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const pass1 = document.getElementById('reg-password').value;
  const pass2 = document.getElementById('reg-password2').value;
  const errorEl = document.getElementById('register-error');
  const btn = document.getElementById('register-btn');

  errorEl.hidden = true;

  if (!name || !email || !pass1 || !pass2) {
    showLoginError(errorEl, 'Por favor, completa todos los campos.');
    return;
  }
  if (pass1 !== pass2) {
    showLoginError(errorEl, 'Las contraseñas no coinciden.');
    return;
  }
  if (pass1.length < 6) {
    showLoginError(errorEl, 'La contraseña debe tener al menos 6 caracteres.');
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Creando cuenta…';

  try {
    const cred = await auth.createUserWithEmailAndPassword(email, pass1);
    await cred.user.updateProfile({ displayName: name });
    currentUser = cred.user;
    showToast('Cuenta creada correctamente');
  } catch (err) {
    showLoginError(errorEl, getAuthErrorMessage(err.code));
  } finally {
    btn.disabled = false;
    btn.textContent = '✅ Crear Cuenta';
  }
}

function handleLogout() {
  auth.signOut();
}

function showLoginError(el, msg) {
  el.textContent = msg;
  el.hidden = false;
}

function getAuthErrorMessage(code) {
  const msgs = {
    'auth/invalid-email':        'Email inválido.',
    'auth/user-not-found':       'No existe una cuenta con ese email.',
    'auth/wrong-password':       'Contraseña incorrecta.',
    'auth/invalid-credential':   'Email o contraseña incorrectos.',
    'auth/email-already-in-use': 'Ya existe una cuenta con ese email.',
    'auth/weak-password':        'La contraseña es demasiado débil.',
    'auth/too-many-requests':    'Demasiados intentos. Espera un momento.',
    'auth/network-request-failed': 'Error de red. Comprueba tu conexión.',
  };
  return msgs[code] || `Error: ${code}`;
}

// ── Teams Screen ─────────────────────────────────────────────
async function loadTeamsScreen() {
  const isAdmin = userProfile.role === 'admin';

  // Actualizar header
  const welcome = document.getElementById('header-welcome');
  if (welcome) welcome.textContent = `Hola, ${userProfile.name || ''}`;

  const adminBtn = document.getElementById('admin-btn');
  if (adminBtn) adminBtn.hidden = !isAdmin;

  // Cargar conteos de jugadores por equipo
  await loadTeamCounts();
  renderTeamGrid(isAdmin);
}

async function loadTeamCounts() {
  try {
    const snap = await db.ref(`${DB_CLUB}/players`).once('value');
    const data = snap.val() || {};
    teamCounts = {};
    for (const [teamId, players] of Object.entries(data)) {
      teamCounts[teamId] = Object.keys(players || {}).length;
    }
  } catch (e) {
    teamCounts = {};
  }
}

function renderTeamGrid(isAdmin) {
  const grid = document.getElementById('team-grid');
  if (!grid) return;

  const teamsToShow = isAdmin
    ? TEAMS
    : TEAMS.filter(t => userProfile.teams && userProfile.teams[t.id]);

  const subheading = document.getElementById('teams-subheading');
  if (subheading) {
    subheading.textContent = isAdmin
      ? `Administrador · ${teamsToShow.length} equipos disponibles`
      : `Tienes acceso a ${teamsToShow.length} equipo${teamsToShow.length !== 1 ? 's' : ''}`;
  }

  if (teamsToShow.length === 0) {
    grid.innerHTML = `
      <div class="team-card-empty">
        <span style="font-size:2.5rem; display:block; margin-bottom:12px;">🏉</span>
        <p>No tienes equipos asignados.<br>Contacta con el administrador del club.</p>
      </div>`;
    return;
  }

  grid.innerHTML = teamsToShow.map(team => {
    const count = teamCounts[team.id] || 0;
    return `
      <div class="team-card" data-team-id="${team.id}">
        <div class="team-card-color" style="background:${team.color};"></div>
        <div class="team-card-body">
          <div class="team-card-name">${escapeHtml(team.name)}</div>
          <div class="team-card-count">${count} jugador${count !== 1 ? 'es' : ''}</div>
          <div class="team-card-arrow">›</div>
        </div>
      </div>`;
  }).join('');

  // Event listeners en las cards
  grid.querySelectorAll('.team-card').forEach(card => {
    card.addEventListener('click', () => {
      const teamId = card.dataset.teamId;
      enterTeam(teamId);
    });
  });
}

// ── Attendance Screen ─────────────────────────────────────────
async function enterTeam(teamId) {
  selectedTeam = TEAMS.find(t => t.id === teamId);
  if (!selectedTeam) return;

  // Resetear estado
  roster = [];
  records = {};
  currentDate = todayStr();


  // Actualizar título
  const titleEl = document.getElementById('attendance-team-title');
  if (titleEl) titleEl.textContent = selectedTeam.name;

  const footerLabel = document.getElementById('footer-team-label');
  if (footerLabel) footerLabel.textContent = `Fuengirola RC — ${selectedTeam.name}`;

  // Resetear búsqueda y filtros
  const searchInput = document.getElementById('search-input');
  const searchClear = document.getElementById('search-clear');
  if (searchInput) searchInput.value = '';
  if (searchClear) searchClear.style.display = 'none';

  document.querySelectorAll('.filter-chip').forEach(c => c.classList.toggle('active', c.dataset.filter === 'all'));

  showScreen('screen-attendance');

  // Inicializar fecha
  const dp = document.getElementById('date-picker');
  if (dp) dp.value = currentDate;
  updateSessionBadge(currentDate);

  // Cargar datos desde Firebase
  await loadTeamData(teamId);
  renderTable(currentDate, '');
}

async function loadTeamData(teamId) {
  const syncStatus = document.getElementById('sync-status');
  if (syncStatus) syncStatus.textContent = '🔄 Cargando…';

  try {
    const [playersSnap, attendanceSnap] = await Promise.all([
      db.ref(`${DB_CLUB}/players/${teamId}`).once('value'),
      db.ref(`${DB_CLUB}/attendance/${teamId}`).once('value'),
    ]);

    const playersData = playersSnap.val();
    roster = playersData
      ? Object.entries(playersData).map(([id, p]) => ({ id, ...p }))
      : [];

    records = attendanceSnap.val() || {};

    if (syncStatus) {
      syncStatus.textContent = '✅ Cargado';
      setTimeout(() => { if (syncStatus) syncStatus.textContent = ''; }, 2000);
    }

    // Escuchar cambios en tiempo real (jugadores)
    db.ref(`${DB_CLUB}/players/${teamId}`).on('value', snap => {
      const data = snap.val();
      roster = data ? Object.entries(data).map(([id, p]) => ({ id, ...p })) : [];
      renderTable(currentDate, currentSearch());
    });

  } catch (err) {
    console.error('Error loading team data:', err);
    if (syncStatus) syncStatus.textContent = '❌ Error';
    showToast('Error al cargar datos del equipo', 'error');
  }
}

async function saveTeamData() {
  if (!selectedTeam || !db) return;
  const syncStatus = document.getElementById('sync-status');
  if (syncStatus) syncStatus.textContent = '🔄 Guardando…';

  try {
    // Guardar roster como objeto keyed por ID
    const rosterObj = {};
    roster.forEach(p => { rosterObj[p.id] = { name: p.name }; });

    await db.ref(`${DB_CLUB}/players/${selectedTeam.id}`).set(rosterObj);
    await db.ref(`${DB_CLUB}/attendance/${selectedTeam.id}`).set(records);

    if (syncStatus) {
      syncStatus.textContent = '✅ Guardado';
      setTimeout(() => { if (syncStatus) syncStatus.textContent = ''; }, 2000);
    }
    updateLastSaved();
  } catch (err) {
    console.error('Save error:', err);
    if (syncStatus) syncStatus.textContent = '❌ Error al guardar';
  }
}

async function saveAttendanceRecord(dateStr, playerId, status) {
  if (!selectedTeam || !db) return;
  try {
    await db.ref(`${DB_CLUB}/attendance/${selectedTeam.id}/${dateStr}/${playerId}`).set(status);
  } catch (err) {
    console.error('Attendance save error:', err);
  }
}

function updateLastSaved() {
  const el = document.getElementById('last-saved');
  if (el) {
    const now = new Date();
    el.textContent = `Guardado ${now.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' })}`;
  }
}

// ── Session Detection ─────────────────────────────────────────
function detectSession(dateStr) {
  const dayOfWeek = new Date(dateStr + 'T12:00:00').getDay();
  const nowHour = (dateStr === todayStr()) ? new Date().getHours() + new Date().getMinutes() / 60 : null;
  for (const s of DEFAULT_SESSIONS) {
    if (!s.days.includes(dayOfWeek)) continue;
    const isLive = nowHour !== null && nowHour >= s.start && nowHour < s.end;
    return { ...s, isLive };
  }
  return null;
}

function updateSessionBadge(dateStr) {
  const dot   = document.getElementById('session-dot');
  const label = document.getElementById('session-label');
  if (!dot || !label) return;

  const session = detectSession(dateStr);
  if (session) {
    label.textContent = session.isLive ? `🔴 EN VIVO · ${session.label}` : session.label;
    dot.classList.toggle('active', !!session.isLive);
  } else {
    const d = new Date(dateStr + 'T12:00:00');
    const dayName = d.toLocaleDateString('es-ES', { weekday: 'long' });
    label.textContent = `Sin entrenamiento los ${dayName}s`;
    dot.classList.remove('active');
  }
}

// ── Stats ─────────────────────────────────────────────────────
function updateStats(dateStr) {
  const counts = { present: 0, sick: 0, injured: 0, travel: 0, study: 0, unknown: 0 };
  for (const p of roster) {
    const s = getStatusForDate(dateStr, p.id);
    counts[s] = (counts[s] || 0) + 1;
  }
  for (const [status, val] of Object.entries(counts)) {
    const el = document.getElementById('count-' + status);
    if (el) {
      const prev = parseInt(el.textContent, 10);
      if (prev !== val) {
        el.textContent = val;
        el.classList.add('bump');
        el.addEventListener('animationend', () => el.classList.remove('bump'), { once: true });
      }
    }
  }
}

// ── Render Table ──────────────────────────────────────────────
function renderTable(dateStr, filter = '') {
  const tbody = document.getElementById('player-tbody');
  const emptyState = document.getElementById('empty-state');
  if (!tbody) return;

  const query = filter.trim().toLowerCase();
  const visible = roster.filter(p => {
    const matchesName = p.name.toLowerCase().includes(query);
    return matchesName;
  });

  if (visible.length === 0) {
    tbody.innerHTML = '';
    emptyState.hidden = false;
    emptyState.innerHTML = `
      <span class="empty-icon">🏉</span>
      <p>${roster.length === 0 ? 'No hay jugadores. ¡Añade el primero con + Jugador!' : 'No se encontraron jugadores.'}</p>`;
    updateStats(dateStr);
    return;
  }
  emptyState.hidden = true;

  const fragment = document.createDocumentFragment();
  visible.forEach((player, idx) => {
    const status = getStatusForDate(dateStr, player.id);
    const row = document.createElement('tr');
    row.className = 'player-row';
    row.dataset.status   = status;
    row.dataset.playerId = player.id;
    row.innerHTML = `
      <td class="td-num">${idx + 1}</td>
      <td><div class="player-name">${escapeHtml(player.name)}</div></td>
      ${STATUSES.map(s => `
        <td class="td-status">
          <input type="radio" class="status-radio"
            name="status-${player.id}"
            data-player-id="${player.id}"
            data-status="${s}"
            aria-label="${s}"
            title="${STATUS_EMOJI[s]} ${capitalize(s)}"
            ${status === s ? 'checked' : ''} />
        </td>`).join('')}
      <td class="td-actions">
        <button class="btn-delete" data-player-id="${player.id}" title="Eliminar jugador" aria-label="Eliminar ${escapeHtml(player.name)}">✕</button>
      </td>`;
    fragment.appendChild(row);
  });

  tbody.innerHTML = '';
  tbody.appendChild(fragment);
  updateStats(dateStr);
  updateFilterCounts(dateStr);
}

// ── Filter Counts ─────────────────────────────────────────────
function updateFilterCounts(dateStr) {
  const counts = { all: roster.length, present: 0, sick: 0, injured: 0, travel: 0, study: 0, unknown: 0 };
  roster.forEach(p => { counts[getStatusForDate(dateStr, p.id)]++; });

  document.querySelectorAll('.filter-chip').forEach(chip => {
    const f = chip.dataset.filter;
    const count = counts[f] || 0;
    let badge = chip.querySelector('.chip-badge');
    if (!badge && f !== 'all') { badge = document.createElement('span'); badge.className = 'chip-badge'; chip.appendChild(badge); }
    if (badge) badge.textContent = count;
  });
}

// ── Status ────────────────────────────────────────────────────
function getStatusForDate(dateStr, playerId) {
  return (records[dateStr] && records[dateStr][playerId]) || 'unknown';
}

function setStatusForDate(dateStr, playerId, status) {
  if (!records[dateStr]) records[dateStr] = {};
  records[dateStr][playerId] = status;
  saveAttendanceRecord(dateStr, playerId, status);
}

// ── Table Events ──────────────────────────────────────────────
function bindTableEvents() {
  const tbody = document.getElementById('player-tbody');

  tbody.addEventListener('change', e => {
    const radio = e.target;
    if (!radio.classList.contains('status-radio')) return;
    const { playerId, status } = radio.dataset;
    setStatusForDate(currentDate, playerId, status);
    const row = tbody.querySelector(`tr[data-player-id="${playerId}"]`);
    if (row) { row.dataset.status = status; row.classList.add('row-flash'); }
    updateStats(currentDate);
    showToast(`${getPlayerName(playerId)} → ${STATUS_EMOJI[status]} ${capitalize(status)}`);
  });

  tbody.addEventListener('click', e => {
    const btn = e.target.closest('.btn-delete');
    if (!btn) return;
    deletePlayer(btn.dataset.playerId);
  });
}

function getPlayerName(id) {
  const p = roster.find(r => r.id === id);
  return p ? p.name : id;
}

// ── Player Management ─────────────────────────────────────────
function deletePlayer(id) {
  const name = getPlayerName(id);
  if (!confirm(`¿Eliminar a "${name}" del equipo?`)) return;
  roster = roster.filter(p => p.id !== id);
  for (const day of Object.keys(records)) delete records[day][id];
  saveTeamData();
  renderTable(currentDate, currentSearch());
  showToast(`${name} eliminado del equipo`, 'warn');
}

function addPlayer(name) {
  const trimmed = name.trim();
  if (!trimmed) { showToast('Introduce un nombre', 'error'); return; }
  if (roster.some(p => p.name.toLowerCase() === trimmed.toLowerCase())) {
    showToast('Ya existe un jugador con ese nombre', 'error'); return;
  }
  const player = { id: uniqueId(), name: trimmed };
  roster.push(player);
  saveTeamData();
  renderTable(currentDate, currentSearch());
  showToast(`${escapeHtml(player.name)} añadido al equipo 🏉`);
}

// ── Date Navigation ───────────────────────────────────────────
function goToDate(dateStr) {
  currentDate = dateStr;
  const dp = document.getElementById('date-picker');
  if (dp) dp.value = dateStr;
  updateSessionBadge(dateStr);
  renderTable(dateStr, currentSearch());
}

function shiftDate(days) {
  const d = new Date(currentDate + 'T12:00:00');
  d.setDate(d.getDate() + days);
  goToDate(d.toISOString().slice(0, 10));
}

function currentSearch() {
  return document.getElementById('search-input')?.value || '';
}

// ── Mark All / Reset ──────────────────────────────────────────
function markAllPresent() {
  roster.forEach(p => setStatusForDate(currentDate, p.id, 'present'));
  saveTeamData();
  renderTable(currentDate, currentSearch());
  showToast('Todos marcados como Presente ✅');
}

function resetAll() {
  if (!confirm('¿Resetear asistencia de todos los jugadores para hoy?')) return;
  if (records[currentDate]) delete records[currentDate];
  saveTeamData();
  renderTable(currentDate, currentSearch());
  showToast('Asistencia reseteada', 'warn');
}

// ── Statistics ────────────────────────────────────────────────
function showStats() {
  const content = document.getElementById('stats-content');
  const allDates = Object.keys(records).sort();

  if (allDates.length === 0 || roster.length === 0) {
    content.innerHTML = '<div class="empty-message">No hay datos de asistencia aún.</div>';
    document.getElementById('stats-modal-overlay').hidden = false;
    return;
  }

  const totalSessions = allDates.length;
  const totals = { present: 0, sick: 0, injured: 0, travel: 0, study: 0, unknown: 0 };
  allDates.forEach(d => {
    roster.forEach(p => { totals[getStatusForDate(d, p.id)]++; });
  });
  const totalEntries = totalSessions * roster.length;
  const pct = v => totalEntries > 0 ? Math.round(v / totalEntries * 100) : 0;

  const playerStats = roster.map(p => {
    const c = { present: 0, sick: 0, injured: 0, travel: 0, study: 0, unknown: 0 };
    allDates.forEach(d => { c[getStatusForDate(d, p.id)]++; });
    const rate = totalSessions > 0 ? Math.round((c.present + c.sick) / totalSessions * 100) : 0;
    return { ...p, ...c, rate };
  }).sort((a, b) => b.rate - a.rate);

  content.innerHTML = `
    <div class="stats-section">
      <h3>Resumen — ${selectedTeam?.name || ''}</h3>
      <div class="stats-grid">
        <div class="stat-card"><div class="stat-card-value">${totalSessions}</div><div class="stat-card-label">Sesiones</div></div>
        <div class="stat-card"><div class="stat-card-value">${roster.length}</div><div class="stat-card-label">Jugadores</div></div>
        <div class="stat-card"><div class="stat-card-value">${pct(totals.present)}%</div><div class="stat-card-label">Asistencia Media</div></div>
        <div class="stat-card"><div class="stat-card-value">${pct(totals.unknown)}%</div><div class="stat-card-label">Llegada Tarde</div></div>
      </div>
    </div>
    <div class="stats-section">
      <h3>Por Jugador</h3>
      <div class="stats-table-wrapper">
        <table class="stats-table">
          <thead>
            <tr>
              <th>Jugador</th>
              <th>Asistencia</th>
              <th>✅ Pres</th>
              <th>🤕 Les-P</th>
              <th>🤕 Les-A</th>
              <th>✈️ Viaje</th>
              <th>📚 Estudio</th>
              <th>❓ Tarde</th>
            </tr>
          </thead>
          <tbody>
            ${playerStats.map(p => {
              const cls = p.rate >= 75 ? 'attendance-good' : p.rate >= 50 ? 'attendance-medium' : 'attendance-low';
              return `<tr>
                <td class="player-name-cell">${escapeHtml(p.name)}</td>
                <td class="${cls}">${p.rate}%</td>
                <td>${p.present}</td><td>${p.sick}</td><td>${p.injured}</td>
                <td>${p.travel}</td><td>${p.study}</td><td>${p.unknown}</td>
              </tr>`;
            }).join('')}
          </tbody>
        </table>
      </div>
    </div>`;

  document.getElementById('stats-modal-overlay').hidden = false;
}

// ── Export to Excel ───────────────────────────────────────────
function exportToExcel() {
  const allDates = Object.keys(records).sort().reverse();
  if (allDates.length === 0) { showToast('No hay datos para exportar', 'warn'); return; }

  const dateList = document.getElementById('date-selection-list');
  let html = '<div class="date-selection-header"><label><input type="checkbox" id="select-all-dates" /> <strong>Seleccionar todas</strong></label></div>';
  allDates.forEach(date => {
    const isCurrent = date === currentDate;
    html += `<label class="date-checkbox-item ${isCurrent ? 'current-date' : ''}">
      <input type="checkbox" class="date-checkbox" value="${date}" ${isCurrent ? 'checked' : ''} />
      <span>${formatDateDisplay(date)}</span>
      ${isCurrent ? '<span style="font-size:.75rem;color:var(--accent-green);margin-left:auto">Actual</span>' : ''}
    </label>`;
  });
  dateList.innerHTML = html;
  document.getElementById('date-selection-modal').hidden = false;

  document.getElementById('select-all-dates').addEventListener('change', function() {
    document.querySelectorAll('.date-checkbox').forEach(cb => cb.checked = this.checked);
  });
}

function confirmExportDates() {
  const selectedDates = Array.from(document.querySelectorAll('.date-checkbox:checked'))
    .map(cb => cb.value).sort();
  if (selectedDates.length === 0) { showToast('Selecciona al menos una fecha', 'warn'); return; }
  document.getElementById('date-selection-modal').hidden = true;

  try {
    const wb = XLSX.utils.book_new();
    selectedDates.forEach(dateStr => {
      const statusLabels = { present:'Presente', sick:'Les-Presente', injured:'Les-Ausente', travel:'Viaje', study:'Estudio', unknown:'Llegada-Tarde' };
      const data = [
        [`Fuengirola RC — ${selectedTeam?.name || ''} — Asistencia`],
        [`Fecha: ${formatDateDisplay(dateStr)}`],
        [],
        ['#', 'Jugador', 'Estado'],
      ];
      roster.forEach((p, i) => {
        data.push([i + 1, p.name, statusLabels[getStatusForDate(dateStr, p.id)] || 'Llegada-Tarde']);
      });

      const counts = { present:0, sick:0, injured:0, travel:0, study:0, unknown:0 };
      roster.forEach(p => { counts[getStatusForDate(dateStr, p.id)]++; });
      data.push([],['Resumen'],['Presente',counts.present],['Les-Presente',counts.sick],
        ['Les-Ausente',counts.injured],['Viaje',counts.travel],['Estudio',counts.study],['Llegada-Tarde',counts.unknown]);

      const ws = XLSX.utils.aoa_to_sheet(data);
      ws['!cols'] = [{ wch:5 }, { wch:28 }, { wch:20 }];
      XLSX.utils.book_append_sheet(wb, ws, dateStr);
    });

    const today = new Date().toISOString().slice(0, 10);
    const fileName = selectedDates.length === 1
      ? `asistencia_${selectedTeam?.id}_${selectedDates[0]}.xlsx`
      : `asistencia_${selectedTeam?.id}_multiple_${today}.xlsx`;
    XLSX.writeFile(wb, fileName);
    showToast(`Excel con ${selectedDates.length} fecha${selectedDates.length > 1 ? 's' : ''} descargado 📊`);
  } catch (err) {
    console.error('Excel export error:', err);
    showToast('Error al exportar Excel', 'error');
  }
}

function exportStatsToExcel() {
  const allDates = Object.keys(records).sort();
  if (allDates.length === 0 || roster.length === 0) { showToast('No hay datos para exportar', 'warn'); return; }

  try {
    const statusLabels = { present:'Presente', sick:'Les-Presente', injured:'Les-Ausente', travel:'Viaje', study:'Estudio', unknown:'Llegada-Tarde' };
    const header = ['Jugador', '% Asistencia', ...allDates];
    const rows = roster.map(p => {
      const cols = allDates.map(d => statusLabels[getStatusForDate(d, p.id)] || '-');
      const presentCount = allDates.filter(d => ['present','sick'].includes(getStatusForDate(d, p.id))).length;
      const rate = Math.round(presentCount / allDates.length * 100);
      return [p.name, `${rate}%`, ...cols];
    });

    const ws = XLSX.utils.aoa_to_sheet([header, ...rows]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Estadísticas');
    XLSX.writeFile(wb, `estadisticas_${selectedTeam?.id}_${new Date().toISOString().slice(0,10)}.xlsx`);
    showToast('Estadísticas exportadas 📊');
  } catch (err) {
    showToast('Error al exportar estadísticas', 'error');
  }
}

// ── Print ─────────────────────────────────────────────────────
function printReport() {
  const headerCenterText = document.querySelector('.header-center-text');
  if (headerCenterText) headerCenterText.dataset.printDate = formatDateDisplay(currentDate);
  window.print();
}

// ── Admin Panel ───────────────────────────────────────────────
async function loadAdminPanel() {
  showScreen('screen-admin');
  await loadAllUsers();
  renderAdminTeamsTab();
}

async function loadAllUsers() {
  document.getElementById('users-list').innerHTML = '<div class="admin-loading">Cargando usuarios…</div>';
  try {
    const snap = await db.ref('users').once('value');
    const usersData = snap.val() || {};
    renderUsersTable(usersData);
  } catch (err) {
    document.getElementById('users-list').innerHTML = '<div class="admin-loading">Error al cargar usuarios.</div>';
  }
}

function renderUsersTable(usersData) {
  const container = document.getElementById('users-list');
  const entries = Object.entries(usersData);

  if (entries.length === 0) {
    container.innerHTML = '<div class="admin-loading">No hay usuarios registrados.</div>';
    return;
  }

  const rows = entries.map(([uid, u]) => {
    const teams = u.teams ? Object.keys(u.teams).filter(t => u.teams[t]) : [];
    const teamNames = teams.map(tid => {
      const t = TEAMS.find(x => x.id === tid);
      return t ? t.name : tid;
    });
    const roleBadge = `<span class="role-badge ${u.role || 'pending'}">${roleName(u.role)}</span>`;
    const isSelf = currentUser && uid === currentUser.uid;
    return `<tr>
      <td>
        <div class="user-name">${escapeHtml(u.name || 'Sin nombre')}${isSelf ? ' <span style="color:var(--accent-green);font-size:.75rem">(tú)</span>' : ''}</div>
        <div class="user-email">${escapeHtml(u.email || '')}</div>
      </td>
      <td>${roleBadge}</td>
      <td><div class="teams-assigned">${teamNames.length > 0 ? teamNames.join(', ') : '<span style="color:var(--text-disabled)">Sin asignar</span>'}</div></td>
      <td>
        <button class="action-btn btn-secondary" style="padding:6px 12px;font-size:.8rem;" data-edit-uid="${uid}">✏️ Editar</button>
      </td>
    </tr>`;
  }).join('');

  container.innerHTML = `
    <div class="users-table-wrapper">
      <table class="users-table">
        <thead>
          <tr>
            <th>Nombre / Email</th>
            <th>Rol</th>
            <th>Equipos Asignados</th>
            <th>Acciones</th>
          </tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;

  container.querySelectorAll('[data-edit-uid]').forEach(btn => {
    btn.addEventListener('click', () => openEditUserModal(btn.dataset.editUid, usersData[btn.dataset.editUid]));
  });
}

function roleName(role) {
  return { admin: 'Admin', coach: 'Entrenador', pending: 'Pendiente' }[role] || 'Pendiente';
}

function renderAdminTeamsTab() {
  const grid = document.getElementById('admin-teams-grid');
  if (!grid) return;
  grid.innerHTML = TEAMS.map(t => {
    const count = teamCounts[t.id] || 0;
    return `<div class="admin-team-card">
      <div class="admin-team-card-color" style="background:${t.color};height:4px;"></div>
      <div class="admin-team-card-body">
        <div class="admin-team-card-name">${t.name}</div>
        <div class="admin-team-card-info">${count} jugador${count !== 1 ? 'es' : ''}</div>
      </div>
    </div>`;
  }).join('');
}

// ── Edit User Modal ───────────────────────────────────────────
function openEditUserModal(uid, userData) {
  editingUid = uid;
  document.getElementById('edit-user-name').textContent  = userData.name || 'Sin nombre';
  document.getElementById('edit-user-email').textContent = userData.email || '';
  document.getElementById('edit-user-role').value        = userData.role || 'pending';

  // Renderizar checkboxes de equipos
  const checkboxes = document.getElementById('teams-checkboxes');
  checkboxes.innerHTML = TEAMS.map(t => {
    const isAssigned = userData.teams && userData.teams[t.id];
    return `<label class="team-checkbox-item">
      <input type="checkbox" class="team-cb" value="${t.id}" ${isAssigned ? 'checked' : ''} />
      ${t.name}
    </label>`;
  }).join('');

  document.getElementById('edit-user-modal').hidden = false;
}

async function saveEditUser() {
  if (!editingUid) return;

  const newRole = document.getElementById('edit-user-role').value;
  const teams = {};
  document.querySelectorAll('.team-cb:checked').forEach(cb => { teams[cb.value] = true; });

  try {
    await db.ref(`users/${editingUid}`).update({ role: newRole, teams });
    document.getElementById('edit-user-modal').hidden = true;
    showToast('Usuario actualizado correctamente');
    await loadAllUsers();
  } catch (err) {
    showToast('Error al guardar cambios', 'error');
  }
}

// ── Admin Tabs ────────────────────────────────────────────────
function switchAdminTab(tabId) {
  document.querySelectorAll('.admin-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tabId));
  document.getElementById('tab-coaches').hidden = tabId !== 'coaches';
  document.getElementById('tab-teams').hidden   = tabId !== 'teams';

  if (tabId === 'teams') {
    loadTeamCounts().then(() => renderAdminTeamsTab());
  }
}

// ── Event Listeners ───────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {

  // ---- Toggle password visibility ----
  document.querySelectorAll('.toggle-password').forEach(btn => {
    btn.addEventListener('click', () => {
      const input = document.getElementById(btn.dataset.target);
      const isHidden = input.type === 'password';
      input.type = isHidden ? 'text' : 'password';
      btn.textContent = isHidden ? '🙈' : '👁️';
    });
  });

  // ---- Auth ----
  document.getElementById('login-btn').addEventListener('click', handleLogin);
  document.getElementById('login-password').addEventListener('keydown', e => { if (e.key === 'Enter') handleLogin(); });
  document.getElementById('go-register').addEventListener('click', e => { e.preventDefault(); showScreen('screen-register'); });
  document.getElementById('forgot-password').addEventListener('click', e => { e.preventDefault(); handleForgotPassword(); });
  document.getElementById('go-login').addEventListener('click', e => { e.preventDefault(); showScreen('screen-login'); });
  document.getElementById('register-btn').addEventListener('click', handleRegister);
  document.getElementById('pending-logout-btn').addEventListener('click', handleLogout);

  // ---- Teams screen ----
  document.getElementById('teams-logout-btn').addEventListener('click', handleLogout);
  document.getElementById('admin-btn').addEventListener('click', () => loadAdminPanel());

  // ---- Attendance screen ----
  document.getElementById('back-to-teams').addEventListener('click', () => {
    // Detener listener de Firebase
    if (selectedTeam && db) db.ref(`${DB_CLUB}/players/${selectedTeam.id}`).off();
    loadTeamsScreen();
    showScreen('screen-teams');
  });
  document.getElementById('attendance-logout-btn').addEventListener('click', handleLogout);
  document.getElementById('prev-day').addEventListener('click', () => shiftDate(-1));
  document.getElementById('next-day').addEventListener('click', () => shiftDate(1));
  document.getElementById('today-btn').addEventListener('click', () => goToDate(todayStr()));
  document.getElementById('date-picker').addEventListener('change', e => goToDate(e.target.value));
  document.getElementById('mark-all-present').addEventListener('click', markAllPresent);
  document.getElementById('reset-all').addEventListener('click', resetAll);
  document.getElementById('stats-btn').addEventListener('click', showStats);
  document.getElementById('export-excel-btn').addEventListener('click', exportToExcel);
  document.getElementById('print-btn').addEventListener('click', printReport);

  // Add player modal
  document.getElementById('add-player-btn').addEventListener('click', () => {
    document.getElementById('new-player-name').value = '';
    document.getElementById('modal-overlay').hidden = false;
    setTimeout(() => document.getElementById('new-player-name').focus(), 50);
  });
  document.getElementById('modal-cancel').addEventListener('click', () => { document.getElementById('modal-overlay').hidden = true; });
  document.getElementById('modal-confirm').addEventListener('click', () => {
    addPlayer(document.getElementById('new-player-name').value);
    document.getElementById('modal-overlay').hidden = true;
  });
  document.getElementById('new-player-name').addEventListener('keydown', e => {
    if (e.key === 'Enter') {
      addPlayer(document.getElementById('new-player-name').value);
      document.getElementById('modal-overlay').hidden = true;
    }
  });

  // Stats modal
  document.getElementById('stats-modal-close').addEventListener('click', () => { document.getElementById('stats-modal-overlay').hidden = true; });
  document.getElementById('stats-modal-cancel').addEventListener('click', () => { document.getElementById('stats-modal-overlay').hidden = true; });
  document.getElementById('export-stats-excel').addEventListener('click', exportStatsToExcel);

  // Date selection modal
  document.getElementById('date-selection-close').addEventListener('click', () => { document.getElementById('date-selection-modal').hidden = true; });
  document.getElementById('date-selection-cancel').addEventListener('click', () => { document.getElementById('date-selection-modal').hidden = true; });
  document.getElementById('date-selection-confirm').addEventListener('click', confirmExportDates);

  // Search
  const searchInput = document.getElementById('search-input');
  const searchClear = document.getElementById('search-clear');
  searchInput.addEventListener('input', e => {
    searchClear.style.display = e.target.value ? 'block' : 'none';
    renderTable(currentDate, e.target.value);
  });
  searchClear.addEventListener('click', () => {
    searchInput.value = '';
    searchClear.style.display = 'none';
    renderTable(currentDate, '');
    searchInput.focus();
  });

  // Table events
  bindTableEvents();

  // ---- Admin screen ----
  document.getElementById('back-from-admin').addEventListener('click', () => {
    loadTeamsScreen();
    showScreen('screen-teams');
  });
  document.getElementById('admin-logout-btn').addEventListener('click', handleLogout);

  document.querySelectorAll('.admin-tab').forEach(tab => {
    tab.addEventListener('click', () => switchAdminTab(tab.dataset.tab));
  });

  // Edit user modal
  document.getElementById('edit-user-close').addEventListener('click', () => { document.getElementById('edit-user-modal').hidden = true; });
  document.getElementById('edit-user-cancel').addEventListener('click', () => { document.getElementById('edit-user-modal').hidden = true; });
  document.getElementById('edit-user-save').addEventListener('click', saveEditUser);

  // ---- Init Auth ----
  initAuth();
});
