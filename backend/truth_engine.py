"""
ARA'S LAW v3.3 - TRUTH ENGINE
Backend logic only. No UI.
"""

import re
import io
import json
import base64
from datetime import datetime, timedelta
from typing import List, Dict, Optional, Tuple
import hashlib

# MEMORY FEED ENGINE
class MemoryFeedEngine:
    """Parse notes, detect gaps, cross-match evidence"""
    
    SPEAKERS = ["Emily", "KG", "Mona", "Big D", "Reese", "Jimmy"]
    KEYWORDS = ["counseling", "cops", "crying", "money", "lawyer", "court", "threat", "drugs", "alienation"]
    
    def __init__(self, evidence_db):
        self.evidence_db = evidence_db
    
    def parse_dates(self, text: str) -> List[str]:
        """Extract dates from text - Feb 2, 02/02/26, etc."""
        dates = []
        
        # Pattern: Feb 2, February 2, etc.
        month_pattern = r'(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{1,2})'
        for match in re.finditer(month_pattern, text, re.IGNORECASE):
            month_str = match.group(1)[:3]
            day = match.group(2)
            # Assume current year 2026
            date_str = f"2026-{self._month_to_num(month_str)}-{day.zfill(2)}"
            dates.append(date_str)
        
        # Pattern: 02/02/26, 2/2/26
        slash_pattern = r'(\d{1,2})/(\d{1,2})/(\d{2,4})'
        for match in re.finditer(slash_pattern, text):
            month, day, year = match.groups()
            if len(year) == 2:
                year = f"20{year}"
            date_str = f"{year}-{month.zfill(2)}-{day.zfill(2)}"
            dates.append(date_str)
        
        return dates
    
    def _month_to_num(self, month: str) -> str:
        months = {
            "Jan": "01", "Feb": "02", "Mar": "03", "Apr": "04",
            "May": "05", "Jun": "06", "Jul": "07", "Aug": "08",
            "Sep": "09", "Oct": "10", "Nov": "11", "Dec": "12"
        }
        return months.get(month[:3], "01")
    
    def detect_speakers(self, text: str) -> List[str]:
        """Find speaker mentions"""
        found = []
        for speaker in self.SPEAKERS:
            if speaker.lower() in text.lower():
                found.append(speaker)
        return list(set(found))
    
    def detect_keywords(self, text: str) -> List[str]:
        """Find keyword mentions"""
        found = []
        text_lower = text.lower()
        for keyword in self.KEYWORDS:
            if keyword in text_lower:
                found.append(keyword)
        return list(set(found))
    
    def extract_time_references(self, text: str) -> List[str]:
        """Extract time references like '4:02pm', '8:47'"""
        times = []
        # Pattern: 4:02pm, 8:47, 10:30 AM
        time_pattern = r'(\d{1,2}):(\d{2})\s*(am|pm|AM|PM)?'
        for match in re.finditer(time_pattern, text):
            hour, minute, meridiem = match.groups()
            time_str = f"{hour.zfill(2)}:{minute}"
            if meridiem:
                time_str += meridiem.upper()
            times.append(time_str)
        return times
    
    async def parse_notes(self, notes_text: str) -> Dict:
        """Parse notes and extract structured data"""
        parsed = {
            "dates": self.parse_dates(notes_text),
            "speakers": self.detect_speakers(notes_text),
            "keywords": self.detect_keywords(notes_text),
            "times": self.extract_time_references(notes_text),
            "raw_text": notes_text,
            "parsed_at": datetime.utcnow().isoformat()
        }
        return parsed
    
    async def detect_gaps(self, parsed_notes: Dict, existing_evidence: List[Dict]) -> List[Dict]:
        """Find missing evidence references"""
        gaps = []
        
        # Check for recording references
        recording_pattern = r'(recording|audio|call|voice)\s+(?:at\s+)?(\d{1,2}:\d{2})'
        for match in re.finditer(recording_pattern, parsed_notes["raw_text"], re.IGNORECASE):
            time_ref = match.group(2)
            # Check if we have audio evidence at that time
            found = False
            for evidence in existing_evidence:
                if evidence.get("type") == "audio" and time_ref in evidence.get("description", ""):
                    found = True
                    break
            
            if not found:
                gaps.append({
                    "type": "audio",
                    "reference": match.group(0),
                    "time": time_ref,
                    "message": f"Missing: Audio recording at {time_ref} - Upload?"
                })
        
        # Check for mentioned speakers without evidence
        for speaker in parsed_notes["speakers"]:
            found = False
            for evidence in existing_evidence:
                if speaker.lower() in evidence.get("description", "").lower():
                    found = True
                    break
            
            if not found:
                gaps.append({
                    "type": "speaker_mention",
                    "speaker": speaker,
                    "message": f"Missing: Evidence involving {speaker} - Upload?"
                })
        
        return gaps
    
    async def cross_match_evidence(self, parsed_notes: Dict, existing_evidence: List[Dict]) -> List[Dict]:
        """Match notes with existing evidence"""
        matches = []
        
        for evidence in existing_evidence:
            score = 0
            matched_fields = []
            
            # Date matching
            evidence_date = evidence.get("timestamp", "")[:10]
            if evidence_date in parsed_notes["dates"]:
                score += 3
                matched_fields.append("date")
            
            # Keyword matching
            evidence_desc = evidence.get("description", "").lower()
            for keyword in parsed_notes["keywords"]:
                if keyword in evidence_desc:
                    score += 1
                    matched_fields.append(keyword)
            
            # Speaker matching
            for speaker in parsed_notes["speakers"]:
                if speaker.lower() in evidence_desc:
                    score += 2
                    matched_fields.append(speaker)
            
            if score > 0:
                matches.append({
                    "bates_number": evidence.get("bates_number"),
                    "evidence_id": str(evidence.get("_id")),
                    "score": score,
                    "matched_fields": matched_fields,
                    "description": evidence.get("description", "")[:100]
                })
        
        # Sort by score
        matches.sort(key=lambda x: x["score"], reverse=True)
        return matches


