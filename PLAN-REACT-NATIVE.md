# Plan de Migración a React Native + Expo
## Fuengirola Rugby Club — App de Asistencia

**Fecha de planificación:** 25 de marzo de 2026
**Última actualización:** 25 de marzo de 2026
**Estado:** ✅ Fase 1-4 completadas — Proyecto creado y funcional
**App actual:** https://fuengirola-rugby.netlify.app
**Firebase:** rugby-attendance-509fc

---

## Contexto y motivación

La app actual es una web en Vanilla JS desplegada en Netlify. El objetivo es:

1. Reescribirla en **React Native + Expo** para uso en móvil y tablet
2. Construir arquitectura **multi-club** desde el inicio
3. Usar **Expo Go** para testing sin necesidad de publicar en tiendas
4. En el futuro: **comercializar** la app a otros clubes de rugby (y otros deportes)
5. Eventualmente publicar en **App Store** (iOS) y **Google Play** (Android)

### Decisiones tomadas
- **Sin versión web** — la app es solo móvil/tablet; para testing se usa Expo Go
- **Multi-club desde el inicio** — la arquitectura soporta múltiples clubes desde el día 1
- **Mismo proyecto Firebase** — no se crea uno nuevo, se adapta el existente
- **TypeScript** — para mayor robustez que el JS actual

---

## Stack tecnológico

| Área | Tecnología | Por qué |
|---|---|---|
| Framework | Expo SDK 51 (managed workflow) | Testing por Expo Go sin App Store |
| Lenguaje | TypeScript | Evita bugs del JS actual |
| Navegación | React Navigation v6 (Stack + Top Tabs) | Estándar de la industria |
| Estado global | Zustand | Simple, sin boilerplate, reemplaza los `let` globales de app.js |
| Firebase | SDK v10 modular | Mismo proyecto, mismos datos actuales |
| Excel | SheetJS + expo-file-system + expo-sharing | Mismo que ahora, adaptado a móvil |
| Selector de fecha | @react-native-community/datetimepicker | Selector nativo iOS/Android |
| "Recordar email" | @react-native-async-storage/async-storage | Reemplaza localStorage |

### Dependencias principales

```json
{
  "dependencies": {
    "expo": "~51.0.0",
    "react": "18.2.0",
    "react-native": "0.74.0",
    "typescript": "~5.3.0",

    "@react-navigation/native": "^6.1.0",
    "@react-navigation/stack": "^6.3.0",
    "@react-navigation/material-top-tabs": "^6.6.0",
    "react-native-screens": "~3.31.0",
    "react-native-safe-area-context": "4.10.0",
    "react-native-gesture-handler": "~2.16.0",

    "firebase": "^10.8.0",
    "zustand": "^4.5.0",

    "@react-native-async-storage/async-storage": "1.23.1",
    "@react-native-community/datetimepicker": "7.6.2",

    "xlsx": "^0.18.5",
    "expo-file-system": "~17.0.0",
    "expo-sharing": "~12.0.0",
    "expo-status-bar": "~1.12.0"
  }
}
```

---

## Estructura de carpetas del proyecto nuevo

