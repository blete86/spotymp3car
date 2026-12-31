# Plan de Pruebas de Validación Autoincremental (`TEST_PLAN`) — SonarSync + CarAudio Fixer

> **Regla de mantenimiento:** Este plan de pruebas es estrictamente acumulativo. Conserva la regresión completa desde `v1.0` hasta `v2.7` junto con la batería oficial de pruebas de `CarAudio Fixer` integrado.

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

## Bloque III — Nuevas Pruebas de Interfaz, Playlists +100, Artistas y Fondos (v2.7)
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

## Bloque IV — Edición en Bandejas, Confirmaciones, `Mis Listas` y Cuadro de Mandos (v2.7)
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
- [ ] **P19 / TP-CAR-02 (Detección de Falsos MP3, VBR, 48 kHz e ID3v2.7):** Verificar que la pista de prueba detecta `WAV / RIFF`, `48000 Hz` y símbolos/emojis en el nombre, proponiendo `Cancion Exito 1 Falso MP3 48kHz.mp3`.
- [ ] **P20 / TP-CAR-03 (Recodificación Web Worker a MP3 CBR 44.1 kHz + ID3v2.7):** Pulsar **Reparar pista** (192 kbps CBR), escucharla en el reproductor integrado, descargar el `.mp3` y volver a arrastrarlo a la zona de carga: debe marcar **`Estándar compatible`** (`MP3 MPEG-1 Layer III`, `44100 Hz`, `CBR ~192 kbps`, `ID3v2.7.0`) con 0 incompatibilidades.
- [ ] **P21 / TP-CAR-04 (Seleccionar Carpeta USB y Empaquetado ZIP Nativo):** Probar *Seleccionar carpeta USB* y *Descargar ZIP para USB*, comprobando que `USB_Auto_MP3_Reparados.zip` descomprime sin errores de CRC32 y adapta su estética a los 6 temas de SonarSync.


## Bloque VI — Nuevas Validaciones v2.7 (Fotografías HD, Barra de Avance/Stop, Degradados, Portadas por Canción, IndexedDB y Botón Atrás)
- [ ] **P22 (10 Fondos Fotográficos Realistas Visibles en Todos los Temas):**
  - Abrir el desplegable superior/lateral → pestaña **Fondos** (o ir a *Ajustes*) y seleccionar cualquiera de las 10 fotografías realistas (*01 Consola de Grabación*, *04 Cabina DJ & Pads RGB*, *10 Amplificador de Válvulas*, etc.).
  - Comprobar que la fotografía se ve nítida en segundo plano en cualquiera de los 6 temas y ajustar el control deslizante de *Velo ahumado* en *Ajustes*.
- [ ] **P23 (Colores/Degradados por Tema, Icono Dinámico y Títulos Rosas en `Melodies`):**
  - Verificar que al cambiar de tema el logotipo de **SonarSync** (y el favicon de la pestaña del navegador) cambia automáticamente sus colores al acento del tema, y que en *Melodies Stream* los encabezados laterales **`Mis Listas`** y **`Bandejas JD`** lucen en rosa/acento.
  - Abrir el desplegable → pestaña **Colores** y activar **`Degradado Rosa + Azul Cian`** (o crear un degradado personalizado): verificar que botones, indicadores y logotipo aplican el degradado y que el botón *Reset / Volver al predeterminado* restaura el color original.
- [ ] **P24 (Cuadro de Mandos Oculto en Reposo + Barra de Avance Interactiva + Botón `Stop`):**
  - Al entrar en la app sin reproducir nada, comprobar que **no** aparece ningún cuadro de reproducción ocupando espacio abajo.
  - Reproducir cualquier canción: verificar que emerge el cuadro de mandos con la **barra de avance en tiempo real** (`mm:ss`), arrastrar la barra para adelantar/retroceder la canción, y pulsar el botón rojo **`Stop` (`■`)** comprobando que el audio se detiene y el cuadro desaparece por completo.
