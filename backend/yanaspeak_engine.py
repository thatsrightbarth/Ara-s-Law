"""
YanaSpeak Engine - AI-Powered Family Communication Analysis
Handles pattern learning, tone analysis, and court-proof logging
"""

import re
from datetime import datetime, timezone
from typing import List, Dict, Optional
import os

# Toxic language patterns
TOXIC_PATTERNS = [
    r'\b(liar|lying|lies)\b',
    r'\b(psycho|crazy|insane|nuts)\b', 
    r'\b(hate|despise)\b',
    r'\b(stupid|idiot|moron|dumb)\b',
    r'\b(never|always)\b',  # Absolutes indicate escalation
    r'[A-Z]{3,}',  # CAPS = yelling
    r'!{2,}',  # Multiple exclamations
    r'\b(fault|blame)\b',
    r'\b(worst|terrible|horrible)\b',
]

# Positive patterns
POSITIVE_PATTERNS = [
    r'\b(thanks|thank you|appreciate)\b',
    r'\b(please|sorry)\b',
    r'\b(love|care|miss)\b',
    r'[😊🙂❤️💕👍🎉✨]',  # Positive emojis
    r'\b(tomorrow|later|soon)\b',  # De-escalation/postponement
    r'\b(understand|hear you)\b',  # Validation
]

# Kid-dragging patterns (serious flag)
KID_PATTERNS = [
    r'\b(kid|child|son|daughter|KG|WS|katie|grace)\s+(said|told|thinks|feels|wants)\b',
    r'\b(even|ask)\s+(the\s+)?(kids?|children)\b',
    r'\b(kids?\s+don\'?t|children\s+don\'?t)\b',
]

# Logistics patterns (neutral/positive)
LOGISTICS_PATTERNS = [
    r'\b(pickup|drop.?off|schedule|time|tomorrow|tonight)\b',
    r'\b(school|practice|game|appointment)\b',
    r'\b(can\s+I|could\s+you|would\s+you)\b',
]


class ToneAnalyzer:
    """Analyzes message tone and calculates scores"""
    
    @staticmethod
    def analyze(text: str, baseline: Optional[Dict] = None) -> Dict:
        """
        Analyze a message for tone, return scores and flags
        
        Returns:
        {
            "calm_score": int (1-10),
            "escalation_score": int (1-10),
            "flags": List[str],
            "suggestions": List[str],
            "category": str (happy/neutral/escalation/toxic)
        }
        """
        text_lower = text.lower()
        
        # Count pattern matches
        toxic_count = sum(1 for p in TOXIC_PATTERNS if re.search(p, text, re.IGNORECASE))
        positive_count = sum(1 for p in POSITIVE_PATTERNS if re.search(p, text, re.IGNORECASE))
        kid_count = sum(1 for p in KID_PATTERNS if re.search(p, text, re.IGNORECASE))
        logistics_count = sum(1 for p in LOGISTICS_PATTERNS if re.search(p, text, re.IGNORECASE))
        
        # Calculate base scores
        escalation_score = min(10, toxic_count * 2 + kid_count * 3)
        calm_score = max(1, 10 - escalation_score + positive_count + logistics_count)
        calm_score = min(10, calm_score)
        
        # Determine category
        if toxic_count >= 2 or kid_count >= 1:
            category = "toxic"
        elif toxic_count >= 1:
            category = "escalation"
        elif positive_count >= 2 or logistics_count >= 2:
            category = "happy"
        else:
            category = "neutral"
        
        # Build flags
        flags = []
        if kid_count > 0:
            flags.append("PROTECT_KIDS")
        if re.search(r'[A-Z]{4,}', text):
            flags.append("YELLING")
        if toxic_count >= 2:
            flags.append("HIGH_CONFLICT")
        if re.search(r'threat|police|cops|lawyer|court', text_lower):
            flags.append("LEGAL_THREAT")
        
        # Check time-based flags
        hour = datetime.now().hour
        if hour >= 21 or hour < 6:
            flags.append("LATE_NIGHT")
        
        # Build suggestions
        suggestions = []
        if escalation_score >= 5:
            suggestions.append("Try: 'I hear you're frustrated. Let's talk tomorrow when things are calmer.'")
        if "YELLING" in flags:
            suggestions.append("Lower the caps - calm tone scores better in court.")
        if "PROTECT_KIDS" in flags:
            suggestions.append("Keep kids out of adult conflicts - courts flag this heavily.")
        if toxic_count >= 1:
            suggestions.append("Remove personal attacks - focus on logistics only.")
        
        return {
            "calm_score": calm_score,
            "escalation_score": escalation_score,
            "flags": flags,
            "suggestions": suggestions,
            "category": category,
            "toxic_words": toxic_count,
            "positive_words": positive_count,
            "kid_mentions": kid_count
        }


