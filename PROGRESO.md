# Progreso del Proyecto — Fuengirola Rugby Club App

## Estado actual: EN PROCESO (pendiente un fix)

---

## ✅ Lo que está hecho

### Proyecto creado
- Carpeta: `C:\Users\Usuario\Desktop\Fuengirola-Rugby\`
- Archivos: `index.html`, `app.js`, `styles.css`, `netlify.toml`, `service-worker.js`, `.gitignore`, `logo-fuengirola.png`
- Repositorio GitHub: https://github.com/pcoy06/fuengirola-rugby
- Netlify URL: https://fuengirola-rugby.netlify.app
- Firebase: mismo proyecto que M-18 (`rugby-attendance-509fc`), base de datos en `/clubs/fuengirola-rc/`

### Funcionalidades implementadas
- Login + Registro de usuarios
- Pantalla "Pendiente de aprobación" para usuarios nuevos
- Selección de equipo (9 categorías: Senior M/F, M-18, M-16, M-14, M-12, M-10, M-8, M-6)
- Tracker de asistencia completo por equipo
- Panel de administración: gestión de entrenadores y equipos
- Roles: admin / coach / pending
- El primer usuario en registrarse es admin automáticamente
- Export Excel, estadísticas, búsqueda, filtros

---

## ❌ Pendiente resolver

### Error al registrarse: `auth/requests-from-referer-blocked`
- **Causa:** La API key de Firebase tiene restricciones de dominio en Google Cloud Console
- **Fix:**
  1. Ir a console.cloud.google.com
  2. Proyecto `rugby-attendance-509fc`
  3. APIs & Services → Credentials
  4. Clic en la **Browser key**
  5. En "Application restrictions" → añadir: `https://fuengirola-rugby.netlify.app/*`
  6. Guardar y esperar 1-2 minutos

---

## Después de resolver el error

1. Registrarse como primer usuario → se convierte en Admin automáticamente
2. Verificar que aparece la pantalla de selección de equipos
3. Probar entrar a un equipo y añadir jugadores
4. Probar el Panel de Admin (botón ⚙️ Admin en el header)
5. Desde Admin → registrar un segundo usuario como entrenador y asignarle equipos

---

## Notas técnicas
- La app M-18 original sigue funcionando en: https://asistenciam-18.netlify.app/
- Ambas apps comparten el mismo proyecto Firebase pero usan rutas diferentes en la DB
- Para publicar en App Store / Google Play en el futuro: evaluar React Native o Flutter
