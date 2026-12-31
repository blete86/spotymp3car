/**
 * SONARSYNC CLOUDFLARE WORKER (v2.7)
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
      return jsonResponse({ service: 'SonarSync Worker v2.7', status: 'online' }, 200, corsHeaders);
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

      // 2. Live Typeahead Autocomplete + Hybrid Playlist Search (Spotify + Deezer, 0 YouTube quota)
      if (url.pathname === '/api/autocomplete') {
        const q = (url.searchParams.get('q') || '').trim();
        const full = url.searchParams.get('full') === '1';
        if (!q) {
          return jsonResponse(
            { playlists: [], albums: [], tracks: [], artists: [], spotifyPlaylistStatus: 'idle' },
            200,
            corsHeaders
          );
        }
        const result = await handleAutocomplete(q, env, full);
        return jsonResponse(result, 200, corsHeaders);
      }

      // 3. Full Album Tracklist
      if (url.pathname === '/api/catalog/album') {
        const id = url.searchParams.get('id');
        const source = url.searchParams.get('source') || 'deezer';
        const albumData = await handleAlbumLookup(id, source);
        return jsonResponse(albumData, 200, corsHeaders);
      }

      // 3b. Full Playlist Tracklist (Deezer up to 500 tracks OR Spotify public resolver)
      if (url.pathname === '/api/catalog/playlist') {
        const id = url.searchParams.get('id') || '';
        const source = url.searchParams.get('source') || 'deezer';
        if (source === 'spotify') {
          const spData = await resolveSpotifyPublicUrl(`https://open.spotify.com/playlist/${id}`, env);
          return jsonResponse(spData, 200, corsHeaders);
        }
        const plData = await handleDeezerPlaylistLookup(id, env);
        return jsonResponse(plData, 200, corsHeaders);
      }

      // 4. Full Paginated Artist Discography (with album / single / ep / compile types + KV cache)
      if (url.pathname === '/api/catalog/artist') {
        let id = url.searchParams.get('id') || '';
        const name = (url.searchParams.get('name') || '').trim();
        const cacheKey = `disc:v21:${id || name.toLowerCase()}`;
        if (env.SONARSYNC_CACHE && (id || name)) {
          try {
            const cachedDisc = await env.SONARSYNC_CACHE.get(cacheKey, 'json');
            if (cachedDisc && Array.isArray(cachedDisc.albums)) {
              return jsonResponse(cachedDisc, 200, corsHeaders);
            }
          } catch {}
        }
        let resolvedPicture = '';
        if (!id && name) {
          try {
            const dzArt = await safeFetchJson(
              `https://api.deezer.com/search/artist?q=${encodeURIComponent(name)}&limit=3`
            );
            const best =
              (dzArt.data || []).find((a) => a.name.toLowerCase() === name.toLowerCase()) ||
              dzArt.data?.[0];
            if (best) {
              id = String(best.id);
              resolvedPicture = best.picture_xl || best.picture_big || '';
            }
          } catch {}
        }
        const artistData = await handleArtistDiscography(id, name);
        const payload = { ...artistData, dzArtistId: id, picture: resolvedPicture };
        if (env.SONARSYNC_CACHE && payload.albums?.length) {
          await env.SONARSYNC_CACHE.put(cacheKey, JSON.stringify(payload), {
            expirationTtl: 60 * 60 * 24
          }).catch(() => {});
        }
        return jsonResponse(payload, 200, corsHeaders);
      }

      // 5. Spotify Public URL Resolver (track, album, playlist, artist + /intl-es/)
      if (url.pathname === '/api/spotify/resolve' && request.method === 'POST') {
        const body = await request.json();
        const resolved = await resolveSpotifyPublicUrl(body.url || '', env);
        return jsonResponse(resolved, 200, corsHeaders);
      }

      // 5b. Batch Individual High-Res Track Cover + Year & Genre Hydrator
      if (url.pathname === '/api/covers/hydrate' && request.method === 'POST') {
        const body = await request.json();
        const { covers, meta } = await hydrateTrackCoversBatch(body.tracks || [], env);
        return jsonResponse({ covers, meta }, 200, corsHeaders);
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
async function getCachedAnonymousSpotifyToken(env, timeoutMs = 1100) {
  if (env?.SONARSYNC_CACHE) {
    try {
      const cachedTok = await env.SONARSYNC_CACHE.get('sp:anon_token:v22');
      if (cachedTok) return cachedTok;
    } catch {}
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const browserHeaders = {
    'User-Agent':
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
    Accept: 'text/html,application/json;q=0.9,*/*;q=0.8',
    'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8'
  };

  try {
    const res = await fetch('https://open.spotify.com/get_access_token?reason=transport&productType=web_player', {
      headers: { ...browserHeaders, Accept: 'application/json' },
      signal: controller.signal
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.accessToken) {
        clearTimeout(timer);
        if (env?.SONARSYNC_CACHE) {
          await env.SONARSYNC_CACHE.put('sp:anon_token:v22', data.accessToken, { expirationTtl: 1500 }).catch(() => {});
        }
        return data.accessToken;
      }
    }
  } catch {}

  try {
    const pageRes = await fetch('https://open.spotify.com/', {
      headers: browserHeaders,
      signal: controller.signal
    });
    if (pageRes.ok) {
      const html = await pageRes.text();
      const tokMatch = html.match(/"accessToken"\s*:\s*"(BQ[A-Za-z0-9_-]{40,})"/);
      if (tokMatch?.[1]) {
        clearTimeout(timer);
        if (env?.SONARSYNC_CACHE) {
          await env.SONARSYNC_CACHE.put('sp:anon_token:v22', tokMatch[1], { expirationTtl: 1500 }).catch(() => {});
        }
        return tokMatch[1];
      }
    }
  } catch {}

  clearTimeout(timer);
  return null;
}

