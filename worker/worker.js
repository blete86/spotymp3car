/**
 * SONARSYNC CLOUDFLARE WORKER (v1.0)
 * Listo para copiar y pegar directamente en el editor web de dash.cloudflare.com
 *
 * Variables en Settings -> Variables and Secrets de tu Worker:
 *   - SECRET_ACCESS_KEY (Obligatoria): Tu PIN o clave maestra personal para desbloquear la PWA.
 *   - YOUTUBE_API_KEY   (Opcional): Tu API Key de YouTube Data v3. Si no la pones o se gasta la cuota,
 *                                   el Worker salta automáticamente al motor interno YouTubei + Piped.
 *   - ALLOWED_ORIGIN    (Opcional): Ej. https://tu-usuario.github.io (si lo dejas vacío acepta cualquier origen con tu clave).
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

    // Health root check
    if (url.pathname === '/' || url.pathname === '/health') {
      return jsonResponse({ service: 'SonarSync Worker', status: 'online' }, 200, corsHeaders);
    }

    // Security Lock check (SECRET_ACCESS_KEY)
    const clientKey = request.headers.get('X-Sonar-Key') || '';
    const masterKey = (env.SECRET_ACCESS_KEY || '').trim();
    if (!masterKey) {
      return jsonResponse(
        { error: 'Falta configurar la variable SECRET_ACCESS_KEY en dash.cloudflare.com (Settings -> Variables and Secrets).' },
        500,
        corsHeaders
      );
    }
    if (clientKey !== masterKey) {
      return jsonResponse({ error: 'Clave Maestra incorrecta. Acceso denegado.' }, 401, corsHeaders);
    }

    try {
      // 1. Ping / Unlock verification
      if (url.pathname === '/api/ping') {
        return jsonResponse(
          {
            ok: true,
            kvBound: Boolean(env.SONARSYNC_CACHE),
            ytApiConfigured: Boolean(env.YOUTUBE_API_KEY)
          },
          200,
          corsHeaders
        );
      }

      // 2. Ultra-fast Live Typeahead Autocomplete (Deezer + iTunes fallback, 0 YouTube quota!)
      if (url.pathname === '/api/autocomplete') {
        const q = (url.searchParams.get('q') || '').trim();
        if (!q) return jsonResponse({ albums: [], tracks: [], artists: [] }, 200, corsHeaders);
        const result = await handleAutocomplete(q, env);
        return jsonResponse(result, 200, corsHeaders);
      }

      // 3. Load Full Album Tracklist (CD Track Order)
      if (url.pathname === '/api/catalog/album') {
        const id = url.searchParams.get('id');
        const source = url.searchParams.get('source') || 'deezer';
        const albumData = await handleAlbumLookup(id, source);
        return jsonResponse(albumData, 200, corsHeaders);
      }

      // 4. Load Artist Studio Discography
      if (url.pathname === '/api/catalog/artist') {
        const id = url.searchParams.get('id');
        const name = url.searchParams.get('name') || '';
        const artistData = await handleArtistDiscography(id, name);
        return jsonResponse(artistData, 200, corsHeaders);
      }

      // 5. Spotify URL Resolver WITHOUT Spotify Developer / Premium Account
      if (url.pathname === '/api/spotify/resolve' && request.method === 'POST') {
        const body = await request.json();
        const resolved = await resolveSpotifyPublicUrl(body.url || '');
        return jsonResponse(resolved, 200, corsHeaders);
      }

      // 6. Cascading YouTube Smart Match (KV Cache -> YT API v3 Rotation -> YouTubei Internal -> Piped)
      if (url.pathname === '/api/youtube/match' && request.method === 'POST') {
        const body = await request.json();
        const extraKeys = (request.headers.get('X-Extra-YT-Keys') || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const pipedHeader = (request.headers.get('X-Piped-Instances') || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);

        const matchData = await smartMatchYouTube(body, env, extraKeys, pipedHeader);
        return jsonResponse(matchData, 200, corsHeaders);
      }

      // 7. Optional DLC Container proxy via service.jdownloader.org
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

/* ============================================================================
 * 1. LIVE AUTOCOMPLETE & CD CATALOG (Deezer + iTunes fallback)
 * ==========================================================================*/
