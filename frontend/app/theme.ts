// YanaSpeak v2 - Sage Green Theme
// Garden-calm aesthetic - fresh air after a fight

export const THEME = {
  // Primary colors
  background: '#FDF8F0',       // Warm beige background
  backgroundDark: '#F5EDE0',   // Slightly darker beige
  
  // Sage green accents (PRIMARY)
  sage: '#A8CABA',             // Soft sage (primary accent)
  sageBright: '#8FB69C',       // Lighter sage (highlights, active tabs)
  sageBorder: '#8FB69C',       // Sage border
  sageGlow: '#A8CABA',         // Sage glow effect
  
  // Legacy gold (kept for reference, not used)
  gold: '#A8CABA',             // Mapped to sage
  goldBright: '#8FB69C',       // Mapped to sage bright
  goldBorder: '#8FB69C',       // Mapped to sage border
  
  // Cream cards
  card: '#fffaf0',             // Cream card background
  cardBorder: '#8FB69C',       // Sage card border
  
  // Text colors
  textPrimary: '#3a3a3a',      // Charcoal text
  textSecondary: '#5a5a5a',    // Medium gray text
  textMuted: '#8a8a8a',        // Muted gray text
  textLight: '#FFFFFF',        // White text
  
  // Status colors
  success: '#7CB342',          // Calm green
  warning: '#FFB74D',          // Warm orange
  danger: '#E57373',           // Soft red
  
  // Special
  heartSage: '#A8CABA',        // Heart/love sage
  prayerPurple: '#9575CD',     // Prayer/spiritual purple
  calmBlue: '#81D4FA',         // Calm/peace blue
  
  // Shadows
  shadowColor: 'rgba(168, 202, 186, 0.2)',
  
  // Border radius
  borderRadius: {
    small: 8,
    medium: 12,
    large: 16,
    xl: 24,
    round: 9999,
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
};

// Scripture database for Jesus Mode
export const SCRIPTURES = {
  angry: {
    verse: "Be angry and do not sin; do not let the sun go down on your anger.",
    reference: "Ephesians 4:26",
    breath: "Breathe in peace... Breathe out anger...",
    affirmation: "I release my anger to God. I choose peace.",
  },
  anxious: {
    verse: "Do not be anxious about anything, but in every situation, by prayer and petition, with thanksgiving, present your requests to God.",
    reference: "Philippians 4:6",
    breath: "Breathe in trust... Breathe out worry...",
    affirmation: "God is in control. I am held.",
  },
  sad: {
    verse: "The Lord is close to the brokenhearted and saves those who are crushed in spirit.",
    reference: "Psalm 34:18",
    breath: "Breathe in comfort... Breathe out sorrow...",
    affirmation: "God sees my tears. I am not alone.",
  },
  afraid: {
    verse: "For God has not given us a spirit of fear, but of power and of love and of a sound mind.",
    reference: "2 Timothy 1:7",
    breath: "Breathe in courage... Breathe out fear...",
    affirmation: "I am protected. God is my shield.",
  },
  lonely: {
    verse: "Never will I leave you; never will I forsake you.",
    reference: "Hebrews 13:5",
    breath: "Breathe in presence... Breathe out loneliness...",
    affirmation: "I am never alone. God walks with me.",
  },
  stressed: {
    verse: "Come to me, all you who are weary and burdened, and I will give you rest.",
    reference: "Matthew 11:28",
    breath: "Breathe in rest... Breathe out stress...",
    affirmation: "I lay my burdens down. I receive rest.",
  },
  grateful: {
    verse: "Give thanks in all circumstances; for this is God's will for you in Christ Jesus.",
    reference: "1 Thessalonians 5:18",
    breath: "Breathe in gratitude... Breathe out complaints...",
    affirmation: "I am blessed. I choose thankfulness.",
  },
  hopeless: {
    verse: "For I know the plans I have for you, declares the Lord, plans to prosper you and not to harm you, plans to give you hope and a future.",
    reference: "Jeremiah 29:11",
    breath: "Breathe in hope... Breathe out despair...",
    affirmation: "My future is bright. God has a plan.",
  },
  overwhelmed: {
    verse: "Cast all your anxiety on him because he cares for you.",
    reference: "1 Peter 5:7",
    breath: "Breathe in calm... Breathe out chaos...",
    affirmation: "I release control. God handles what I cannot.",
  },
  default: {
    verse: "Be still and know that I am God.",
    reference: "Psalm 46:10",
    breath: "Breathe in stillness... Breathe out noise...",
    affirmation: "In the stillness, I find peace.",
  },
};

// Detect emotion from text
export function detectEmotion(text: string) {
  const lowerText = text.toLowerCase();
  
  if (lowerText.includes('angry') || lowerText.includes('mad') || lowerText.includes('furious') || lowerText.includes('rage')) {
    return 'angry';
  }
  if (lowerText.includes('anxious') || lowerText.includes('worried') || lowerText.includes('nervous') || lowerText.includes('panic')) {
    return 'anxious';
  }
  if (lowerText.includes('sad') || lowerText.includes('depressed') || lowerText.includes('crying') || lowerText.includes('hurt')) {
    return 'sad';
  }
  if (lowerText.includes('afraid') || lowerText.includes('scared') || lowerText.includes('fear') || lowerText.includes('terrified')) {
    return 'afraid';
  }
  if (lowerText.includes('lonely') || lowerText.includes('alone') || lowerText.includes('isolated')) {
    return 'lonely';
  }
  if (lowerText.includes('stressed') || lowerText.includes('pressure') || lowerText.includes('burden')) {
    return 'stressed';
  }
  if (lowerText.includes('grateful') || lowerText.includes('thankful') || lowerText.includes('blessed')) {
    return 'grateful';
  }
  if (lowerText.includes('hopeless') || lowerText.includes('lost') || lowerText.includes('give up')) {
    return 'hopeless';
  }
  if (lowerText.includes('overwhelmed') || lowerText.includes('too much') || lowerText.includes('chaos')) {
    return 'overwhelmed';
  }
  
  return 'default';
}

export default THEME;
