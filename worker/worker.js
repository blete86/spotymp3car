/**
 * SONARSYNC CLOUDFLARE WORKER (v1.9)
 * Listo para copiar y pegar directamente en el editor web de dash.cloudflare.com
 *
 * Variables en Settings -> Variables and Secrets de tu Worker:
 *   - SECRET_ACCESS_KEY (Obligatoria): Tu PIN o clave maestra personal para desbloquear la PWA.
 *   - YOUTUBE_API_KEY   (Opcional): Admite UNA clave o VARIAS claves separadas por comas (ej: AIza1...,AIza2...,AIza3...).
 *   - YOUTUBE_API_KEY_2, YOUTUBE_API_KEY_3 ... YOUTUBE_API_KEY_30 (Opcionales):
 *                       También puedes añadir claves adicionales como secretos individuales numerados.
 *   - ALLOWED_ORIGIN    (Opcional): Ej. https://blete86.github.io
 *
 * KV Namespace Binding (Opcional pero recomendado para ahorrar cuota):
 *   - Variable name: SONARSYNC_CACHE
 */

export default {
  async fetch(request, env) {
    const corsHeaders = getCorsHeaders(request, env);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);

    if (url.pathname === '/' || url.pathname === '/health') {
      return jsonResponse({ service: 'SonarSync Worker v1.9', status: 'online' }, 200, corsHeaders);
    }

    const clientKey = request.headers.get('X-Sonar-Key') || '';
    const masterKey = (env.SECRET_ACCESS_KEY || '').trim();
    if (!masterKey) {
      return jsonResponse(
        {
          error:
            'Falta configurar SECRET_ACCESS_KEY en dash.cloudflare.com (Settings -> Variables and Secrets).'
        },
        500,
        corsHeaders
      );
    }
    if (clientKey !== masterKey) {
      return jsonResponse({ error: 'Clave Maestra incorrecta. Acceso denegado.' }, 401, corsHeaders);
    }

    try {
      const cfKeys = collectCloudflareYtKeys(env);

      // 1. Ping & Cloudflare Key Pool Inventory
      if (url.pathname === '/api/ping') {
        return jsonResponse(
          {
            ok: true,
            kvBound: Boolean(env.SONARSYNC_CACHE),
            ytApiConfigured: cfKeys.length > 0,
            cfKeysCount: cfKeys.length,
            cfKeyLabels: cfKeys.map((k) => k.maskedLabel)
          },
          200,
          corsHeaders
        );
      }

      // 1b. Auto-Sync & 1-Click Cloud Backup via Cloudflare KV (SONARSYNC_CACHE)
      if (url.pathname === '/api/backup') {
        if (request.method === 'GET') {
          if (!env.SONARSYNC_CACHE) {
            return jsonResponse({ ok: true, kvBound: false, backup: null }, 200, corsHeaders);
          }
          const saved = await env.SONARSYNC_CACHE.get('user:cloud_backup:v1', 'json');
          return jsonResponse({ ok: true, kvBound: true, backup: saved || null }, 200, corsHeaders);
        }
        if (request.method === 'POST') {
          const body = await request.json();
          if (!env.SONARSYNC_CACHE) {
            return jsonResponse({ ok: true, kvBound: false, savedAt: new Date().toISOString() }, 200, corsHeaders);
          }
          const payload = { ...body, savedAt: new Date().toISOString() };
          await env.SONARSYNC_CACHE.put('user:cloud_backup:v1', JSON.stringify(payload));
          return jsonResponse({ ok: true, kvBound: true, savedAt: payload.savedAt }, 200, corsHeaders);
        }
      }

      // 2. Live Typeahead Autocomplete (High-Res 500x500 artwork, 0 YouTube quota)
      if (url.pathname === '/api/autocomplete') {
        const q = (url.searchParams.get('q') || '').trim();
        if (!q) return jsonResponse({ albums: [], tracks: [], artists: [] }, 200, corsHeaders);
        const result = await handleAutocomplete(q, env);
        return jsonResponse(result, 200, corsHeaders);
      }

      // 3. Full Album Tracklist
      if (url.pathname === '/api/catalog/album') {
        const id = url.searchParams.get('id');
        const source = url.searchParams.get('source') || 'deezer';
        const albumData = await handleAlbumLookup(id, source);
        return jsonResponse(albumData, 200, corsHeaders);
      }

      // 4. Full Paginated Artist Discography (with album / single / ep / compile types)
      if (url.pathname === '/api/catalog/artist') {
        const id = url.searchParams.get('id');
        const name = url.searchParams.get('name') || '';
        const artistData = await handleArtistDiscography(id, name);
        return jsonResponse(artistData, 200, corsHeaders);
      }

      // 5. Spotify Public URL Resolver (track, album, playlist, artist + /intl-es/)
      if (url.pathname === '/api/spotify/resolve' && request.method === 'POST') {
        const body = await request.json();
        const resolved = await resolveSpotifyPublicUrl(body.url || '', env);
        return jsonResponse(resolved, 200, corsHeaders);
      }

      // 5b. Batch Individual High-Res Track Cover Hydrator (for Playlists >35 tracks & CSVs)
      if (url.pathname === '/api/covers/hydrate' && request.method === 'POST') {
        const body = await request.json();
        const covers = await hydrateTrackCoversBatch(body.tracks || [], env);
        return jsonResponse({ covers }, 200, corsHeaders);
      }

      // 6. Cascading YouTube Smart Match (KV -> Unified CF+Web Key Pool -> YouTubei -> Piped)
      if (url.pathname === '/api/youtube/match' && request.method === 'POST') {
        const body = await request.json();
        const extraKeys = (request.headers.get('X-Extra-YT-Keys') || '')
          .split(/[\s,;]+/)
          .map((s) => s.trim())
          .filter(Boolean);
        const pipedHeader = (request.headers.get('X-Piped-Instances') || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

        const matchData = await smartMatchYouTube(body, env, cfKeys, extraKeys, pipedHeader);
        return jsonResponse(matchData, 200, corsHeaders);
      }

      // 7. Optional DLC Proxy
      if (url.pathname === '/api/dlc' && request.method === 'POST') {
        const body = await request.json();
        const dlcContent = await generateDlcFromServer(body.urls || [], body.title || 'SonarSync');
        return jsonResponse({ dlc: dlcContent }, 200, corsHeaders);
      }

      return jsonResponse({ error: 'Ruta no encontrada en el Worker' }, 404, corsHeaders);
    } catch (err) {
      return jsonResponse({ error: err.message || 'Error interno en el Worker' }, 500, corsHeaders);
    }
  }
};