- [ ] **P25 (Carátulas Individuales en Alta Calidad en Artistas y Playlists):**
  - Pegar `https://open.spotify.com/intl-es/artist/66ihevNkSYNzRAl44dx6jJ` o una playlist pública de Spotify: comprobar que cada canción de la lista muestra su **propia carátula original en alta calidad** (y no la misma foto repetida o borrosa).
- [ ] **P26 (Clic en Álbumes, EPs y Selección Múltiple de Singles en Discografías):**
  - Dentro de un artista de Spotify, entrar en **Álbumes** o **EPs** y pinchar sobre cualquiera de ellos: debe abrirse inmediatamente su listado de canciones.
  - Entrar en **Singles**: comprobar que pinchar en un single abre esa canción directamente, y que marcar las casillas de 3 o 4 singles habilita el botón **`Cargar Singles marcados (N)`** para buscar sus URLs de YouTube juntos.
- [ ] **P27 (Botón Atrás del Ratón y Gesto Atrás del Móvil):**
  - Buscar un artista → ir a *Singles* → entrar en un single → cambiar a *Mis Listas*. Pulsar **Atrás** en el ratón o en el móvil repetidamente y verificar que retrocede paso a paso: `Mis Listas` → `Single abierto` → `Rejilla de Singles` → `PlayList del artista` → `Inicio limpio`.
- [ ] **P28 (Playlists de +100 Canciones):**
  - Probar una URL de playlist de +100 canciones (el Worker intenta primero extraer el token de sesión anónima del reproductor web para paginar más allá de 100) y, si Spotify limita la red sin sesión a 100 temas, usar el enlace directo a *Exportify.net* en `+100 CSV / Varias URLs` comprobando que carga las +100/+500 pistas con sus carátulas individuales HD.
- [ ] **P29 (IndexedDB Persistente, Espacio Usado, Limpieza y Exportar/Importar `.JSON`):**
  - En *Ajustes → Base de Datos Local IndexedDB*, revisar la barra de espacio usado (`IndexedDB` + `LocalStorage`), pulsar **Hacer Persistente IndexedDB**, probar **Limpiar archivos y cachés innecesarias**, pulsar **Exportar Configuración (.JSON)** y volver a cargarla con **Importar Configuración (.JSON)** verificando que restaura temas, colores, listas, bandejas e historial.


## Bloque VII — Nuevas Validaciones v2.7 (Fondos por Tema + Drag & Drop, Sidebar Difuminada, Banner Spotify sin Duplicados, Carátulas Multi-Motor y Auto-Sync)
- [ ] **P30 (Fondos Independientes por Tema + Subida Arrastrando Imágenes):**
  - Asignar un fondo fotográfico en *Melodies Stream*, cambiar a *Nocturna Live Club* y asignar otro distinto (o subir una foto propia arrastrándola al recuadro de *Fondos*): al alternar entre ambos temas cada uno conserva su fondo propio.
- [ ] **P31 (Sidebar Izquierda Ultra-Difuminada Editable + Todos los Iconos con Color en `Melodies`):**
  - En *Melodies Stream*, verificar que los 6 iconos del menú izquierdo (*Descubrir, Mis Listas, Bandejas JD, CarAudio USB, Historial, Ajustes*) lucen con el color de acento del tema.
  - Verificar que detrás de la barra lateral izquierda se intuye el fondo mucho más difuminado que en el lienzo principal, y probar en *Ajustes* tanto el deslizador de **Opacidad del panel lateral** como la casilla para dejarlo en **Predeterminado sólido (sin fondo)**.
- [ ] **P32 (Barra de Oscurecimiento 0%–92% Corregida con Transición Elástica):**
  - Mover la barra *Oscurecimiento / Velo ahumado sobre la foto* en *Ajustes* desde `0%` (foto totalmente clara y sin relleno rosa a la izquierda) hasta `92%`, comprobando que el relleno coloreado coincide exactamente con el círculo del control y que la barra se expande suavemente al interactuar.
