"""
Jesus Mode Engine - Context-Aware Faith & Calm Support
Personality detection, scripture matching, and nudge system
"""

import re
from datetime import datetime, timezone
from typing import List, Dict, Optional
import random

# Scripture database - keyed by mood/need
SCRIPTURES = {
    "angry": [
        {"verse": "Ephesians 4:26", "text": "Be angry and do not sin; do not let the sun go down on your anger.", "prayer": "Lord, calm my heart. Help me respond with grace."},
        {"verse": "Proverbs 15:1", "text": "A soft answer turns away wrath, but a harsh word stirs up anger.", "prayer": "Give me gentle words, Father."},
        {"verse": "James 1:19-20", "text": "Be quick to hear, slow to speak, slow to anger; for the anger of man does not produce the righteousness of God.", "prayer": "Help me listen before I react."},
        {"verse": "Proverbs 29:11", "text": "A fool gives full vent to his spirit, but a wise man quietly holds it back.", "prayer": "Grant me wisdom to pause."},
    ],
    "anxious": [
        {"verse": "Philippians 4:6-7", "text": "Do not be anxious about anything, but in everything by prayer and supplication with thanksgiving let your requests be made known to God.", "prayer": "I release this worry to You, Lord."},
        {"verse": "John 14:27", "text": "Peace I leave with you; my peace I give to you. Not as the world gives do I give to you. Let not your hearts be troubled.", "prayer": "Your peace fills me now."},
        {"verse": "Matthew 6:34", "text": "Do not be anxious about tomorrow, for tomorrow will be anxious for itself.", "prayer": "Today is enough. I trust You."},
        {"verse": "Isaiah 41:10", "text": "Fear not, for I am with you; be not dismayed, for I am your God.", "prayer": "You are with me. I am not alone."},
    ],
    "low_mood": [
        {"verse": "Psalm 23:3", "text": "He restores my soul. He leads me in paths of righteousness for his name's sake.", "prayer": "Restore my soul today, Lord."},
        {"verse": "Psalm 34:18", "text": "The Lord is near to the brokenhearted and saves the crushed in spirit.", "prayer": "You are near. I feel You."},
        {"verse": "Romans 8:28", "text": "And we know that for those who love God all things work together for good.", "prayer": "Even this serves Your purpose."},
        {"verse": "Psalm 42:11", "text": "Why are you cast down, O my soul? Hope in God; for I shall again praise him.", "prayer": "My hope is in You alone."},
    ],
    "strength": [
        {"verse": "Philippians 4:13", "text": "I can do all things through him who strengthens me.", "prayer": "Your strength flows through me."},
        {"verse": "Isaiah 40:31", "text": "But they who wait for the Lord shall renew their strength; they shall mount up with wings like eagles.", "prayer": "I wait on You. Renew me."},
        {"verse": "2 Timothy 1:7", "text": "For God gave us a spirit not of fear but of power and love and self-control.", "prayer": "I walk in power and love."},
        {"verse": "Joshua 1:9", "text": "Be strong and courageous. Do not be frightened, for the Lord your God is with you.", "prayer": "I am strong because You are with me."},
    ],
    "forgiveness": [
        {"verse": "Colossians 3:13", "text": "Bearing with one another and, if one has a complaint against another, forgiving each other; as the Lord has forgiven you.", "prayer": "Help me forgive as You forgive me."},
        {"verse": "Matthew 6:14", "text": "For if you forgive others their trespasses, your heavenly Father will also forgive you.", "prayer": "I choose to release this hurt."},
        {"verse": "Ephesians 4:32", "text": "Be kind to one another, tenderhearted, forgiving one another, as God in Christ forgave you.", "prayer": "Make my heart tender, Lord."},
    ],
    "parenting": [
        {"verse": "Proverbs 22:6", "text": "Train up a child in the way he should go; even when he is old he will not depart from it.", "prayer": "Guide me to guide them well."},
        {"verse": "Ephesians 6:4", "text": "Fathers, do not provoke your children to anger, but bring them up in the discipline and instruction of the Lord.", "prayer": "Let me lead with patience."},
        {"verse": "Psalm 127:3", "text": "Behold, children are a heritage from the Lord, the fruit of the womb a reward.", "prayer": "Thank you for this gift."},
    ],
    "witty": [
        {"verse": "Proverbs 17:22", "text": "A cheerful heart is good medicine, but a crushed spirit dries up the bones.", "prayer": "Keep my heart light, Lord."},
        {"verse": "Ecclesiastes 3:4", "text": "A time to weep, and a time to laugh; a time to mourn, and a time to dance.", "prayer": "This is a time for lightness."},
        {"verse": "Nehemiah 8:10", "text": "The joy of the Lord is your strength.", "prayer": "Your joy fills me."},
    ],
}