/**
 * Collects and deduplicates all YouTube API keys stored in Cloudflare Secrets/Variables:
 * - Supports comma/space/newline-separated list inside YOUTUBE_API_KEY
 * - Supports individual numbered variables YOUTUBE_API_KEY_1 .. YOUTUBE_API_KEY_30
 */
function collectCloudflareYtKeys(env) {
  const rawList = [];
  if (env.YOUTUBE_API_KEY) {
    rawList.push(...String(env.YOUTUBE_API_KEY).split(/[\s,;]+/));
  }
  for (let i = 1; i <= 30; i++) {
    const val = env[`YOUTUBE_API_KEY_${i}`];
    if (val) {
      rawList.push(...String(val).split(/[\s,;]+/));
    }
  }

  const seen = new Set();
  const out = [];
  for (const item of rawList) {
    const k = item.trim();
    if (k.length >= 20 && !seen.has(k)) {
      seen.add(k);
      const idx = out.length + 1;
      const tail = k.slice(-3);
      out.push({
        key: k,
        shortLabel: `CF#${idx}`,
        maskedLabel: `CF#${idx} (${k.slice(0, 4)}…${tail})`
      });
    }
  }
  return out;
}

function getCorsHeaders(request, env) {
  const reqOrigin = request.headers.get('Origin') || '*';
  const allowed = (env.ALLOWED_ORIGIN || '').trim();
  const originHeader = allowed ? allowed : reqOrigin;

  return {
    'Access-Control-Allow-Origin': originHeader,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Sonar-Key, X-Extra-YT-Keys, X-Piped-Instances',
    'Access-Control-Max-Age': '86400'
  };
}

function jsonResponse(obj, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(obj), {
    status,
    headers: {
      'Content-Type': 'application/json;charset=utf-8',
      ...extraHeaders
    }
  });
}

async function safeFetchJson(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: {
      Accept: 'application/json',
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
      ...(options.headers || {})
    }
  });
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}: ${text.slice(0, 80)}`);
  }
  try {
    return JSON.parse(text);
  } catch {
    throw new Error(`Non-JSON response: ${text.slice(0, 80)}`);
  }
}

function inferItunesRecordType(title = '', trackCount = 0) {
  const t = title.toLowerCase();
  if (t.includes(' - single') || t.endsWith(' single')) return 'single';
  if (t.includes(' - ep') || t.endsWith(' ep')) return 'ep';
  if (t.includes('greatest hits') || t.includes('anthology') || t.includes('best of')) return 'compile';
  if (trackCount > 0 && trackCount <= 3) return 'single';
  if (trackCount >= 4 && trackCount <= 6) return 'ep';
  return 'album';
}

/* ============================================================================
 * 1. LIVE AUTOCOMPLETE & HIGH-RES CD CATALOG
 * ==========================================================================*/
async function handleAutocomplete(query, env) {
  const cacheKey = `ac:v3:${query.toLowerCase()}`;
  if (env.SONARSYNC_CACHE) {
    try {
      const cached = await env.SONARSYNC_CACHE.get(cacheKey, 'json');
      if (cached) return cached;
    } catch {}
  }

  try {
    const [albJson, trkJson, artJson] = await Promise.all([
      safeFetchJson(`https://api.deezer.com/search/album?q=${encodeURIComponent(query)}&limit=6`),
      safeFetchJson(`https://api.deezer.com/search/track?q=${encodeURIComponent(query)}&limit=6`),
      safeFetchJson(`https://api.deezer.com/search/artist?q=${encodeURIComponent(query)}&limit=4`)
    ]);

    const payload = {
      albums: (albJson.data || []).map((a) => ({
        id: String(a.id),
        title: a.title,
        artist: a.artist?.name || '',
        cover: a.cover_big || a.cover_medium || a.cover || '',
        recordType: a.record_type || 'album',
        source: 'deezer'
      })),
      tracks: (trkJson.data || []).map((t) => ({
        id: String(t.id),
        title: t.title,
        artist: t.artist?.name || '',
        album: t.album?.title || '',
        durationMs: (t.duration || 0) * 1000,
        cover: t.album?.cover_big || t.album?.cover_medium || t.album?.cover || '',
        source: 'deezer'
      })),
      artists: (artJson.data || []).map((ar) => ({
        id: String(ar.id),
        name: ar.name,
        picture: ar.picture_big || ar.picture_medium || ar.picture || '',
        source: 'deezer'
      }))
    };

    if (payload.albums.length || payload.tracks.length || payload.artists.length) {
      if (env.SONARSYNC_CACHE) {
        await env.SONARSYNC_CACHE.put(cacheKey, JSON.stringify(payload), { expirationTtl: 86400 }).catch(() => {});
      }
      return payload;
    }
  } catch {}

  // Fallback B: iTunes Search API with 500x500 artwork
  try {
    const [itAlb, itSong] = await Promise.all([
      safeFetchJson(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=album&limit=6`),
      safeFetchJson(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=6`)
    ]);

    const payload = {
      albums: (itAlb.results || []).map((a) => ({
        id: String(a.collectionId),
        title: a.collectionName,
        artist: a.artistName,
        cover: (a.artworkUrl100 || '').replace('100x100bb', '500x500bb').replace('100x100', '500x500'),
        recordType: inferItunesRecordType(a.collectionName, a.trackCount),
        source: 'itunes'
      })),
      tracks: (itSong.results || []).map((t) => ({
        id: String(t.trackId),
        title: t.trackName,
        artist: t.artistName,
        album: t.collectionName,
        durationMs: t.trackTimeMillis || 0,
        cover: (t.artworkUrl100 || '').replace('100x100bb', '500x500bb').replace('100x100', '500x500'),
        source: 'itunes'
      })),
      artists: []
    };

    if (payload.albums.length || payload.tracks.length) {
      return payload;
    }
  } catch {}

  // Fallback C: MusicBrainz
  try {
    const mbJson = await safeFetchJson(
      `https://musicbrainz.org/ws/2/release/?query=${encodeURIComponent(query)}&fmt=json&limit=6`
    );
    return {
      albums: (mbJson.releases || []).map((r) => ({
        id: String(r.id),
        title: r.title,
        artist: r['artist-credit']?.[0]?.name || '',
        cover: '',
        year: r.date ? r.date.slice(0, 4) : '',
        recordType: 'album',
        source: 'musicbrainz'
      })),
      tracks: [],
      artists: []
    };
  } catch {
    return { albums: [], tracks: [], artists: [] };
  }
}

