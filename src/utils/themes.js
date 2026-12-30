export const THEMES = [
  {
    id: 'melodies',
    group: 'Nuevos Diseños Fluidos',
    layout: 'sidebar',
    name: 'Melodies Stream',
    badge: '#FF1E8A',
    description: 'Menú lateral fijo, lienzo abierto sin cajas, retratos circulares y corazón líquido'
  },
  {
    id: 'nocturna',
    group: 'Nuevos Diseños Fluidos',
    layout: 'poster',
    name: 'Nocturna Live Club',
    badge: '#F59E0B',
    description: 'Escenario indie con haces de luz, tipografía de cartel en vivo y setlist de vinilo'
  },
  {
    id: 'bepop',
    group: 'Nuevos Diseños Fluidos',
    layout: 'floating',
    name: 'Bepop Non-Stop',
    badge: '#7C3AED',
    description: 'Cabecera flotante violeta, galería inmersiva sin bordes y botón de progreso líquido'
  },
  {
    id: 'obsidian',
    group: 'Clásicos v1.3',
    layout: 'classic',
    name: 'Obsidian Cyber',
    badge: '#00F59B',
    description: 'Diseño clásico SonarSync con cristal oscuro y neón verde/cian'
  },
  {
    id: 'minimal',
    group: 'Clásicos v1.3',
    layout: 'classic',
    name: 'Minimal Studio',
    badge: '#94A3B8',
    description: 'Diseño clásico sobrio de estudio técnico'
  },
  {
    id: 'daylight',
    group: 'Clásicos v1.3',
    layout: 'classic',
    name: 'Daylight Hi-Fi',
    badge: '#FF6B35',
    description: 'Diseño clásico analógico cálido con acento naranja'
  }
];

export const WALLPAPERS = [
  {
    id: 'default',
    name: 'Fondo predeterminado del tema',
    subtitle: 'Usa la atmósfera nativa de cada diseño',
    url: null,
    previewColor: 'linear-gradient(135deg, #FF1E8A 0%, #7C3AED 50%, #00E5FF 100%)'
  },
  {
    id: 'analog-console',
    name: '01 · Consola Analógica',
    subtitle: 'Mesa de mezclas iluminada en estudio cálido',
    url: './wallpapers/01-analog-console.webp'
  },
  {
    id: 'festival-crowd',
    name: '02 · Escenario & Directo',
    subtitle: 'Focos superiores y siluetas de concierto cálido',
    url: './wallpapers/02-festival-crowd.webp'
  },
  {
    id: 'daw-mastering',
    name: '03 · Estudio Mastering DAW',
    subtitle: 'Sala acústica nocturna con pistas multipista',
    url: './wallpapers/03-daw-mastering.webp'
  },
  {
    id: 'edm-jogwheel',
    name: '04 · Cabina DJ Jogwheel',
    subtitle: 'Platos luminosos azul eléctrico y pads RGB',
    url: './wallpapers/04-edm-jogwheel.webp'
  },
  {
    id: 'turntable-lab',
    name: '05 · The Vinyl Lab',
    subtitle: 'Doble plato con haz cian y espectro vertical',
    url: './wallpapers/05-turntable-lab.webp'
  },
  {
    id: 'velvet-vinyl-club',
    name: '06 · Velvet Club',
    subtitle: 'Cabina nocturna en neón púrpura y carmesí',
    url: './wallpapers/06-velvet-vinyl-club.webp'
  },
  {
    id: 'emerald-synth-room',
    name: '07 · Sintetizadores Esmeralda',
    subtitle: 'Hardware modular con bruma verde y turquesa',
    url: './wallpapers/07-emerald-synth-room.webp'
  },
  {
    id: 'indie-arena-haze',
    name: '08 · Bruma Indie Arena',
    subtitle: 'Humo escénico magenta y contraluces ámbar',
    url: './wallpapers/08-indie-arena-haze.webp'
  },
  {
    id: 'midnight-booth',
    name: '09 · Midnight Booth',
    subtitle: 'Sesión profunda en azul medianoche e índigo',
    url: './wallpapers/09-midnight-booth.webp'
  },
  {
    id: 'warm-tube-amp',
    name: '10 · Válvulas Analógicas',
    subtitle: 'Calidez de amplificador de válvulas y estudio',
    url: './wallpapers/10-warm-tube-amp.webp'
  }
];

export const LEGACY_REMOVED_THEMES = ['broadcast', 'rail', 'stage'];

export function getThemeMeta(themeId) {
  return THEMES.find((t) => t.id === themeId) || THEMES[0];
}

export function getWallpaperMeta(wallId) {
  return WALLPAPERS.find((w) => w.id === wallId) || WALLPAPERS[0];
}
