"""
Auto-Tagging Engine for Evidence
Extracts smart tags from descriptions automatically
"""

import re
from typing import List, Set

class AutoTagEngine:
    """Extract intelligent tags from evidence descriptions"""
    
    # Common family law keywords to auto-tag
    KEYWORDS = [
        "text", "call", "email", "voice", "video", "photo",
        "pickup", "dropoff", "visit", "denied", "late", "cancel",
        "school", "doctor", "therapy", "medication", "inhaler",
        "police", "cops", "cps", "gal", "lawyer", "court", "judge",
        "money", "support", "alimony", "venmo", "cash", "receipt",
        "crying", "upset", "angry", "happy", "smile", "hug",
        "alienation", "threat", "abuse", "conflict", "fight",
        "counseling", "mediation", "agreement", "order"
    ]
    
    # Time patterns
    TIME_PATTERNS = [
        r'\b(\d{1,2})\s*(?:am|pm)\b',
        r'\b(\d{1,2}):(\d{2})\s*(?:am|pm)?\b'
    ]
    
    # Name patterns (will be enhanced with user's profile)
    NAME_PATTERNS = []
    
    @classmethod
    def extract_tags(cls, description: str, existing_tags: List[str] = None) -> List[str]:
        """Extract tags from description text"""
        if not description:
            return existing_tags or []
        
        tags = set(existing_tags or [])
        desc_lower = description.lower()
        
        # Extract keyword tags
        for keyword in cls.KEYWORDS:
            if keyword in desc_lower:
                tags.add(keyword)
        
        # Extract time tags
        for pattern in cls.TIME_PATTERNS:
            matches = re.finditer(pattern, desc_lower)
            for match in matches:
                if len(match.groups()) == 1:
                    # Simple format like "9pm"
                    tags.add(f"{match.group(1)}pm" if 'pm' in match.group(0) else f"{match.group(1)}am")
                else:
                    # Format like "9:30pm"
                    hour, minute = match.groups()
                    time_tag = f"{hour}:{minute}"
                    tags.add(time_tag)
        
        # Extract quoted text as tags
        quoted = re.findall(r"['\"]([^'\"]+)['\"]", description)
        for quote in quoted:
            # Only short quotes as tags
            if len(quote) < 30:
                tag = quote.lower().replace(' ', '-')
                tags.add(tag)
        
        # Extract names (generic pattern - will be enhanced with user profile)
        # Capitalized words that might be names
        words = description.split()
        for word in words:
            if word and word[0].isupper() and len(word) > 2:
                # Check if it's a common name pattern
                clean_word = re.sub(r'[^a-zA-Z]', '', word)
                if clean_word and clean_word not in ['Text', 'Call', 'Voice', 'Photo', 'Video']:
                    tags.add(clean_word.lower())
        
        return sorted(list(tags))
    
    @classmethod
    def enhance_with_profile(cls, tags: List[str], user_profile: dict) -> List[str]:
        """Enhance tags with user profile context"""
        enhanced = set(tags)
        
        # Add kid names if mentioned
        if user_profile.get('protectingNames'):
            for kid_name in user_profile['protectingNames']:
                if kid_name.lower() in ' '.join(tags):
                    enhanced.add(kid_name.lower())
        
        # Add ex name if mentioned
        if user_profile.get('exName'):
            ex_name = user_profile['exName'].lower()
            if ex_name in ' '.join(tags):
                enhanced.add(ex_name)
        
        return sorted(list(enhanced))
    
    @classmethod
    def suggest_additional_tags(cls, description: str, existing_tags: List[str]) -> List[str]:
        """Suggest additional tags user might want to add"""
        suggestions = []
        desc_lower = description.lower()
        
        # Context-based suggestions
        if 'denied' in desc_lower or "can't" in desc_lower or "won't" in desc_lower:
            if 'denied' not in existing_tags:
                suggestions.append('denied')
        
        if 'late' in desc_lower or 'delayed' in desc_lower:
            if 'late' not in existing_tags:
                suggestions.append('late')
        
        if 'crying' in desc_lower or 'upset' in desc_lower or 'sad' in desc_lower:
            if 'emotional-distress' not in existing_tags:
                suggestions.append('emotional-distress')
        
        if 'threat' in desc_lower or 'cops' in desc_lower or 'police' in desc_lower:
            if 'threat' not in existing_tags:
                suggestions.append('threat')
        
        return suggestions