async function handleAlbumLookup(id, source) {
  if (source === 'musicbrainz') {
    const mb = await safeFetchJson(
      `https://musicbrainz.org/ws/2/release/${encodeURIComponent(id)}?inc=recordings+artist-credits&fmt=json`
    );
    const mainArtist = mb['artist-credit']?.[0]?.name || '';
    const allTracks = [];
    for (const disc of mb.media || []) {
      for (const trk of disc.tracks || []) {
        allTracks.push({
          id: String(trk.id),
          trackNumber: allTracks.length + 1,
          title: trk.title,
          artist: trk['artist-credit']?.[0]?.name || mainArtist,
          album: mb.title,
          durationMs: trk.length || 0
        });
      }
    }
    return {
      id: `mb-alb-${id}`,
      title: mb.title || 'Álbum',
      artist: mainArtist,
      year: mb.date ? mb.date.slice(0, 4) : '',
      cover: '',
      sourceType: 'CD / MusicBrainz',
      tracks: allTracks
    };
  }

  if (source === 'itunes') {
    const data = await safeFetchJson(`https://itunes.apple.com/lookup?id=${encodeURIComponent(id)}&entity=song`);
    const results = data.results || [];
    const col = results.find((r) => r.wrapperType === 'collection') || {};
    const songs = results.filter((r) => r.wrapperType === 'track');
    return {
      id: `itunes-alb-${id}`,
      title: col.collectionName || 'Álbum',
      artist: col.artistName || '',
      year: col.releaseDate ? col.releaseDate.slice(0, 4) : '',
      cover: (col.artworkUrl100 || '').replace('100x100bb', '600x600bb').replace('100x100', '600x600'),
      sourceType: 'CD / Álbum Completo',
      tracks: songs.map((s, idx) => ({
        id: String(s.trackId),
        trackNumber: s.trackNumber || idx + 1,
        title: s.trackName,
        artist: s.artistName || col.artistName,
        album: col.collectionName,
        durationMs: s.trackTimeMillis || 0
      }))
    };
  }

  const alb = await safeFetchJson(`https://api.deezer.com/album/${encodeURIComponent(id)}`);
  if (alb.error) throw new Error('No se encontró el álbum solicitado');

  const tracksRaw = alb.tracks?.data || [];
  return {
    id: `dz-alb-${alb.id}`,
    title: alb.title,
    artist: alb.artist?.name || '',
    year: alb.release_date ? alb.release_date.slice(0, 4) : '',
    cover: alb.cover_xl || alb.cover_big || alb.cover_medium || '',
    sourceType: alb.record_type === 'single' ? 'Single' : alb.record_type === 'ep' ? 'EP' : 'CD / Álbum',
    tracks: tracksRaw.map((t, idx) => ({
      id: String(t.id),
      trackNumber: idx + 1,
      title: t.title,
      artist: t.artist?.name || alb.artist?.name || '',
      album: alb.title,
      durationMs: (t.duration || 0) * 1000
    }))
  };
}

async function handleArtistDiscography(id, name = '') {
  const seen = new Set();
  const albums = [];

  try {
    if (id) {
      let index = 0;
      const pageSize = 100;
      while (index < 600) {
        const data = await safeFetchJson(
          `https://api.deezer.com/artist/${encodeURIComponent(id)}/albums?limit=${pageSize}&index=${index}`
        );
        const batch = data.data || [];
        for (const a of batch) {
          const normKey = `${(a.title || '').toLowerCase().trim()}::${a.record_type || 'album'}`;
          if (!seen.has(normKey)) {
            seen.add(normKey);
            albums.push({
              id: String(a.id),
              title: a.title,
              year: a.release_date ? a.release_date.slice(0, 4) : '',
              cover: a.cover_big || a.cover_medium || a.cover || '',
              recordType: a.record_type || 'album',
              source: 'deezer'
            });
          }
        }
        if (batch.length < pageSize || !data.next) break;
        index += pageSize;
      }
    }
  } catch {}

  if (name && albums.length < 10) {
    try {
      const itData = await safeFetchJson(
        `https://itunes.apple.com/search?term=${encodeURIComponent(name)}&entity=album&limit=120`
      );
      for (const a of itData.results || []) {
        if (name && a.artistName && !a.artistName.toLowerCase().includes(name.toLowerCase())) {
          continue;
        }
        const rType = inferItunesRecordType(a.collectionName, a.trackCount);
        const normTitle = `${(a.collectionName || '').toLowerCase().trim()}::${rType}`;
        if (!seen.has(normTitle)) {
          seen.add(normTitle);
          albums.push({
            id: String(a.collectionId),
            title: a.collectionName,
            year: a.releaseDate ? a.releaseDate.slice(0, 4) : '',
            cover: (a.artworkUrl100 || '').replace('100x100bb', '500x500bb').replace('100x100', '500x500'),
            recordType: rType,
            source: 'itunes'
          });
        }
      }
    } catch {}
  }

  albums.sort((a, b) => (b.year || '0000').localeCompare(a.year || '0000'));
  return { albums };
}

/* ============================================================================
 * 2. SPOTIFY PUBLIC URL RESOLVER v1.9
 *    - 3-Engine Per-Track Individual Cover Resolver (Spotify oEmbed 640px -> Deezer 500px -> iTunes 600px)
 *    - Spotify Artist Wide Hero Banner + Monthly Listeners + Verified Badge Scraper
 *    - Multi-method >100 Playlist Pagination
 * ==========================================================================*/