- [ ] **P33 (Pinchar y Arrastrar CSV + Botón `Explorar Spotify`):**
  - Pegar cualquier enlace de Spotify en el buscador principal y comprobar que el botón derecho cambia a **`Explorar Spotify`**.
  - Abrir `+100 CSV / Varias URLs` y arrastrar un archivo `.CSV` directamente encima del recuadro punteado comprobando que se carga al instante.
- [ ] **P34 (Botón `Sync` a Mano + Sincronización Automática):**
  - Comprobar que en la parte superior de la barra lateral (y en la cabecera de los demás temas) aparece el botón **`Sync`**, pulsarlo para verificar la sincronización inmediata con IndexedDB / Cloudflare KV y comprobar que al editar una lista o bandeja se auto-sincroniza solo a los ~2 segundos.
- [ ] **P35 (Banner Panorámico de Artista Estilo Spotify sin Duplicar Imagen ni Título):**
  - Pegar `https://open.spotify.com/intl-es/artist/66ihevNkSYNzRAl44dx6jJ` y pulsar **Explorar Spotify**: debe mostrarse **un único banner panorámico superior** con *Verificado/a por Spotify*, nombre grande y oyentes mensuales, y debajo directamente la fila *Populares* con las canciones (sin volver a repetir la foto cuadrada ni el título *Carín León — Spotify PlayList*).
- [ ] **P36 (Carátulas Individuales Distintas en Canciones de Artista y Playlists):**
  - En esa misma lista de *Carín León* o en una playlist pública, verificar que tras actualizar `worker/worker.js` a la `v2.7` cada canción muestra su **propia carátula individual** (*El Comienzo* en *QUE VUELVAS*, portada de *Según Quién*, *Primera Cita*, etc.) gracias a la triple cascada `Spotify oEmbed` → `Deezer` → `iTunes`.


## Bloque VIII — Nuevas Validaciones v2.7 (Oscurecimiento/Modo por Tema, Cabecera Clásica de Artista, Carga Instantánea + Portadas en 2º Plano, Portadas HD de Playlist y Nube Sync 10 Min)
- [ ] **P37 (Oscurecimiento y Modo Oscuro/Claro Propios de Cada Tema — Fix `Daylight`):**
  - Poner un fondo en *Melodies Stream* con oscurecimiento al `30%` en modo *Oscuro*.
  - Cambiar al tema *Daylight Hi-Fi* (que se abre en modo *Claro*) y poner otro fondo con oscurecimiento al `70%`.
  - Volver a *Melodies Stream*: verificar que **sigue en modo Oscuro** automáticamente y conserva su `30%` de oscurecimiento propio.
- [ ] **P38 (Cabecera Circular Clásica de Artista sin Duplicar Abajo):**
  - Pegar `https://open.spotify.com/intl-es/artist/66ihevNkSYNzRAl44dx6jJ` y pulsar **Explorar Spotify**: comprobar que vuelve a mostrarse la cabecera limpia con foto circular y *PERFIL DE ARTISTA* (sin el banner panorámico recortado) y debajo directamente la barra *Populares* sin duplicar foto ni título.
- [ ] **P39 (Carga Instantánea de URLs + Cambio de Miniportadas en Segundo Plano sin Saturar IndexedDB):**
  - Pegar una URL de artista o playlist de Spotify: verificar que la lista completa de canciones aparece **de inmediato** con la portada principal y, en los segundos siguientes, cada fila va actualizando su propia carátula individual en segundo plano.
  - Volver a cargar esa misma URL y comprobar que las carátulas aparecen al instante desde el diccionario ligero de URLs, verificando en *Ajustes → IndexedDB* que el espacio ocupado apenas varía unos pocos KB.