async function handleAutocomplete(query, env) {
  const cacheKey = `ac:v1:${query.toLowerCase()}`;
  if (env.SONARSYNC_CACHE) {
    const cached = await env.SONARSYNC_CACHE.get(cacheKey, 'json');
    if (cached) return cached;
  }

  try {
    const [albRes, trkRes, artRes] = await Promise.all([
      fetch(`https://api.deezer.com/search/album?q=${encodeURIComponent(query)}&limit=6`),
      fetch(`https://api.deezer.com/search/track?q=${encodeURIComponent(query)}&limit=6`),
      fetch(`https://api.deezer.com/search/artist?q=${encodeURIComponent(query)}&limit=4`)
    ]);

    const [albJson, trkJson, artJson] = await Promise.all([
      albRes.json(),
      trkRes.json(),
      artRes.json()
    ]);

    const payload = {
      albums: (albJson.data || []).map((a) => ({
        id: String(a.id),
        title: a.title,
        artist: a.artist?.name || '',
        cover: a.cover_medium || a.cover || '',
        recordType: a.record_type || 'album',
        source: 'deezer'
      })),
      tracks: (trkJson.data || []).map((t) => ({
        id: String(t.id),
        title: t.title,
        artist: t.artist?.name || '',
        album: t.album?.title || '',
        durationMs: (t.duration || 0) * 1000,
        cover: t.album?.cover_medium || t.album?.cover || '',
        source: 'deezer'
      })),
      artists: (artJson.data || []).map((ar) => ({
        id: String(ar.id),
        name: ar.name,
        picture: ar.picture_medium || ar.picture || '',
        source: 'deezer'
      }))
    };

    if (payload.albums.length || payload.tracks.length) {
      if (env.SONARSYNC_CACHE) {
        await env.SONARSYNC_CACHE.put(cacheKey, JSON.stringify(payload), { expirationTtl: 86400 });
      }
      return payload;
    }
  } catch {
    // Fallback to iTunes Search API if Deezer is throttled
  }

  // iTunes fallback
  const [itAlb, itSong] = await Promise.all([
    fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=album&limit=6`).then((r) => r.json()),
    fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=6`).then((r) => r.json())
  ]);

  return {
    albums: (itAlb.results || []).map((a) => ({
      id: String(a.collectionId),
      title: a.collectionName,
      artist: a.artistName,
      cover: (a.artworkUrl100 || '').replace('100x100', '300x300'),
      source: 'itunes'
    })),
    tracks: (itSong.results || []).map((t) => ({
      id: String(t.trackId),
      title: t.trackName,
      artist: t.artistName,
      album: t.collectionName,
      durationMs: t.trackTimeMillis || 0,
      cover: (t.artworkUrl100 || '').replace('100x100', '300x300'),
      source: 'itunes'
    })),
    artists: []
  };
}