function upgradeSpotifyImageHiRes(imgUrl = '') {
  if (!imgUrl) return '';
  return imgUrl
    .replace('ab67616d00004851', 'ab67616d0000b273')
    .replace('ab67616d00001e02', 'ab67616d0000b273');
}

function extractSpotifyTrackId(uidOrUri = '') {
  const str = String(uidOrUri || '');
  const m = str.match(/track[:/]([a-zA-Z0-9]{22})/i);
  if (m) return m[1];
  if (/^[a-zA-Z0-9]{22}$/.test(str)) return str;
  return '';
}

function cleanSongTitleForCoverSearch(title = '') {
  return String(title)
    .replace(/\((?:feat|ft|with|con|en vivo|live)[^)]*\)/gi, '')
    .replace(/\[(?:feat|ft|with|con)[^\]]*\]/gi, '')
    .replace(/\s+-\s+(?:remastered|live|version|edit).*$/i, '')
    .trim();
}

async function resolveSingleTrackCover(trk, env) {
  const spTrackId = extractSpotifyTrackId(trk.spotifyTrackId || trk.uri || trk.id || '');
  const cleanTitle = cleanSongTitleForCoverSearch(trk.title || '');
  const primaryArtist = (trk.artist || '')
    .replace(/\u00a0/g, ' ')
    .split(/,|&|\by\b|\bfeat\.?\b|\bft\.?\b/i)[0]
    .trim();

  const cacheKey = spTrackId
    ? `cov:v2:sp:${spTrackId}`
    : `cov:v2:q:${primaryArtist.toLowerCase()}:${cleanTitle.toLowerCase()}`;

  if (env?.SONARSYNC_CACHE) {
    try {
      const cached = await env.SONARSYNC_CACHE.get(cacheKey);
      if (cached) return cached;
    } catch {}
  }

  let foundCover = '';

  // Engine 1: Official Spotify Track oEmbed (Exact single/album release cover in 640x640 HD)
  if (spTrackId) {
    try {
      const oe = await safeFetchJson(
        `https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/track/${spTrackId}`)}`
      );
      if (oe?.thumbnail_url) {
        foundCover = upgradeSpotifyImageHiRes(oe.thumbnail_url);
      }
    } catch {}
  }

  // Engine 2: Deezer Track Search High-Res (500x500)
  if (!foundCover && cleanTitle) {
    try {
      const q = `${primaryArtist} ${cleanTitle}`.trim();
      const dz = await safeFetchJson(`https://api.deezer.com/search/track?q=${encodeURIComponent(q)}&limit=3`);
      const best = dz?.data?.[0];
      if (best?.album) {
        foundCover = best.album.cover_big || best.album.cover_xl || best.album.cover_medium || '';
      }
    } catch {}
  }

  // Engine 3: iTunes Search API High-Res (600x600) — guarantees distinct cover even if Deezer/Spotify throttles!
  if (!foundCover && cleanTitle) {
    try {
      const q = `${primaryArtist} ${cleanTitle}`.trim();
      const it = await safeFetchJson(
        `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&entity=song&limit=2`
      );
      const bestIt = it?.results?.[0];
      if (bestIt?.artworkUrl100) {
        foundCover = bestIt.artworkUrl100
          .replace('100x100bb', '600x600bb')
          .replace('100x100', '600x600');
      }
    } catch {}
  }

  if (foundCover && env?.SONARSYNC_CACHE) {
    await env.SONARSYNC_CACHE.put(cacheKey, foundCover, { expirationTtl: 60 * 60 * 24 * 30 }).catch(() => {});
  }

  return foundCover;
}

async function hydrateTrackCoversBatch(tracksInput, env) {
  const slice = (tracksInput || []).slice(0, 35);
  const CONCURRENCY = 6;
  const coverMap = {};

  for (let i = 0; i < slice.length; i += CONCURRENCY) {
    const chunk = slice.slice(i, i + CONCURRENCY);
    await Promise.all(
      chunk.map(async (trk) => {
        const cov = await resolveSingleTrackCover(trk, env);
        if (cov && trk.id) {
          coverMap[trk.id] = cov;
        }
      })
    );
  }
  return coverMap;
}

/**
 * Scrapes Artist Hero Banner image & Monthly Listeners text from public Spotify artist page
 */
async function scrapeSpotifyArtistHeroMeta(artistId) {
  const out = { bannerImage: '', monthlyListeners: '', verified: true };
  try {
    const res = await fetch(`https://open.spotify.com/intl-es/artist/${artistId}`, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8'
      }
    });
    if (!res.ok) return out;
    const html = await res.text();

    // Look for wide headerImage or large visual banner in inline JSON / meta tags
    const headerImgMatch =
      html.match(/"headerImage"\s*:\s*\{[\s\S]*?"url"\s*:\s*"(https:[^"]+)"/) ||
      html.match(/property="og:image"\s+content="(https:[^"]+)"/i) ||
      html.match(/content="(https:[^"]+)"\s+property="og:image"/i);
    if (headerImgMatch?.[1]) {
      out.bannerImage = headerImgMatch[1].replace(/\\u002F/g, '/');
    }

    // Look for monthly listeners in og:description (e.g. "Artista · 30,1 M oyentes mensuales.")
    const descMatch =
      html.match(/property="og:description"\s+content="([^"]+)"/i) ||
      html.match(/name="description"\s+content="([^"]+)"/i);
    if (descMatch?.[1]) {
      const desc = decodeHtmlEntities(descMatch[1]);
      const ml = desc.match(/([0-9.,]+\s*[KMkmB]?\s*(?:de\s+)?oyentes\s+mensuales|[0-9.,]+\s*[KMkmB]?\s*monthly\s+listeners)/i);
      if (ml?.[1]) {
        out.monthlyListeners = ml[1].trim();
      }
    }

    const numListeners = html.match(/"monthlyListeners"\s*:\s*(\d+)/);
    if (!out.monthlyListeners && numListeners?.[1]) {
      const n = Number(numListeners[1]);
      if (n >= 1_000_000) {
        out.monthlyListeners = `${(n / 1_000_000).toFixed(1).replace('.', ',')} M oyentes mensuales`;
      } else if (n > 0) {
        out.monthlyListeners = `${n.toLocaleString('es-ES')} oyentes mensuales`;
      }
    }
  } catch {}
  return out;
}

