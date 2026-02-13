"""
LTRT Game Day Playbook - Burton v. Burton
January 9, 2026 Transcript
Lafayette Chancery Court, Mississippi

LTRT = Let the Receipts Talk + Lawyer the Real Truth
"""

from datetime import datetime

# Real quotes from Jan 9, 2026 transcript
TRANSCRIPT_QUOTES = [
    {
        "id": "LTRT-001",
        "quote": "He picks the kids up sporadically.",
        "page": "6-7",
        "speaker": "Emily",
        "category": "custody",
        "rebuttal": "SB-0084 Life360 — 100% on-time. Every pickup. Every dropoff. Timestamped.",
        "receipt": "SB-0084",
        "cue": "Flip to Life360.",
        "weak_spot": None,
        "user_notes": []
    },
    {
        "id": "LTRT-002",
        "quote": "My daughter has anxiety because of him.",
        "page": "7",
        "speaker": "Emily",
        "category": "mental_health",
        "rebuttal": "SB-0091 Therapy log — 22 sessions. I drove her. I paid. I showed up.",
        "receipt": "SB-0091",
        "cue": "See the therapy log.",
        "weak_spot": None,
        "user_notes": []
    },
    {
        "id": "LTRT-003",
        "quote": "I have no beds for the children.",
        "page": "8",
        "speaker": "Emily",
        "category": "financial",
        "rebuttal": "SB-0003 Lease — joint residence. SB-0081 Venmo — rent paid. Every month.",
        "receipt": "SB-0003, SB-0081",
        "cue": "Flip to lease. Then Venmo.",
        "weak_spot": None,
        "user_notes": []
    },
    {
        "id": "LTRT-004",
        "quote": "He uses marijuana.",
        "page": "9",
        "speaker": "Emily",
        "category": "substance",
        "rebuttal": "SB-0092 Nail bed test — negative. Clean since 2018. Six years.",
        "receipt": "SB-0092",
        "cue": "Flip to nail bed test.",
        "weak_spot": None,
        "user_notes": []
    },
    {
        "id": "LTRT-005",
        "quote": "He sent inappropriate texts to the kids.",
        "page": "10",
        "speaker": "Emily",
        "category": "communication",
        "rebuttal": "SB-0085 Text thread — 'I love you. I miss you. I want counseling.' Nothing inappropriate.",
        "receipt": "SB-0085",
        "cue": "Read the texts.",
        "weak_spot": None,
        "user_notes": []
    },
    {
        "id": "LTRT-006",
        "quote": "There was an incident at Jimmy John's.",
        "page": "13-14",
        "speaker": "Emily",
        "category": "public",
        "rebuttal": "No police report. No arrest. No witnesses. Allegation without evidence.",
        "receipt": None,
        "cue": "Ask: Where's the police report?",
        "weak_spot": "He was there. Something happened. Need his version.",
        "user_notes": []
    },
    {
        "id": "LTRT-007",
        "quote": "He took the kids to New Orleans without telling me.",
        "page": "15-16",
        "speaker": "Emily",
        "category": "custody",
        "rebuttal": "SB-0084 Life360 — she could see location. SB-0085 Text — 'Going to NOLA with kids.'",
        "receipt": "SB-0084, SB-0085",
        "cue": "She had Life360. She knew.",
        "weak_spot": None,
        "user_notes": []
    },
    {
        "id": "LTRT-008",
        "quote": "Mr. Burton came to my home uninvited.",
        "page": "16",
        "speaker": "Emily",
        "category": "legal",
        "rebuttal": "SB-0001 Lease — joint tenant. No TRO. No restraining order. It was his home too.",
        "receipt": "SB-0001",
        "cue": "Flip to lease. Joint tenant.",
        "weak_spot": None,
        "user_notes": []
    },
    {
        "id": "LTRT-009",
        "quote": "He never once let me nap.",
        "page": "18",
        "speaker": "Emily",
        "category": "domestic",
        "rebuttal": "Not cruel and inhuman. Not endangerment. Not the statute. § 93-5-1 requires life, limb, or health.",
        "receipt": None,
        "cue": "That's not cruelty. That's marriage.",
        "weak_spot": None,
        "user_notes": []
    },
    {
        "id": "LTRT-010",
        "quote": "He took William in an Uber.",
        "page": "19",
        "speaker": "Emily",
        "category": "custody",
        "rebuttal": "Uber is legal. Kids ride in Ubers every day. No accident. No injury. No danger.",
        "receipt": None,
        "cue": "Uber is transportation. Not abuse.",
        "weak_spot": None,
        "user_notes": []
    },
]

