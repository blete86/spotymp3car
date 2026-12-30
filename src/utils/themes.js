export const THEMES = [
  {
    id: 'melodies',
    group: 'Nuevos Diseños Fluidos',
    layout: 'sidebar',
    name: 'Melodies Stream',
    badge: '#FF1E8A',
    defaultPrimary: '#FF1E8A',
    defaultSecondary: '#00E5FF',
    description: 'Menú lateral fijo, lienzo abierto sin cajas, retratos circulares y corazón líquido'
  },
  {
    id: 'nocturna',
    group: 'Nuevos Diseños Fluidos',
    layout: 'poster',
    name: 'Nocturna Live Club',
    badge: '#F59E0B',
    defaultPrimary: '#F59E0B',
    defaultSecondary: '#2DD4BF',
    description: 'Escenario indie con haces de luz, tipografía de cartel en vivo y setlist de vinilo'
  },
  {
    id: 'bepop',
    group: 'Nuevos Diseños Fluidos',
    layout: 'floating',
    name: 'Bepop Non-Stop',
    badge: '#7C3AED',
    defaultPrimary: '#7C3AED',
    defaultSecondary: '#EC4899',
    description: 'Cabecera flotante violeta, galería inmersiva sin bordes y botón de progreso líquido'
  },
  {
    id: 'obsidian',
    group: 'Clásicos v1.3',
    layout: 'classic',
    name: 'Obsidian Cyber',
    badge: '#00F59B',
    defaultPrimary: '#00F59B',
    defaultSecondary: '#00D4FF',
    description: 'Diseño clásico SonarSync con cristal oscuro y neón verde/cian'
  },
  {
    id: 'minimal',
    group: 'Clásicos v1.3',
    layout: 'classic',
    name: 'Minimal Studio',
    badge: '#94A3B8',
    defaultPrimary: '#E2E8F0',
    defaultSecondary: '#38BDF8',
    description: 'Diseño clásico sobrio de estudio técnico'
  },
  {
    id: 'daylight',
    group: 'Clásicos v1.3',
    layout: 'classic',
    name: 'Daylight Hi-Fi',
    badge: '#FF6B35',
    defaultPrimary: '#FF6B35',
    defaultSecondary: '#111111',
    description: 'Diseño clásico analógico cálido con acento naranja'
  }
];

export const COLOR_PRESETS = [
  {
    id: 'default',
    name: 'Predeterminado del Tema',
    isGradient: false,
    primary: null,
    secondary: null,
    onPrimary: null,
    preview: 'linear-gradient(135deg, #FF1E8A 0%, #7C3AED 50%, #00F59B 100%)'
  },
  {
    id: 'grad-pink-cyan',
    name: 'Degradado Rosa + Azul Cian',
    isGradient: true,
    primary: '#FF1E8A',
    secondary: '#00E5FF',
    onPrimary: '#FFFFFF',
    preview: 'linear-gradient(135deg, #FF1E8A 0%, #00E5FF 100%)'
  },
  {
    id: 'grad-violet-rose',
    name: 'Degradado Violeta + Fucsia',
    isGradient: true,
    primary: '#7C3AED',
    secondary: '#FF2E93',
    onPrimary: '#FFFFFF',
    preview: 'linear-gradient(135deg, #7C3AED 0%, #FF2E93 100%)'
  },
  {
    id: 'grad-cyber-sonar',
    name: 'Degradado Esmeralda + Azul',
    isGradient: true,
    primary: '#00F59B',
    secondary: '#00B4FF',
    onPrimary: '#04130E',
    preview: 'linear-gradient(135deg, #00F59B 0%, #00B4FF 100%)'
  },
  {
    id: 'grad-sunset-gold',
    name: 'Degradado Ámbar + Coral',
    isGradient: true,
    primary: '#F59E0B',
    secondary: '#F43F5E',
    onPrimary: '#FFFFFF',
    preview: 'linear-gradient(135deg, #F59E0B 0%, #F43F5E 100%)'
  },
  {
    id: 'grad-ocean-indigo',
    name: 'Degradado Cian + Índigo',
    isGradient: true,
    primary: '#06B6D4',
    secondary: '#6366F1',
    onPrimary: '#FFFFFF',
    preview: 'linear-gradient(135deg, #06B6D4 0%, #6366F1 100%)'
  },
  {
    id: 'solid-neon-pink',
    name: 'Rosa Intenso Sólido',
    isGradient: false,
    primary: '#FF1E8A',
    secondary: '#38BDF8',
    onPrimary: '#FFFFFF',
    preview: '#FF1E8A'
  },
  {
    id: 'solid-electric-blue',
    name: 'Azul Eléctrico Sólido',
    isGradient: false,
    primary: '#0EA5E9',
    secondary: '#A855F7',
    onPrimary: '#FFFFFF',
    preview: '#0EA5E9'
  },
  {
    id: 'solid-emerald',
    name: 'Verde Sonar Sólido',
    isGradient: false,
    primary: '#10B981',
    secondary: '#06B6D4',
    onPrimary: '#FFFFFF',
    preview: '#10B981'
  },
  {
    id: 'solid-amber',
    name: 'Oro Analógico Sólido',
    isGradient: false,
    primary: '#F59E0B',
    secondary: '#14B8A6',
    onPrimary: '#111827',
    preview: '#F59E0B'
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
    name: '01 · Consola de Grabación',
    subtitle: 'Fotografía macro de mesa analógica y faders iluminados',
    url: './wallpapers/01-analog-console.webp'
  },
  {
    id: 'festival-crowd',
    name: '02 · Concierto en Directo',
    subtitle: 'Escenario nocturno con focos cálidos y público',
    url: './wallpapers/02-festival-crowd.webp'
  },
  {
    id: 'daw-mastering',
    name: '03 · Productor en Estudio',
    subtitle: 'Sala acústica con monitores y mezcla multipista DAW',
    url: './wallpapers/03-daw-mastering.webp'
  },
  {
    id: 'edm-jogwheel',
    name: '04 · Cabina DJ & Pads RGB',
    subtitle: 'Controladora en club con jogwheel azul y pads luminosos',
    url: './wallpapers/04-edm-jogwheel.webp'
  },
  {
    id: 'turntable-lab',
    name: '05 · Sesión Vinilo Club',
    subtitle: 'DJ mezclando en doble plato Technics entre humo azul y ámbar',
    url: './wallpapers/05-turntable-lab.webp'
  },
  {
    id: 'velvet-vinyl-club',
    name: '06 · Mezclador Neón Púrpura',
    subtitle: 'Primer plano de mano en ecualizador con LEDs púrpura y rojo',
    url: './wallpapers/06-velvet-vinyl-club.webp'
  },
  {
    id: 'emerald-synth-room',
    name: '07 · Sintetizador Modular',
    subtitle: 'Rack analógico vintage con cables e indicadores esmeralda',
    url: './wallpapers/07-emerald-synth-room.webp'
  },
  {
    id: 'indie-arena-haze',
    name: '08 · Escenario Indie & Niebla',
    subtitle: 'Guitarra eléctrica y micrófono a contraluz entre bruma',
    url: './wallpapers/08-indie-arena-haze.webp'
  },
  {
    id: 'midnight-booth',
    name: '09 · Tocadiscos Audiófilo',
    subtitle: 'Aguja sobre surcos de vinilo con luz cálida y bokeh nocturno',
    url: './wallpapers/09-midnight-booth.webp'
  },
  {
    id: 'warm-tube-amp',
    name: '10 · Amplificador de Válvulas',
    subtitle: 'Macro fotográfico de válvulas de vacío incandescentes',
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