async function extractAnonymousSpotifyToken(playlistId = '') {
  const browserHeaders = {
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8'
  };

  const targetPage = playlistId
    ? `https://open.spotify.com/playlist/${playlistId}`
    : 'https://open.spotify.com/';
  try {
    const pageRes = await fetch(targetPage, { headers: browserHeaders });
    if (pageRes.ok) {
      const html = await pageRes.text();
      const sessionScript = html.match(/<script id="session"[^>]*>([\s\S]*?)<\/script>/i);
      if (sessionScript?.[1]) {
        const sJson = JSON.parse(sessionScript[1]);
        if (sJson?.accessToken) return sJson.accessToken;
      }
      const inlineToken = html.match(/"accessToken"\s*:\s*"(BQ[A-Za-z0-9_-]{40,})"/);
      if (inlineToken?.[1]) return inlineToken[1];
    }
  } catch {}

  try {
    const res = await fetch('https://open.spotify.com/get_access_token?reason=transport&productType=web_player', {
      headers: { ...browserHeaders, Accept: 'application/json' }
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.accessToken) return data.accessToken;
    }
  } catch {}

  return null;
}

async function fetchFullPlaylistWithToken(playlistId, token) {
  const allTracks = [];
  const firstRes = await fetch(`https://api.spotify.com/v1/playlists/${playlistId}?market=ES`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!firstRes.ok) return null;
  const firstJson = await firstRes.json();

  const mainCover = upgradeSpotifyImageHiRes(firstJson.images?.[0]?.url || '');
  const meta = {
    title: firstJson.name || 'Spotify Playlist',
    owner: firstJson.owner?.display_name || 'Spotify Playlist',
    cover: mainCover
  };

  let page = firstJson.tracks;
  let guard = 0;
  while (page && guard < 15) {
    guard += 1;
    for (const item of page.items || []) {
      const t = item?.track;
      if (!t || !t.name) continue;
      const trackImg = upgradeSpotifyImageHiRes(t.album?.images?.[0]?.url || '');
      allTracks.push({
        id: t.id || `sp-pl-${playlistId}-${allTracks.length}`,
        spotifyTrackId: t.id || '',
        trackNumber: allTracks.length + 1,
        title: t.name,
        artist: (t.artists || []).map((a) => a.name).join(', '),
        album: t.album?.name || meta.title,
        durationMs: t.duration_ms || 0,
        cover: trackImg || '',
        needsCoverHydration: !trackImg
      });
    }
    if (!page.next) break;
    const nextRes = await fetch(page.next, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!nextRes.ok) break;
    page = await nextRes.json();
  }

  if (!allTracks.length) return null;
  return {
    id: `sp-playlist-${playlistId}`,
    title: meta.title,
    artist: meta.owner || 'Spotify Playlist',
    cover: meta.cover,
    sourceType: 'Spotify Playlist',
    truncatedNote: '',
    tracks: allTracks
  };
}