# LIVE TRUTH ENGINE
class LiveTruthEngine:
    """Real-time audio monitoring with trigger detection"""
    
    TRIGGERS = [
        "money", "crying", "cops", "counseling", "alienation",
        "lawyer", "court", "threat", "drugs"
    ]
    
    def __init__(self):
        self.active_recording = None
        self.triggers_detected = []
    
    def detect_triggers(self, transcript_text: str, timestamp: float) -> List[Dict]:
        """Detect trigger keywords in transcript"""
        triggers_found = []
        text_lower = transcript_text.lower()
        
        for trigger in self.TRIGGERS:
            if trigger in text_lower:
                # Find position in text
                pos = text_lower.find(trigger)
                context_start = max(0, pos - 50)
                context_end = min(len(transcript_text), pos + 50)
                context = transcript_text[context_start:context_end]
                
                triggers_found.append({
                    "trigger": trigger,
                    "timestamp": timestamp,
                    "context": context,
                    "detected_at": datetime.utcnow().isoformat()
                })
        
        return triggers_found
    
    def get_context_window(self, full_transcript: str, trigger_time: float, window_seconds: int = 300) -> Dict:
        """Get 5 minutes (300s) before/after trigger"""
        # This would work with actual audio timestamps
        # For now, return structure
        return {
            "trigger_time": trigger_time,
            "window_start": max(0, trigger_time - window_seconds),
            "window_end": trigger_time + window_seconds,
            "context_transcript": full_transcript,
            "waveform_data": []  # Would contain audio analysis
        }
    
    def generate_truth_sheet(self, trigger_event: Dict, linked_evidence: List[str]) -> Dict:
        """Auto-generate Truth Sheet PDF data"""
        return {
            "title": "TRUTH SHEET - LIVE HEARING",
            "trigger": trigger_event["trigger"].upper(),
            "timestamp": trigger_event["timestamp"],
            "context": trigger_event["context"],
            "linked_evidence": linked_evidence,
            "generated_at": datetime.utcnow().isoformat(),
            "format": "pdf_ready"
        }