async function searchSpotifyPublicPlaylists(query, env, limit = 5, timeoutMs = 1400) {
  const cacheKey = `sppls:v22:${limit}:${query.toLowerCase()}`;
  if (env?.SONARSYNC_CACHE) {
    try {
      const cached = await env.SONARSYNC_CACHE.get(cacheKey, 'json');
      if (cached && Array.isArray(cached.items)) return cached;
    } catch {}
  }

  const token = await getCachedAnonymousSpotifyToken(env, Math.min(1000, timeoutMs));
  if (token) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(
        `https://api.spotify.com/v1/search?q=${encodeURIComponent(query)}&type=playlist&market=ES&limit=${limit}`,
        {
          headers: { Authorization: `Bearer ${token}` },
          signal: controller.signal
        }
      );
      clearTimeout(timer);
      if (res.ok) {
        const data = await res.json();
        const items = (data?.playlists?.items || [])
          .filter((p) => p && p.id && p.name)
          .map((p) => ({
            id: String(p.id),
            title: p.name,
            owner: p.owner?.display_name || 'Spotify',
            trackCount: p.tracks?.total || 0,
            cover: upgradeSpotifyImageHiRes(p.images?.[0]?.url || ''),
            source: 'spotify',
            spotifyUrl: `https://open.spotify.com/playlist/${p.id}`
          }));
        if (items.length > 0) {
          const out = { items, status: 'ok' };
          if (env?.SONARSYNC_CACHE) {
            await env.SONARSYNC_CACHE.put(cacheKey, JSON.stringify(out), { expirationTtl: 43200 }).catch(() => {});
          }
          return out;
        }
      }
    } catch {
      clearTimeout(timer);
    }
  }

  return { items: [], status: 'limited' };
}