```
fuengirola-rugby-rn/
├── app.json                        # Config Expo (nombre, icono, splash)
├── package.json
├── tsconfig.json
├── babel.config.js
├── .env                            # Firebase keys (gitignored)
│
├── src/
│   ├── config/
│   │   ├── firebase.ts             # Inicialización Firebase (SDK modular v10)
│   │   └── constants.ts            # TEAMS array, STATUSES, DEFAULT_SESSIONS
│   │
│   ├── types/
│   │   └── index.ts                # Interfaces: UserProfile, Player, AttendanceRecord, Team...
│   │
│   ├── services/
│   │   ├── auth.service.ts         # signIn, signUp, signOut, onAuthChange
│   │   ├── user.service.ts         # loadProfile, saveProfile, updateUser
│   │   ├── attendance.service.ts   # get/set registros asistencia (realtime)
│   │   ├── players.service.ts      # add/delete/list jugadores por equipo
│   │   └── export.service.ts       # Generación Excel para móvil
│   │
│   ├── store/                      # Zustand — reemplaza variables globales de app.js
│   │   ├── index.ts
│   │   ├── authSlice.ts            # user, userProfile, isReady, loading
│   │   ├── attendanceSlice.ts      # roster, records, currentDate, filter
│   │   └── adminSlice.ts           # allUsers, editingUid
│   │
│   ├── navigation/
│   │   ├── RootNavigator.tsx       # Auth gate: AuthStack o AppStack
│   │   ├── AuthStack.tsx           # Login, Register, Pending
│   │   └── AppStack.tsx            # Teams, Attendance, Stats, Admin
│   │
│   ├── screens/
│   │   ├── auth/
│   │   │   ├── LoginScreen.tsx
│   │   │   ├── RegisterScreen.tsx
│   │   │   └── PendingScreen.tsx
│   │   ├── TeamsScreen.tsx
│   │   ├── AttendanceScreen.tsx
│   │   ├── StatsScreen.tsx         # Era modal, pasa a pantalla completa
│   │   └── admin/
│   │       ├── AdminScreen.tsx     # Host de pestañas
│   │       ├── CoachesTab.tsx
│   │       ├── TeamsTab.tsx
│   │       └── EditCoachScreen.tsx # Era modal, pasa a pantalla completa
│   │
│   ├── components/
│   │   ├── common/
│   │   │   ├── Toast.tsx
│   │   │   ├── LoadingOverlay.tsx
│   │   │   ├── EmptyState.tsx
│   │   │   └── StatusBadge.tsx
│   │   ├── teams/
│   │   │   └── TeamCard.tsx
│   │   ├── attendance/
│   │   │   ├── PlayerRow.tsx       # Nombre + 6 botones de estado
│   │   │   ├── StatusButton.tsx
│   │   │   ├── StatsBar.tsx        # Fila resumen de 6 conteos
│   │   │   ├── FilterChips.tsx
│   │   │   ├── DateNavigator.tsx   # anterior/siguiente/hoy + date picker
│   │   │   └── SessionBadge.tsx
│   │   └── admin/
│   │       ├── UserRow.tsx
│   │       └── TeamAssignCheckbox.tsx
│   │
│   ├── hooks/
│   │   ├── useAuth.ts              # Auth store + Firebase listener
│   │   ├── useAttendance.ts        # Suscripción realtime Firebase
│   │   ├── useSessionDetect.ts     # Port de detectSession()
│   │   └── useToast.ts
│   │
│   └── utils/
│       ├── dateUtils.ts            # todayStr, formatDateDisplay, shiftDate
│       ├── statsUtils.ts           # computePlayerStats, computeRosterTotals
│       └── firebasePaths.ts        # Constructores de rutas DB — CRÍTICO para multi-club
│
└── assets/
    ├── icon.png
    ├── splash.png
    └── logo-fuengirola.png
```

---

## Cambio clave: arquitectura multi-club en Firebase

### Estructura actual (un solo club, hardcodeado)

```
/users/{uid}
  role: "admin" | "coach" | "pending"
  name: "..."
  email: "..."
  teams: { "senior-masculino": true, "m-18": true }

/clubs/fuengirola-rc/players/{teamId}/{playerId}
  name: "Juan García"

/clubs/fuengirola-rc/attendance/{teamId}/{dateStr}/{playerId}
  "present" | "sick" | "injured" | "travel" | "study" | "unknown"
```

### Nueva estructura (multi-club)

```
/users/{uid}
  name: "..."
  email: "..."
  clubMemberships: {
    "fuengirola-rc": {
      role: "admin" | "coach" | "pending"
      teams: { "senior-masculino": true }
    }
    "otro-club-id": {           ← futuros clubes
      role: "coach"
      teams: { "seniors": true }
    }
  }

/clubs/{clubId}
  name: "Fuengirola Rugby Club"
  sport: "rugby"
  logoUrl: "..."
  createdAt: timestamp
  teams: {
    "senior-masculino": { name: "Senior Masculino", color: "#1565C0", order: 0 }
    "m-18":             { name: "M-18", color: "#00897B", order: 2 }
  }

/clubs/{clubId}/players/{teamId}/{playerId}
  name: "Juan García"
  createdAt: timestamp

/clubs/{clubId}/attendance/{teamId}/{dateStr}/{playerId}
  "present" | "sick" | "injured" | "travel" | "study" | "unknown"
```