- [ ] **P40 (Portada Principal de Playlist en Alta Resolución Nítida):**
  - Cargar una playlist con portada personalizada (como *FLAMENKITO 2027*) tras desplegar `worker/worker.js` v2.7 y comprobar que la carátula grande superior se ve nítida en alta resolución (`640x640`) y no turbia/pixelada.
- [ ] **P41 (Icono de Nube con Punto de Estado y Auto-Sync cada 10 Minutos):**
  - Comprobar que el botón de sincronización es únicamente una **nube sin texto con un puntito de estado**: verde al entrar, cambia a **ámbar** cuando modificas una lista/bandeja (sin lanzar peticiones continuas al servidor, sincronizando solo cada 10 minutos si hubo cambios) y vuelve a **verde** al pulsar la nube manualmente.


## Bloque IX — Nuevas Validaciones v2.7 (Cabecera Unificada de Artista con Foto Redonda y Caché Instantánea No-Bloqueante)
- [ ] **P42 (Cabecera de Artista Estilo Playlist con Foto Redonda del Mismo Tamaño):**
  - Buscar un artista o pegar `https://open.spotify.com/intl-es/artist/66ihevNkSYNzRAl44dx6jJ` y pulsar **Explorar Spotify**.
  - Verificar que aparece **una única cabecera** con la misma composición horizontal que las playlists: a la izquierda la foto del artista **redonda (`rounded-full`)** del mismo tamaño (`192×192 px` en escritorio) que la carátula cuadrada de las playlists; en el centro la etiqueta **`PERFIL DE ARTISTA`**, el nombre grande (`Carín León`) y debajo **`10 éxitos en PlayList • 148 publicaciones en discografía`**; y a la derecha los 4 botones organizados en dos filas (*Escuchar* + *Buscar Enlaces YouTube* arriba; *A Mis Listas...* + *A Bandeja JD...* abajo).
  - Cambiar a las pestañas *Todos*, *Álbumes* o *Singles* y comprobar que la foto del artista sigue siendo redonda y del mismo tamaño sin duplicarse.
- [ ] **P43 (Imágenes Almacenadas Instantáneas sin Ralentizar Canciones ni Playlists):**
  - Cargar por primera vez una playlist o artista: verificar que el listado completo de canciones aparece de inmediato en pantalla sin esperar a las imágenes ni a la paginación de discografía.
  - Volver a cargar esa misma canción, artista o playlist: comprobar que tanto las pistas como sus portadas individuales ya almacenadas se pintan de forma inmediata (`0 ms` desde el diccionario de URLs + caché HTTP del Service Worker) sin bloquear la interfaz ni aumentar el tamaño de IndexedDB.


## Bloque X — Nuevas Validaciones v2.7 (Dashboard, Presentación Animada SonarSync Wrapped y Búsqueda de Playlists con Icono de Origen)
- [ ] **P44 (Búsqueda de Playlists por Texto + Icono `Spotify`/`Deezer` + Aviso Compacto):**
  - Escribir `flamenco pop` en el buscador: comprobar que ya en el desplegable en vivo aparece la sección **Playlists / Listas** con su portada, número de pistas y el pequeño icono de origen (**Spotify** o **Deezer**), y que si Spotify limita la búsqueda anónima de texto aparece únicamente el indicador compacto `Spotify texto limitado · listas vía Deezer` en la cabecera sin ocupar filas extra.
  - Pulsar **Explorar** (o `Enter`) con `flamenco pop`: comprobar que se abre la vista completa de resultados con pestañas (`Todo`, `Playlists / Listas`, `Álbumes`, `Canciones`, `Artistas`) y que al pinchar cualquier playlist se cargan todas sus canciones listas para escuchar o enviar a JDownloader.
