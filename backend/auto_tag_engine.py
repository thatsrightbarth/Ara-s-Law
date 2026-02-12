"""
Auto-Tagging Engine for Evidence
Extracts FACTUAL tags only - no emotions, no judgments
Examples: "Katie Grace late", "Emily denied", "SB-0007 clean"
"""

import re
from typing import List, Set

class AutoTagEngine:
    """Extract factual tags from evidence descriptions - neutral tone only"""
    
    # FACTUAL keywords only - no emotional words
    FACTUAL_KEYWORDS = [
        # Communication types
        "text", "call", "email", "voicemail", "video", "photo", "screenshot",
        # Events
        "pickup", "dropoff", "visit", "exchange", "transfer",
        # Status
        "denied", "late", "early", "cancelled", "missed", "clean", "dirty",
        "on-time", "no-show",
        # Locations
        "school", "doctor", "hospital", "therapy", "daycare", "church", "home",
        # Legal
        "police", "cops", "cps", "gal", "lawyer", "court", "judge", "order",
        # Financial
        "money", "support", "payment", "venmo", "cash", "receipt", "paid",
        # Documentation
        "document", "agreement", "mediation", "hearing", "deposition"
    ]
    
    # Time patterns
    TIME_PATTERNS = [
        r'\b(\d{1,2})\s*(am|pm)\b',
        r'\b(\d{1,2}):(\d{2})\s*(am|pm)?\b'
    ]
    
    # Date patterns (month/day format)
    DATE_PATTERNS = [
        r'\b(\d{1,2})[/\-](\d{1,2})\b',
        r'\b(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)\w*\s+(\d{1,2})\b'
    ]
    
    @classmethod
    def extract_tags(cls, description: str, existing_tags: List[str] = None, user_profile: dict = None) -> List[str]:
        """Extract FACTUAL tags from description - no emotions"""
        if not description:
            return existing_tags or []
        
        tags = set(existing_tags or [])
        desc_lower = description.lower()
        
        # 1. Extract factual keyword tags
        for keyword in cls.FACTUAL_KEYWORDS:
            if keyword in desc_lower:
                tags.add(keyword)
        
        # 2. Extract time tags (e.g., "9pm", "10:30am")
        for pattern in cls.TIME_PATTERNS:
            matches = re.finditer(pattern, desc_lower)
            for match in matches:
                groups = match.groups()
                if len(groups) >= 2:
                    hour = groups[0]
                    am_pm = groups[-1] if groups[-1] else ""
                    if len(groups) == 3 and groups[1]:
                        # Format: "9:30pm"
                        tags.add(f"{hour}:{groups[1]}{am_pm}")
                    else:
                        # Format: "9pm"
                        tags.add(f"{hour}{am_pm}")
        
        # 3. Extract NAMES from user profile if provided
        if user_profile:
            # Kid names
            protecting_names = user_profile.get('protectingNames', [])
            if isinstance(protecting_names, str):
                protecting_names = [n.strip() for n in protecting_names.split(',')]
            
            for name in protecting_names:
                if name and name.lower() in desc_lower:
                    tags.add(name.lower())
            
            # Ex/other parent name
            ex_name = user_profile.get('exName', '')
            if ex_name and ex_name.lower() in desc_lower:
                tags.add(ex_name.lower())
            
            # User's own name
            user_name = user_profile.get('userName', '')
            if user_name and user_name.lower() in desc_lower:
                tags.add(user_name.lower())
        
        # 4. Extract capitalized proper nouns (potential names)
        words = description.split()
        skip_words = {'Text', 'Call', 'Voice', 'Photo', 'Video', 'Email', 
                      'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 
                      'Saturday', 'Sunday', 'January', 'February', 'March',
                      'April', 'May', 'June', 'July', 'August', 'September',
                      'October', 'November', 'December', 'The', 'This', 'That'}
        
        for word in words:
            if word and word[0].isupper() and len(word) > 2:
                clean_word = re.sub(r'[^a-zA-Z]', '', word)
                if clean_word and clean_word not in skip_words:
                    tags.add(clean_word.lower())
        
        # 5. Extract initials (e.g., "KG", "EB")
        initials = re.findall(r'\b([A-Z]{2})\b', description)
        for initial in initials:
            tags.add(initial.lower())
        
        return sorted(list(tags))
    
    @classmethod
    def get_ai_suggested_tags(cls, description: str, existing_tags: List[str]) -> List[str]:
        """Return AI-suggested tags that aren't in existing tags"""
        all_tags = cls.extract_tags(description, [])
        return [tag for tag in all_tags if tag not in existing_tags]
    
    @classmethod
    def tag_from_ocr(cls, ocr_text: str, user_profile: dict = None) -> List[str]:
        """Extract tags from OCR'd text (screenshots, documents)"""
        return cls.extract_tags(ocr_text, [], user_profile)
