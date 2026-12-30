# Guía Paso a Paso: Configurar y Ampliar tu Worker en `dash.cloudflare.com`

## 1. Actualizar el código del Worker
1. Entra en `dash.cloudflare.com` -> **Compute (Workers) -> Workers & Pages** -> selecciona tu Worker.
2. Pulsa **Edit code** (arriba a la derecha).
3. Borra todo el contenido anterior, pega el código íntegro de `worker/worker.js` y pulsa **Deploy**.

## 2. Configurar una o varias claves de YouTube en Cloudflare
El Worker soporta **dos formas** simultáneas de guardar múltiples claves de YouTube Data API v3 en **Settings -> Variables and Secrets**:

* **Método A (Todas juntas en `YOUTUBE_API_KEY` separadas por comas):**
  Edita `YOUTUBE_API_KEY` (tipo `Secret`) y pega todas tus claves separadas por comas sin espacios o con comas:
  `AIzaSyClaveProyecto1,AIzaSyClaveProyecto2,AIzaSyClaveProyecto3`
* **Método B (Variables numeradas individuales, más ordenado):**
  Deja la original en `YOUTUBE_API_KEY` y pulsa **+ Add** para crear secretos adicionales llamados:
  - `YOUTUBE_API_KEY_2`
  - `YOUTUBE_API_KEY_3`
  - `YOUTUBE_API_KEY_4` (hasta `YOUTUBE_API_KEY_30`).

### ¿Qué pasa si tienes claves en Cloudflare y también en Ajustes de la Web?
El Worker las une todas en una sola cola de rotación (**primero las de Cloudflare `CF#1, CF#2...` y después las locales `WEB#1...`**) y **elimina duplicados automáticamente** si pusiste la misma clave en ambos sitios.
