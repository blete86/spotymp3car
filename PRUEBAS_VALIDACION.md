# Protocolo de Pruebas de Validación — SonarSync v1.0

Ejecuta esta lista de comprobación paso a paso tras publicar el repositorio en GitHub Pages y el Worker en `dash.cloudflare.com`:

## 1. Validación de Compilación y PWA (GitHub Pages)
- [ ] **P1.1 — GitHub Actions:** En tu repositorio de GitHub -> pestaña `Actions`, verifica que el workflow *Deploy SonarSync PWA to GitHub Pages* termina en verde y genera la URL pública.
- [ ] **P1.2 — Instalación PWA:** Abre la URL en Chrome/Edge (escritorio o Android) o Safari (iOS -> Compartir -> Añadir a pantalla de inicio). Verifica que aparece el icono oficial de **SonarSync** y que al instalarla abre en ventana independiente sin barra de navegador.

## 2. Validación de Cerradura de Seguridad (Cloudflare Worker)
- [ ] **P2.1 — Rechazo de intrusos:** En la pantalla de bloqueo de SonarSync, introduce la URL de tu Worker y una clave inventada errónea. **Resultado esperado:** Mensaje rojo `"Clave Maestra incorrecta. Acceso denegado."` (HTTP 401).
- [ ] **P2.2 — Desbloqueo y persistencia:** Introduce tu `SECRET_ACCESS_KEY` real configurada en `dash.cloudflare.com`. **Resultado esperado:** Entrada inmediata al Dashboard. Recarga la página (`F5`) y comprueba que sigue desbloqueada automáticamente sin volver a pedir la clave, y que el botón del candado arriba a la derecha vuelve a bloquearla cuando quieras.

## 3. Validación de Buscador Instantáneo ("Live Typeahead") y Modo CD
- [ ] **P3.1 — Autocompletado en vivo (<250 ms):** Empieza a escribir `Daft Punk` o `Pink Floyd` en el buscador sin pulsar Enter. **Resultado esperado:** Se despliega al instante el panel dividido en **Álbumes / CDs**, **Canciones** y **Artistas** con mini-portadas, y el contador `API: 0` en la cabecera confirma que no ha consumido cuota de YouTube.
- [ ] **P3.2 — Navegación por Discografía:** Haz clic sobre un artista en la columna derecha del desplegable. **Resultado esperado:** Se muestran todos sus discos de estudio; al pulsar uno, se carga el listado completo de pistas numeradas (`01`, `02`, `03`...).
- [ ] **P3.3 — Filtro Edición Limpia CD:** Carga una edición Deluxe con pistas `(Live)` o `(Commentary)` y verifica que aparecen marcadas con etiqueta `Extra/Live` y desmarcadas por defecto cuando el botón *Edición Limpia CD* está activo.

## 4. Validación de Spotify sin Cuenta Premium y Mega-Playlists (+100)
- [ ] **P4.1 — Álbum y Canción de Spotify:** Pega un enlace público de álbum o canción de Spotify (`https://open.spotify.com/album/...`) y pulsa *Extraer Spotify*. **Resultado esperado:** Carga portada, título, artista, duraciones y listado completo sin pedir login ni cuenta Premium.
- [ ] **P4.2 — Lotes y Playlists >100 temas:** Pulsa el botón `Lotes / +100 CSV`, pega varias líneas `Artista - Canción` (o sube un CSV de Exportify de más de 100 canciones) y cárgalo. Durante la búsqueda de enlaces de YouTube, prueba el botón **Pausar / Reanudar**.

## 5. Validación de Smart Match YouTube, Cascada y Pre-escucha
- [ ] **P5.1 — Prioridad Audio CD y Semáforo:** Con `Priorizar Audio CD` activo, pulsa *Buscar Enlaces YouTube*. **Resultado esperado:** Prioriza canales `- Topic` / *Official Audio*, muestra el badge `● Exacto CD` cuando la duración coincide con el disco y permite desplegar el botón `Top 4` para cambiar a un videoclip alternativo si lo deseas.
- [ ] **P5.2 — Mini-Player flotante:** Pulsa el botón `Play` verde en cualquier fila con match. **Resultado esperado:** Se abre el reproductor flotante en la esquina inferior derecha reproduciendo el tema.
- [ ] **P5.3 — Caché KV y Fallback sin cuota:** Vuelve a buscar las mismas pistas de ese disco. **Resultado esperado:** Respuesta instantánea y el contador `KV:` de la cabecera sube sin incrementar las llamadas `API:`. (Si además pruebas sin `YOUTUBE_API_KEY` en Cloudflare, verifica en *Ajustes* que el motor activo pasa automáticamente a `YouTubei Direct (Fallback #1)`).

## 6. Validación de los 3 Botones JDownloader, Bandeja Multi-CD e Historial
- [ ] **P6.1 — Bandeja Multi-CD:** Carga 2 discos diferentes y pulsa en ambos *Añadir a Bandeja Multi-CD*. Entra en la pestaña **Bandeja JD**.
- [ ] **P6.2 — Botón 1 (Click'n'Load 2 directo):** Con JDownloader 2 abierto en tu PC, verifica que el indicador superior marca `JD: Conectado` y pulsa *Enviar Directo a JD*. **Resultado esperado:** Los paquetes aparecen al instante en la pestaña *Capturador de enlaces* de JDownloader separados por carpetas con el nombre de cada álbum.
- [ ] **P6.3 — Botón 2 (Contenedores `.crawljob` y `.rsdf`):** Descarga el archivo `.crawljob` y ábrelo con un editor de texto (o mételo en la carpeta `folderwatch` de JDownloader): verifica que cada pista lleva `packageName=Artista - Álbum` y `filename=01 - Artista - Canción`. Prueba también a cambiar el desplegable a `.rsdf` y verifica que descarga el contenedor cifrado hexadecimal.
- [ ] **P6.4 — Botón 3 (Copiar URLs):** Pulsa *Copiar Enlaces* con JDownloader abierto. **Resultado esperado:** El vigilante del portapapeles de JDownloader captura todas las URLs de YouTube de golpe.
- [ ] **P6.5 — Historial de estados y 3 Temas Visuales:** Entra en la pestaña **Historial** y filtra entre *Solo Buscados*, *Pendientes* y *Pasados a JD*. Por último, pulsa los 3 círculos de color en la barra superior (*Obsidian Cyber*, *Minimal Studio* y *Daylight Hi-Fi*) y verifica que toda la interfaz cambia de diseño instantáneamente.
