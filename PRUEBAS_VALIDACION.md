# Plan de Pruebas de Validación Autoincremental (TEST_PLAN) — SonarSync

Este documento acumula todas las pruebas de validación desde la `v1.0` hasta la revisión actual `v1.6` para garantizar cero regresiones en cada actualización.

---

## Bloque I — Compilación, PWA y Seguridad (v1.0 – v1.1)
- [ ] **P1 (Build Node 24):** Al hacer *Commit & Push* en `github.dev`, el workflow `.github/workflows/deploy.yml` finaliza en verde sin exigir `package-lock.json`.
- [ ] **P2 (Instalación PWA):** La aplicación permite instalarse en escritorio/móvil con el icono de SonarSync y responde a enlaces compartidos.
- [ ] **P3 (Cerradura 401):** Con una clave errónea en la pantalla de bloqueo devuelve `"Clave Maestra incorrecta"` (`401`); con `SECRET_ACCESS_KEY` válida desbloquea y recuerda la sesión al recargar.

## Bloque II — Catálogo, Enlaces Regionales y Limpieza (v1.2 – v1.5)
- [ ] **P4 (Sin avisos TypeScript en Worker):** Al pegar `worker/worker.js` en el editor de Cloudflare / `github.dev`, la pestaña *Problems* marca `0` errores.
- [ ] **P5 (URLs Spotify `/intl-es/` de Canción, Álbum y Playlist):** Pegar `https://open.spotify.com/intl-es/album/2EwZJC7hgTp89fgi5sCF0h` cambia el botón a *Extraer Spotify* y carga todas las pistas sin error `"Rate limit"`.
- [ ] **P6 (URL Spotify de Artista):** Pegar `https://open.spotify.com/intl-es/artist/66ihevNkSYNzRAl44dx6jJ` extrae el artista y despliega su galería completa de discografía.
- [ ] **P7 (Limpieza Total al Vaciar Buscador):** Borrar todo el texto del buscador con teclado o con el botón `X` limpia inmediatamente cualquier álbum, lista o discografía abierta dejando el lienzo limpio.
- [ ] **P8 (Lotes y +100 CSV):** El botón *Importar Lote / +100 CSV* procesa listas de texto o archivos Exportify grandes con opción de *Pausar / Reanudar*.

## Bloque III — Nuevo Diseño Fluido, Portadas Grandes y Filtros de Discografía (v1.6)
- [ ] **P9 (Selector Desplegable y Eliminación de Broadcast/Rail/Stage):** Al pulsar el botón de tema se abre un menú desplegable animado (*Menu from Button*) que **ya no contiene** *Broadcast*, *Rail* ni *Stage*, y ofrece los 3 nuevos diseños fluidos (*Melodies Stream*, *Nocturna Live Club*, *Bepop Non-Stop*) más los 3 clásicos v1.3 (*Obsidian*, *Minimal*, *Daylight*).
- [ ] **P10 (Arquitecturas Diferentes + Modo Oscuro/Claro Elástico):**
  - *Melodies Stream* cambia la estructura a menú lateral vertical izquierdo con corazón líquido en las pistas y fondo escénico magenta/azul.
  - *Nocturna Live Club* muestra cabecera de cartel de concierto en mayúsculas (`Oswald`), haces de luz en el fondo y filas estilo setlist de vinilo sin cajas redondeadas.
  - *Bepop Non-Stop* muestra barra cápsula flotante sobre escenario violeta degradado, buscador expansible al hacer clic y botón de búsqueda YouTube que se transforma en barra de progreso líquida.
  - El interruptor elástico Sol/Luna alterna cada tema entre *Oscuro* y *Claro* con rebote físico.
- [ ] **P11 (Retratos y Carátulas de Gran Tamaño):** En el autocompletado los artistas se ven con retratos circulares grandes (`80px–96px`), los álbumes con portadas nítidas (`500x500`) y el disco abierto muestra portada hero grande (`192px`).
- [ ] **P12 (Filtro Álbumes / Singles / EPs en Discografía):** Dentro de la discografía de un artista, pulsar las pestañas **Todos**, **Álbumes**, **Singles**, **EPs** y **Recopilatorios** filtra instantáneamente la cuadrícula de portadas mostrando el contador exacto de cada tipo.

## Bloque IV — Múltiples Bandejas, Contenedores JDownloader y Pool Multi-API (v1.6)
- [ ] **P13 (Botón "Añadir a Bandeja..." Reparado y Auto-Match):** Cargar un álbum y pulsar *Añadir a Bandeja...* (incluso sin haber pulsado antes *Buscar Enlaces YouTube*) busca automáticamente los enlaces faltantes y abre la ventana modal para elegir a qué bandeja enviarlo.
- [ ] **P14 (Gestión Multi-Bandeja y Predeterminada):** Crear una segunda bandeja (ej. `USB Coche`), marcarla con la estrella `★` como **Predeterminada** y comprobar que al añadir un nuevo disco aparece primera con la etiqueta `★ Predeterminada`, permitiendo elegir entre ella o cualquiera de las otras bandejas.
- [ ] **P15 (Reconocimiento Nativo MP4/M4A en Contenedores JDownloader — Fin del tipo "Otros"):**
  - Descargar un contenedor `.crawljob` y copiarlo en la carpeta `folderwatch` de JDownloader 2: verificar en *Capturador de enlaces* que JDownloader reconoce los streams como **Audio / Vídeo** (`.m4a`, `.mp4`, etc.) con sus extensiones reales y **no** como `"Otros"`.
  - Descargar un contenedor `.rsdf` y abrirlo desde *JDownloader → Archivo → Cargar contenedor de enlaces*: verificar que desencripta los enlaces de YouTube reconociendo todos los formatos.
- [ ] **P16 (Pool Multi-API YouTube en Cloudflare + Web Local):** Configurar 2 o más claves en Cloudflare (separadas por comas en `YOUTUBE_API_KEY` o como `YOUTUBE_API_KEY_2`) y entrar en *Ajustes*: verificar que muestra el número exacto de claves detectadas en Cloudflare (`CF#1`, `CF#2`), suma sin duplicar las claves locales (`WEB#1`), calcula la capacidad diaria (`~98 × N`) y conserva el contador al recargar (`F5`).
- [ ] **P17 (Mini-Player e Historial):** Reproducir una canción desde el icono *Play* en el reproductor flotante y comprobar en la pestaña *Historial* el cambio de estado entre *Buscado*, *En Bandeja* y *Pasado a JD*.