### Migración de datos
- Los datos de **jugadores y asistencia NO se tocan** — las rutas ya están bajo `/clubs/fuengirola-rc/`
- Solo hay que migrar el nodo `/users/{uid}` con un script de una sola vez:
  ```
  // Antes: { role: "coach", teams: { "m-18": true } }
  // Después: { clubMemberships: { "fuengirola-rc": { role: "coach", teams: { "m-18": true } } } }
  ```

### firebasePaths.ts — archivo crítico

Todas las rutas de la base de datos pasan por un único archivo:

```typescript
export const paths = {
  user: (uid: string) => `users/${uid}`,
  userClubMembership: (uid: string, clubId: string) =>
    `users/${uid}/clubMemberships/${clubId}`,
  club: (clubId: string) => `clubs/${clubId}`,
  clubTeams: (clubId: string) => `clubs/${clubId}/teams`,
  players: (clubId: string, teamId: string) =>
    `clubs/${clubId}/players/${teamId}`,
  player: (clubId: string, teamId: string, playerId: string) =>
    `clubs/${clubId}/players/${teamId}/${playerId}`,
  attendance: (clubId: string, teamId: string) =>
    `clubs/${clubId}/attendance/${teamId}`,
  attendanceRecord: (clubId: string, teamId: string, date: string, playerId: string) =>
    `clubs/${clubId}/attendance/${teamId}/${date}/${playerId}`,
};
```

---

## Pantallas — migración detallada

### LoginScreen
- `<input>` → `<TextInput keyboardType="email-address" autoCapitalize="none">`
- `localStorage` → `AsyncStorage` (es async, cargar en `useEffect`)
- Lógica de auth → `auth.service.ts`

### RegisterScreen
- Mismos cambios que Login
- "Primer usuario = admin" → `user.service.ts`
- React Navigation maneja la redirección automáticamente

### PendingScreen
- Vista simple centrada con texto y botón de logout
- `useAuth` detecta `role === 'pending'` y mantiene al usuario en `AuthStack`

### TeamsScreen
- Grid CSS → `FlatList numColumns={2}` (tablet) o `numColumns={1}` (móvil)
- `TeamCard` → `TouchableOpacity`
- Botón Admin en header de React Navigation

### AttendanceScreen ⚠️ La más compleja
- **La tabla HTML con radio buttons no funciona en móvil** — se rediseña como:
  - Cada `PlayerRow` muestra el nombre y debajo una fila horizontal de 6 `StatusButton`
  - El activo está resaltado, tap cambia el estado
- `<input type="date">` → `DateTimePicker` nativo
- "Marcar todos presentes" / "Resetear" → `Alert.alert` con opciones (ahorra espacio)
- Export Excel → `xlsx` base64 + `expo-file-system` + `expo-sharing` (share sheet del OS)
- **Botón imprimir: eliminado** — reemplazado por compartir/exportar
- Listener Firebase → `useEffect` con cleanup al salir de pantalla

### StatsScreen
- Era un modal → ahora pantalla completa en la navegación (mejor UX en móvil)
- Lógica de cálculo → `statsUtils.ts` como funciones puras

### AdminScreen
- Dos pestañas → `MaterialTopTabNavigator` o botones custom
- Lista de usuarios → `FlatList` de `UserRow`
- Editar usuario → `EditCoachScreen` (pantalla separada, mejor para formularios)

---

## Qué cambia vs qué queda igual