async function handleDeezerPlaylistLookup(id, env) {
  const cacheKey = `dzpl:v22:${id}`;
  if (env?.SONARSYNC_CACHE) {
    try {
      const cached = await env.SONARSYNC_CACHE.get(cacheKey, 'json');
      if (cached && cached.tracks?.length) return cached;
    } catch {}
  }

  const pl = await safeFetchJson(`https://api.deezer.com/playlist/${encodeURIComponent(id)}`);
  if (pl.error) throw new Error('No se pudo cargar la playlist seleccionada');

  const cover = pl.picture_xl || pl.picture_big || pl.picture_medium || '';
  const allTracks = [];
  const initialBatch = pl.tracks?.data || [];

  for (const t of initialBatch) {
    if (!t || !t.title) continue;
    allTracks.push({
      id: `dz-pl-trk-${t.id}-${allTracks.length}`,
      trackNumber: allTracks.length + 1,
      title: t.title,
      artist: t.artist?.name || '',
      album: t.album?.title || pl.title,
      durationMs: (t.duration || 0) * 1000,
      cover: t.album?.cover_big || t.album?.cover_medium || cover,
      needsCoverHydration: true
    });
  }

  // Paginate if playlist has more than the initial batch (supports >100 / up to 500 songs!)
  const totalExpected = Math.min(500, Number(pl.nb_tracks) || allTracks.length);
  let index = allTracks.length;
  while (index < totalExpected && index > 0) {
    try {
      const page = await safeFetchJson(
        `https://api.deezer.com/playlist/${encodeURIComponent(id)}/tracks?limit=100&index=${index}`
      );
      const batch = page?.data || [];
      if (!batch.length) break;
      for (const t of batch) {
        if (!t || !t.title) continue;
        allTracks.push({
          id: `dz-pl-trk-${t.id}-${allTracks.length}`,
          trackNumber: allTracks.length + 1,
          title: t.title,
          artist: t.artist?.name || '',
          album: t.album?.title || pl.title,
          durationMs: (t.duration || 0) * 1000,
          cover: t.album?.cover_big || t.album?.cover_medium || cover,
          needsCoverHydration: false
        });
      }
      if (batch.length < 100) break;
      index += batch.length;
    } catch {
      break;
    }
  }

  const payload = {
    id: `dz-playlist-${pl.id}`,
    title: pl.title || 'Playlist',
    artist: pl.creator?.name ? `Lista de ${pl.creator.name}` : 'Playlist Deezer',
    cover,
    sourceType: 'Playlist Deezer',
    truncatedNote: '',
    tracks: allTracks
  };

  if (env?.SONARSYNC_CACHE && allTracks.length > 0) {
    await env.SONARSYNC_CACHE.put(cacheKey, JSON.stringify(payload), { expirationTtl: 21600 }).catch(() => {});
  }

  return payload;
}

