# SonarSync + CarAudio Fixer — Plataforma Musical, Reproductor Continuo, JDownloader Sync & Reparador MP3 USB

Aplicación web progresiva (**PWA**) 100 % alojada en **GitHub Pages**, respaldada por un **Cloudflare Worker** privado con cerradura (`SECRET_ACCESS_KEY`) para el catálogo musical/YouTube y un motor **Web Worker 100 % local sin servidores** para diagnosticar y reparar archivos MP3 destinados a memorias USB de automóvil (**CarAudio Fixer** integrado).

---

## Guía Rápida de Despliegue y Actualización (`github.dev` + `dash.cloudflare.com`)

### A. Publicar o actualizar Frontend en GitHub Pages
1. En tu repositorio de GitHub verifica en **Settings → Pages → Source** que esté seleccionado **GitHub Actions**.
2. Abre **github.dev** pulsando `.` en tu repositorio.
3. Descomprime `sonarsync_project_v1.8.zip` y arrastra todos sus archivos y carpetas (`.github`, `public`, `src`, `worker`, `index.html`, `package.json`, `README.md`, `PRUEBAS_VALIDACION.md`, etc.) a la raíz del explorador reemplazando los anteriores.
4. Haz **Commit & Push**. En ~45 segundos GitHub Actions publicará la nueva versión.

### B. Actualizar Backend en Cloudflare Worker
1. Entra en `dash.cloudflare.com` → **Workers & Pages** → tu Worker → **Edit code**.
2. Reemplaza el código completo por el contenido de `worker/worker.js` (v1.8) y pulsa **Deploy**.

---

## Historial Autoincremental de Revisiones (Changelog Acumulativo)

* **v1.8 (Actual) — 10 Fondos Fotográficos Realistas Full-HD, Barra de Avance + Stop, Degradados Personalizables, Carátulas HD por Canción, IndexedDB Persistente y Navegación Atrás:**
  - **10 Fondos Fotográficos Realistas Full-HD (`1920x1080` WebP) + Capa Fija Universal:** Sustituidos los fondos sintéticos anteriores por 10 fotografías realistas de alta definición (consolas analógicas, concierto nocturno, productor en estudio DAW, controladora DJ RGB, doble plato Technics con humo, mezclador neón púrpura, sintetizador modular, escenario indie, tocadiscos audiófilo y válvulas incandescentes) renderizadas sobre una capa fija `WallpaperBackdrop` compatible con los 6 temas y con control deslizante de velo ahumado.
  - **Cuadro de Mandos Inteligente (Solo en reproducción + Barra de Avance + Botón `Stop`):** Oculto cuando no hay audio activo; al reproducir incorpora barra deslizante de progreso interactiva (`seekTo` con tiempos `mm:ss`) y botón **`Stop` (`■`)** que detiene el audio y cierra el panel.
  - **Icono Dinámico + Estudio de Colores y Degradados por Tema:** El icono SVG de la app y el favicon del navegador cambian de color/degradado automáticamente según cada tema. Añadido selector de colores sólidos y **degradados duales** (ej. Rosa + Azul Cian en *Melodies*) conservando el color actual como predeterminado, y coloreados en rosa/acento los títulos laterales *Mis Listas* y *Bandejas JD* en *Melodies Stream*.
  - **Carátulas Individuales HD por Canción en Playlists y Artistas:** Resueltas en `640x640` / `500x500` las portadas reales de cada canción (vía Spotify Track `oEmbed` + Deezer + hidratación progresiva `/api/covers/hydrate` con caché KV) para que las canciones de una playlist o de un artista no repitan la misma miniatura borrosa.
  - **Apertura de Álbumes / EPs / Singles en Discografías + Selección Múltiple de Singles:** Al hacer clic en cualquier álbum, EP o single de un artista se abre inmediatamente su listado de pistas; además, en la pestaña *Singles* se pueden marcar varios sencillos a la vez para buscar sus URLs de YouTube en bloque.
  - **Navegación Nativa con Botón Atrás (Ratón y Móvil):** Pila `History API` (`pushState` / `popstate`) sincronizada entre pestañas, filtros de artista (*PlayList* → *Singles* → *Single abierto*) y secciones.
  - **IndexedDB Persistente, Medidor de Espacio, Limpieza y Backup JSON en Ajustes:** Base de datos espejo `SonarSyncDB` con botón *Hacer Persistente IndexedDB* (`navigator.storage.persist()`), barra de espacio usado/disponible, limpiador de cachés innecesarias y exportación/importación completa en `.JSON`.