class BaselineBuilder:
    """Builds communication baseline from uploaded text history"""
    
    @staticmethod
    def build_from_messages(messages: List[str]) -> Dict:
        """
        Analyze a set of messages to build a user's communication baseline
        
        Returns baseline stats:
        {
            "avg_calm": float,
            "avg_escalation": float,
            "common_positive": List[str],
            "common_toxic": List[str],
            "message_count": int,
            "happy_ratio": float,
            "fight_ratio": float
        }
        """
        if not messages:
            return {
                "avg_calm": 7.0,
                "avg_escalation": 3.0,
                "common_positive": [],
                "common_toxic": [],
                "message_count": 0,
                "happy_ratio": 0.5,
                "fight_ratio": 0.1
            }
        
        total_calm = 0
        total_escalation = 0
        categories = {"happy": 0, "neutral": 0, "escalation": 0, "toxic": 0}
        all_toxic = []
        all_positive = []
        
        for msg in messages:
            analysis = ToneAnalyzer.analyze(msg)
            total_calm += analysis["calm_score"]
            total_escalation += analysis["escalation_score"]
            categories[analysis["category"]] += 1
            
            # Track specific words
            for p in TOXIC_PATTERNS:
                matches = re.findall(p, msg, re.IGNORECASE)
                all_toxic.extend(matches)
            for p in POSITIVE_PATTERNS[:3]:  # Just text patterns, not emojis
                matches = re.findall(p, msg, re.IGNORECASE)
                all_positive.extend(matches)
        
        count = len(messages)
        
        return {
            "avg_calm": round(total_calm / count, 1),
            "avg_escalation": round(total_escalation / count, 1),
            "common_positive": list(set(all_positive))[:5],
            "common_toxic": list(set(all_toxic))[:5],
            "message_count": count,
            "happy_ratio": round(categories["happy"] / count, 2),
            "fight_ratio": round((categories["escalation"] + categories["toxic"]) / count, 2)
        }
    
    @staticmethod
    def compare_to_baseline(text: str, baseline: Dict) -> Dict:
        """
        Compare a new message to user's baseline
        
        Returns:
        {
            "deviation": str (calmer/angrier/normal),
            "deviation_percent": int,
            "recommendation": str
        }
        """
        if not baseline or baseline.get("message_count", 0) == 0:
            return {
                "deviation": "normal",
                "deviation_percent": 0,
                "recommendation": None
            }
        
        analysis = ToneAnalyzer.analyze(text)
        
        calm_diff = analysis["calm_score"] - baseline["avg_calm"]
        escalation_diff = analysis["escalation_score"] - baseline["avg_escalation"]
        
        if escalation_diff >= 2:
            deviation = "angrier"
            deviation_percent = int((escalation_diff / baseline["avg_escalation"]) * 100) if baseline["avg_escalation"] > 0 else 100
            recommendation = f"This is {deviation_percent}% more heated than your average. Consider softening."
        elif calm_diff >= 2:
            deviation = "calmer"
            deviation_percent = int((calm_diff / baseline["avg_calm"]) * 100) if baseline["avg_calm"] > 0 else 50
            recommendation = "Great job staying calm!"
        else:
            deviation = "normal"
            deviation_percent = 0
            recommendation = None
        
        return {
            "deviation": deviation,
            "deviation_percent": abs(deviation_percent),
            "recommendation": recommendation
        }


