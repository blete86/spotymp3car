# SonarSync — Smart Audio Sourcing & JDownloader Sync PWA

PWA estática en **GitHub Pages** respaldada por un **Cloudflare Worker** privado con cerradura (`SECRET_ACCESS_KEY`), sin servidores propios.

## Despliegue rápido desde el navegador
1. Repositorio en GitHub → **Settings → Pages → Source: GitHub Actions**.
2. Abre `github.dev` y arrastra el contenido de `sonarsync_project_v1.4.zip` (incluida `.github/`).
3. En `dash.cloudflare.com`, crea el Worker y pega `worker/worker.js`; añade `SECRET_ACCESS_KEY` (Secret) y opcionalmente `ALLOWED_ORIGIN` y `YOUTUBE_API_KEY` (pueden ir varias separadas por comas).
4. Opcional: vincula el KV Namespace `SONARSYNC_CACHE` para caché de búsquedas/matches.

## Historial autoincremental de revisiones
* **v1.0:** Base PWA + Worker + 3 botones JDownloader + 3 temas iniciales.
* **v1.1:** Fix de `.github/workflows/deploy.yml` (eliminado `cache: 'npm'` sin lockfile y actualizado a Node 24).
* **v1.2:** Fix TypeScript `ts(2554)` en `handleArtistDiscography(id, name)` + respaldo iTunes.
* **v1.3:** Soporte `/intl-es/`, `/embed/` y `spotify:` en `SearchBar.jsx`; `safeFetchJson` contra `"Rate limit"` + fallback MusicBrainz y oEmbed → catálogo CD.
* **v1.4 (actual):** Paginación completa de discografía (Deezer + iTunes), limpieza total al borrar el buscador, contadores `API` persistentes por día (`X/~quota`) + etiqueta de clave activa (`CF_KEY#` / `EXTRA#`), aclaración de `KV` hits, 3 temas editoriales nuevos (`Editorial Broadcast`, `Streaming Rail`, `Kinetic Stage`) con modo `Oscuro` y `Claro`, `.crawljob` con `downloadFolder` y `jdMediaMode`.