* **v1.7 — Integración de CarAudio Fixer, Mis Listas con Cuadro de Mandos Continuo, 10 Fondos Atmosféricos y Pulido Integral UI:**
  - **Nueva sección `CarAudio USB` (Integración completa de *CarAudio Fixer v1.1.0*):** Diagnóstico binario 100 % en navegador de falsos MP3 (`WAV/RIFF`, `AAC/M4A/MP4`, `OGG/Opus`, `FLAC`), VBR (`Xing`/`VBRI`), frecuencias distintas de `44.100 Hz`, etiquetas `ID3v2.4` o portadas gigantes; recodificación en segundo plano con Web Worker (`public/mp3-worker.js`) a **MP3 CBR (128 / 192 / 320 kbps · 44.1 kHz · ID3v2.3)**, limpieza de nombres FAT32 y descarga individual o en paquete `USB_Auto_MP3_Reparados.zip` nativo sin servidores, adaptándose dinámicamente a todos los temas y modos de SonarSync. Incluye `.nojekyll` y `404.html` para subrutas de GitHub Pages.
  - **Nueva sección `Mis Listas` + Cuadro de Mandos de Reproducción siempre visible:** Creación y edición de listas personales con lista predeterminada (`★`), conservación permanente de las URLs de YouTube ya buscadas, botón en **Historial** y **Buscador** para enviar canciones/álbumes/playlists a *Mis Listas*, y barra inferior fija con *Anterior*, *Play/Pausa*, *Siguiente*, **Auto-Siguiente continuo** al terminar cada canción (mediante YouTube IFrame API), repetición de cola y ventana de vídeo desplegable.
  - **10 Fondos Musicales Atmosféricos + Selector en Temas y Ajustes:** Añadidos 10 fondos `.webp` con desenfoque óptico y velo ahumado de estudio/directo (`01 Consola Analógica` a `10 Válvulas Analógicas` en `public/wallpapers/`) más la opción de mantener el fondo predeterminado del tema.
  - **Artistas Spotify con pestaña `PlayList` por defecto y Ordenación de Discografía:** Al pegar un enlace de artista de Spotify (`/intl-es/artist/...`) o seleccionarlo, aparece primero y marcada por defecto la pestaña **`PlayList`** con su listado de canciones listo para reproducir o descargar (como en versiones iniciales), junto a *Todos, Álbumes, Singles, EPs, Recopilatorios* y un selector de ordenación por **Fecha** y **Nombre** (ascendente y descendente).
  - **Playlists de +100 / +500 canciones con portada y cero textos "Importación por lotes":** Extracción ampliada con paginación en el Worker cuando Spotify lo permite y parser CSV RFC-4180 completo para Exportify (+500 temas) con campo opcional de URL de Spotify para conservar siempre su carátula oficial y etiqueta `Spotify Playlist`. Eliminado cualquier texto `"Importación por lotes"`.
  - **Edición completa en Bandejas y Confirmación obligatoria al borrar/vaciar:** Edición en línea del nombre de la bandeja, del álbum/playlist y del artista/título de cada canción individual. Nuevo `ConfirmModal` obligatorio antes de vaciar o eliminar cualquier elemento en toda la app.
  - **Correcciones visuales y de navegación:** Eliminados los desbordamientos y recortes del menú lateral en *Melodies Stream* (menú abre hacia arriba y alineado a la izquierda, interruptor Sol/Luna contenido dentro del borde, y panel inferior `API Hoy / JDownloader ON` anclado siempre visible con `h-[calc(100vh-4.75rem)] sticky` aunque haya cientos de canciones). Corregido el destello blanco previo al rosa al pulsar el buscador, limpiada automáticamente la vista al cambiar de sección o volver al inicio, y renombradas con claridad las acciones del Historial (*Escuchar*, *A Mis Listas*, *A Bandeja*, *Ver en Buscador*).
* **v1.6 — Rediseño Arquitectónico Fluido, Multi-Bandeja, Filtros de Discografía y Fix Nativo JDownloader:**
  - Selector desplegable con los 3 diseños fluidos (*Melodies Stream*, *Nocturna Live Club*, *Bepop Non-Stop*) + 3 clásicos v1.3 y modo Oscuro/Claro elástico.
  - Multi-bandeja con predeterminada, portadas en alta resolución, arreglo del tipo `"Otros"` en `.crawljob`/`.rsdf` (AES-128-CFB8) y pool unificado de claves YouTube en Cloudflare + Web.
* **v1.5 — Soporte inicial de URLs de Artista Spotify y Base Multi-Bandeja.**
* **v1.4 — Paginación de Discografías, Limpieza al Borrar Buscador y Persistencia Diaria de Cuota API.**
* **v1.3 — Enlaces Regionales `/intl-es/` de Spotify, `safeFetchJson` contra Rate-Limit y Respaldo MusicBrainz.**
* **v1.2 — Corrección `ts(2554)` en Worker y Respaldo iTunes por Artista.**
* **v1.1 — Ajuste de GitHub Actions (`deploy.yml`) sin `package-lock.json` sobre Node.js 24.**
* **v1.0 — Lanzamiento Inicial de SonarSync PWA + Cloudflare Worker.**