### ✅ Queda igual
- El proyecto Firebase y **todos los datos existentes**
- Rutas bajo `/clubs/fuengirola-rc/` (jugadores y asistencia)
- Los 9 equipos y sus colores
- Los 6 estados de asistencia y su significado
- El sistema de roles (admin / coach / pending)
- El algoritmo de detección de sesión de entrenamiento
- La fórmula de estadísticas: `(presentes + lesionados) / sesiones * 100`
- El primer usuario registrado = admin automático
- Los listeners en tiempo real de Firebase

### ❌ Cambia
- HTML/CSS → componentes React Native con `StyleSheet`
- Tabla con radio buttons → `PlayerRow` con `StatusButton` táctiles
- Modales (stats, añadir jugador, editar usuario) → pantallas de navegación
- `localStorage` → `AsyncStorage`
- `XLSX.writeFile()` → base64 + expo-file-system (**cambio crítico**)
- Botón imprimir → eliminado
- `document.getElementById` y `hidden` → estado React + React Navigation
- `users/{uid}` shape → añade `clubMemberships` wrapper

---

## Fases de desarrollo

### Fase 1 — Base del proyecto (Semana 1)
**Meta:** Poder iniciar sesión con las credenciales Firebase actuales

- [ ] `npx create-expo-app fuengirola-rugby-rn --template blank-typescript`
- [ ] Instalar dependencias
- [ ] `src/config/firebase.ts` con las mismas credenciales del `app.js` actual
- [ ] `src/config/constants.ts` — copiar TEAMS, STATUSES, DEFAULT_SESSIONS
- [ ] `src/types/index.ts` — interfaces TypeScript
- [ ] `src/utils/firebasePaths.ts`
- [ ] `AuthStack` con LoginScreen y RegisterScreen básicos
- [ ] Hook `useAuth` con `onAuthStateChanged`
- [ ] `RootNavigator` que cambia entre AuthStack y AppStack

### Fase 2 — Equipos + Asistencia (Semanas 2-3)
**Meta:** Flujo completo de asistencia funcionando en Expo Go

- [ ] `TeamsScreen` con `FlatList` de `TeamCard`
- [ ] `players.service.ts` y `attendance.service.ts`
- [ ] `AttendanceScreen` con `FlatList` de `PlayerRow` + `StatusButton`
- [ ] Hook `useAttendance` con listener Firebase en tiempo real
- [ ] `DateNavigator` con `DateTimePicker`
- [ ] `StatsBar` (fila de 6 conteos)
- [ ] `FilterChips` horizontal
- [ ] Búsqueda con `TextInput`
- [ ] Añadir / eliminar jugadores
- [ ] Marcar todos / resetear
- [ ] `useSessionDetect` hook

### Fase 3 — Estadísticas + Excel (Semana 4)
**Meta:** Entrenador puede exportar y compartir por WhatsApp o email

- [ ] `StatsScreen` como pantalla de navegación
- [ ] `statsUtils.ts` con funciones puras
- [ ] Instalar `xlsx`, `expo-file-system`, `expo-sharing`
- [ ] `export.service.ts` con flujo base64 → archivo → share sheet
- [ ] Selector de fechas para exportar
- [ ] Probar Excel en iOS y Android

### Fase 4 — Panel de Admin (Semana 5)
**Meta:** Admin puede gestionar su club completo

- [ ] Botón Admin en header de `TeamsScreen`
- [ ] `AdminScreen` con pestañas
- [ ] `CoachesTab` con lista de usuarios
- [ ] `EditCoachScreen` con selector de rol y checkboxes de equipos
- [ ] `TeamsTab` con resumen de equipos
- [ ] Lógica "primer usuario = admin"

### Fase 5 — Multi-club + Pulido (Semana 6)
**Meta:** App estable, lista para ofrecer a otros clubes

- [ ] Script de migración de `/users/{uid}` en Firebase
- [ ] Actualizar reglas de seguridad Firebase para multi-club
- [ ] `clubId` en el auth store (inicialmente `'fuengirola-rc'`)
- [ ] Estados de carga en todas las pantallas
- [ ] Sistema de Toast (Context + Animated API)
- [ ] Manejo de errores y modo offline
- [ ] Icono y splash screen en `app.json`
- [ ] Testing en dispositivo Android físico e iPhone via Expo Go