# TRANSCRIPT KILLER ENGINE
class TranscriptKillerEngine:
    """OCR court docs, find contradictions, generate rebuttals"""
    
    def __init__(self, evidence_db):
        self.evidence_db = evidence_db
    
    def extract_claims(self, transcript_text: str) -> List[Dict]:
        """Parse transcript and extract key claims"""
        claims = []
        lines = transcript_text.split('\n')
        
        # Look for common claim patterns
        claim_patterns = [
            r"never (\w+)",
            r"didn't (\w+)",
            r"no (\w+)",
            r"always (\w+)",
            r"every time (\w+)"
        ]
        
        for line_num, line in enumerate(lines, 1):
            for pattern in claim_patterns:
                matches = re.finditer(pattern, line, re.IGNORECASE)
                for match in matches:
                    claims.append({
                        "page": line_num // 40 + 1,  # Approximate page
                        "line": line_num,
                        "claim": line.strip(),
                        "extracted_action": match.group(1),
                        "type": "negative" if "never" in pattern or "didn't" in pattern or "no" in pattern else "positive"
                    })
        
        return claims
    
    async def find_rebuttals(self, claim: Dict, evidence_vault: List[Dict]) -> List[Dict]:
        """Search vault for contradicting evidence"""
        rebuttals = []
        action = claim["extracted_action"].lower()
        
        for evidence in evidence_vault:
            description = evidence.get("description", "").lower()
            
            # Check if evidence contradicts claim
            if claim["type"] == "negative":
                # Claim: "never offered counseling"
                # Look for evidence of offering counseling
                if action in description:
                    rebuttals.append({
                        "bates_number": evidence.get("bates_number"),
                        "evidence_type": evidence.get("type"),
                        "description": evidence.get("description", "")[:150],
                        "timestamp": evidence.get("timestamp"),
                        "contradiction": f"FALSE - Evidence shows {action}"
                    })
        
        return rebuttals
    
    def generate_rebuttal_pdf_data(self, claims_with_rebuttals: List[Dict]) -> Dict:
        """Format for side-by-side PDF"""
        return {
            "title": "REBUTTAL ANALYSIS",
            "generated_at": datetime.utcnow().isoformat(),
            "claims": claims_with_rebuttals,
            "format": "side_by_side",
            "total_contradictions": sum(1 for c in claims_with_rebuttals if c.get("rebuttals"))
        }


# UNIVERSAL TAGS ENGINE
class UniversalTagsEngine:
    """AI tag learning and auto-suggestions"""
    
    TAG_PATTERNS = {
        "SB_recon": ["let's talk", "counseling", "work it out", "mediation", "co-parent"],
        "EB_alienation": ["doesn't want to see", "afraid of you", "says you're bad", "crying because"],
        "EB_cops": ["police", "cops", "restraining order", "threat", "dangerous"],
        "EB_jimmy": ["money", "account", "can't afford", "financial", "cut off"]
    }
    
    def __init__(self, existing_evidence: List[Dict]):
        self.evidence = existing_evidence
        self.learned_patterns = {}
    
    def learn_from_vault(self) -> Dict:
        """Analyze existing tags and descriptions"""
        tag_frequencies = {}
        tag_contexts = {}
        
        for evidence in self.evidence:
            tags = evidence.get("tags", [])
            description = evidence.get("description", "").lower()
            
            for tag in tags:
                tag_frequencies[tag] = tag_frequencies.get(tag, 0) + 1
                if tag not in tag_contexts:
                    tag_contexts[tag] = []
                tag_contexts[tag].append(description)
        
        return {
            "frequencies": tag_frequencies,
            "contexts": tag_contexts,
            "learned_at": datetime.utcnow().isoformat()
        }
    
    def suggest_tags(self, new_description: str) -> List[Dict]:
        """Auto-suggest tags for new evidence"""
        suggestions = []
        desc_lower = new_description.lower()
        
        # Check pattern-based tags
        for tag_name, keywords in self.TAG_PATTERNS.items():
            score = sum(1 for kw in keywords if kw in desc_lower)
            if score > 0:
                suggestions.append({
                    "tag": tag_name,
                    "confidence": min(score * 0.3, 1.0),
                    "reason": f"Matched {score} pattern keywords"
                })
        
        return sorted(suggestions, key=lambda x: x["confidence"], reverse=True)


