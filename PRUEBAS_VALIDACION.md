# Plan de Pruebas Autoincremental — SonarSync

## Pruebas base (v1.0 – v1.3)
- [ ] **P1:** GitHub Actions en verde y cerradura `SECRET_ACCESS_KEY` rechaza `401` con clave inválida.
- [ ] **P2:** Autocompletado en vivo y extracción de URLs de Spotify (`/intl-es/album/...` incluida).
- [ ] **P3:** Smart Match YouTube, Mini-Player, Bandeja Multi-CD e Historial.

## Pruebas de regresión y nuevas funciones (v1.4)
- [ ] **P4 (Limpieza al borrar):** Borra todo el texto del buscador (o pulsa `X`): debe desaparecer el álbum, artista y discografía abiertos.
- [ ] **P5 (Discografía completa):** Selecciona un artista con amplia discografía y verifica paginación más allá de 35 lanzamientos.
- [ ] **P6 (Cuota y clave activa):** Realiza un match con varias claves (en Cloudflare o Ajustes), recarga (`F5`) y verifica que `API X/~quota` mantiene el día y muestra `CF_KEY#` o `EXTRA#`.
- [ ] **P7 (Temas y modo):** Alterna entre *Broadcast*, *Rail* y *Stage* en modo *Oscuro* y *Claro* verificando transiciones sin recuadros uniformes.
- [ ] **P8 (JDownloader FolderWatch y filtros):** Copia el `.crawljob` a la carpeta `folderwatch` de JDownloader 2 (no `Archivo → Importar`) y valida reglas de `Linkgrabber Filter` para omitir imágenes o forzar audio.