---

## Riesgos y puntos críticos

### 🔴 Alta prioridad

**1. Diseño de PlayerRow (tabla de asistencia)**
La tabla HTML con 6 columnas de radio buttons es imposible en móvil. Hay que diseñar cuidadosamente el `PlayerRow` — es el corazón de la app. Cada fila: nombre del jugador + 6 botones de icono en horizontal, el activo resaltado.

**2. Excel en móvil — código diferente**
`XLSX.writeFile()` usa el módulo `fs` de Node.js que no existe en React Native.
```typescript
// ❌ No funciona en React Native:
XLSX.writeFile(wb, 'asistencia.xlsx');

// ✅ Correcto en React Native:
const base64 = XLSX.write(wb, { bookType: 'xlsx', type: 'base64' });
await FileSystem.writeAsStringAsync(path, base64, { encoding: 'base64' });
await Sharing.shareAsync(path);
```
Probar esto al inicio de la Fase 3.

**3. Firebase SDK v10 — nueva sintaxis de importación**
El `app.js` actual usa la capa compat (`firebase.database()`, `firebase.auth()`). La app nueva usa el SDK modular:
```typescript
// ❌ Compat (actual):
firebase.database().ref('...').on('value', ...)

// ✅ Modular (nuevo):
import { getDatabase, ref, onValue } from 'firebase/database';
onValue(ref(getDatabase(), '...'), snapshot => ...)
```
No mezclar ambas sintaxis.

**4. Race condition en login**
`onAuthStateChanged` dispara → `loadUserProfile()` es async → hasta que resuelve no se sabe a qué pantalla ir. Mostrar `LoadingOverlay` hasta que `authStore.isReady === true` para evitar flash de login screen.

**5. Botón atrás de Android**
Al salir de `AttendanceScreen` hay que detener el listener Firebase:
```typescript
useEffect(() => {
  const listener = onValue(ref(db, path), handler);
  return () => off(ref(db, path)); // cleanup al desmontar
}, []);
```

### 🟡 Media prioridad

- **DateTimePicker** se comporta diferente en iOS (inline) vs Android (dialog) — crear componente wrapper que normalice el comportamiento
- **AsyncStorage es async** — el "recordar email" del login debe cargarse en `useEffect`, no en el render inicial
- **Expo Go tiene limitaciones** — si se necesitan módulos nativos adicionales (notificaciones push con entitlements custom), hay que crear un development client con `expo-dev-client`
- **Bootstrap de nuevos clubes** — cuando se incorpore un nuevo club habrá que crear el nodo `/clubs/{nuevoClubId}` y asignar el primer admin. Planificar este flujo antes de comercializar.
- **Reglas de seguridad Firebase** — en multi-club, un entrenador del Club A NO debe poder leer datos del Club B. Actualizar y probar con Firebase Emulator antes del lanzamiento.

---

## Testing con Expo Go

Durante toda la fase de desarrollo y testing con otros clubes, **no hace falta publicar en ninguna tienda**.

1. Los entrenadores descargan **Expo Go** (gratis en App Store y Google Play)
2. Tú les compartes un QR o un link de Expo
3. Abren la app directamente en su móvil
4. Cuando estés listo para comercializar, publicas en las tiendas

**Cuentas de tiendas (para el futuro):**
- Apple Developer: $99/año
- Google Play: $25 pago único

---

## Carpeta del proyecto nuevo

```
c:\Users\Usuario\Desktop\fuengirola-rugby-rn\
```