# CHRIST LAYER ENGINE
class ChristLayerEngine:
    """Quiet armor. Not a sermon. A lifeline."""
    
    VERSES = {
        "refuge": {
            "reference": "Psalm 46:1",
            "text": "God is our refuge and strength, an ever-present help in trouble."
        },
        "overcome": {
            "reference": "John 16:33",
            "text": "In this world you will have trouble. But take heart! I have overcome the world."
        },
        "strength": {
            "reference": "Isaiah 40:31",
            "text": "Those who hope in the Lord will renew their strength."
        },
        "peace": {
            "reference": "Matthew 5:9",
            "text": "Blessed are the peacemakers, for they will be called children of God."
        },
        "broken": {
            "reference": "Psalm 34:18",
            "text": "The Lord is close to the brokenhearted and saves those who are crushed in spirit."
        },
        "weary": {
            "reference": "Matthew 11:28",
            "text": "Come to me, all who are weary and burdened, and I will give you rest."
        },
        "fight": {
            "reference": "Ephesians 6:12",
            "text": "We do not wrestle against flesh and blood, but against principalities."
        },
        "justice": {
            "reference": "Micah 6:8",
            "text": "Act justly, love mercy, and walk humbly with your God."
        }
    }
    
    def __init__(self, enabled: bool = False):
        self.enabled = enabled
    
    def get_verse_for_context(self, context: str) -> Dict:
        """Return contextual verse"""
        context_lower = context.lower()
        
        if "broken" in context_lower or "give up" in context_lower:
            return self.VERSES["broken"]
        elif "crying" in context_lower or "cops" in context_lower or "threat" in context_lower:
            return self.VERSES["fight"]
        elif "money" in context_lower or "afford" in context_lower:
            return self.VERSES["refuge"]
        elif "tired" in context_lower or "can't" in context_lower:
            return self.VERSES["weary"]
        else:
            return self.VERSES["peace"]
    
    def should_trigger_1111(self, current_time: datetime) -> bool:
        """Check if it's 11:11 AM or PM"""
        return (current_time.hour == 11 and current_time.minute == 11) or \
               (current_time.hour == 23 and current_time.minute == 11)
    
    def get_daily_verse(self) -> Dict:
        """Return daily verse for 11:11"""
        return self.VERSES["refuge"]


# YANASPEAK COMMUNITY ENGINE (SEED)
class YanaSpeakEngine:
    """Anonymous matching. Lifeline network."""
    
    def __init__(self):
        self.users = {}
        self.matches = {}
    
    def generate_anonymous_id(self, user_data: Dict) -> str:
        """Generate anonymous ID"""
        # Hash of user location + role
        role = user_data.get("role", "Dad")
        location = user_data.get("location", "Unknown")
        hash_input = f"{role}_{location}_{datetime.utcnow().timestamp()}"
        hash_val = hashlib.md5(hash_input.encode()).hexdigest()[:6]
        return f"{role}_{hash_val}"
    
    def calculate_similarity(self, user1_tags: List[str], user2_tags: List[str]) -> float:
        """Calculate tag similarity"""
        if not user1_tags or not user2_tags:
            return 0.0
        
        common = set(user1_tags) & set(user2_tags)
        total = set(user1_tags) | set(user2_tags)
        
        return len(common) / len(total) if total else 0.0
    
    def find_matches(self, user_id: str, user_tags: List[str], all_users: Dict) -> List[Dict]:
        """Find similar users"""
        matches = []
        
        for other_id, other_data in all_users.items():
            if other_id == user_id:
                continue
            
            similarity = self.calculate_similarity(user_tags, other_data.get("tags", []))
            
            if similarity >= 0.7:
                matches.append({
                    "user_id": other_id,
                    "similarity": similarity,
                    "shared_tags": list(set(user_tags) & set(other_data.get("tags", []))),
                    "first_message": "Hey. I see the fight. You're not the only one."
                })
        
        return sorted(matches, key=lambda x: x["similarity"], reverse=True)[:5]
    
    def prayer_request(self, user_id: str) -> List[Dict]:
        """Send verse to 5 random users"""
        verses = [
            "Psalm 23:4 - Even though I walk through the valley, I will fear no evil.",
            "Romans 8:28 - All things work together for good.",
            "Philippians 4:13 - I can do all things through Christ.",
            "Joshua 1:9 - Be strong and courageous. Do not be afraid.",
            "Proverbs 3:5 - Trust in the Lord with all your heart."
        ]
        
        return [{"verse": v, "from": "anonymous"} for v in verses[:5]]