# Breathing exercises
BREATHING_EXERCISES = {
    "quick": {
        "name": "Box Breath",
        "duration": 30,
        "instructions": "Breathe in 4 seconds, hold 4, out 4, hold 4. Repeat.",
    },
    "calm": {
        "name": "4-7-8 Breath",
        "duration": 60,
        "instructions": "Breathe in 4 seconds, hold 7, out slowly for 8. Repeat 3 times.",
    },
    "grounding": {
        "name": "5-4-3-2-1",
        "duration": 45,
        "instructions": "Name 5 things you see, 4 you hear, 3 you feel, 2 you smell, 1 you taste.",
    },
}

# Affirmations (for non-faith users)
AFFIRMATIONS = {
    "angry": [
        "I choose peace over reaction.",
        "My calm is my power.",
        "I respond, I don't react.",
    ],
    "anxious": [
        "This moment will pass. I am safe.",
        "I release what I cannot control.",
        "I trust the process.",
    ],
    "low_mood": [
        "I am enough, exactly as I am.",
        "Tomorrow is a new beginning.",
        "My feelings are valid, but they don't define me.",
    ],
    "strength": [
        "I am capable of handling this.",
        "I've overcome before. I'll overcome again.",
        "My strength is greater than my struggle.",
    ],
}


class PersonalityDetector:
    """Detects user personality from text patterns and behavior"""
    
    PERSONALITY_PATTERNS = {
        "witty": {
            "patterns": [r'\b(haha|lol|😂|😏|kidding|joking|jk)\b', r'!$', r'\?\!'],
            "weight": 1,
        },
        "anxious": {
            "patterns": [r'\b(worried|scared|anxious|nervous|what if)\b', r'\.\.\.$', r'\?{2,}'],
            "weight": 1,
        },
        "faith_driven": {
            "patterns": [r'\b(god|lord|pray|bible|church|blessed|jesus)\b', r'\b(faith|grace|forgive)\b'],
            "weight": 2,
        },
        "serious": {
            "patterns": [r'\b(honestly|frankly|seriously|important|need to)\b'],
            "weight": 1,
        },
        "calm": {
            "patterns": [r'\b(understand|appreciate|grateful|peaceful|okay)\b'],
            "weight": 1,
        },
    }
    
    @staticmethod
    def detect_from_text(text: str, existing_profile: Dict = None) -> Dict:
        """Analyze text to detect personality traits"""
        text_lower = text.lower()
        
        scores = {p: 0 for p in PersonalityDetector.PERSONALITY_PATTERNS}
        
        for personality, config in PersonalityDetector.PERSONALITY_PATTERNS.items():
            for pattern in config["patterns"]:
                if re.search(pattern, text_lower):
                    scores[personality] += config["weight"]
        
        # Find dominant trait
        max_score = max(scores.values())
        dominant = "neutral"
        if max_score > 0:
            dominant = max(scores, key=scores.get)
        
        return {
            "dominant_trait": dominant,
            "scores": scores,
            "confidence": min(1.0, max_score / 3),  # 0-1 scale
        }
    
    @staticmethod
    def detect_mood_from_text(text: str) -> str:
        """Detect current emotional state from text"""
        text_lower = text.lower()
        
        # Angry patterns
        if re.search(r'\b(hate|stupid|liar|crazy|full of shit|shut up)\b', text_lower) or re.search(r'[A-Z]{4,}|!{2,}', text):
            return "angry"
        
        # Anxious patterns
        if re.search(r'\b(worried|scared|anxious|what if|nervous)\b', text_lower) or re.search(r'\?{2,}|\.{3,}', text):
            return "anxious"
        
        # Low mood patterns
        if re.search(r'\b(sad|tired|exhausted|hopeless|give up|can\'t)\b', text_lower):
            return "low_mood"
        
        # Parenting context
        if re.search(r'\b(kid|child|KG|WS|son|daughter|parent)\b', text_lower):
            return "parenting"
        
        # Strength needed
        if re.search(r'\b(can\'t do|hard|struggling|help me|need)\b', text_lower):
            return "strength"
        
        # Witty/light
        if re.search(r'\b(haha|lol|😂|kidding)\b', text_lower):
            return "witty"
        
        return "neutral"