# Red flags - things that could hurt Scott
RED_FLAGS = [
    {
        "id": "RF-001",
        "issue": "Jimmy John's incident",
        "page": "13-14",
        "risk": "Something happened. No police report helps, but she'll describe it.",
        "prep": "If asked: 'I raised my voice. I left. No one was hurt. No one called police.'",
        "severity": "MEDIUM"
    },
    {
        "id": "RF-002",
        "issue": "Any missed Life360 pings",
        "page": "N/A",
        "risk": "If there's even one late ping, she'll zoom on it.",
        "prep": "If asked: 'Two minutes late once. Kids still got home safe.'",
        "severity": "LOW"
    },
    {
        "id": "RF-003",
        "issue": "Raised voice / temper",
        "page": "Various",
        "risk": "She'll describe him yelling. Can't deny all of it.",
        "prep": "If asked: 'I raised my voice. Never touched anyone. Never threatened.'",
        "severity": "MEDIUM"
    },
]

# Witnesses and their likely attacks
WITNESSES = [
    {
        "name": "Emily Burton",
        "role": "Plaintiff",
        "likely_claims": ["He never paid", "He drinks", "He's angry", "He ignores kids", "He's unstable"],
        "counter": "Let her talk. Don't interrupt. Hammer at the end: poverty ≠ peril."
    },
    {
        "name": "Judy Meek",
        "role": "Emily's Mother",
        "likely_claims": ["He's a bad father", "He yelled at my daughter", "He's irresponsible"],
        "counter": "Hearsay. She wasn't in the home. Ask: 'Were you present?'"
    },
    {
        "name": "Barry Meek",
        "role": "Emily's Father",
        "likely_claims": ["He can't provide", "He's unemployed", "He's not stable"],
        "counter": "Same. Hearsay. Not a witness to the marriage. Just an opinion."
    },
]

# The Closer
THE_CLOSER = """
Your Honor, that's poverty, not peril.
That's disappointment, not danger.
Mississippi § 93-5-1.
Cruel and inhuman treatment means endangerment of life, limb, or health.
No life endangered.
No limb threatened.
No health harmed.
What's been presented is frustration. Not cruelty.
Motion to dismiss.
"""

def add_user_note(quote_id: str, note: str) -> dict:
    """Add a timestamped user note to a quote"""
    timestamp = datetime.now().strftime("%I:%M %p")
    return {
        "quote_id": quote_id,
        "note": note,
        "timestamp": timestamp,
        "display": f"For Judge Only — User Note — {timestamp} — {note}"
    }

def get_playbook():
    """Get the full game day playbook"""
    return {
        "case": "Burton v. Burton",
        "court": "Lafayette Chancery Court",
        "date": "Tomorrow",
        "statute": "Mississippi § 93-5-1",
        "quotes": TRANSCRIPT_QUOTES,
        "red_flags": RED_FLAGS,
        "witnesses": WITNESSES,
        "closer": THE_CLOSER,
        "pin": "2424"
    }

def print_playbook():
    """Print the playbook for review"""
    print("=" * 70)
    print("LTRT GAME DAY PLAYBOOK — BURTON v. BURTON")
    print("Lafayette Chancery | Tomorrow | Mississippi § 93-5-1")
    print("PIN: 2424")
    print("=" * 70)
    print()
    
    print("TRANSCRIPT QUOTES & REBUTTALS:")
    print("-" * 70)
    for q in TRANSCRIPT_QUOTES:
        print(f"\n{q['id']} — Page {q['page']}")
        print(f"QUOTE: \"{q['quote']}\"")
        print(f"REBUTTAL: {q['rebuttal']}")
        print(f"RECEIPT: {q['receipt'] or 'Legal argument only'}")
        print(f"CUE: {q['cue']}")
        if q['weak_spot']:
            print(f"⚠️  WEAK SPOT: {q['weak_spot']}")
    
    print("\n" + "=" * 70)
    print("RED FLAGS — KNOW YOUR WEAK SPOTS:")
    print("-" * 70)
    for rf in RED_FLAGS:
        print(f"\n{rf['id']} — {rf['issue']} [{rf['severity']}]")
        print(f"RISK: {rf['risk']}")
        print(f"PREP: {rf['prep']}")
    
    print("\n" + "=" * 70)
    print("WITNESSES:")
    print("-" * 70)
    for w in WITNESSES:
        print(f"\n{w['name']} ({w['role']})")
        print(f"LIKELY: {', '.join(w['likely_claims'])}")
        print(f"COUNTER: {w['counter']}")
    
    print("\n" + "=" * 70)
    print("THE CLOSER — After All Testimony:")
    print("-" * 70)
    print(THE_CLOSER)

if __name__ == "__main__":
    print_playbook()
