# SonarSync — Smart Audio Sourcing & JDownloader Sync PWA

PWA estática en **GitHub Pages** respaldada por un **Cloudflare Worker** privado con cerradura (`SECRET_ACCESS_KEY`), sin servidores propios.

## Despliegue rápido desde el navegador
1. Repositorio en GitHub → **Settings → Pages → Source: GitHub Actions**.
2. Abre `github.dev` y arrastra el contenido de `sonarsync_project_v1.5.zip` (incluida `.github/`).
3. En `dash.cloudflare.com`, crea el Worker y pega `worker/worker.js`; añade `SECRET_ACCESS_KEY` (Secret) y opcionalmente `ALLOWED_ORIGIN` y `YOUTUBE_API_KEY`.

## Historial autoincremental de revisiones
* **v1.0:** Base PWA + Worker + 3 botones JDownloader + 3 temas iniciales.
* **v1.1:** Fix de `.github/workflows/deploy.yml` (sin `cache: 'npm'` y Node 24).
* **v1.2:** Fix TypeScript `ts(2554)` en `handleArtistDiscography(id, name)` + respaldo iTunes.
* **v1.3:** Soporte `/intl-es/`, `/embed/` y `spotify:` en `SearchBar.jsx`; `safeFetchJson` + MusicBrainz.
* **v1.4:** Paginación de discografía, limpieza al borrar buscador, cuotas persistentes + 3 temas editoriales nuevos.
* **v1.5 (actual):** Restaurados los 3 temas originales de v1.3 junto con 3 temas nuevos diferenciados con fondos SVG escénicos (`public/backgrounds/`) y modos Oscuro/Claro; soporte de URLs de artista de Spotify (`/intl-es/artist/...`); múltiples bandejas con predeterminada y selector al añadir; limpieza de extensión forzada en `.crawljob`.
