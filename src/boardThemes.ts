// Board color themes for King's Ascent Chess

export interface BoardTheme {
  id: string;
  name: string;
  nameIt: string;
  lightSquare: string;
  darkSquare: string;
  throneGlow: string;
  throneBorder: string;
  selectedSquare: string;
  selectedBorder: string;
}

export const BOARD_THEMES: BoardTheme[] = [
  {
    id: 'classic',
    name: 'Classic Wood',
    nameIt: 'Legno Classico',
    lightSquare: '#f0d9b5',
    darkSquare: '#b58863',
    throneGlow: 'rgba(255, 215, 0, 0.4)',
    throneBorder: '#ffd700',
    selectedSquare: '#7b61ff',
    selectedBorder: '#5a3fd6',
  },
  {
    id: 'royal',
    name: 'Royal Purple',
    nameIt: 'Porpora Reale',
    lightSquare: '#e8d4f0',
    darkSquare: '#8e4ba8',
    throneGlow: 'rgba(255, 215, 0, 0.5)',
    throneBorder: '#ffd700',
    selectedSquare: '#ff6b6b',
    selectedBorder: '#ff3838',
  },
  {
    id: 'emerald',
    name: 'Emerald Forest',
    nameIt: 'Foresta Smeraldo',
    lightSquare: '#d4f0e8',
    darkSquare: '#2d8659',
    throneGlow: 'rgba(255, 215, 0, 0.5)',
    throneBorder: '#ffd700',
    selectedSquare: '#ff9800',
    selectedBorder: '#f57c00',
  },
  {
    id: 'ocean',
    name: 'Deep Ocean',
    nameIt: 'Oceano Profondo',
    lightSquare: '#b3e5fc',
    darkSquare: '#0277bd',
    throneGlow: 'rgba(255, 215, 0, 0.5)',
    throneBorder: '#ffd700',
    selectedSquare: '#e91e63',
    selectedBorder: '#c2185b',
  },
  {
    id: 'sunset',
    name: 'Sunset Glow',
    nameIt: 'Tramonto',
    lightSquare: '#ffe0b2',
    darkSquare: '#e64a19',
    throneGlow: 'rgba(255, 215, 0, 0.6)',
    throneBorder: '#ffd700',
    selectedSquare: '#9c27b0',
    selectedBorder: '#7b1fa2',
  },
  {
    id: 'midnight',
    name: 'Midnight Blue',
    nameIt: 'Blu Mezzanotte',
    lightSquare: '#546e7a',
    darkSquare: '#263238',
    throneGlow: 'rgba(100, 200, 255, 0.5)',
    throneBorder: '#64b5f6',
    selectedSquare: '#00e676',
    selectedBorder: '#00c853',
  },
  {
    id: 'cherry',
    name: 'Cherry Blossom',
    nameIt: 'Ciliegio in Fiore',
    lightSquare: '#fce4ec',
    darkSquare: '#c2185b',
    throneGlow: 'rgba(255, 215, 0, 0.5)',
    throneBorder: '#ffd700',
    selectedSquare: '#7c4dff',
    selectedBorder: '#651fff',
  },
  {
    id: 'monochrome',
    name: 'Monochrome',
    nameIt: 'Monocromatico',
    lightSquare: '#eeeeee',
    darkSquare: '#424242',
    throneGlow: 'rgba(255, 255, 255, 0.3)',
    throneBorder: '#ffffff',
    selectedSquare: '#ffeb3b',
    selectedBorder: '#fbc02d',
  },
];

export const getDefaultTheme = (): BoardTheme => BOARD_THEMES[0];

export const getThemeById = (id: string): BoardTheme => {
  return BOARD_THEMES.find(theme => theme.id === id) || getDefaultTheme();
};
