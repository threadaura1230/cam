export const COLORS = {
  background: '#0B0813', // Deep obsidian black
  surface: '#161224',    // Dark violet-grey surface
  surfaceElevated: '#221C35', // Lighter purple-grey surface
  primary: '#8A5CFF',    // Electric violet
  primaryGradient: ['#8A5CFF', '#F15CFF'] as const, // Sunset violet to pink gradient
  accent: '#00F5D4',     // Bright neon teal
  text: '#FFFFFF',       // Crisp white
  textMuted: '#9E9AA9',  // Soft lavendar-grey
  border: '#2E2845',     // Soft border tone
  shadow: '#000000',
  
  // Sync status colors
  status: {
    pending: '#FF9F1C',  // Warm amber orange
    syncing: '#3A86FF',  // Ocean blue
    synced: '#2EC4B6',   // Mint teal
    failed: '#FF006E',   // Hot magenta red
  }
};

export const TYPOGRAPHY = {
  h1: {
    fontSize: 32,
    fontWeight: '700' as const,
    color: COLORS.text,
    fontFamily: 'System',
  },
  h2: {
    fontSize: 24,
    fontWeight: '600' as const,
    color: COLORS.text,
    fontFamily: 'System',
  },
  body: {
    fontSize: 16,
    fontWeight: '400' as const,
    color: COLORS.text,
    fontFamily: 'System',
  },
  bodyMuted: {
    fontSize: 14,
    fontWeight: '400' as const,
    color: COLORS.textMuted,
    fontFamily: 'System',
  },
  caption: {
    fontSize: 12,
    fontWeight: '500' as const,
    color: COLORS.textMuted,
    fontFamily: 'System',
  },
  button: {
    fontSize: 16,
    fontWeight: '600' as const,
    color: COLORS.text,
    fontFamily: 'System',
  }
};
