/**
 * YanaSpeak Theme - Warm, Calm, Safe
 * Inspired by Calm Kids Sleep app
 * Colors evoke: cozy living room, therapist's office, safe space
 */

export const YANASPEAK_THEME = {
  // Base backgrounds - warm, inviting
  colors: {
    // Primary backgrounds
    background: '#FDF8F0',      // Soft parchment/sand
    backgroundAlt: '#F8F5F0',   // Slightly warmer beige
    card: '#FFFAF5',            // Creamy off-white for cards
    cardHover: '#FFF5E8',       // Warm highlight on hover
    
    // Gold accents - premium but cozy
    primaryGold: '#C9A96E',     // Rich warm gold
    secondaryGold: '#E0BB7F',   // Softer gold for buttons
    lightGold: '#FFDA9E',       // Highlight gold
    accentGold: '#F3CE92',      // Subtle gold accents
    borderGold: '#D4AF37',      // Classic gold for borders
    glowGold: 'rgba(201, 169, 110, 0.3)', // Soft gold glow
    
    // Text colors
    textPrimary: '#3A3A3A',     // Charcoal - easy on eyes
    textSecondary: '#6B6B6B',   // Muted gray
    textMuted: '#9B9B9B',       // Light gray for hints
    textOnGold: '#2A2A2A',      // Dark text on gold buttons
    
    // Status colors - soft versions
    success: '#7CB587',         // Soft sage green
    successLight: '#E8F5E9',    // Light green bg
    warning: '#E8B86D',         // Warm amber
    warningLight: '#FFF8E1',    // Light amber bg
    error: '#D98B8B',           // Soft coral red
    errorLight: '#FFEBEE',      // Light red bg
    info: '#8BB8D6',            // Soft sky blue
    infoLight: '#E3F2FD',       // Light blue bg
    
    // Calm score colors (softer versions)
    calmHigh: '#7CB587',        // Sage green (7-10)
    calmMedium: '#E8B86D',      // Warm amber (4-6)
    calmLow: '#D98B8B',         // Soft coral (1-3)
    
    // Shadows & overlays
    shadow: 'rgba(139, 119, 85, 0.08)',
    overlay: 'rgba(253, 248, 240, 0.95)',
    divider: '#EDE5D8',
  },
  
  // Typography
  fonts: {
    regular: 'System',
    medium: 'System',
    bold: 'System',
  },
  
  // Spacing
  spacing: {
    xs: 4,
    sm: 8,
    md: 16,
    lg: 24,
    xl: 32,
    xxl: 48,
  },
  
  // Border radius - soft, rounded
  borderRadius: {
    sm: 8,
    md: 12,
    lg: 16,
    xl: 24,
    full: 9999,
  },
  
  // Shadows - subtle, warm
  shadows: {
    soft: {
      shadowColor: '#8B7755',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.08,
      shadowRadius: 8,
      elevation: 2,
    },
    medium: {
      shadowColor: '#8B7755',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.12,
      shadowRadius: 12,
      elevation: 4,
    },
    glow: {
      shadowColor: '#C9A96E',
      shadowOffset: { width: 0, height: 0 },
      shadowOpacity: 0.3,
      shadowRadius: 12,
      elevation: 6,
    },
  },
};

// Helper function to get calm score color
export const getCalmColor = (score: number, theme = YANASPEAK_THEME) => {
  if (score >= 7) return theme.colors.calmHigh;
  if (score >= 4) return theme.colors.calmMedium;
  return theme.colors.calmLow;
};

// Helper to get escalation background
export const getEscalationBg = (score: number, theme = YANASPEAK_THEME) => {
  if (score <= 3) return theme.colors.successLight;
  if (score <= 6) return theme.colors.warningLight;
  return theme.colors.errorLight;
};

export default YANASPEAK_THEME;
