# Guía Paso a Paso: Crear tu Worker en la Web de Cloudflare (`dash.cloudflare.com`)

No necesitas usar terminal ni instalar nada en tu ordenador. Todo se hace desde el navegador en 3 minutos:

## Paso 1: Crear el Worker y pegar el código
1. Entra en [https://dash.cloudflare.com](https://dash.cloudflare.com) e inicia sesión.
2. En el menú lateral izquierdo, haz clic en **Compute (Workers)** -> **Workers & Pages**.
3. Pulsa el botón azul **Create** y selecciona **Create Worker** (o *Start with Hello World!*).
4. Ponle de nombre `sonarsync-worker` y pulsa **Deploy**.
5. En la siguiente pantalla, pulsa el botón **Edit code** (arriba a la derecha).
6. Borra todo el código de ejemplo que aparece a la izquierda, abre el archivo `worker/worker.js` de este ZIP, **copia todo su contenido y pégalo ahí**.
7. Pulsa el botón azul **Deploy** (arriba a la derecha) y vuelve atrás al panel del Worker.

## Paso 2: Poner tu Cerradura / Clave Maestra (`SECRET_ACCESS_KEY`)
1. Dentro de tu Worker en Cloudflare, entra en la pestaña **Settings** -> sección **Variables and Secrets**.
2. Haz clic en **+ Add**.
3. En **Type** elige `Secret` (o `Text`), en **Variable name** escribe exactamente:
   `SECRET_ACCESS_KEY`
4. En **Value** escribe la contraseña o PIN largo que tú quieras (ej. `MiClaveSonar2026!`). Esta será la llave con la que desbloquearás tu app SonarSync la primera vez.
5. Pulsa **Deploy** / **Save**.

## Paso 3 (Opcional): Añadir Caché KV para gastar 0 cuota en canciones repetidas
1. En el menú izquierdo de Cloudflare ve a **Storage & Databases** -> **KV**.
2. Pulsa **Create a namespace**, llámalo `SONARSYNC_CACHE` y créalo.
3. Vuelve a tu Worker (`Workers & Pages` -> `sonarsync-worker` -> **Settings** -> **Bindings**).
4. Pulsa **+ Add** -> selecciona **KV Namespace**:
   - **Variable name:** `SONARSYNC_CACHE`
   - **KV Namespace:** elige `SONARSYNC_CACHE`
5. Guarda los cambios.

## Paso 4 (Opcional): Conseguir y poner tu API Key de YouTube Data v3
*(Nota: Si no configuras esto todavía, el Worker funcionará igualmente usando su motor interno directo `YouTubei`, pero tener API Key oficial da máxima velocidad en las primeras 100 búsquedas del día).*
1. Entra en [https://console.cloud.google.com/](https://console.cloud.google.com/).
2. Crea un proyecto nuevo -> ve a **APIs y servicios** -> **Biblioteca**.
3. Busca **YouTube Data API v3** y pulsa **Habilitar**.
4. Ve a **Credenciales** -> **+ Crear credenciales** -> **Clave de API** y cópiala (`AIzaSy...`).
5. En tu Worker de Cloudflare (**Settings** -> **Variables and Secrets** -> **+ Add**):
   - **Variable name:** `YOUTUBE_API_KEY`
   - **Value:** pega tu clave `AIzaSy...`

*(También puedes restringir el acceso CORS añadiendo otra variable opcional `ALLOWED_ORIGIN` con valor `https://tu-usuario.github.io`).*
