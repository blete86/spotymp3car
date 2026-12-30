# SonarSync — Smart Audio Sourcing & JDownloader Sync PWA

Aplicación web progresiva (**PWA**) 100 % estática alojada en **GitHub Pages** y conectada a un **Cloudflare Worker** privado con cerradura (`SECRET_ACCESS_KEY`), rotación multi-clave de YouTube Data API v3, caché KV y despacho directo a **JDownloader 2**.

---

## Guía Rápida de Despliegue y Actualización (`github.dev` + `dash.cloudflare.com`)

### A. Publicar o actualizar Frontend en GitHub Pages
1. En tu repositorio de GitHub verifica en **Settings → Pages → Source** que esté seleccionado **GitHub Actions**.
2. Pulsa `.` en tu repositorio para abrir **github.dev**.
3. Descomprime `sonarsync_project_v1.6.zip` y arrastra todos sus archivos y carpetas (`.github`, `public`, `src`, `worker`, `index.html`, `package.json`, etc.) a la raíz del explorador de `github.dev` reemplazando los existentes.
4. Haz **Commit & Push** desde el icono de *Source Control*. En ~45 segundos la acción compilará y actualizará tu PWA.

### B. Actualizar Backend en Cloudflare Worker
1. Entra en `dash.cloudflare.com` → **Workers & Pages** → tu Worker → **Edit code**.
2. Reemplaza todo el código por el de `worker/worker.js` de la v1.6 y pulsa **Deploy**.
3. En **Settings → Variables and Secrets** configura:
   - `SECRET_ACCESS_KEY` (`Secret`): Tu contraseña maestra.
   - `ALLOWED_ORIGIN` (`Text`, opcional): `https://blete86.github.io`
   - `YOUTUBE_API_KEY` (`Secret`, opcional): Admite **una o varias claves separadas por comas**, y además soporta secretos adicionales `YOUTUBE_API_KEY_2`, `YOUTUBE_API_KEY_3`... hasta `YOUTUBE_API_KEY_30`.

---

## Historial Autoincremental de Revisiones (Changelog)

* **v1.0 — Lanzamiento Inicial:**
  - Arquitectura híbrida PWA en GitHub Pages + Cloudflare Worker con cerradura `SECRET_ACCESS_KEY`.
  - Autocompletado musical en vivo, extractor público de Spotify sin cuenta Premium, algoritmo *Smart Match* en cascada (`YouTube Data API v3` → `YouTubei` → `Piped`), caché KV, Mini-Player flotante, Historial y 3 métodos de exportación a JDownloader (`Click'n'Load 2`, `.crawljob`, `.rsdf` / Portapapeles).
  - 3 temas iniciales: *Obsidian Cyber*, *Minimal Studio* y *Daylight Hi-Fi*.
* **v1.1 — Corrección CI/CD GitHub Actions:**
  - Eliminado `cache: 'npm'` en `.github/workflows/deploy.yml` para permitir despliegues directos desde `github.dev` sin `package-lock.json` previo, y actualizado el entorno de compilación a **Node.js 24**.
* **v1.2 — Tipado Limpio en Worker y Respaldo de Discografía:**
  - Corregido el aviso `ts(2554)` en `handleArtistDiscography(id, name)` añadiendo búsqueda de respaldo en iTunes por nombre de artista.
* **v1.3 — Enlaces Regionales Spotify y Blindaje Anti-Rate-Limit:**
  - Añadido soporte para URLs regionales `/intl-es/`, `/embed/` y URIs `spotify:` en `SearchBar.jsx` y `worker.js`.
  - Incorporado `safeFetchJson` para evitar errores de parseo ante respuestas `"Rate limit"` en texto plano e integrado **MusicBrainz** como tercer catálogo abierto.
* **v1.4 — Paginación Completa, Limpieza de Buscador y Persistencia Diaria:**
  - Paginación completa de discografías en Deezer + iTunes sin corte en 35 álbumes.
  - Limpieza integral de la pantalla activa al vaciar el texto del buscador.
  - Persistencia diaria por fecha (`YYYY-MM-DD`) del contador `API` y `KV hits` en `localStorage` junto con etiqueta de clave utilizada.
* **v1.5 — Enlaces de Artista Spotify y Base Multi-Bandeja:**
  - Soporte en Worker y buscador para URLs directas de artista (`/intl-es/artist/...`).
  - Restauración de los 3 temas clásicos de v1.3 y modal inicial de selección de bandeja.
* **v1.6 (Actual) — Rediseño Arquitectónico Fluido, Multi-Bandeja Completa, Filtros de Discografía y Fix Nativo JDownloader:**
  - **Selector de temas en desplegable animado (*Menu from Button*) + Interruptor elástico Oscuro/Claro:** Eliminados *Broadcast*, *Rail* y *Stage*. Creados desde cero 3 diseños nuevos con arquitecturas DOM, tipografías y fondos atmosféricos `.webp` propios sin recuadros IA (*Melodies Stream* con barra lateral izquierda y corazón líquido; *Nocturna Live Club* con cartelera escénica `Oswald` y setlist de vinilo; *Bepop Non-Stop* con barra flotante violeta, galería a sangre y botón-a-progreso), conservando además los 3 clásicos v1.3.
  - **Reparación y ampliación de Múltiples Bandejas:** Arreglado el estado global en `AppContext.jsx`; ahora *Añadir a Bandeja...* auto-sincroniza enlaces si aún no se habían buscado, abre siempre el selector de bandeja con la **Predeterminada (`★`)** destacada, y permite crear, renombrar, eliminar y cambiar la bandeja predeterminada.
  - **Filtros de Discografía y Portadas Grandes:** Galería visual de gran formato con retratos circulares grandes para artistas, carátulas `500x500`/`600x600` y pestañas deslizantes para filtrar entre **Todos**, **Álbumes**, **Singles**, **EPs** y **Recopilatorios**.
  - **Solución definitiva al tipo "Otros" en contenedores JDownloader:** Eliminada la sobreescritura `filename=` sin extensión y `downloadFolder=` relativo en `.crawljob` (que borraba `.mp4`/`.m4a` en JDownloader) e implementado cifrado auténtico **AES-128-CFB8** en `.rsdf` compatible byte a byte con `RSDFDecrypter` de JDownloader 2.
  - **Pool Unificado Multi-API YouTube (Cloudflare + Web):** Soporte para múltiples claves en `YOUTUBE_API_KEY` (por comas) y `YOUTUBE_API_KEY_2..30` en Cloudflare, combinadas y deduplicadas automáticamente con las claves locales del navegador e inventario visible en *Ajustes*.
