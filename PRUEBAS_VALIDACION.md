# Plan de Pruebas Autoincremental — SonarSync

## Pruebas base (v1.0 – v1.4)
- [ ] **P1–P8:** Build verde, cerradura 401, Spotify `/intl-es/album/`, limpieza al borrar, discografía paginada, cuotas persistentes y `folderwatch`.

## Pruebas de regresión y nuevas funciones (v1.5)
- [ ] **P9 (6 temas + fondos):** Verifica que aparecen los 3 temas de v1.3 (*Obsidian*, *Minimal*, *Daylight*) y los 3 nuevos (*Broadcast*, *Rail*, *Stage*) con fondos visuales distintos y modo Oscuro/Claro.
- [ ] **P10 (URL de artista Spotify):** Pega `https://open.spotify.com/intl-es/artist/66ihevNkSYNzRAl44dx6jJ?si=ci3aeh3HQXaSDpFstg70YQ` y verifica que abre su discografía.
- [ ] **P11 (Múltiples bandejas):** Crea una segunda bandeja, marca una como predeterminada y al pulsar *Añadir a Bandeja Multi-CD* verifica que pregunta en cuál meter el disco.
- [ ] **P12 (Tipos de archivo en JD):** Comprueba que al enviar por CNL2 o `folderwatch` JDownloader reconoce los formatos de vídeo/audio sin marcarlos como *Otros*.