async function resolveSpotifyPublicUrl(rawUrl, env) {
  const uriMatch = rawUrl.match(/spotify:(track|album|playlist|artist):([a-zA-Z0-9]+)/i);
  const urlMatch = rawUrl.match(
    /open\.spotify\.com\/(?:intl-[a-zA-Z-]+\/)?(?:embed\/)?(track|album|playlist|artist)\/([a-zA-Z0-9]+)/i
  );

  const match = uriMatch || urlMatch;
  if (!match) {
    throw new Error('URL de Spotify no válida. Usa un enlace de canción, álbum, playlist o artista.');
  }

  const entityType = match[1].toLowerCase();
  const entityId = match[2];

  // 1. ARTIST URL: Unified Spotify-style Hero Banner + Verified/Listeners + Individual Track Covers!
  if (entityType === 'artist') {
    let artistName = '';
    let picture = '';
    let playlistTracks = [];

    const [heroMeta] = await Promise.all([scrapeSpotifyArtistHeroMeta(entityId)]);

    try {
      const embRes = await fetch(`https://open.spotify.com/embed/artist/${entityId}`, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8'
        }
      });
      if (embRes.ok) {
        const html = await embRes.text();
        const ndMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
        if (ndMatch?.[1]) {
          const parsed = JSON.parse(ndMatch[1]);
          const entity = parsed?.props?.pageProps?.state?.data?.entity;
          if (entity) {
            artistName = entity.title || entity.name || '';
            const imgs = entity.visualIdentity?.image || entity.coverArt?.sources || [];
            const sortedImgs = [...imgs].sort((a, b) => (b.width || 0) - (a.width || 0));
            picture = upgradeSpotifyImageHiRes(sortedImgs[0]?.url || '');
            const rawList = entity.trackList || [];

            playlistTracks = rawList.map((item, idx) => {
              const spTrkId = extractSpotifyTrackId(item.uri || item.uid || item.id || '');
              // Try direct embedded track image if Spotify includes one
              const itemImg =
                item.coverArt?.sources?.[0]?.url ||
                item.image?.url ||
                item.album?.images?.[0]?.url ||
                '';
              return {
                id: spTrkId || `sp-art-trk-${entityId}-${idx}`,
                spotifyTrackId: spTrkId,
                trackNumber: idx + 1,
                title: item.title,
                artist: item.subtitle ? item.subtitle.replace(/\u00a0/g, ' ') : artistName,
                durationMs: item.duration || 0,
                cover: upgradeSpotifyImageHiRes(itemImg)
              };
            });
          }
        }
      }
    } catch {}

    if (!artistName || !picture) {
      try {
        const oe = await safeFetchJson(
          `https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/artist/${entityId}`)}`
        );
        if (!artistName) artistName = (oe.title || '').trim();
        if (!picture) picture = upgradeSpotifyImageHiRes(oe.thumbnail_url || '');
      } catch {}
    }

    let dzArtistId = '';
    let dzFanCount = 0;
    try {
      const dzArt = await safeFetchJson(
        `https://api.deezer.com/search/artist?q=${encodeURIComponent(artistName)}&limit=3`
      );
      const best =
        (dzArt.data || []).find((a) => a.name.toLowerCase() === artistName.toLowerCase()) ||
        dzArt.data?.[0];
      if (best) {
        dzArtistId = String(best.id);
        dzFanCount = Number(best.nb_fan) || 0;
        picture = picture || best.picture_xl || best.picture_big || '';
      }
    } catch {}

    // Hydrate every top track with its REAL distinct single/album cover (Spotify oEmbed -> Deezer -> iTunes)!
    if (playlistTracks.length > 0) {
      const missingCovers = playlistTracks.filter((t) => !t.cover);
      const coverMap = await hydrateTrackCoversBatch(missingCovers, env);
      playlistTracks = playlistTracks.map((t) => {
        const resolved = t.cover || coverMap[t.id] || '';
        return {
          ...t,
          cover: resolved,
          needsCoverHydration: !resolved
        };
      });
    } else if (dzArtistId) {
      try {
        const topDz = await safeFetchJson(`https://api.deezer.com/artist/${dzArtistId}/top?limit=25`);
        playlistTracks = (topDz.data || []).map((t, idx) => ({
          id: `dz-top-${t.id}`,
          trackNumber: idx + 1,
          title: t.title,
          artist: t.artist?.name || artistName,
          album: t.album?.title || '',
          durationMs: (t.duration || 0) * 1000,
          cover: t.album?.cover_big || t.album?.cover_medium || ''
        }));
      } catch {}
    }

    const disc = await handleArtistDiscography(dzArtistId, artistName);
    const listenersText =
      heroMeta.monthlyListeners ||
      (dzFanCount > 0 ? `${dzFanCount.toLocaleString('es-ES')} seguidores` : 'Artista Verificado');

    return {
      id: `sp-art-${entityId}`,
      title: artistName || 'Artista Spotify',
      artist: artistName || 'Artista Spotify',
      cover: picture,
      bannerImage: heroMeta.bannerImage || picture,
      monthlyListeners: listenersText,
      verified: true,
      sourceType: 'Spotify Artista',
      artistAlbums: disc.albums || [],
      tracks: playlistTracks
    };
  }

  // 2. PLAYLIST URL (>100 tracks attempt via web player anonymous session token)
  if (entityType === 'playlist') {
    const anonToken = await extractAnonymousSpotifyToken(entityId);
    if (anonToken) {
      try {
        const fullPl = await fetchFullPlaylistWithToken(entityId, anonToken);
        if (fullPl && fullPl.tracks.length > 0) {
          return fullPl;
        }
      } catch {}
    }
  }

  // 3. STANDARD EMBED RESOLVER (Track, Album, or Playlist fallback)
  let oembedCover = '';
  let oembedTitle = '';
  try {
    const oe = await safeFetchJson(
      `https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/${entityType}/${entityId}`)}`
    );
    oembedCover = upgradeSpotifyImageHiRes(oe.thumbnail_url || '');
    oembedTitle = oe.title || '';
  } catch {}

  const embedUrl = `https://open.spotify.com/embed/${entityType}/${entityId}`;
  try {
    const res = await fetch(embedUrl, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8'
      }
    });

    if (res.ok) {
      const html = await res.text();
      const nextDataMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
      if (nextDataMatch && nextDataMatch[1]) {
        const parsed = JSON.parse(nextDataMatch[1]);
        const entity = parsed?.props?.pageProps?.state?.data?.entity;

        if (entity) {
          const images = entity.visualIdentity?.image || entity.coverArt?.sources || [];
          const sortedImgs = [...images].sort((a, b) => (b.width || 0) - (a.width || 0));
          const cover = upgradeSpotifyImageHiRes(sortedImgs[0]?.url || '') || oembedCover || '';

          if (entityType === 'track') {
            const artists = (entity.artists || []).map((a) => a.name).join(', ');
            return {
              id: `sp-track-${entityId}`,
              title: entity.title || entity.name || oembedTitle || 'Canción Spotify',
              artist: artists,
              cover,
              sourceType: 'Spotify Track',
              tracks: [
                {
                  id: entity.id || entityId,
                  spotifyTrackId: entityId,
                  trackNumber: 1,
                  title: entity.title || entity.name || oembedTitle,
                  artist: artists,
                  durationMs: entity.duration || 0,
                  cover
                }
              ]
            };
          }

          const rawList = entity.trackList || [];
          const mainArtist =
            entity.subtitle ||
            (entity.artists ? entity.artists.map((a) => a.name).join(', ') : '');

          if (rawList.length > 0) {
            let tracks = rawList.map((item, idx) => {
              const spTrkId = extractSpotifyTrackId(item.uri || item.uid || item.id || '');
              return {
                id: spTrkId || `sp-${entityId}-${idx}`,
                spotifyTrackId: spTrkId,
                trackNumber: idx + 1,
                title: item.title,
                artist: item.subtitle ? item.subtitle.replace(/\u00a0/g, ' ') : mainArtist,
                durationMs: item.duration || 0,
                cover: entityType === 'album' ? cover : '',
                needsCoverHydration: entityType === 'playlist'
              };
            });

            // Hydrate first 25 playlist songs immediately on Worker; leave remaining with `cover: ''` & `needsCoverHydration: true`
            // so the frontend hydrates them progressively with REAL individual covers instead of repeating the playlist cover!
            if (entityType === 'playlist') {
              const initialSlice = tracks.slice(0, 25);
              const coverMap = await hydrateTrackCoversBatch(initialSlice, env);
              tracks = tracks.map((t, idx) => {
                if (coverMap[t.id]) {
                  return { ...t, cover: coverMap[t.id], needsCoverHydration: false };
                }
                if (idx < 25) {
                  return { ...t, cover: '', needsCoverHydration: true };
                }
                return { ...t, cover: '', needsCoverHydration: true };
              });
            }

            let truncatedNote = '';
            if (entityType === 'playlist' && tracks.length === 100) {
              truncatedNote =
                'Spotify corta en 100 pistas las peticiones públicas sin cuenta Premium desde servidores. Para cargar las +100/+500 completas de esta lista, arrastra su archivo CSV de Exportify.net en "+100 CSV / Varias URLs".';
            }

            return {
              id: `sp-${entityType}-${entityId}`,
              title: entity.title || entity.name || oembedTitle || 'Spotify Playlist',
              artist: entityType === 'album' ? mainArtist : mainArtist || 'Spotify Playlist',
              year: entity.releaseDate?.isoString ? entity.releaseDate.isoString.slice(0, 4) : '',
              cover,
              sourceType: entityType === 'album' ? 'Spotify Álbum' : 'Spotify Playlist',
              truncatedNote,
              tracks
            };
          }
        }
      }
    }
  } catch {}

  const cleanTitle = oembedTitle || 'Spotify Audio';
  if (entityType === 'album') {
    try {
      const dzSearch = await safeFetchJson(
        `https://api.deezer.com/search/album?q=${encodeURIComponent(cleanTitle)}&limit=3`
      );
      if (dzSearch.data && dzSearch.data.length > 0) {
        const fullAlb = await handleAlbumLookup(String(dzSearch.data[0].id), 'deezer');
        return {
          ...fullAlb,
          cover: fullAlb.cover || oembedCover,
          sourceType: 'Spotify Álbum'
        };
      }
    } catch {}
  }

  return {
    id: `sp-oe-${entityId}`,
    title: cleanTitle,
    artist: '',
    cover: oembedCover,
    sourceType: entityType === 'playlist' ? 'Spotify Playlist' : 'Spotify Audio',
    tracks: [
      {
        id: entityId,
        trackNumber: 1,
        title: cleanTitle,
        artist: '',
        durationMs: 0,
        cover: oembedCover
      }
    ]
  };
}