async function handleAlbumLookup(id, source) {
  if (source === 'itunes') {
    const res = await fetch(`https://itunes.apple.com/lookup?id=${encodeURIComponent(id)}&entity=song`);
    const data = await res.json();
    const results = data.results || [];
    const col = results.find((r) => r.wrapperType === 'collection') || {};
    const songs = results.filter((r) => r.wrapperType === 'track');
    return {
      id: `itunes-alb-${id}`,
      title: col.collectionName || 'Álbum',
      artist: col.artistName || '',
      year: col.releaseDate ? col.releaseDate.slice(0, 4) : '',
      cover: (col.artworkUrl100 || '').replace('100x100', '500x500'),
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

  // Default Deezer full album lookup
  const res = await fetch(`https://api.deezer.com/album/${encodeURIComponent(id)}`);
  const alb = await res.json();
  if (alb.error) throw new Error('No se encontró el álbum solicitado');

  const tracksRaw = alb.tracks?.data || [];
  return {
    id: `dz-alb-${alb.id}`,
    title: alb.title,
    artist: alb.artist?.name || '',
    year: alb.release_date ? alb.release_date.slice(0, 4) : '',
    cover: alb.cover_big || alb.cover_medium || '',
    sourceType: 'CD / Álbum de Estudio',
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
  try {
    if (id) {
      const res = await fetch(`https://api.deezer.com/artist/${encodeURIComponent(id)}/albums?limit=35`);
      const data = await res.json();
      if (data.data && data.data.length > 0) {
        return {
          albums: data.data.map((a) => ({
            id: String(a.id),
            title: a.title,
            year: a.release_date ? a.release_date.slice(0, 4) : '',
            cover: a.cover_medium || a.cover || '',
            recordType: a.record_type || 'album',
            source: 'deezer'
          }))
        };
      }
    }
  } catch {
    // Fallback to iTunes artist albums lookup by name
  }

  if (name) {
    const itRes = await fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(name)}&entity=album&limit=25`);
    const itData = await itRes.json();
    return {
      albums: (itData.results || []).map((a) => ({
        id: String(a.collectionId),
        title: a.collectionName,
        year: a.releaseDate ? a.releaseDate.slice(0, 4) : '',
        cover: (a.artworkUrl100 || '').replace('100x100', '300x300'),
        recordType: 'album',
        source: 'itunes'
      }))
    };
  }

  return { albums: [] };
}

/* ============================================================================
 * 2. SPOTIFY PUBLIC URL RESOLVER (NO PREMIUM / NO DEV ACCOUNT NEEDED)
 * ==========================================================================*/
async function resolveSpotifyPublicUrl(rawUrl) {
  const match = rawUrl.match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(track|album|playlist)\/([a-zA-Z0-9]+)/i);
  if (!match) {
    throw new Error('URL de Spotify no válida. Usa un enlace de track, album o playlist.');
  }
  const [, entityType, entityId] = match;
  const embedUrl = `https://open.spotify.com/embed/${entityType}/${entityId}`;

  const res = await fetch(embedUrl, {
    headers: {
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36',
      'Accept-Language': 'es-ES,es;q=0.9,en;q=0.8'
    }
  });

  if (!res.ok) {
    throw new Error(`Spotify devolvió estado ${res.status} al leer el enlace público.`);
  }

  const html = await res.text();

  // Parse __NEXT_DATA__ JSON inside Spotify Embed HTML
  const nextDataMatch = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  if (nextDataMatch && nextDataMatch[1]) {
    const parsed = JSON.parse(nextDataMatch[1]);
    const entity = parsed?.props?.pageProps?.state?.data?.entity;

    if (entity) {
      const cover =
        entity.visualIdentity?.image?.[0]?.url ||
        entity.coverArt?.sources?.[0]?.url ||
        '';

      if (entityType === 'track') {
        const artists = (entity.artists || []).map((a) => a.name).join(', ');
        return {
          id: `sp-track-${entityId}`,
          title: entity.title || entity.name || 'Canción Spotify',
          artist: artists,
          cover,
          sourceType: 'Spotify Track',
          tracks: [
            {
              id: entity.id || entityId,
              trackNumber: 1,
              title: entity.title || entity.name,
              artist: artists,
              durationMs: entity.duration || 0,
              cover
            }
          ]
        };
      }

      // Album or Playlist trackList in embed state
      const rawList = entity.trackList || [];
      const mainArtist =
        entity.subtitle ||
        (entity.artists ? entity.artists.map((a) => a.name).join(', ') : '');

      const tracks = rawList.map((item, idx) => ({
        id: item.uid || item.uri || `sp-${entityId}-${idx}`,
        trackNumber: idx + 1,
        title: item.title,
        artist: item.subtitle ? item.subtitle.replace(/\u00a0/g, ' ') : mainArtist,
        durationMs: item.duration || 0
      }));

      let truncatedNote = '';
      if (entityType === 'playlist' && tracks.length >= 100) {
        truncatedNote =
          'Nota: El lector público sin cuenta Premium de Spotify entrega las primeras 100 pistas. Para playlists gigantes (+100/+500), usa el botón "Lotes / +100 CSV" con Exportify.';
      }

      return {
        id: `sp-${entityType}-${entityId}`,
        title: entity.title || entity.name || 'Colección Spotify',
        artist: entityType === 'album' ? mainArtist : 'Spotify Playlist',
        year: entity.releaseDate?.isoString ? entity.releaseDate.isoString.slice(0, 4) : '',
        cover,
        sourceType: entityType === 'album' ? 'Spotify Álbum' : 'Spotify Playlist',
        truncatedNote,
        tracks
      };
    }
  }

  // Fallback to Spotify oEmbed + catalog lookup if __NEXT_DATA__ layout changes
  const oembedRes = await fetch(
    `https://open.spotify.com/oembed?url=${encodeURIComponent(`https://open.spotify.com/${entityType}/${entityId}`)}`
  );
  if (oembedRes.ok) {
    const oe = await oembedRes.json();
    const cleanTitle = oe.title || 'Spotify Audio';
    return {
      id: `sp-oe-${entityId}`,
      title: cleanTitle,
      artist: '',
      cover: oe.thumbnail_url || '',
      sourceType: 'Spotify oEmbed',
      tracks: [
        {
          id: entityId,
          trackNumber: 1,
          title: cleanTitle,
          artist: '',
          durationMs: 0
        }
      ]
    };
  }

  throw new Error('No se pudieron extraer los metadatos públicos de ese enlace de Spotify.');
}

/* ============================================================================
 * 3. CASCADING YOUTUBE SMART MATCH + KV CACHE
 * ==========================================================================*/
async function smartMatchYouTube(trackReq, env, extraKeys = [], customPiped = []) {
  const title = (trackReq.title || '').trim();
  const artist = (trackReq.artist || '').trim();
  const durationMs = Number(trackReq.durationMs) || 0;
  const preferMode = trackReq.preferMode === 'video' ? 'video' : 'audio';

  if (!title) throw new Error('Falta el título de la pista');

  const normKey = `ytm:v1:${preferMode}:${artist.toLowerCase()}:${title.toLowerCase()}:${Math.round(durationMs / 1000)}`;

  // Step 0: Check Cloudflare KV Cache (0 quota points!)
  if (env.SONARSYNC_CACHE) {
    const cached = await env.SONARSYNC_CACHE.get(normKey, 'json');
    if (cached && cached.bestMatch) {
      return { ...cached, cacheHit: true, apiPointUsed: false, engineUsed: 'Cloudflare KV Cache' };
    }
  }

  const searchQuery =
    preferMode === 'audio'
      ? `${artist} - ${title} official audio`
      : `${artist} - ${title} official video`;

  let candidates = [];
  let engineUsed = '';
  let apiPointUsed = false;

  // Step 1: Official YouTube Data API v3 (Server key + rotating extra client keys)
  const allYtKeys = [env.YOUTUBE_API_KEY, ...extraKeys].map((k) => (k || '').trim()).filter(Boolean);

  for (const apiKey of allYtKeys) {
    try {
      const apiItems = await searchViaYouTubeDataApi(searchQuery, apiKey);
      if (apiItems.length > 0) {
        candidates = apiItems;
        engineUsed = 'YouTube Data API v3';
        apiPointUsed = true;
        break;
      }
    } catch {
      // Quota 403 or key invalid -> automatically cascade to next key or internal engine!
      continue;
    }
  }

  // Step 2: Direct Internal YouTubei Search (No API Key, no third-party server dependency!)
  if (!candidates.length) {
    try {
      const ytiItems = await searchViaInternalYouTubei(searchQuery);
      if (ytiItems.length > 0) {
        candidates = ytiItems;
        engineUsed = 'YouTubei Direct (Fallback #1)';
      }
    } catch {
      // Cascade to Step 3
    }
  }

  // Step 3: Configurable Piped API Instances (Fallback #2)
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

  // Rank candidates with SonarSync CD Smart-Match Scorer
  const ranked = rankCandidates(candidates, { title, artist, durationMs, preferMode });
  const result = {
    bestMatch: ranked[0],
    alternatives: ranked.slice(1, 4),
    engineUsed,
    apiPointUsed,
    cacheHit: false
  };

  if (env.SONARSYNC_CACHE && result.bestMatch) {
    await env.SONARSYNC_CACHE.put(
      normKey,
      JSON.stringify({ bestMatch: result.bestMatch, alternatives: result.alternatives }),
      { expirationTtl: 60 * 60 * 24 * 30 } // 30 days cache
    );
  }

  return result;
}

// Engine 1: Official YouTube Data API v3 (search.list + videos.list for exact ISO8601 duration)
async function searchViaYouTubeDataApi(query, apiKey) {
  const sUrl = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&maxResults=6&q=${encodeURIComponent(
    query
  )}&key=${encodeURIComponent(apiKey)}`;

  const sRes = await fetch(sUrl);
  if (!sRes.ok) {
    throw new Error(`YT API HTTP ${sRes.status}`);
  }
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
    const sec = parseIso8601Duration(v.contentDetails?.duration || '');
    durMap.set(v.id, sec);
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

// Engine 2: Internal YouTubei v1/search (Zero quota, direct from Cloudflare edge)
async function searchViaInternalYouTubei(query) {
  const res = await fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'User-Agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/128.0.0.0 Safari/537.36'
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
    const contents = sec?.itemSectionRenderer?.contents || [];
    for (const item of contents) {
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

// Engine 3: Piped API Fallback
async function searchViaPiped(query, baseUrl) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const res = await fetch(`${cleanBase}/search?q=${encodeURIComponent(query)}&filter=videos`);
  if (!res.ok) throw new Error('Piped error');
  const data = await res.json();
  const items = data.items || [];

  return items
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

/* ============================================================================
 * SMART-MATCH SCORING ALGORITHM ("CD Priority")
 * ==========================================================================*/
function rankCandidates(candidates, { title, artist, durationMs, preferMode }) {
  const targetSec = durationMs > 0 ? Math.round(durationMs / 1000) : 0;
  const origLower = `${artist} ${title}`.toLowerCase();

  return candidates
    .map((cand) => {
      let score = 50;
      const cTitle = (cand.title || '').toLowerCase();
      const cChan = (cand.channel || '').toLowerCase();

      // Artist & title match boost
      if (artist && (cTitle.includes(artist.toLowerCase()) || cChan.includes(artist.toLowerCase()))) {
        score += 18;
      }
      if (cTitle.includes(title.toLowerCase())) {
        score += 20;
      }

      if (preferMode === 'audio') {
        // Boost "- Topic" official YouTube Music CD masters and "Official Audio"
        if (cChan.includes('- topic') || cTitle.includes('provided to youtube')) score += 32;
        if (cTitle.includes('official audio') || cTitle.includes('audio oficial')) score += 22;
        if (cTitle.includes('official music video') || cTitle.includes('videoclip')) score -= 8;
      } else {
        // Prefer Official Music Video
        if (cTitle.includes('official video') || cTitle.includes('official music video') || cTitle.includes('video oficial')) {
          score += 28;
        }
      }

      // Penalize unwanted noise unless requested in original title
      const unwanted = ['live', 'en vivo', 'cover', 'karaoke', '8d audio', 'slowed', 'reverb', 'sped up', 'nightcore', 'reaction', 'tutorial', 'full album', '1 hour'];
      for (const word of unwanted) {
        if (cTitle.includes(word) && !origLower.includes(word)) {
          score -= 35;
        }
      }

      // Duration comparison semaphore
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

/* ============================================================================
 * OPTIONAL SERVER-SIDE DLC GENERATOR PROXY
 * ==========================================================================*/
async function generateDlcFromServer(urls, title) {
  if (!urls.length) throw new Error('Lista de URLs vacía');
  const form = new URLSearchParams();
  form.set('links', urls.join('\r\n'));
  form.set('title', title);

  // Attempt standard dlcapi endpoint if reachable
  const res = await fetch('http://service.jdownloader.org/dlcrypt/service.php', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString()
  });
  const text = await res.text();
  if (!res.ok || !text || text.includes('<error>')) {
    throw new Error('El servidor central DLC de JDownloader requiere contenedor .crawljob o .rsdf');
  }
  return text;
}

/* Helpers */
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