- [ ] **P45 (Nueva Sección `Dashboard` antes de `Ajustes` y Cero Consumo de API):**
  - Verificar que en el menú lateral (en *Melodies*) y en la cabecera superior (en el resto de temas) aparece **Dashboard** justo antes de **Ajustes**.
  - Entrar en **Dashboard** y comprobar los contadores con animación física, la curva SVG de actividad de 14 días, las pestañas deslizantes (*Pulso & Flujo*, *Top Artistas & Canciones*, *Motores, APIs & Memoria*) y verificar en la barra superior que abrir el Dashboard o escuchar canciones **no incrementa** el contador `API` de YouTube (`0 tokens / 0 cuota`).
- [ ] **P46 (Presentación Animada `SonarSync Wrapped` Lanzada por Botón + Descarga `.PNG`):**
  - Dentro de **Dashboard**, acercar el ratón al botón magnético **Abrir Mi SonarSync Wrapped** y pulsarlo.
  - Verificar que se abre la presentación animada a pantalla completa con fondos fotográficos realistas en movimiento suave, 5 diapositivas con barras de progreso superiores, controles de *Pausa*, *Anterior / Siguiente*, botón de altavoz para sonar tu #1 y en la última diapositiva pulsar **Descargar Mi Tarjeta Wrapped (.PNG)** comprobando que exporta el póster en alta resolución.


## Bloque XI — Nuevas Validaciones v2.7 (Enlace Persistente al Reproducir, Checks + Lista Fija Favoritas, Filtros Año/Género y Sección Reproducción)
- [ ] **P47 (Enlace de YouTube Visible y Guardado al Reproducir sin Doble Petición):**
  - Cargar cualquier álbum o playlist nueva y, **sin** pulsar *Buscar Enlaces YouTube*, pulsar directamente el botón **Play (`▶`)** de una canción.
  - Comprobar que en cuanto empieza a sonar, en esa misma fila aparece automáticamente el título del vídeo de YouTube, el badge de precisión y el icono de enlace externo, y que si después pulsas *Buscar Enlaces YouTube* para todo el disco, esa canción **no** vuelve a pedirse una segunda vez.
- [ ] **P48 (Casillas `Check` de Selección en Todos los Temas):**
  - Verificar en *Melodies Stream*, *Bepop Non-Stop* y el resto de temas que las casillas de selección a la izquierda de cada pista son siempre **`Checks` cuadrados (`☑ / ☐`)** y ya no corazones.
- [ ] **P49 (Lista Fija Imborrable `Favoritas` + Botón Corazón `♥` Directo):**
  - Entrar en **Mis Listas** y verificar que la primera lista es **`♥ Favoritas`**, marcada como **`Lista Fija`** y sin botón de borrar ni renombrar.
  - En cualquier canción del *Buscador* o del reproductor inferior, pulsar el icono **`♥`** situado junto a *Reproducir* y *Añadir a lista*: verificar que el corazón se rellena con animación y la canción aparece directamente dentro de **`Favoritas`**.
- [ ] **P50 (Año y Género en Canciones + Filtros por Artista, Año y Género en Mis Listas):**
  - Comprobar que las canciones cargadas muestran etiquetas discretas de **Año** (ej. `2024`) y **Género** (ej. `Pop`, `Urbano latino`, `Electronic`) conforme se hidratan en segundo plano.
  - Entrar en **Mis Listas** con varias canciones guardadas y probar los desplegables de **Filtrar por: Artista, Año y Género** (y edición manual con el icono del lápiz), verificando que filtra al instante y permite reproducir solo la selección filtrada.
- [ ] **P51 (Nueva Sección `Reproducción` Persistente con Escuchadas, Próximas y Continuación tras `Stop`):**
  - Cargar una playlist en *Descubrir*, iniciar su reproducción, cambiar a otra pestaña y volver a *Descubrir* (que queda limpio para nuevas búsquedas).
  - Entrar en la nueva sección **`Reproducción`** (o hacer clic sobre el título de la canción en la barra inferior): verificar que sigue ahí toda la playlist con sus pestañas **Cola Completa**, **Actual y Próximas** y **Ya Escuchadas**.
  - Pulsar el botón rojo **`Stop` (`■`)** para cerrar la barra inferior, volver a entrar en **`Reproducción`** y pulsar **`Continuar desde #N`** comprobando que reanuda la lista exactamente en el punto donde se detuvo.