async function handleAutocomplete(query, env, full = false) {
  const limitMain = full ? 14 : 6;
  const limitArt = full ? 8 : 4;
  const limitPl = full ? 12 : 6;
  const cacheKey = `ac:v22:${full ? 'full' : 'fast'}:${query.toLowerCase()}`;

  if (env.SONARSYNC_CACHE) {
    try {
      const cached = await env.SONARSYNC_CACHE.get(cacheKey, 'json');
      if (cached) return cached;
    } catch {}
  }

  const spPromise = searchSpotifyPublicPlaylists(query, env, full ? 8 : 4, full ? 2200 : 1200).catch(
    () => ({ items: [], status: 'limited' })
  );

  try {
    const [plJson, albJson, trkJson, artJson, spPlResult] = await Promise.all([
      safeFetchJson(`https://api.deezer.com/search/playlist?q=${encodeURIComponent(query)}&limit=${limitPl}`).catch(
        () => ({ data: [] })
      ),
      safeFetchJson(`https://api.deezer.com/search/album?q=${encodeURIComponent(query)}&limit=${limitMain}`),
      safeFetchJson(`https://api.deezer.com/search/track?q=${encodeURIComponent(query)}&limit=${limitMain}`),
      safeFetchJson(`https://api.deezer.com/search/artist?q=${encodeURIComponent(query)}&limit=${limitArt}`),
      spPromise
    ]);

    const dzPlaylists = (plJson.data || [])
      .filter((p) => p && p.id && p.title)
      .map((p) => ({
        id: String(p.id),
        title: p.title,
        owner: p.user?.name || 'Deezer',
        trackCount: p.nb_tracks || 0,
        cover: p.picture_big || p.picture_medium || p.picture || '',
        source: 'deezer'
      }));

    // Interleave Spotify playlists first when available, followed by Deezer playlists
    const combinedPlaylists = [...(spPlResult.items || []), ...dzPlaylists];

    const payload = {
      spotifyPlaylistStatus: spPlResult.status || 'limited',
      playlists: combinedPlaylists,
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

    if (
      payload.playlists.length ||
      payload.albums.length ||
      payload.tracks.length ||
      payload.artists.length
    ) {
      if (env.SONARSYNC_CACHE) {
        await env.SONARSYNC_CACHE.put(cacheKey, JSON.stringify(payload), { expirationTtl: 43200 }).catch(() => {});
      }
      return payload;
    }
  } catch {}

  // Fallback B: iTunes Search API with 500x500 artwork
  const spFallback = await spPromise;
  try {
    const [itAlb, itSong] = await Promise.all([
      safeFetchJson(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=album&limit=${limitMain}`),
      safeFetchJson(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=${limitMain}`)
    ]);

    const payload = {
      spotifyPlaylistStatus: spFallback.status || 'limited',
      playlists: spFallback.items || [],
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
        year: t.releaseDate ? t.releaseDate.slice(0, 4) : '',
        genre: t.primaryGenreName || '',
        durationMs: t.trackTimeMillis || 0,
        cover: (t.artworkUrl100 || '').replace('100x100bb', '500x500bb').replace('100x100', '500x500'),
        source: 'itunes'
      })),
      artists: []
    };

    if (payload.albums.length || payload.tracks.length || payload.playlists.length) {
      return payload;
    }
  } catch {}

  // Fallback C: MusicBrainz
  try {
    const mbJson = await safeFetchJson(
      `https://musicbrainz.org/ws/2/release/?query=${encodeURIComponent(query)}&fmt=json&limit=${limitMain}`
    );
    return {
      spotifyPlaylistStatus: spFallback.status || 'limited',
      playlists: spFallback.items || [],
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
    return { spotifyPlaylistStatus: 'limited', playlists: [], albums: [], tracks: [], artists: [] };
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
    const itYear = col.releaseDate ? col.releaseDate.slice(0, 4) : '';
    const itGenre = col.primaryGenreName || '';
    return {
      id: `itunes-alb-${id}`,
      title: col.collectionName || 'Álbum',
      artist: col.artistName || '',
      year: itYear,
      genre: itGenre,
      cover: (col.artworkUrl100 || '').replace('100x100bb', '600x600bb').replace('100x100', '600x600'),
      sourceType: 'CD / Álbum Completo',
      tracks: songs.map((s, idx) => ({
        id: String(s.trackId),
        trackNumber: s.trackNumber || idx + 1,
        title: s.trackName,
        artist: s.artistName || col.artistName,
        album: col.collectionName,
        year: (s.releaseDate ? s.releaseDate.slice(0, 4) : '') || itYear,
        genre: s.primaryGenreName || itGenre,
        durationMs: s.trackTimeMillis || 0
      }))
    };
  }

  const alb = await safeFetchJson(`https://api.deezer.com/album/${encodeURIComponent(id)}`);
  if (alb.error) throw new Error('No se encontró el álbum solicitado');

  const tracksRaw = alb.tracks?.data || [];
  const dzYear = alb.release_date ? alb.release_date.slice(0, 4) : '';
  const dzGenre = alb.genres?.data?.[0]?.name || '';
  return {
    id: `dz-alb-${alb.id}`,
    title: alb.title,
    artist: alb.artist?.name || '',
    year: dzYear,
    genre: dzGenre,
    cover: alb.cover_xl || alb.cover_big || alb.cover_medium || '',
    sourceType: alb.record_type === 'single' ? 'Single' : alb.record_type === 'ep' ? 'EP' : 'CD / Álbum',
    tracks: tracksRaw.map((t, idx) => ({
      id: String(t.id),
      trackNumber: idx + 1,
      title: t.title,
      artist: t.artist?.name || alb.artist?.name || '',
      album: alb.title,
      year: dzYear,
      genre: dzGenre,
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
 * 2. SPOTIFY PUBLIC URL RESOLVER v2.0
 *    - Instant Response (<400ms): Returns tracks immediately with fallback main cover
 *      while flagging `needsCoverHydration: true` so individual covers load smoothly in background!
 *    - Crisp HD Playlist Covers: Fixes `maxWidth`/`width` sorting + upgrades Spotify mosaic & playlist CDN hashes (da84 / 640px) + `og:image` HD extraction!
 * ==========================================================================*/
function upgradeSpotifyImageHiRes(imgUrl = '') {
  if (!imgUrl) return '';
  return imgUrl
    // Album / Track covers: 64px (4851) & 300px (1e02) -> 640px (b273)
    .replace(/ab67616d00004851/g, 'ab67616d0000b273')
    .replace(/ab67616d00001e02/g, 'ab67616d0000b273')
    // Custom Playlist covers: small/medium (bebb / d72c) -> large HD (da84)
    .replace(/ab67706c0000bebb/g, 'ab67706c0000da84')
    .replace(/ab67706f00000003/g, 'ab67706f00000002')
    // 4-tile Playlist Mosaics: 60px / 300px -> 640px
    .replace(/mosaic\.scdn\.co\/(?:60|300)\//g, 'mosaic.scdn.co/640/');
}

function pickLargestSpotifyImage(images = []) {
  if (!Array.isArray(images) || !images.length) return '';
  const sorted = [...images].sort((a, b) => {
    const wa = Number(a.maxWidth || a.width || a.maxHeight || a.height || 0);
    const wb = Number(b.maxWidth || b.width || b.maxHeight || b.height || 0);
    return wb - wa;
  });
  return upgradeSpotifyImageHiRes(sorted[0]?.url || '');
}

/**
 * Fetches full-resolution `og:image` from public Spotify page when embed/oEmbed only has a 300px thumbnail
 */
async function fetchSpotifyOgImageHiRes(entityType, entityId) {
  try {
    const res = await fetch(`https://open.spotify.com/${entityType}/${entityId}`, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html'
      }
    });
    if (!res.ok) return '';
    const html = await res.text();
    const m =
      html.match(/property="og:image"\s+content="(https:[^"]+)"/i) ||
      html.match(/content="(https:[^"]+)"\s+property="og:image"/i);
    if (m?.[1]) {
      return upgradeSpotifyImageHiRes(m[1].replace(/&amp;/g, '&'));
    }
  } catch {}
  return '';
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
    .replace(/\((?:feat|ft|with|con|en vivo|live|prod|video|official|bpa)[^)]*\)/gi, '')
    .replace(/\[(?:feat|ft|with|con|prod|official)[^\]]*\]/gi, '')
    .replace(/\s+-\s+(?:remastered|live|version|edit|remix).*$/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function capitalizeGenre(g = '') {
  const clean = String(g || '').trim();
  if (!clean) return '';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

async function safeFetchJsonTimed(url, timeoutMs = 4200) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await safeFetchJson(url, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

async function lookupDeezerAlbumMetaCached(albumId, albumMemo, env, budget) {
  if (!albumId) return { year: '', genre: '', cover: '' };
  const key = String(albumId);
  if (albumMemo.has(key)) return albumMemo.get(key);

  const kvKey = `dzalbmeta:v26:${key}`;
  if (env?.SONARSYNC_CACHE) {
    try {
      const c = await env.SONARSYNC_CACHE.get(kvKey, 'json');
      if (c && (c.year || c.genre)) {
        albumMemo.set(key, c);
        return c;
      }
    } catch {}
  }

  if (budget.used >= budget.max) {
    return { year: '', genre: '', cover: '' };
  }

  try {
    budget.used += 1;
    const alb = await safeFetchJsonTimed(`https://api.deezer.com/album/${encodeURIComponent(key)}`, 3800);
    const out = {
      year: alb?.release_date ? String(alb.release_date).slice(0, 4) : '',
      genre: alb?.genres?.data?.[0]?.name || '',
      cover: alb?.cover_big || alb?.cover_medium || ''
    };
    albumMemo.set(key, out);
    if (env?.SONARSYNC_CACHE && (out.year || out.genre)) {
      await env.SONARSYNC_CACHE.put(kvKey, JSON.stringify(out), {
        expirationTtl: 60 * 60 * 24 * 30
      }).catch(() => {});
    }
    return out;
  } catch {
    const empty = { year: '', genre: '', cover: '' };
    albumMemo.set(key, empty);
    return empty;
  }
}

async function resolveSingleTrackMeta(trk, env, albumMemo, budget) {
  const spTrackId = extractSpotifyTrackId(trk.spotifyTrackId || trk.uri || trk.id || '');
  const cleanTitle = cleanSongTitleForCoverSearch(trk.title || '');
  const primaryArtist = (trk.artist || '')
    .replace(/\u00a0/g, ' ')
    .split(/,|&|\by\b|\bfeat\.?\b|\bft\.?\b/i)[0]
    .replace(/\.$/, '')
    .trim();

  const cacheKey = spTrackId
    ? `meta:v26:sp:${spTrackId}`
    : `meta:v26:q:${primaryArtist.toLowerCase()}:${cleanTitle.toLowerCase()}`;

  if (env?.SONARSYNC_CACHE) {
    try {
      const cached = await env.SONARSYNC_CACHE.get(cacheKey, 'json');
      if (cached && cached.checked && (cached.year || cached.genre || cached.exhausted)) {
        return cached;
      }
    } catch {}
  }

  let foundCover = trk.cover && !trk.needsCoverHydration ? trk.cover : '';
  let foundYear = trk.year || '';
  let foundGenre = trk.genre || '';

  const q = `${primaryArtist} ${cleanTitle}`.trim();

  // Engine 1: Deezer Track -> Deezer Album (Fastest on Cloudflare, zero rate-limit issues, 1-2 subrequests!)
  if (cleanTitle && budget.used < budget.max) {
    try {
      budget.used += 1;
      const dzRes = await safeFetchJsonTimed(
        `https://api.deezer.com/search/track?q=${encodeURIComponent(q)}&limit=3`,
        3800
      );
      const dzList = dzRes?.data || [];
      const bestDz =
        dzList.find(
          (d) =>
            primaryArtist &&
            String(d.artist?.name || '')
              .toLowerCase()
              .includes(primaryArtist.toLowerCase())
        ) || dzList[0];

      if (bestDz?.album) {
        if (!foundCover) {
          foundCover = bestDz.album.cover_big || bestDz.album.cover_medium || '';
        }
        if ((!foundYear || !foundGenre) && bestDz.album.id) {
          const albMeta = await lookupDeezerAlbumMetaCached(bestDz.album.id, albumMemo, env, budget);
          if (!foundYear && albMeta.year) foundYear = albMeta.year;
          if (!foundGenre && albMeta.genre) foundGenre = capitalizeGenre(albMeta.genre);
          if (!foundCover && albMeta.cover) foundCover = albMeta.cover;
        }
      }
    } catch {}
  }

  // Engine 2: Official Spotify Track oEmbed (if exact Spotify cover still needed, 1 subrequest)
  if (spTrackId && !foundCover && budget.used < budget.max) {
    try {
      budget.used += 1;
      const oeRes = await safeFetchJsonTimed(
        `https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/track/${spTrackId}`)}`,
        3500
      );
      if (oeRes?.thumbnail_url) {
        foundCover = upgradeSpotifyImageHiRes(oeRes.thumbnail_url);
      }
    } catch {}
  }

  // Engine 3: iTunes ES Search (ONLY called if Year or Genre is still missing -> avoids iTunes rate-limits!)
  if (cleanTitle && (!foundYear || !foundGenre || !foundCover) && budget.used < budget.max) {
    try {
      budget.used += 1;
      const itRes = await safeFetchJsonTimed(
        `https://itunes.apple.com/search?term=${encodeURIComponent(q)}&country=ES&entity=song&limit=3`,
        3800
      );
      const itList = itRes?.results || [];
      const bestIt =
        itList.find(
          (r) =>
            primaryArtist &&
            String(r.artistName || '')
              .toLowerCase()
              .includes(primaryArtist.toLowerCase())
        ) || itList[0];

      if (bestIt) {
        if (!foundYear && bestIt.releaseDate) {
          foundYear = String(bestIt.releaseDate).slice(0, 4);
        }
        if (!foundGenre && bestIt.primaryGenreName) {
          foundGenre = capitalizeGenre(bestIt.primaryGenreName);
        }
        if (!foundCover && bestIt.artworkUrl100) {
          foundCover = bestIt.artworkUrl100
            .replace('100x100bb', '600x600bb')
            .replace('100x100', '600x600');
        }
      }
    } catch {}
  }

  // Engine 4: Spotify Track Embed HTML (fallback for exact release year on brand-new Spotify exclusives)
  if (!foundYear && spTrackId && budget.used < budget.max) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      budget.used += 1;
      const emb = await fetch(`https://open.spotify.com/embed/track/${spTrackId}`, {
        signal: controller.signal,
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
        }
      });
      if (emb.ok) {
        const html = await emb.text();
        const isoMatch = html.match(/"isoString"\s*:\s*"(\d{4})-/);
        if (isoMatch?.[1]) foundYear = isoMatch[1];
      }
    } catch {} finally {
      clearTimeout(timer);
    }
  }

  const budgetExhaustedBeforeFinish = budget.used >= budget.max && !foundYear && !foundGenre;

  const out = {
    cover: foundCover,
    year: foundYear,
    genre: foundGenre,
    checked: !budgetExhaustedBeforeFinish,
    exhausted: !budgetExhaustedBeforeFinish && !foundYear && !foundGenre
  };

  if (env?.SONARSYNC_CACHE && out.checked && (foundCover || foundYear || foundGenre || out.exhausted)) {
    const ttl = foundYear && foundGenre ? 60 * 60 * 24 * 30 : 60 * 60 * 24 * 5;
    await env.SONARSYNC_CACHE.put(cacheKey, JSON.stringify(out), {
      expirationTtl: ttl
    }).catch(() => {});
  }

  return out;
}