/* ============================================================================
 * 3. UNIFIED CASCADING YOUTUBE SMART MATCH + DEDUPLICATED KEY POOL
 * ==========================================================================*/
async function smartMatchYouTube(trackReq, env, cfKeys = [], extraWebKeys = [], customPiped = []) {
  const title = (trackReq.title || '').trim();
  const artist = (trackReq.artist || '').trim();
  const durationMs = Number(trackReq.durationMs) || 0;
  const preferMode = trackReq.preferMode === 'video' ? 'video' : 'audio';

  if (!title) throw new Error('Falta el título de la pista');

  const normKey = `ytm:v1:${preferMode}:${artist.toLowerCase()}:${title.toLowerCase()}:${Math.round(durationMs / 1000)}`;

  // Step 0: Cloudflare KV Cache
  if (env.SONARSYNC_CACHE) {
    try {
      const cached = await env.SONARSYNC_CACHE.get(normKey, 'json');
      if (cached && cached.bestMatch) {
        return {
          ...cached,
          cacheHit: true,
          apiPointUsed: false,
          engineUsed: 'Cloudflare KV Cache',
          keyUsed: 'KV_HIT'
        };
      }
    } catch {}
  }

  const searchQuery =
    preferMode === 'audio'
      ? `${artist} - ${title} official audio`
      : `${artist} - ${title} official video`;

  // Build deduplicated pool: Cloudflare keys first, then unique local Web keys
  const seenRaw = new Set();
  const unifiedPool = [];

  for (const cfk of cfKeys) {
    if (!seenRaw.has(cfk.key)) {
      seenRaw.add(cfk.key);
      unifiedPool.push({ key: cfk.key, label: cfk.shortLabel });
    }
  }

  let webIdx = 0;
  for (const wk of extraWebKeys) {
    if (wk.length >= 20 && !seenRaw.has(wk)) {
      seenRaw.add(wk);
      webIdx += 1;
      unifiedPool.push({ key: wk, label: `WEB#${webIdx}` });
    }
  }

  let candidates = [];
  let engineUsed = '';
  let keyUsed = 'INTERNO';
  let apiPointUsed = false;

  // Step 1: Rotate across all unique YouTube Data API v3 keys
  for (const entry of unifiedPool) {
    try {
      const apiItems = await searchViaYouTubeDataApi(searchQuery, entry.key);
      if (apiItems.length > 0) {
        candidates = apiItems;
        engineUsed = 'YouTube Data API v3';
        keyUsed = entry.label;
        apiPointUsed = true;
        break;
      }
    } catch {
      continue;
    }
  }

  // Step 2: Internal YouTubei Direct Fallback (Zero quota)
  if (!candidates.length) {
    try {
      const ytiItems = await searchViaInternalYouTubei(searchQuery);
      if (ytiItems.length > 0) {
        candidates = ytiItems;
        engineUsed = 'YouTubei Direct';
        keyUsed = 'FALLBACK#1';
      }
    } catch {}
  }

  // Step 3: Piped API Instances Fallback
  if (!candidates.length) {
    const instances = customPiped.length
      ? customPiped
      : ['https://pipedapi.kavin.rocks', 'https://pipedapi.adminforge.de'];

    for (const inst of instances) {
      try {
        const pItems = await searchViaPiped(searchQuery, inst);
        if (pItems.length > 0) {
          candidates = pItems;
          engineUsed = `Piped (${new URL(inst).hostname})`;
          keyUsed = 'FALLBACK#2';
          break;
        }
      } catch {
        continue;
      }
    }
  }

  if (!candidates.length) {
    throw new Error('Ningún motor de búsqueda devolvió resultados para esta canción.');
  }

  const ranked = rankCandidates(candidates, { title, artist, durationMs, preferMode });
  const result = {
    bestMatch: ranked[0],
    alternatives: ranked.slice(1, 4),
    engineUsed,
    keyUsed,
    apiPointUsed,
    cacheHit: false,
    cfKeysCount: cfKeys.length,
    totalPoolKeys: unifiedPool.length
  };

  if (env.SONARSYNC_CACHE && result.bestMatch) {
    await env.SONARSYNC_CACHE.put(
      normKey,
      JSON.stringify({ bestMatch: result.bestMatch, alternatives: result.alternatives }),
      { expirationTtl: 60 * 60 * 24 * 30 }
    ).catch(() => {});
  }

  return result;
}

