# Plan de Pruebas de Validación Autoincremental (`TEST_PLAN`) — SonarSync + CarAudio Fixer

> **Regla de mantenimiento:** Este plan de pruebas es estrictamente acumulativo. Conserva la regresión completa desde `v1.0` hasta `v1.7` junto con la batería oficial de pruebas de `CarAudio Fixer` integrado.

---

## Bloque I — Regresión Base: Compilación, PWA, Cerradura y Catálogo (v1.0 – v1.5)
- [ ] **P1 (Build Node 24 & Subrutas GitHub Pages):** El workflow `.github/workflows/deploy.yml` compila en verde e incluye `.nojekyll` y `404.html` en `dist/`.
- [ ] **P2 (Cerradura 401 y Persistencia):** Clave errónea devuelve `401`; `SECRET_ACCESS_KEY` válida desbloquea y persiste tras `F5`.
- [ ] **P3 (Sin errores en Worker):** `worker/worker.js` muestra `0` problemas en el editor de Cloudflare y `github.dev`.
- [ ] **P4 (Enlaces Spotify `/intl-es/` y Limpieza):** Extrae canciones y álbumes regionales sin error `"Rate limit"`, y al borrar el texto del buscador limpia toda la vista.

## Bloque II — Regresión v1.6: Arquitecturas de Tema, Contenedores JD y Multi-API
- [ ] **P5 (6 Temas + Oscuro/Claro):** Funcionan *Melodies Stream*, *Nocturna Live Club*, *Bepop Non-Stop* y los 3 clásicos (*Obsidian*, *Minimal*, *Daylight*) en modo Oscuro y Claro.
- [ ] **P6 (Contenedores JD sin tipo "Otros"):** `.crawljob` en `folderwatch` y `.rsdf` en *Cargar contenedor* detectan los flujos reales `.mp4`/`.m4a` en JDownloader 2.
- [ ] **P7 (Pool Multi-API Cloudflare + Web):** En *Ajustes* se listan las claves `CF#1..N`, se suman sin duplicar las `WEB#1..N` y el contador diario persiste al recargar.

## Bloque III — Nuevas Pruebas de Interfaz, Playlists +100, Artistas y Fondos (v1.7)
- [ ] **P8 (Corrección de Solapamientos y Sidebar Siempre Visible en `Melodies Stream`):**
  - Verificar que el interruptor Sol/Luna queda perfectamente alineado dentro del ancho de la barra lateral sin pisar la línea divisoria vertical (tanto en modo oscuro como claro).
  - Abrir el desplegable de temas desde abajo a la izquierda en *Melodies*: debe desplegarse **hacia arriba y alineado a la izquierda**, sin cortarse jamás fuera de la pantalla.
  - Cargar un álbum o playlist de más de 50 canciones y hacer scroll hasta abajo: el recuadro inferior (`API Hoy`, `Clave activa`, `JDownloader ON`) permanece **siempre fijo y visible** abajo a la izquierda.
- [ ] **P9 (Sin Destello Blanco en el Buscador):** En el tema *Melodies Stream*, hacer clic dentro de la barra de búsqueda: el borde pasa directamente a rosa/magenta sin destellar en blanco.
- [ ] **P10 (Limpieza Automática al Cambiar de Sección o Volver al Inicio):** Abrir cualquier álbum o artista, cambiar a *Historial* o *Ajustes* y volver a *Descubrir / Buscador*: la pantalla de inicio aparece completamente limpia sin arrastrar el artista o disco anterior.
- [ ] **P11 (Enlace de Artista Spotify con Botón `PlayList` por Defecto + Ordenación de Discografía):**
  - Pegar `https://open.spotify.com/intl-es/artist/66ihevNkSYNzRAl44dx6jJ?si=wZt2jcFnSIuzFQ_p-WZEOQ` y pulsar *Extraer Spotify*.
  - Verificar que junto a *Todos, Álbumes, Singles, EPs* aparece primero y **marcado por defecto** el botón **`PlayList`**, mostrando debajo el listado de canciones de la playlist del artista listo para reproducir o descargar.
  - Cambiar a *Todos* o *Álbumes* y probar el selector **Ordenar** (*Fecha más recientes/antiguos* y *Nombre A→Z / Z→A*).