## Bloque XII — Nuevas Validaciones v2.7 (Precarga Anticipada a 10 Segundos y Extracción Real de Año/Género con Ordenación)
- [ ] **P52 (Precarga Automática de la Siguiente Canción a Falta de 10 Segundos):**
  - Reproducir cualquier playlist o lista con **`Auto-Siguiente`** activado y adelantar la barra de progreso hasta que falten unos ~10 segundos para terminar la canción actual.
  - Verificar que en la parte derecha de la barra de progreso aparece la etiqueta verde **`⚡ Lista: <nombre de la siguiente canción>`** (y en la lista de canciones ya queda relleno su enlace de YouTube) y que al llegar al final pasa a la siguiente pista de forma inmediata.
- [ ] **P53 (Extracción Real de Año y Género con el Nuevo Worker v2.7):**
  - Tras desplegar `worker/worker.js` v2.7 en Cloudflare, cargar cualquier playlist de Spotify o Deezer (o entrar en una lista ya guardada en **Mis Listas** / **Reproducción**).
  - Comprobar que las canciones van mostrando sus pastillas de **Año** (ej. `2023`, `2024`) y **Género** (ej. `Pop`, `Urbano latino`, `Dance`, `Flamenco`) junto a la duración, incluso si la portada ya estaba en caché de versiones anteriores (y probar el botón *Completar Año/Género* si quedaba alguna pista antigua sin enriquecer).
- [ ] **P54 (Filtrar y Ordenar por Año, Género y Artista en Descubrir y Mis Listas):**
  - Tanto en una playlist abierta en **Descubrir** como dentro de **Mis Listas**, usar los selectores **Año**, **Género**, **Artista** y **Ordenar** (*Año más recientes / más antiguos*, *Género A → Z*, *Título A → Z*) verificando que el listado se reordena y filtra instantáneamente.


## Bloque XIII — Nuevas Validaciones v2.7 (Fix Pantalla Vacía en URLs de Spotify, Persistencia tras `F5` y Botón `Anterior` a 0 Cuota)
- [ ] **P55 (Carga Correcta de URLs de Spotify sin Pantalla Vacía):**
  - Pegar cualquier URL de canción, álbum, playlist o artista de Spotify (ej. `https://open.spotify.com/intl-es/artist/66ihevNkSYNzRAl44dx6jJ` o una playlist) y pulsar **Explorar Spotify**: comprobar que aparece primero el esqueleto de carga y enseguida se renderiza la colección completa con todas sus canciones sin quedarse jamás la pantalla vacía.
- [ ] **P56 (Permanencia en el Mismo Sitio al Refrescar la Web con `F5`):**
  - Entrar en cualquier sección (por ejemplo **Mis Listas**, **Dashboard**, **CarAudio USB**, o abrir una playlist/artista dentro de **Descubrir**) y pulsar **`F5`** (o el botón Refrescar del navegador): verificar que al recargar sigues exactamente en esa misma sección o playlist abierta, sin enviarte al inicio vacío.
- [ ] **P57 (Botón `Anterior` en el Reproductor — Re-escucha con 0 Tokens y 0 Basura en Disco):**
  - Reproducir una playlist desde la pista #1, pasar a la pista #2 y pulsar el botón **`⏮ Anterior`**: comprobar que regresa instantáneamente a la pista #1 sin incrementar el contador **`API Hoy`** (0 peticiones de búsqueda) y verificar en *Ajustes → IndexedDB* que no se almacena ningún archivo pesado de audio o vídeo en el navegador.


