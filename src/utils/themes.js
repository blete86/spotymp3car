export const THEMES = [
  {
    id: 'melodies',
    group: 'Nuevos Diseños Fluidos',
    layout: 'sidebar',
    name: 'Melodies Stream',
    badge: '#FF1E8A',
    description: 'Menú lateral vertical, lienzo abierto sin cajas, retratos circulares y corazón líquido'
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

export const LEGACY_REMOVED_THEMES = ['broadcast', 'rail', 'stage'];

export function getThemeMeta(themeId) {
  return THEMES.find((t) => t.id === themeId) || THEMES[0];
}
