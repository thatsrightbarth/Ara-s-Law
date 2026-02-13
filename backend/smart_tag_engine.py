"""
Smart Tag Engine - Extract tags from filenames and text
Parses filename patterns, ignores junk prefixes, extracts meaningful tags
"""

import re
from typing import List, Set

# Junk prefixes to ignore
JUNK_PREFIXES = [
    r'^try\d+[-_]?',
    r'^test\d*[-_]?',
    r'^img[-_]?\d*[-_]?',
    r'^screenshot[-_]?\d*[-_]?',
    r'^photo[-_]?\d*[-_]?',
    r'^file[-_]?\d*[-_]?',
    r'^doc[-_]?\d*[-_]?',
    r'^\d{4}[-_]?\d{2}[-_]?\d{2}[-_]?',  # Date prefixes
    r'^[A-Z]{2,3}[-_]?\d+[-_]?',  # State codes
]

# Keyword to tag mapping
KEYWORD_TAGS = {
    # Custody related
    'late': ['custody', 'late'],
    'pickup': ['custody', 'pickup'],
    'dropoff': ['custody', 'dropoff'],
    'visitation': ['custody', 'visitation'],
    'custody': ['custody'],
    'parenting': ['custody', 'parenting'],
    'schedule': ['custody', 'schedule'],
    
    # Financial
    'money': ['financial'],
    'venmo': ['financial', 'payment'],
    'zelle': ['financial', 'payment'],
    'cashapp': ['financial', 'payment'],
    'payment': ['financial', 'payment'],
    'pay': ['financial'],
    'child-support': ['financial', 'child_support'],
    'support': ['financial'],
    'bank': ['financial'],
    'receipt': ['financial', 'receipt'],
    
    # Communication
    'text': ['communication', 'text_message'],
    'message': ['communication'],
    'email': ['communication', 'email'],
    'call': ['communication', 'call_log'],
    'voicemail': ['communication', 'voicemail'],
    
    # Location
    'life360': ['location', 'life360'],
    'location': ['location'],
    'gps': ['location'],
    'tracking': ['location'],
    
    # Legal/Compliance
    'therapy': ['compliance', 'therapy'],
    'counseling': ['compliance', 'therapy'],
    'court': ['legal', 'court'],
    'order': ['legal', 'court_order'],
    'hearing': ['legal', 'hearing'],
    'transcript': ['legal', 'transcript'],
    
    # Denial/Claims
    'no': ['denial'],
    'never': ['denial'],
    'denied': ['denial'],
    'lie': ['lie', 'claim'],
    'false': ['lie'],
    'claim': ['claim'],
    
    # Evidence types
    'screenshot': ['screenshot'],
    'photo': ['photo'],
    'video': ['video'],
    'audio': ['audio'],
    'document': ['document'],
    'pdf': ['document'],
}

# Common names to detect (will be expanded based on user profile)
COMMON_NAMES = ['emily', 'scott', 'katie', 'grace', 'william', 'kg', 'burton']


class SmartTagEngine:
    """Smart tag extraction from filenames and text content"""
    
    @staticmethod
    def clean_filename(filename: str) -> str:
        """Remove extension and clean filename for parsing"""
        # Remove extension
        name = filename.rsplit('.', 1)[0] if '.' in filename else filename
        
        # Remove junk prefixes
        for pattern in JUNK_PREFIXES:
            name = re.sub(pattern, '', name, flags=re.IGNORECASE)
        
        return name.lower().strip()
    
    @staticmethod
    def extract_tags_from_filename(filename: str, user_names: List[str] = None) -> List[str]:
        """Extract tags from filename"""
        tags: Set[str] = set()
        
        # Clean the filename
        clean_name = SmartTagEngine.clean_filename(filename)
        
        # Split by common separators
        words = re.split(r'[-_\s]+', clean_name)
        
        # Check each word against keyword mappings
        for word in words:
            word = word.lower().strip()
            if not word or len(word) < 2:
                continue
                
            # Check keyword mappings
            if word in KEYWORD_TAGS:
                tags.update(KEYWORD_TAGS[word])
            
            # Check for partial matches
            for keyword, tag_list in KEYWORD_TAGS.items():
                if keyword in word or word in keyword:
                    tags.update(tag_list)
            
            # Check for names (common + user-provided)
            all_names = COMMON_NAMES + (user_names or [])
            for name in all_names:
                if name.lower() in word or word in name.lower():
                    # Capitalize name for tag
                    tags.add(name.capitalize())
        
        return list(tags)
    
    @staticmethod
    def extract_tags_from_text(text: str, user_names: List[str] = None) -> List[str]:
        """Extract tags from OCR text content"""
        tags: Set[str] = set()
        
        if not text:
            return []
        
        text_lower = text.lower()
        
        # Check keyword mappings
        for keyword, tag_list in KEYWORD_TAGS.items():
            if keyword in text_lower:
                tags.update(tag_list)
        
        # Check for names
        all_names = COMMON_NAMES + (user_names or [])
        for name in all_names:
            if name.lower() in text_lower:
                tags.add(name.capitalize())
        
        # Check for amounts (financial)
        if re.search(r'\$\d+', text):
            tags.add('financial')
            tags.add('amount')
        
        # Check for dates
        if re.search(r'\d{1,2}/\d{1,2}/\d{2,4}', text):
            tags.add('dated')
        
        # Check for times
        if re.search(r'\d{1,2}:\d{2}\s*(am|pm)?', text, re.IGNORECASE):
            tags.add('timed')
        
        return list(tags)
    
    @staticmethod
    def merge_tags(filename_tags: List[str], text_tags: List[str], existing_tags: List[str] = None) -> List[str]:
        """Merge tags from filename, text, and existing tags - deduplicated"""
        all_tags: Set[str] = set()
        
        all_tags.update(filename_tags or [])
        all_tags.update(text_tags or [])
        all_tags.update(existing_tags or [])
        
        # Remove empty strings and None
        all_tags.discard('')
        all_tags.discard(None)
        
        return sorted(list(all_tags))
    
    @staticmethod
    def smart_tag(filename: str, ocr_text: str = None, user_names: List[str] = None, existing_tags: List[str] = None) -> List[str]:
        """
        Main entry point - extract all tags from filename and OCR text
        
        Example:
        filename: "try1-late-pickup-emily.jpg"
        Returns: ["custody", "late", "pickup", "Emily"]
        
        filename: "try2-money-venmo.pdf"
        Returns: ["financial", "payment"]
        """
        filename_tags = SmartTagEngine.extract_tags_from_filename(filename, user_names)
        text_tags = SmartTagEngine.extract_tags_from_text(ocr_text, user_names) if ocr_text else []
        
        return SmartTagEngine.merge_tags(filename_tags, text_tags, existing_tags)


# Test the engine
if __name__ == "__main__":
    # Test filename parsing
    test_files = [
        "try1-late-pickup-emily.jpg",
        "try2-money-venmo.pdf",
        "Screenshot_2026-01-15_therapy_session.png",
        "IMG_emily_text_no_money.jpg",
        "life360-location-proof.png",
    ]
    
    for f in test_files:
        tags = SmartTagEngine.smart_tag(f)
        print(f"{f} -> {tags}")
