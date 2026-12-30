# SonarSync — Smart Audio Sourcing & JDownloader Sync PWA

Aplicación web progresiva (**PWA**) sin servidores propios, alojada en **GitHub Pages** y respaldada por un **Cloudflare Worker** privado con cerradura de acceso.

## Guía Rápida de Instalación (100 % desde el Navegador: `github.dev` + `dash.cloudflare.com`)

### Parte A: Subir SonarSync a GitHub usando `.dev`
1. Crea un repositorio nuevo en GitHub (ej. `sonarsync`) marcando *Add a README file* para que se inicialice la rama `main`.
2. Dentro de tu repositorio en GitHub, ve a **Settings** -> **Pages**:
   - En **Build and deployment -> Source**, cambia *Deploy from a branch* por **GitHub Actions**.
3. Vuelve a la portada de tu repositorio y pulsa la tecla punto (`.`) en tu teclado (o cambia `github.com` por `github.dev` en la barra de direcciones) para abrir el editor web **github.dev**.
4. Descomprime el archivo `sonarsync_project.zip` en tu ordenador.
5. Selecciona **todas las carpetas y archivos** de dentro (incluyendo la carpeta `.github`, `public`, `src`, `worker`, `package.json`, `vite.config.js`, etc.) y **arrástralos directamente al panel izquierdo de archivos de `github.dev`**.
6. En la barra izquierda de `github.dev`, abre el icono de **Control de código fuente (Source Control)**, escribe un mensaje como `Deploy SonarSync v1` y pulsa **Commit & Push**.
7. Ve a la pestaña **Actions** de tu repositorio en `github.com`: verás que el workflow `Deploy SonarSync PWA to GitHub Pages` compila y publica tu web automáticamente en ~45 segundos.

### Parte B: Crear el Worker en la Interfaz Web de Cloudflare
Sigue la guía detallada incluida en [`worker/GUIA_CLOUDFLARE_WEB.md`](./worker/GUIA_CLOUDFLARE_WEB.md):
1. Crea un Worker en `dash.cloudflare.com` -> pulsa **Edit code** -> pega el contenido íntegro de `worker/worker.js` y pulsa **Deploy**.
2. En **Settings -> Variables and Secrets** del Worker, añade `SECRET_ACCESS_KEY` con tu contraseña personal (y opcionalmente `YOUTUBE_API_KEY`).
3. Copia la URL de tu Worker (`https://sonarsync-worker.tu-subdominio.workers.dev`) y pégala junto a tu clave al abrir tu web de GitHub Pages.