class JesusModeEngine:
    """Context-aware support with faith and calm tools"""
    
    @staticmethod
    def get_support(
        context: str,
        mood: str = None,
        personality: str = "neutral",
        faith_enabled: bool = True,
    ) -> Dict:
        """Get context-aware support (scripture or affirmation)"""
        
        # Auto-detect mood if not provided
        if not mood:
            mood = PersonalityDetector.detect_mood_from_text(context)
        
        # Map to scripture category
        category = mood if mood in SCRIPTURES else "strength"
        
        result = {
            "mood_detected": mood,
            "personality": personality,
            "category": category,
        }
        
        if faith_enabled:
            # Get scripture
            scriptures = SCRIPTURES.get(category, SCRIPTURES["strength"])
            scripture = random.choice(scriptures)
            result["scripture"] = scripture
            result["type"] = "scripture"
        else:
            # Get affirmation
            affirmations = AFFIRMATIONS.get(category, AFFIRMATIONS["strength"])
            result["affirmation"] = random.choice(affirmations)
            result["type"] = "affirmation"
        
        # Add breathing exercise
        if mood in ["angry", "anxious"]:
            result["breathing"] = BREATHING_EXERCISES["quick"]
        elif mood == "low_mood":
            result["breathing"] = BREATHING_EXERCISES["grounding"]
        else:
            result["breathing"] = BREATHING_EXERCISES["calm"]
        
        # Gentle nudge message
        nudges = {
            "angry": "Take a breath. Your peace matters more than being right.",
            "anxious": "You're safe. This moment will pass.",
            "low_mood": "You're not alone. Better days are coming.",
            "parenting": "The kids need calm, not perfect. You've got this.",
            "strength": "You're stronger than you know.",
            "witty": "Your light heart is a gift. Keep shining.",
            "neutral": "Breathe. You're doing great.",
        }
        result["nudge"] = nudges.get(mood, nudges["neutral"])
        
        return result


class MirrorEngine:
    """Side-by-side reflection tool for self-awareness"""
    
    @staticmethod
    def create_mirror(
        user_message: str,
        user_calm_score: int,
        opponent_message: str = None,
        opponent_calm_score: int = None,
    ) -> Dict:
        """Create mirror view for reflection"""
        
        # Determine if mirror is needed
        needs_mirror = user_calm_score < 6
        
        # Analyze tone
        user_mood = PersonalityDetector.detect_mood_from_text(user_message)
        
        # Generate softer suggestion
        softer_suggestion = None
        if user_calm_score < 6:
            softer_suggestions = {
                "angry": "I hear you're frustrated. Let's talk when we're both calmer.",
                "anxious": "I'm feeling overwhelmed. Can we work through this together?",
                "low_mood": "I'm struggling right now. I appreciate your patience.",
                "parenting": "Let's focus on what's best for the kids.",
            }
            softer_suggestion = softer_suggestions.get(user_mood, "I'd like to understand your perspective.")
        
        return {
            "needs_mirror": needs_mirror,
            "user_message": user_message,
            "user_calm_score": user_calm_score,
            "user_mood": user_mood,
            "opponent_message": opponent_message,
            "opponent_calm_score": opponent_calm_score,
            "softer_suggestion": softer_suggestion,
            "reflection_prompt": "See how this landed? Want to tweak yours?" if needs_mirror else None,
        }