## Bloque XIV — Nuevas Validaciones v2.7 (Barra Lateral Clavada en Scroll Largo y Cola en 2º Plano de Año/Género sin Corte de 50 Subrequests)
- [ ] **P58 (Barra Lateral Izquierda Fija al 100 % al Bajar hasta la Canción #100+ en `Melodies Stream`):**
  - En el tema *Melodies Stream*, cargar una playlist de 100 canciones y hacer scroll hasta abajo del todo (pista `#100`), tanto sin reproductor activo como con una canción sonando abajo.
  - Verificar que la columna lateral izquierda no sube ni un solo píxel: el logotipo superior **`SonarSync`** y el cuadro inferior **`API Hoy / JDownloader`** permanecen enteros y perfectamente encuadrados en pantalla.
- [ ] **P59 (Completado Automático en 2º Plano de Año y Género sin Corte `41 → 18 → 9`, Caché Instantánea y Fin Limpio sin Bucles):**
  - Tras desplegar `worker/worker.js` v2.7 en Cloudflare, pegar una playlist de ~100 canciones en **Descubrir**: verificar que las 100 pistas aparecen al instante y que el indicador discreto `2º plano Año/Género (X/100)` avanza solo de 8 en 8 hasta desaparecer al terminar (rellenando también los tramos finales `#93–#100` que antes cortaba el límite de subrequests) sin congelar la web ni lanzar avisos de error.
  - Limpiar el buscador y volver a pegar esa misma playlist: comprobar que **Año**, **Género** y **Portada** de las canciones ya aparecen instantáneamente desde la caché compacta local (`0` peticiones nuevas) y que si alguna canción rara no tiene género en ningún catálogo no vuelve a quedarse buscándola en bucle.


## Bloque XV — Nuevas Validaciones v2.7 (Filtro Desplegable por Icono, Reset sin Texto, Aviso `+100` con `Ver más` y Tooltips Universales)
- [ ] **P60 (Botón de Filtro Solo Icono junto a `Edición Limpia CD` y Barra Desplegable):**
  - Cargar cualquier álbum o playlist en **Descubrir**: verificar que la barra de filtros (*Artista*, *Año*, *Género*, *Ordenar*) **no** aparece abierta por defecto y que justo a la derecha del botón *Edición Limpia CD* hay un botón redondo de **solo icono** de ajustes/filtros.
  - Pulsar ese icono para desplegar la barra de filtros y volver a pulsarlo con un filtro aplicado comprobando que se pliega mostrando un pequeño punto verde indicador de filtro activo.
- [ ] **P61 (Botón de Restaurar Filtro con Solo el Icono de Flecha Circular):**
  - Con la barra de filtros desplegada en **Descubrir**, ordenar por *Año* o filtrar por *Género*: comprobar que el botón que aparece a la derecha para restaurar muestra **únicamente el icono de la flecha circular** sin la palabra `"Reset"`.
- [ ] **P62 (Aviso Amarillo de 100 Pistas Compacto con `⚠ Ver más` y Transición Emergente):**
  - Cargar una playlist pública de Spotify de más de 100 canciones: verificar que ya no sale la franja amarilla gigante de lado a lado, sino una pequeña pastilla amarilla discreta con el triángulo y **`Ver más`** junto al contador de pistas seleccionadas, y que al pulsar **`Ver más`** se despliega suavemente desde el propio botón el cuadro con el mensaje completo (pudiendo cerrarlo al pulsar *Ocultar* o `✕`).
- [ ] **P63 (Texto Explicativo al Pasar el Ratón en Todos los Botones):**
  - Pasar el cursor por encima de cualquier botón en *Descubrir*, *Reproducción*, *Mis Listas*, *Bandejas JD*, *CarAudio USB*, *Historial*, *Dashboard*, *Wrapped* y *Ajustes*, verificando que siempre emerge el recuadro informativo explicando qué hace ese botón.