async function searchViaYouTubeDataApi(query, apiKey) {
  const sUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=6&q=${encodeURIComponent(
    query
  )}&key=${encodeURIComponent(apiKey)}`;

  const sRes = await fetch(sUrl);
  if (!sRes.ok) throw new Error(`YT API HTTP ${sRes.status}`);
  const sData = await sRes.json();
  const items = sData.items || [];
  if (!items.length) return [];

  const ids = items.map((i) => i.id?.videoId).filter(Boolean).join(',');
  const vUrl = `https://www.googleapis.com/youtube/v3/videos?part=contentDetails,snippet&id=${ids}&key=${encodeURIComponent(
    apiKey
  )}`;
  const vRes = await fetch(vUrl);
  const vData = vRes.ok ? await vRes.json() : { items: [] };
  const durMap = new Map();

  for (const v of vData.items || []) {
    durMap.set(v.id, parseIso8601Duration(v.contentDetails?.duration || ''));
  }

  return items
    .map((it) => {
      const vid = it.id?.videoId;
      if (!vid) return null;
      const durationSec = durMap.get(vid) || 0;
      return {
        videoId: vid,
        url: `https://www.youtube.com/watch?v=${vid}`,
        title: decodeHtmlEntities(it.snippet?.title || ''),
        channel: decodeHtmlEntities(it.snippet?.channelTitle || ''),
        durationSec,
        durationText: durationSec ? formatSeconds(durationSec) : ''
      };
    })
    .filter(Boolean);
}

async function searchViaInternalYouTubei(query) {
  const res = await fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
    },
    body: JSON.stringify({
      context: {
        client: {
          clientName: 'WEB',
          clientVersion: '2.20241120.01.00',
          hl: 'es',
          gl: 'ES'
        }
      },
      query
    })
  });

  if (!res.ok) throw new Error('YouTubei non-200');
  const data = await res.json();
  const sections =
    data?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents || [];

  const results = [];
  for (const sec of sections) {
    for (const item of sec?.itemSectionRenderer?.contents || []) {
      const vr = item.videoRenderer;
      if (!vr || !vr.videoId) continue;
      const titleText = (vr.title?.runs || []).map((r) => r.text).join('') || '';
      const channelText = (vr.ownerText?.runs || []).map((r) => r.text).join('') || '';
      const lenText = vr.lengthText?.simpleText || '';
      const durationSec = parseColonDuration(lenText);

      results.push({
        videoId: vr.videoId,
        url: `https://www.youtube.com/watch?v=${vr.videoId}`,
        title: titleText,
        channel: channelText,
        durationSec,
        durationText: lenText
      });
      if (results.length >= 7) break;
    }
    if (results.length >= 7) break;
  }
  return results;
}

async function searchViaPiped(query, baseUrl) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const res = await fetch(`${cleanBase}/search?q=${encodeURIComponent(query)}&filter=videos`);
  if (!res.ok) throw new Error('Piped error');
  const data = await res.json();

  return (data.items || [])
    .filter((i) => i.url && i.url.includes('v='))
    .slice(0, 6)
    .map((i) => {
      const vid = new URL(i.url, 'https://www.youtube.com').searchParams.get('v');
      const durationSec = Number(i.duration) || 0;
      return {
        videoId: vid,
        url: `https://www.youtube.com/watch?v=${vid}`,
        title: i.title || '',
        channel: i.uploaderName || '',
        durationSec,
        durationText: durationSec ? formatSeconds(durationSec) : ''
      };
    });
}

function rankCandidates(candidates, { title, artist, durationMs, preferMode }) {
  const targetSec = durationMs > 0 ? Math.round(durationMs / 1000) : 0;
  const origLower = `${artist} ${title}`.toLowerCase();

  return candidates
    .map((cand) => {
      let score = 50;
      const cTitle = (cand.title || '').toLowerCase();
      const cChan = (cand.channel || '').toLowerCase();

      if (artist && (cTitle.includes(artist.toLowerCase()) || cChan.includes(artist.toLowerCase()))) {
        score += 18;
      }
      if (cTitle.includes(title.toLowerCase())) {
        score += 20;
      }

      if (preferMode === 'audio') {
        if (cChan.includes('- topic') || cTitle.includes('provided to youtube')) score += 32;
        if (cTitle.includes('official audio') || cTitle.includes('audio oficial')) score += 22;
        if (cTitle.includes('official music video') || cTitle.includes('videoclip')) score -= 8;
      } else {
        if (
          cTitle.includes('official video') ||
          cTitle.includes('official music video') ||
          cTitle.includes('video oficial')
        ) {
          score += 28;
        }
      }

      const unwanted = [
        'live',
        'en vivo',
        'cover',
        'karaoke',
        '8d audio',
        'slowed',
        'reverb',
        'sped up',
        'nightcore',
        'reaction',
        'tutorial',
        'full album',
        '1 hour'
      ];
      for (const word of unwanted) {
        if (cTitle.includes(word) && !origLower.includes(word)) {
          score -= 35;
        }
      }

      let precision = 'match';
      if (targetSec > 0 && cand.durationSec > 0) {
        const diff = Math.abs(cand.durationSec - targetSec);
        if (diff <= 4) {
          score += 35;
          precision = 'exact';
        } else if (diff <= 14) {
          score += 15;
          precision = 'close';
        } else if (diff > 45) {
          score -= 35;
        }
      }

      return { ...cand, score, precision };
    })
    .sort((a, b) => b.score - a.score);
}

async function generateDlcFromServer(urls, title) {
  if (!urls.length) throw new Error('Lista de URLs vacía');
  const form = new URLSearchParams();
  form.set('links', urls.join('\r\n'));
  form.set('title', title);

  const res = await fetch('http://service.jdownloader.org/dlcrypt/service.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString()
  });
  const text = await res.text();
  if (!res.ok || !text || text.includes('<error>')) {
    throw new Error('El servidor central DLC requiere contenedor .crawljob o .rsdf');
  }
  return text;
}

function parseIso8601Duration(iso) {
  const m = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!m) return 0;
  return Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0);
}

function parseColonDuration(str) {
  if (!str) return 0;
  const parts = str.split(':').map((n) => parseInt(n, 10));
  if (parts.some(isNaN)) return 0;
  if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
  if (parts.length === 2) return parts[0] * 60 + parts[1];
  return 0;
}

function formatSeconds(sec) {
  const m = Math.floor(sec / 60);
  const s = String(sec % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function decodeHtmlEntities(str) {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}