class NudgeSystem:
    """Passive nudge system for gentle reminders"""
    
    LOW_SCORE_THRESHOLD = 6
    NUDGE_AFTER_COUNT = 2  # Show nudge after X low scores
    
    @staticmethod
    def should_show_nudge(recent_scores: List[int]) -> Dict:
        """Determine if user should see a nudge"""
        
        low_score_count = sum(1 for s in recent_scores[-5:] if s < NudgeSystem.LOW_SCORE_THRESHOLD)
        
        show_nudge = low_score_count >= NudgeSystem.NUDGE_AFTER_COUNT
        
        nudge_type = None
        nudge_message = None
        
        if show_nudge:
            avg_score = sum(recent_scores[-5:]) / len(recent_scores[-5:]) if recent_scores else 5
            
            if avg_score < 4:
                nudge_type = "strong"
                nudge_message = "Tough week. Want a verse or a breath?"
            elif avg_score < 6:
                nudge_type = "gentle"
                nudge_message = "Last few messages felt tense. Want to soften?"
            else:
                nudge_type = "light"
                nudge_message = "You're doing great. Keep it up!"
        
        return {
            "show_nudge": show_nudge,
            "nudge_type": nudge_type,
            "nudge_message": nudge_message,
            "low_score_count": low_score_count,
            "recent_avg": round(sum(recent_scores[-5:]) / len(recent_scores[-5:]), 1) if recent_scores else None,
        }
    
    @staticmethod
    def get_end_of_day_message() -> Dict:
        """Get bedtime peace message"""
        hour = datetime.now().hour
        
        if hour >= 21 or hour < 6:
            return {
                "show": True,
                "message": "Day's over. Want to send a quick peace message?",
                "suggestion": "Love you, talk tomorrow. ❤️",
                "time": "bedtime",
            }
        return {"show": False}


class KidLensEngine:
    """AI reads text like a kid would"""
    
    # Words/phrases that hurt kids when overheard
    HARMFUL_PATTERNS = [
        (r'\b(hate|stupid|crazy|insane)\b', "This word could hurt if they heard it."),
        (r'\b(your (mom|dad|mother|father) is)\b', "Putting down a parent hurts kids."),
        (r'\b(even (KG|WS|the kids?) (said|think|know))\b', "Don't drag kids into adult conflicts."),
        (r'\b(divorce|custody|lawyer|court)\b', "Legal words scare kids."),
        (r'\b(you never|you always)\b', "Absolutes feel unfair to everyone."),
        (r'\b(fault|blame)\b', "Blame makes kids feel caught in the middle."),
    ]
    
    @staticmethod
    def analyze_through_kid_lens(text: str) -> Dict:
        """Analyze how a child might perceive this message"""
        
        issues = []
        severity = 0
        
        for pattern, warning in KidLensEngine.HARMFUL_PATTERNS:
            if re.search(pattern, text, re.IGNORECASE):
                issues.append(warning)
                severity += 1
        
        # Kid-safe verdict
        if severity == 0:
            verdict = "kid_safe"
            message = "This message is safe if kids overhear. ✓"
        elif severity <= 2:
            verdict = "caution"
            message = "A child might feel confused or worried hearing this."
        else:
            verdict = "harmful"
            message = "This could really hurt if kids heard it. Please rephrase."
        
        return {
            "verdict": verdict,
            "severity": severity,
            "issues": issues,
            "message": message,
            "should_rephrase": severity >= 2,
        }


class GoodDayTracker:
    """Tracks drama-free days for both parties"""
    
    @staticmethod
    def check_good_day(user_a_messages: List[Dict], user_b_messages: List[Dict]) -> Dict:
        """Check if today qualifies as a 'Good Day'"""
        
        # Filter to today's messages
        today = datetime.now(timezone.utc).date().isoformat()
        
        a_today = [m for m in user_a_messages if m.get("timestamp", "").startswith(today)]
        b_today = [m for m in user_b_messages if m.get("timestamp", "").startswith(today)]
        
        # Check for flags
        a_flags = sum(len(m.get("flags", [])) for m in a_today)
        b_flags = sum(len(m.get("flags", [])) for m in b_today)
        
        # Check calm scores
        a_avg_calm = sum(m.get("calm_score", 5) for m in a_today) / len(a_today) if a_today else 5
        b_avg_calm = sum(m.get("calm_score", 5) for m in b_today) / len(b_today) if b_today else 5
        
        # Good day = at least 3 messages each, no flags, avg calm >= 6
        is_good_day = (
            len(a_today) >= 3 and
            len(b_today) >= 3 and
            a_flags == 0 and
            b_flags == 0 and
            a_avg_calm >= 6 and
            b_avg_calm >= 6
        )
        
        return {
            "is_good_day": is_good_day,
            "user_a_messages": len(a_today),
            "user_b_messages": len(b_today),
            "total_flags": a_flags + b_flags,
            "avg_calm": round((a_avg_calm + b_avg_calm) / 2, 1),
            "badge_earned": "Good Day ✨" if is_good_day else None,
            "celebration": "You both made it through without drama. Nice work!" if is_good_day else None,
        }