class StreakTracker:
    """Tracks calm streaks and badges"""
    
    BADGES = {
        3: {"name": "Peacekeeper", "icon": "shield-checkmark", "points": 10},
        5: {"name": "Zen Master", "icon": "leaf", "points": 25},
        7: {"name": "Diplomat", "icon": "ribbon", "points": 50},
        14: {"name": "Family Champion", "icon": "trophy", "points": 100},
    }
    
    @staticmethod
    def check_streak(messages: List[Dict]) -> Dict:
        """
        Check consecutive calm messages (calm_score >= 7)
        
        Returns:
        {
            "current_streak": int,
            "badge_earned": Optional[Dict],
            "next_badge_at": int,
            "total_points": int
        }
        """
        streak = 0
        total_points = 0
        
        # Count consecutive calm messages from most recent
        for msg in reversed(messages):
            if msg.get("calm_score", 0) >= 7:
                streak += 1
                total_points += msg.get("calm_score", 0)
            else:
                break
        
        # Check for badge
        badge_earned = None
        next_badge_at = 3
        
        for threshold, badge in sorted(StreakTracker.BADGES.items()):
            if streak >= threshold:
                badge_earned = badge
                total_points += badge["points"]
            else:
                next_badge_at = threshold
                break
        
        return {
            "current_streak": streak,
            "badge_earned": badge_earned,
            "next_badge_at": next_badge_at,
            "total_points": total_points
        }


class JudgeReportGenerator:
    """Generates weekly court-ready reports"""
    
    @staticmethod
    def generate_weekly(user_id: str, messages: List[Dict], baseline: Dict) -> Dict:
        """
        Generate a weekly summary for court
        
        Returns:
        {
            "period": str,
            "user_summary": {...},
            "key_events": List[Dict],
            "recommendations": List[str]
        }
        """
        now = datetime.now(timezone.utc)
        
        # Filter to last 7 days
        week_messages = [m for m in messages if m.get("timestamp")]  # Would filter by date in production
        
        if not week_messages:
            return {
                "period": f"Week ending {now.strftime('%B %d, %Y')}",
                "user_summary": {"message_count": 0},
                "key_events": [],
                "recommendations": ["No messages recorded this period."]
            }
        
        # Calculate stats
        total_calm = sum(m.get("calm_score", 5) for m in week_messages)
        total_escalation = sum(m.get("escalation_score", 5) for m in week_messages)
        count = len(week_messages)
        
        # Find key events (high escalation or kid flags)
        key_events = []
        for m in week_messages:
            if m.get("escalation_score", 0) >= 7 or "PROTECT_KIDS" in m.get("flags", []):
                key_events.append({
                    "timestamp": m.get("timestamp"),
                    "type": "escalation" if m.get("escalation_score", 0) >= 7 else "kid_flag",
                    "score": m.get("escalation_score"),
                    "flags": m.get("flags", [])
                })
        
        # Build streak info
        streak_info = StreakTracker.check_streak(week_messages)
        
        return {
            "period": f"Week ending {now.strftime('%B %d, %Y')}",
            "user_summary": {
                "message_count": count,
                "avg_calm": round(total_calm / count, 1),
                "avg_escalation": round(total_escalation / count, 1),
                "calm_streak": streak_info["current_streak"],
                "badge": streak_info.get("badge_earned", {}).get("name"),
                "total_points": streak_info["total_points"]
            },
            "key_events": key_events[:10],  # Top 10
            "recommendations": [
                f"User maintained {streak_info['current_streak']} consecutive calm interactions.",
                f"Average calm score: {round(total_calm / count, 1)}/10",
                f"{len(key_events)} escalation events flagged for review." if key_events else "No escalation events."
            ]
        }