- [ ] **P12 (Playlists de +100 / +500 Canciones con Portada y Sin Texto "Importación por lotes"):**
  - Probar una URL de playlist pública de +100 temas o abrir `+100 CSV / Varias URLs` pegando la URL de la playlist de Spotify arriba y subiendo su CSV de Exportify de +150 temas.
  - Verificar que carga **todas** las canciones (>100), muestra su portada oficial, indica `Spotify Playlist` y en ningún lugar de la app aparece el texto `"Importación por lotes"`.
- [ ] **P13 (10 Fondos Atmosféricos "Efecto Turbio" + Predeterminado):**
  - Desde el desplegable de temas (pestaña *Fondos (10)*) o desde *Ajustes*, alternar entre los 10 fondos musicales (*Consola Analógica*, *Escenario & Directo*, *Estudio Mastering DAW*, *Cabina DJ Jogwheel*, etc.) y el *Fondo predeterminado del tema*, comprobando contraste y legibilidad.

## Bloque IV — Edición en Bandejas, Confirmaciones, `Mis Listas` y Cuadro de Mandos (v1.7)
- [ ] **P14 (Edición Completa de Nombres en Bandejas):** En *Bandejas JD*, pulsar el icono del lápiz para editar el nombre de la **bandeja**, el nombre de un **álbum/playlist** y el **artista/título de una canción individual**, verificando que los cambios se guardan inmediatamente.
- [ ] **P15 (Confirmación Obligatoria al Borrar o Vaciar):** Intentar vaciar una bandeja, quitar un álbum, borrar una lista de *Mis Listas*, vaciar el *Historial* o limpiar la cola de *CarAudio USB*: en **todos** los casos debe abrirse primero el diálogo modal de confirmación con opción de *Cancelar*.
- [ ] **P16 (Sección `Mis Listas`, Historial Claro y Conservación Permanente de URLs):**
  - Crear una lista nueva en *Mis Listas*, renombrarla y añadirle canciones tanto desde el *Buscador* como desde el botón **`A Mis Listas`** del *Historial*.
  - Verificar que en el *Historial* los botones explican claramente su acción (*Escuchar*, *A Mis Listas*, *A Bandeja*, *Ver en Buscador*).
  - Verificar que las canciones cuya URL de YouTube ya fue buscada muestran `● URL Guardada` en *Mis Listas* y se conservan tras recargar la página.
- [ ] **P17 (Cuadro de Mandos de Reproducción Siempre Visible y Auto-Siguiente):**
  - Comprobar que la barra de reproducción inferior está siempre visible en todas las secciones.
  - Pulsar **Reproducción Continua** en *Mis Listas* (con `Auto-Siguiente ON` activo): verificar que reproduce, permite saltar a **Siguiente / Anterior**, desplegar/ocultar el vídeo y que al terminar una pista comienza automáticamente la siguiente.

## Bloque V — Validación Completa de `CarAudio USB` Integrado (`CarAudio Fixer v1.1.0`)
- [ ] **P18 / TP-CAR-01 (Cero Tráfico a Servidores y Funcionamiento Offline):** Abrir `DevTools → Network`, entrar en la pestaña **CarAudio USB**, pulsar **"Pista de prueba con fallos"**, repararla y descargar el ZIP: verificar **0 subidas** a servidores externos (100 % en navegador).
- [ ] **P19 / TP-CAR-02 (Detección de Falsos MP3, VBR, 48 kHz e ID3v2.4):** Verificar que la pista de prueba detecta `WAV / RIFF`, `48000 Hz` y símbolos/emojis en el nombre, proponiendo `Cancion Exito 1 Falso MP3 48kHz.mp3`.
- [ ] **P20 / TP-CAR-03 (Recodificación Web Worker a MP3 CBR 44.1 kHz + ID3v2.3):** Pulsar **Reparar pista** (192 kbps CBR), escucharla en el reproductor integrado, descargar el `.mp3` y volver a arrastrarlo a la zona de carga: debe marcar **`Estándar compatible`** (`MP3 MPEG-1 Layer III`, `44100 Hz`, `CBR ~192 kbps`, `ID3v2.3.0`) con 0 incompatibilidades.
- [ ] **P21 / TP-CAR-04 (Seleccionar Carpeta USB y Empaquetado ZIP Nativo):** Probar *Seleccionar carpeta USB* y *Descargar ZIP para USB*, comprobando que `USB_Auto_MP3_Reparados.zip` descomprime sin errores de CRC32 y adapta su estética a los 6 temas de SonarSync.