La app web actual en `c:\Users\Usuario\Desktop\Fuengirola-Rugby\` sigue funcionando en Netlify durante todo el desarrollo.

---

## Estado actual del proyecto React Native

### ✅ Completado (25 marzo 2026)

**39 archivos TypeScript creados y compilando sin errores.**

```
src/
├── config/
│   ├── firebase.ts       ✅ Firebase modular SDK v10
│   └── constants.ts      ✅ TEAMS, STATUSES, SESSION schedule
├── types/index.ts        ✅ Todos los tipos
├── utils/
│   ├── firebasePaths.ts  ✅ Rutas centralizadas
│   ├── dateUtils.ts      ✅ todayStr, formatDate, shiftDate
│   ├── statsUtils.ts     ✅ computeStatusCounts, computePlayerStats
│   └── errorMessages.ts  ✅ Mensajes de error en español
├── services/
│   ├── auth.service.ts       ✅ signIn, signUp, signOut, resetPassword
│   ├── user.service.ts       ✅ loadProfile (primer usuario=admin), updateUser
│   ├── players.service.ts    ✅ addPlayer, deletePlayer, subscribeToPlayers
│   ├── attendance.service.ts ✅ loadAttendance, saveAttendanceRecord
│   └── export.service.ts     ✅ exportAttendance, exportStats (xlsx + share)
├── store/
│   ├── useAuthStore.ts       ✅ Zustand: user, profile, isReady
│   ├── useAttendanceStore.ts ✅ Zustand: roster, records, date, search
│   └── useAdminStore.ts      ✅ Zustand: allUsers, editingUid
├── hooks/
│   ├── useSessionDetect.ts   ✅ Detección sesión entrenamiento
│   └── useToast.ts           ✅ Toast context provider
├── components/
│   ├── common/LoadingOverlay.tsx  ✅
│   ├── common/Toast.tsx           ✅
│   ├── teams/TeamCard.tsx         ✅
│   ├── attendance/PlayerRow.tsx   ✅ Con 6 StatusButtons táctiles
│   ├── attendance/StatusButton.tsx ✅
│   ├── attendance/StatsBar.tsx    ✅
│   ├── attendance/DateNavigator.tsx ✅ Con DateTimePicker nativo
│   ├── attendance/SessionBadge.tsx  ✅
│   └── admin/UserRow.tsx          ✅
├── navigation/
│   ├── RootNavigator.tsx ✅ Auth gate + loading state
│   ├── AuthStack.tsx     ✅ Login / Register / Pending
│   └── AppStack.tsx      ✅ Teams / Attendance / Stats / Admin / EditCoach
└── screens/
    ├── auth/LoginScreen.tsx      ✅ Con "¿Olvidaste contraseña?"
    ├── auth/RegisterScreen.tsx   ✅
    ├── auth/PendingScreen.tsx    ✅
    ├── TeamsScreen.tsx           ✅ Grid 2 columnas
    ├── AttendanceScreen.tsx      ✅ Lista con PlayerRow + tiempo real
    ├── StatsScreen.tsx           ✅ Stats por jugador + export Excel
    └── admin/
        ├── AdminScreen.tsx       ✅ Tabs Entrenadores / Equipos
        ├── CoachesTab.tsx        ✅ Lista de usuarios
        ├── TeamsTab.tsx          ✅ Grid de equipos
        └── EditCoachScreen.tsx   ✅ Asignar rol + equipos
```

### Cómo arrancar el proyecto

1. Instalar **Expo Go** en el móvil (App Store o Google Play)
2. Abrir terminal en `c:\Users\Usuario\Desktop\fuengirola-rugby-rn\`
3. Ejecutar: `npx expo start`
4. Escanear el QR con la cámara del móvil (iOS) o con Expo Go (Android)

### Próximos pasos (Fase 5)

- [ ] Testing en dispositivo físico — verificar cada pantalla
- [ ] Corregir bugs que aparezcan en el testing
- [ ] Script de migración de usuarios Firebase (estructura multi-club)
- [ ] Actualizar reglas de seguridad Firebase
- [ ] Añadir icono y splash screen real del club
- [ ] Testing con entrenadores de Fuengirola RC

---

## Referencias

- App web actual: https://fuengirola-rugby.netlify.app
- App M-18 original: https://asistenciam-18.netlify.app
- Firebase Console: https://console.firebase.google.com/project/rugby-attendance-509fc
- Expo docs: https://docs.expo.dev
- React Navigation docs: https://reactnavigation.org