/**
 * Processes up to 10 tracks per Worker invocation with a strict 42-subrequest ceiling
 * so Cloudflare Workers Free Tier (50-subrequest limit) NEVER truncates a batch!
 */
async function hydrateTrackCoversBatch(tracksInput, env) {
  const slice = (tracksInput || []).slice(0, 10);
  const CONCURRENCY = 4;
  const coverMap = {};
  const metaMap = {};
  const albumMemo = new Map();
  const budget = { used: 0, max: 42 };

  for (let i = 0; i < slice.length; i += CONCURRENCY) {
    const chunk = slice.slice(i, i + CONCURRENCY);
    await Promise.all(
      chunk.map(async (trk) => {
        const info = await resolveSingleTrackMeta(trk, env, albumMemo, budget);
        if (trk.id) {
          if (info.cover) coverMap[trk.id] = info.cover;
          metaMap[trk.id] = {
            cover: info.cover || '',
            year: info.year || '',
            genre: info.genre || '',
            checked: Boolean(info.checked)
          };
        }
      })
    );
  }
  return { covers: coverMap, meta: metaMap };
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

  // Check KV fast-cache for instant <40ms repeat Spotify URL loads!
  const spResolveCacheKey = `spres:v21:${entityType}:${entityId}`;
  if (env?.SONARSYNC_CACHE) {
    try {
      const cachedSp = await env.SONARSYNC_CACHE.get(spResolveCacheKey, 'json');
      if (cachedSp && (cachedSp.tracks?.length || cachedSp.artistAlbums?.length)) {
        return cachedSp;
      }
    } catch {}
  }

  // 1. ARTIST URL — ULTRA-FAST PARALLEL FETCH (<250ms)!
  // Returns top playlist tracks IMMEDIATELY without waiting on multi-page discography pagination;
  // discography count & albums hydrate asynchronously right after tracks appear!
  if (entityType === 'artist') {
    const [embRes, oeRes] = await Promise.all([
      fetch(`https://open.spotify.com/embed/artist/${entityId}`, {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8'
        }
      }).catch(() => null),
      safeFetchJson(
        `https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/artist/${entityId}`)}`
      ).catch(() => null)
    ]);

    let artistName = (oeRes?.title || '').trim();
    let picture = upgradeSpotifyImageHiRes(oeRes?.thumbnail_url || '');
    let playlistTracks = [];

    if (embRes && embRes.ok) {
      try {
        const html = await embRes.text();
        const ndMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
        if (ndMatch?.[1]) {
          const parsed = JSON.parse(ndMatch[1]);
          const entity = parsed?.props?.pageProps?.state?.data?.entity;
          if (entity) {
            artistName = entity.title || entity.name || artistName;
            const embPic = pickLargestSpotifyImage(
              entity.visualIdentity?.image || entity.coverArt?.sources || []
            );
            if (embPic) picture = embPic;

            const rawList = entity.trackList || [];
            playlistTracks = rawList.map((item, idx) => {
              const spTrkId = extractSpotifyTrackId(item.uri || item.uid || item.id || '');
              return {
                id: spTrkId || `sp-art-trk-${entityId}-${idx}`,
                spotifyTrackId: spTrkId,
                trackNumber: idx + 1,
                title: item.title,
                artist: item.subtitle ? item.subtitle.replace(/\u00a0/g, ' ') : artistName,
                durationMs: item.duration || 0,
                cover: picture,
                needsCoverHydration: true
              };
            });
          }
        }
      } catch {}
    }

    const artistPayload = {
      id: `sp-art-${entityId}`,
      title: artistName || 'Artista Spotify',
      artist: artistName || 'Artista Spotify',
      cover: picture,
      sourceType: 'Spotify Artista',
      artistAlbums: [],
      needsDiscographyHydration: true,
      tracks: playlistTracks
    };

    if (env?.SONARSYNC_CACHE && playlistTracks.length > 0) {
      await env.SONARSYNC_CACHE.put(spResolveCacheKey, JSON.stringify(artistPayload), {
        expirationTtl: 60 * 60 * 12
      }).catch(() => {});
    }

    return artistPayload;
  }

  // 2. TRACK, ALBUM & PLAYLIST — FAST PARALLEL EMBED + OEMBED + OG:IMAGE HD COVER!
  const [embRes, oeRes, ogHdCover] = await Promise.all([
    fetch(`https://open.spotify.com/embed/${entityType}/${entityId}`, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8'
      }
    }).catch(() => null),
    safeFetchJson(
      `https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/${entityType}/${entityId}`)}`
    ).catch(() => null),
    entityType === 'playlist' ? fetchSpotifyOgImageHiRes(entityType, entityId) : Promise.resolve('')
  ]);

  const oembedCover = upgradeSpotifyImageHiRes(oeRes?.thumbnail_url || '');
  const oembedTitle = oeRes?.title || '';

  if (embRes && embRes.ok) {
    try {
      const html = await embRes.text();
      const nextDataMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
      if (nextDataMatch && nextDataMatch[1]) {
        const parsed = JSON.parse(nextDataMatch[1]);
        const entity = parsed?.props?.pageProps?.state?.data?.entity;

        if (entity) {
          const embedLargest = pickLargestSpotifyImage(
            entity.visualIdentity?.image || entity.coverArt?.sources || []
          );
          // Prefer full-res og:image (for playlists like Flamenkito!) -> largest embed image -> upgraded oEmbed
          const cover = ogHdCover || embedLargest || oembedCover || '';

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
                  cover,
                  needsCoverHydration: false
                }
              ]
            };
          }

          const rawList = entity.trackList || [];
          const mainArtist =
            entity.subtitle ||
            (entity.artists ? entity.artists.map((a) => a.name).join(', ') : '');

          if (rawList.length > 0) {
            // Instant render: every track starts with `cover` (main playlist/album cover) right away,
            // and for playlists `needsCoverHydration: true` lets the browser load individual song covers in the background!
            const spReleaseYear = entity.releaseDate?.isoString ? entity.releaseDate.isoString.slice(0, 4) : '';
            const tracks = rawList.map((item, idx) => {
              const spTrkId = extractSpotifyTrackId(item.uri || item.uid || item.id || '');
              return {
                id: spTrkId || `sp-${entityId}-${idx}`,
                spotifyTrackId: spTrkId,
                trackNumber: idx + 1,
                title: item.title,
                artist: item.subtitle ? item.subtitle.replace(/\u00a0/g, ' ') : mainArtist,
                year: spReleaseYear,
                durationMs: item.duration || 0,
                cover,
                needsCoverHydration: entityType === 'playlist'
              };
            });

            let truncatedNote = '';
            if (entityType === 'playlist' && tracks.length === 100) {
              truncatedNote =
                'Spotify corta en 100 pistas las peticiones públicas sin cuenta Premium. Para cargar las +100/+500 completas de esta lista, arrastra su archivo CSV de Exportify.net en "+100 CSV / Varias URLs".';
            }

            const colPayload = {
              id: `sp-${entityType}-${entityId}`,
              title: entity.title || entity.name || oembedTitle || 'Spotify Playlist',
              artist: entityType === 'album' ? mainArtist : mainArtist || 'Spotify Playlist',
              year: entity.releaseDate?.isoString ? entity.releaseDate.isoString.slice(0, 4) : '',
              cover,
              sourceType: entityType === 'album' ? 'Spotify Álbum' : 'Spotify Playlist',
              truncatedNote,
              tracks
            };
            if (env?.SONARSYNC_CACHE) {
              const ttl = entityType === 'playlist' ? 60 * 20 : 60 * 60 * 24;
              await env.SONARSYNC_CACHE.put(spResolveCacheKey, JSON.stringify(colPayload), {
                expirationTtl: ttl
              }).catch(() => {});
            }
            return colPayload;
          }
        }
      }
    } catch {}
  }

  const cleanTitle = oembedTitle || 'Spotify Audio';
  const fallbackCover = ogHdCover || oembedCover;

  if (entityType === 'album') {
    try {
      const dzSearch = await safeFetchJson(
        `https://api.deezer.com/search/album?q=${encodeURIComponent(cleanTitle)}&limit=3`
      );
      if (dzSearch.data && dzSearch.data.length > 0) {
        const fullAlb = await handleAlbumLookup(String(dzSearch.data[0].id), 'deezer');
        return {
          ...fullAlb,
          cover: fullAlb.cover || fallbackCover,
          sourceType: 'Spotify Álbum'
        };
      }
    } catch {}
  }

  return {
    id: `sp-oe-${entityId}`,
    title: cleanTitle,
    artist: '',
    cover: fallbackCover,
    sourceType: entityType === 'playlist' ? 'Spotify Playlist' : 'Spotify Audio',
    tracks: [
      {
        id: entityId,
        trackNumber: 1,
        title: cleanTitle,
        artist: '',
        durationMs: 0,
        cover: fallbackCover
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
