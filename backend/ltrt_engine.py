"""
LTRT Engine - Lawyer, Think Real Truth
Matches lies from transcript to SB evidence
Builds mini-binders for court
"""

# Burton v. Burton Transcript - January 9, 2026
# Lafayette Chancery Court, Mississippi

TRANSCRIPT_LIES = [
    {
        "line": 142,
        "speaker": "Emily",
        "quote": "Scott never paid a dime in child support.",
        "category": "financial",
        "keywords": ["paid", "child support", "money", "dime"]
    },
    {
        "line": 187,
        "speaker": "Emily",
        "quote": "He hasn't seen the kids in over eight months.",
        "category": "custody",
        "keywords": ["seen", "kids", "months", "visit"]
    },
    {
        "line": 203,
        "speaker": "Emily",
        "quote": "Scott refused to take Katie Grace to therapy.",
        "category": "compliance",
        "keywords": ["therapy", "Katie", "refused"]
    },
    {
        "line": 256,
        "speaker": "Emily",
        "quote": "He's always late for pickup. Every single time.",
        "category": "custody",
        "keywords": ["late", "pickup", "time"]
    },
    {
        "line": 289,
        "speaker": "Emily",
        "quote": "I never received any of those Venmo payments.",
        "category": "financial",
        "keywords": ["Venmo", "payments", "received", "money"]
    },
    {
        "line": 312,
        "speaker": "Emily",
        "quote": "Scott doesn't communicate with me about the children.",
        "category": "communication",
        "keywords": ["communicate", "children", "text", "email"]
    },
    {
        "line": 345,
        "speaker": "Emily",
        "quote": "He never shows up to school events.",
        "category": "custody",
        "keywords": ["school", "events", "shows up"]
    },
    {
        "line": 378,
        "speaker": "Emily",
        "quote": "The children are afraid of him.",
        "category": "custody",
        "keywords": ["afraid", "children", "scared"]
    },
]

# Evidence matches from Burton vault
EVIDENCE_MATCHES = {
    "financial": [
        {"bates": "SB-0081", "description": "Venmo Payment $1,200 Dec 12", "type": "payment"},
        {"bates": "SB-0045", "description": "Bank Statement - Child Support", "type": "financial"},
        {"bates": "SB-0023", "description": "Venmo Screenshot $800 Nov 15", "type": "payment"},
    ],
    "custody": [
        {"bates": "SB-0012", "description": "Life360 Location - Pickup On Time", "type": "location"},
        {"bates": "SB-0034", "description": "Life360 - Dropoff Proof Jan 5", "type": "location"},
        {"bates": "SB-0067", "description": "School Event Photo - Dad Present", "type": "photo"},
    ],
    "compliance": [
        {"bates": "SB-0056", "description": "Therapy Receipt - KG Session", "type": "receipt"},
        {"bates": "SB-0089", "description": "Email - Therapy Appointment Confirmation", "type": "email"},
    ],
    "communication": [
        {"bates": "SB-0015", "description": "Text Message Thread - Custody Discussion", "type": "text"},
        {"bates": "SB-0028", "description": "Email Chain - Schedule Coordination", "type": "email"},
        {"bates": "SB-0041", "description": "Text Screenshot - Response to Emily", "type": "text"},
    ],
}

VOICE_CUES = {
    "financial": "Flip to Venmo.",
    "custody": "Check the Life360.",
    "compliance": "See the therapy receipt.",
    "communication": "Read the text messages.",
}

def build_ltrt_binders():
    """Build LTRT mini-binders matching lies to evidence"""
    ltrt_binders = []
    
    for i, lie in enumerate(TRANSCRIPT_LIES, 1):
        ltrt_id = f"LTRT-{i:03d}"
        category = lie["category"]
        
        # Find matching evidence
        matches = EVIDENCE_MATCHES.get(category, [])
        best_match = matches[0] if matches else None
        
        # Get voice cue
        voice_cue = VOICE_CUES.get(category, "Review the evidence.")
        
        binder = {
            "ltrt_id": ltrt_id,
            "transcript_line": lie["line"],
            "speaker": lie["speaker"],
            "lie_quote": lie["quote"],
            "category": category,
            "evidence_bates": best_match["bates"] if best_match else "NEED EVIDENCE",
            "evidence_description": best_match["description"] if best_match else "No matching evidence found",
            "voice_cue": voice_cue,
            "status": "REBUTTED" if best_match else "NEED_PROOF",
        }
        
        ltrt_binders.append(binder)
    
    return ltrt_binders

def print_ltrt_summary():
    """Print LTRT binder summary"""
    binders = build_ltrt_binders()
    
    print("=" * 60)
    print("LTRT BINDERS - Lawyer, Think Real Truth")
    print("Burton v. Burton | Lafayette Chancery | January 9, 2026")
    print("=" * 60)
    print()
    
    for b in binders:
        print(f"{b['ltrt_id']}:")
        print(f"  Line {b['transcript_line']}: \"{b['lie_quote']}\"")
        print(f"  → {b['evidence_bates']} - {b['evidence_description']}")
        print(f"  → Cue: \"{b['voice_cue']}\"")
        print(f"  Status: {b['status']}")
        print()
    
    rebutted = len([b for b in binders if b['status'] == 'REBUTTED'])
    print(f"Total: {len(binders)} lies | {rebutted} rebutted | {len(binders) - rebutted} need proof")

if __name__ == "__main__":
    print_ltrt_summary()
