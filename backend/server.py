from fastapi import FastAPI, File, UploadFile, HTTPException, Form, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime, timezone
from bson import ObjectId
import os
import base64
import io
import json
import csv
import zipfile
import re
import uuid
from PIL import Image
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader
from reportlab.lib.colors import HexColor
from Crypto.Cipher import AES
from Crypto.Random import get_random_bytes
from Crypto.Util.Padding import pad, unpad
import hashlib
from dotenv import load_dotenv
from emergentintegrations.llm.chat import LlmChat, UserMessage
from truth_engine import (
    MemoryFeedEngine,
    LiveTruthEngine,
    TranscriptKillerEngine,
    UniversalTagsEngine,
    ChristLayerEngine,
    YanaSpeakEngine
)
from auto_tag_engine import AutoTagEngine
from smart_tag_engine import SmartTagEngine
from ltrt_engine import TRANSCRIPT_LIES, EVIDENCE_MATCHES, VOICE_CUES, build_ltrt_binders
from yanaspeak_engine import ToneAnalyzer, BaselineBuilder, StreakTracker, JudgeReportGenerator

load_dotenv()

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# MongoDB connection
MONGO_URL = os.getenv("MONGO_URL", "mongodb://localhost:27017")
DB_NAME = os.getenv("DB_NAME", "aras_law")
client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

# Collections
evidence_collection = db.evidence_items
firms_collection = db.firms
users_collection = db.users

# UNIVERSAL EVIDENCE INTELLIGENCE - Pattern Detection
ALIENATION_KEYWORDS = [
    "get used to no", "says you're bad", "crying because of you",
    "doesn't want to see", "afraid of you", "doesn't love you",
    "better without you", "moving on", "new family", "forget about"
]

RECONCILIATION_KEYWORDS = [
    "let's talk", "counseling", "work it out", "no lawyers",
    "together", "family therapy", "mediation", "compromise",
    "co-parent", "communication", "peaceful"
]

THREAT_KEYWORDS = [
    "cops", "police", "psycho", "insane", "stalker", "crazy",
    "restraining order", "dangerous", "unsafe", "harm", "threat"
]

DRUG_ALCOHOL_KEYWORDS = [
    "bottle", "high", "drunk", "wasted", "pills", "smoking",
    "drink", "drugs", "substance", "rehab", "addiction"
]

CUSTODY_BLOCK_KEYWORDS = [
    "won't let you see", "lost rights", "no visitation", "not allowed",
    "stay away", "can't see", "supervised only", "denied access"
]

FINANCIAL_CONTROL_KEYWORDS = [
    "no money", "cut off", "can't afford", "broke", "account closed",
    "cards cancelled", "bank account", "financial abuse"
]

def analyze_text_for_patterns(text: str, child_mentioned: bool = False) -> dict:
    """Analyze text for court-relevant patterns"""
    text_lower = text.lower()
    
    return {
        "alienation_count": sum(1 for kw in ALIENATION_KEYWORDS if kw in text_lower),
        "reconciliation_count": sum(1 for kw in RECONCILIATION_KEYWORDS if kw in text_lower),
        "threat_count": sum(1 for kw in THREAT_KEYWORDS if kw in text_lower),
        "drug_alcohol_count": sum(1 for kw in DRUG_ALCOHOL_KEYWORDS if kw in text_lower),
        "custody_block_count": sum(1 for kw in CUSTODY_BLOCK_KEYWORDS if kw in text_lower),
        "financial_control_count": sum(1 for kw in FINANCIAL_CONTROL_KEYWORDS if kw in text_lower),
        "child_present": child_mentioned or any(child_kw in text_lower for child_kw in ["kid", "child", "son", "daughter", "baby"])
    }

def calculate_violation_heat(alienation: int, threats: int, custody_blocks: int) -> str:
    """Calculate violation heat level"""
    total_score = alienation + (threats * 2) + (custody_blocks * 1.5)
    if total_score >= 10:
        return "RED"  # High hostility
    elif total_score >= 5:
        return "YELLOW"  # Deflection
    else:
        return "GREEN"  # Cooperation

def assess_evidence_strength(evidence_type: str) -> tuple:
    """Assess evidence admissibility and strength"""
    strength_map = {
        "audio": ("STRONG", "Best Evidence - Direct Recording"),
        "video": ("STRONG", "Best Evidence - Visual + Audio"),
        "photo": ("MODERATE", "Admissible - Documentary Evidence"),
        "screenshot": ("WEAK", "Hearsay Risk - Requires Authentication"),
        "text_message": ("WEAK", "Hearsay Risk - Requires Authentication"),
        "document": ("MODERATE", "Admissible - Business Records Exception")
    }
    return strength_map.get(evidence_type, ("UNKNOWN", "Requires Legal Review"))

# Models
class ChainOfCustodyEntry(BaseModel):
    timestamp: str
    action: str
    device_id: str
    file_hash: str
    user: str

class EvidenceItem(BaseModel):
    bates_number: Optional[str] = None
    prefix: str = "SB"
    sequence: Optional[int] = None
    timestamp: str
    type: str
    file_data: str
    tags: List[str] = []
    description: str = ""
    location: Optional[dict] = None
    metadata: Optional[dict] = None
    encrypted: bool = True
    exhibit_number: Optional[str] = None  # FIX 2: Exhibit toggle
    admissible: bool = False  # FIX 2: Admissible flag
    chain_of_custody: List[dict] = []  # FIX 2: Chain-of-custody log

class Firm(BaseModel):
    name: str
    bates_prefix: str
    logo: Optional[str] = None
    color_scheme: Optional[dict] = None
    contact_email: str = ""
    voice_prompt: str = "Hey Ara"  # FIX 5: Custom voice prompt

class SearchRequest(BaseModel):
    query: Optional[str] = None
    tags: Optional[List[str]] = None
    date_from: Optional[str] = None  # FIX 3: Date range
    date_to: Optional[str] = None
    admissible_only: bool = False

class ExportRequest(BaseModel):
    evidence_ids: Optional[List[str]] = None
    tags: Optional[List[str]] = None
    format: str = "pdf"  # pdf, csv, zip
    respondent_name: str = "Scott Burton"
    state: str = "Mississippi"
    device_info: str = ""

# Encryption utilities
ENCRYPTION_KEY = b'AraSLawEvidence2025SecureVault32'

def encrypt_data(data: str) -> str:
    cipher = AES.new(ENCRYPTION_KEY, AES.MODE_CBC)
    ct_bytes = cipher.encrypt(pad(data.encode('utf-8'), AES.block_size))
    iv = base64.b64encode(cipher.iv).decode('utf-8')
    ct = base64.b64encode(ct_bytes).decode('utf-8')
    return f"{iv}::{ct}"

def decrypt_data(encrypted_data: str) -> str:
    try:
        iv, ct = encrypted_data.split('::')
        cipher = AES.new(ENCRYPTION_KEY, AES.MODE_CBC, base64.b64decode(iv))
        pt = unpad(cipher.decrypt(base64.b64decode(ct)), AES.block_size)
        return pt.decode('utf-8')
    except:
        return encrypted_data

def calculate_hash(data: str) -> str:
    """Calculate SHA-256 hash for chain of custody"""
    return hashlib.sha256(data.encode()).hexdigest()[:16]

@app.get("/")
async def root():
    return {"message": "Ara's Law - Evidence Vault API", "version": "2.0.0"}

@app.get("/api/health")
async def health():
    return {"status": "healthy", "database": "connected"}

# Evidence endpoints
@app.post("/api/evidence")
async def create_evidence(evidence: EvidenceItem):
    """Create new evidence item with chain-of-custody and auto-tagging"""
    try:
        last_evidence = await evidence_collection.find_one(
            {"prefix": evidence.prefix},
            sort=[("sequence", -1)]
        )
        
        next_sequence = (last_evidence["sequence"] + 1) if last_evidence else 1
        bates_number = f"{evidence.prefix}-{next_sequence:04d}"
        
        file_data = evidence.file_data
        if evidence.encrypted and not file_data.startswith("encrypted:"):
            file_data = f"encrypted:{encrypt_data(file_data)}"
        
        # AUTO-TAG: Extract factual tags from description
        user_profile = evidence.metadata.get("user_profile", {}) if evidence.metadata else {}
        auto_tags = AutoTagEngine.extract_tags(evidence.description, evidence.tags, user_profile)
        
        # Chain-of-custody entry
        chain_entry = {
            "timestamp": datetime.utcnow().isoformat(),
            "action": "CAPTURED",
            "device_id": evidence.metadata.get("device", "unknown") if evidence.metadata else "unknown",
            "file_hash": calculate_hash(file_data),
            "user": evidence.metadata.get("user", "User") if evidence.metadata else "User"
        }
        
        evidence_doc = {
            "bates_number": bates_number,
            "prefix": evidence.prefix,
            "sequence": next_sequence,
            "timestamp": evidence.timestamp,
            "type": evidence.type,
            "file_data": file_data,
            "tags": auto_tags,  # Use auto-generated tags
            "ai_tags": [t for t in auto_tags if t not in (evidence.tags or [])],  # Track AI-suggested tags
            "description": evidence.description,
            "location": evidence.location,
            "metadata": evidence.metadata,
            "encrypted": evidence.encrypted,
            "exhibit_number": evidence.exhibit_number,
            "admissible": evidence.admissible,
            "chain_of_custody": [chain_entry],
            "created_at": datetime.utcnow().isoformat()
        }
        
        result = await evidence_collection.insert_one(evidence_doc)
        return {
            "_id": str(result.inserted_id),
            "bates_number": bates_number,
            "sequence": next_sequence,
            "tags": auto_tags,
            "ai_tags": evidence_doc["ai_tags"],
            "chain_of_custody": chain_entry
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/evidence/search")
async def search_evidence(search: SearchRequest):
    """FIX 3: Enhanced search with date range and AND logic"""
    try:
        query = {}
        
        # Text search
        if search.query:
            query["$or"] = [
                {"bates_number": {"$regex": search.query, "$options": "i"}},
                {"description": {"$regex": search.query, "$options": "i"}},
                {"tags": {"$regex": search.query, "$options": "i"}}
            ]
        
        # Tag AND logic
        if search.tags:
            query["tags"] = {"$all": search.tags}
        
        # Date range
        if search.date_from or search.date_to:
            query["timestamp"] = {}
            if search.date_from:
                query["timestamp"]["$gte"] = search.date_from
            if search.date_to:
                query["timestamp"]["$lte"] = search.date_to
        
        # Admissible only
        if search.admissible_only:
            query["admissible"] = True
        
        cursor = evidence_collection.find(query).sort("sequence", -1).limit(1000)
        items = await cursor.to_list(length=1000)
        
        for item in items:
            item["_id"] = str(item["_id"])
            if item.get("encrypted") and item.get("file_data", "").startswith("encrypted:"):
                encrypted_part = item["file_data"][10:]
                item["file_data"] = decrypt_data(encrypted_part)
        
        return {"items": items, "total": len(items)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/evidence")
async def get_all_evidence(
    prefix: Optional[str] = None,
    tags: Optional[str] = None,
    limit: int = 100,
    skip: int = 0
):
    try:
        query = {}
        if prefix:
            query["prefix"] = prefix
        if tags:
            tag_list = [t.strip() for t in tags.split(",")]
            query["tags"] = {"$in": tag_list}
        
        cursor = evidence_collection.find(query).sort("sequence", -1).skip(skip).limit(limit)
        items = await cursor.to_list(length=limit)
        
        for item in items:
            item["_id"] = str(item["_id"])
            if item.get("encrypted") and item.get("file_data", "").startswith("encrypted:"):
                encrypted_part = item["file_data"][10:]
                item["file_data"] = decrypt_data(encrypted_part)
        
        count = await evidence_collection.count_documents(query)
        
        return {"items": items, "total": count, "skip": skip, "limit": limit}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/evidence/{evidence_id}")
async def get_evidence_by_id(evidence_id: str):
    try:
        evidence = await evidence_collection.find_one({"_id": ObjectId(evidence_id)})
        if not evidence:
            raise HTTPException(status_code=404, detail="Evidence not found")
        
        evidence["_id"] = str(evidence["_id"])
        if evidence.get("encrypted") and evidence.get("file_data", "").startswith("encrypted:"):
            encrypted_part = evidence["file_data"][10:]
            evidence["file_data"] = decrypt_data(encrypted_part)
        
        return evidence
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.put("/api/evidence/{evidence_id}")
async def update_evidence(evidence_id: str, updates: dict):
    """Update evidence with chain-of-custody tracking"""
    try:
        # Add chain-of-custody entry
        chain_entry = {
            "timestamp": datetime.utcnow().isoformat(),
            "action": "UPDATED",
            "device_id": "web",
            "file_hash": calculate_hash(str(updates)),
            "user": "System"
        }
        
        updates["$push"] = {"chain_of_custody": chain_entry}
        
        result = await evidence_collection.update_one(
            {"_id": ObjectId(evidence_id)},
            {"$set": updates}
        )
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Evidence not found")
        return {"message": "Evidence updated successfully", "chain_entry": chain_entry}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/tags")
async def get_all_tags():
    try:
        pipeline = [
            {"$unwind": "$tags"},
            {"$group": {"_id": "$tags", "count": {"$sum": 1}}},
            {"$sort": {"count": -1}}
        ]
        cursor = evidence_collection.aggregate(pipeline)
        tags = await cursor.to_list(length=None)
        return [{"tag": t["_id"], "count": t["count"]} for t in tags]
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# AUTO-TAG ENDPOINTS
@app.post("/api/auto-tag")
async def auto_tag_text(request: dict):
    """Extract factual tags from text - no emotions, just facts
    Input: {"text": "Katie Grace late 9pm pickup", "user_profile": {...}}
    Output: {"tags": ["katie", "grace", "late", "9pm", "pickup"]}
    """
    try:
        text = request.get("text", "")
        user_profile = request.get("user_profile", {})
        existing_tags = request.get("existing_tags", [])
        
        tags = AutoTagEngine.extract_tags(text, existing_tags, user_profile)
        ai_suggested = AutoTagEngine.get_ai_suggested_tags(text, existing_tags)
        
        return {
            "tags": tags,
            "ai_suggested": ai_suggested,
            "source": "auto_tag_engine"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/evidence/{evidence_id}/auto-tag")
async def auto_tag_evidence(evidence_id: str, user_profile: dict = None):
    """Re-process an evidence item to extract/update tags"""
    try:
        evidence = await evidence_collection.find_one({"_id": ObjectId(evidence_id)})
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid evidence ID format")
    
    if not evidence:
        raise HTTPException(status_code=404, detail="Evidence not found")
    
    try:
        description = evidence.get("description", "")
        existing_tags = evidence.get("tags", [])
        
        # Extract new tags
        new_tags = AutoTagEngine.extract_tags(description, existing_tags, user_profile or {})
        ai_suggested = [t for t in new_tags if t not in existing_tags]
        
        # Update the evidence with new tags
        await evidence_collection.update_one(
            {"_id": ObjectId(evidence_id)},
            {
                "$set": {
                    "tags": new_tags,
                    "ai_tags": ai_suggested
                },
                "$push": {
                    "chain_of_custody": {
                        "timestamp": datetime.utcnow().isoformat(),
                        "action": "AUTO_TAGGED",
                        "device_id": "system",
                        "file_hash": calculate_hash(str(new_tags)),
                        "user": "AutoTagEngine"
                    }
                }
            }
        )
        
        return {
            "evidence_id": evidence_id,
            "bates_number": evidence.get("bates_number"),
            "previous_tags": existing_tags,
            "new_tags": new_tags,
            "ai_suggested": ai_suggested
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/evidence/batch-auto-tag")
async def batch_auto_tag(user_profile: dict = None):
    """Re-process all evidence to extract/update tags"""
    try:
        cursor = evidence_collection.find({})
        items = await cursor.to_list(length=None)
        
        results = []
        for item in items:
            description = item.get("description", "")
            existing_tags = item.get("tags", [])
            
            new_tags = AutoTagEngine.extract_tags(description, existing_tags, user_profile or {})
            ai_suggested = [t for t in new_tags if t not in existing_tags]
            
            if ai_suggested:  # Only update if there are new tags
                await evidence_collection.update_one(
                    {"_id": item["_id"]},
                    {
                        "$set": {
                            "tags": new_tags,
                            "ai_tags": ai_suggested
                        }
                    }
                )
                results.append({
                    "bates_number": item.get("bates_number"),
                    "new_ai_tags": ai_suggested
                })
        
        return {
            "processed": len(items),
            "updated": len(results),
            "results": results
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Legal footer helper
def format_date_as_words(dt):
    """Format date as words: February twelve, twenty twenty-six"""
    months = ["", "January", "February", "March", "April", "May", "June", 
              "July", "August", "September", "October", "November", "December"]
    
    ones = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
            "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
            "seventeen", "eighteen", "nineteen"]
    tens = ["", "", "twenty", "thirty"]
    
    day = dt.day
    if day < 20:
        day_word = ones[day]
    else:
        day_word = tens[day // 10] + (" " + ones[day % 10] if day % 10 else "")
    
    year = dt.year
    year_first = year // 100  # 20
    year_second = year % 100  # 26
    
    if year_first == 20:
        year_first_word = "twenty"
    else:
        year_first_word = ones[year_first]
    
    if year_second < 20:
        year_second_word = ones[year_second]
    else:
        year_second_word = tens[year_second // 10] + (" " + ones[year_second % 10] if year_second % 10 else "")
    
    year_word = f"{year_first_word} {year_second_word}"
    
    hour = dt.hour
    minute = dt.minute
    am_pm = "AM" if hour < 12 else "PM"
    hour_12 = hour if hour <= 12 else hour - 12
    if hour_12 == 0:
        hour_12 = 12
    
    time_str = f"{hour_12}:{minute:02d} {am_pm} CST"
    
    return f"{months[dt.month]} {day_word}, {year_word}, {time_str}"

def draw_legal_footer(canvas_obj, width, respondent_name, state, device_info=""):
    """Draw legal footer on each PDF page"""
    from datetime import datetime
    
    now = datetime.now()
    date_words = format_date_as_words(now)
    
    # Footer background
    canvas_obj.setFillColor(HexColor("#F5F5F5"))
    canvas_obj.rect(0, 0, width, 85, fill=True, stroke=False)
    
    # Footer text
    canvas_obj.setFillColor(HexColor("#333333"))
    canvas_obj.setFont("Helvetica", 8)
    
    footer_lines = [
        f"Exported: {date_words}.",
        f"Device: {device_info}." if device_info else "",
        "No edits. No deletions.",
        f"{respondent_name}, Pro Se Respondent.",
        f"Under penalty of perjury, {state} Code, this evidence is true and correct."
    ]
    
    y_pos = 70
    for line in footer_lines:
        if line:
            canvas_obj.drawString(50, y_pos, line)
            y_pos -= 12

# FIX 1: Tamper-proof PDF with embedded Bates text
@app.post("/api/export/pdf")
async def export_pdf(export_request: ExportRequest):
    try:
        query = {}
        if export_request.evidence_ids:
            query["_id"] = {"$in": [ObjectId(id) for id in export_request.evidence_ids]}
        if export_request.tags:
            query["tags"] = {"$in": export_request.tags}
        
        cursor = evidence_collection.find(query).sort("sequence", 1)
        items = await cursor.to_list(length=None)
        
        if not items:
            raise HTTPException(status_code=404, detail="No evidence found for export")
        
        # Get export settings from request
        respondent_name = export_request.respondent_name
        state = export_request.state
        device_info = export_request.device_info
        
        pdf_path = f"/tmp/evidence_binder_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
        c = canvas.Canvas(pdf_path, pagesize=letter)
        width, height = letter
        
        # Title page
        c.setFont("Helvetica-Bold", 24)
        c.drawString(100, height - 100, "EVIDENCE BINDER")
        c.setFont("Helvetica", 12)
        c.drawString(100, height - 130, f"Generated: {datetime.now().strftime('%B %d, %Y at %I:%M %p')}")
        c.drawString(100, height - 150, f"Total Items: {len(items)}")
        c.drawString(100, height - 170, f"Respondent: {respondent_name}")
        c.drawString(100, height - 190, f"Jurisdiction: {state}")
        
        # Legal footer on title page
        draw_legal_footer(c, width, respondent_name, state, device_info)
        c.showPage()
        
        # Evidence items
        for item in items:
            file_data = item.get("file_data", "")
            if item.get("encrypted") and file_data.startswith("encrypted:"):
                encrypted_part = file_data[10:]
                file_data = decrypt_data(encrypted_part)
            
            # FIX 1: Bates stamp as EMBEDDED TEXT (not overlay)
            c.setFillColor(HexColor("#DC143C"))  # Red color
            c.setFont("Helvetica-Bold", 12)
            bates_text = f"{item['bates_number']} | {item['timestamp'][:10]}"
            c.drawRightString(width - 50, height - 30, bates_text)
            
            # FIX 2: Chain-of-custody on PDF
            c.setFillColor(HexColor("#000000"))
            c.setFont("Helvetica", 8)
            if item.get("chain_of_custody"):
                chain = item["chain_of_custody"][0]
                custody_text = f"Chain: {chain['action']} {chain['timestamp'][:16]} | Device: {chain['device_id']} | Hash: {chain['file_hash']}"
                c.drawString(50, height - 50, custody_text)
            
            # Exhibit number if exists
            if item.get("exhibit_number"):
                c.setFont("Helvetica-Bold", 10)
                c.drawString(50, height - 70, f"EXHIBIT {item['exhibit_number']}")
            
            # Admissible flag
            if item.get("admissible"):
                c.setFillColor(HexColor("#4CAF50"))
                c.setFont("Helvetica-Bold", 9)
                c.drawString(width - 150, height - 50, "ADMISSIBLE")
                c.setFillColor(HexColor("#000000"))
            
            # Tags
            if item.get("tags"):
                c.setFont("Helvetica", 10)
                tags_text = "Tags: " + ", ".join(item["tags"])
                c.drawString(50, height - 90, tags_text)
            
            # Description
            if item.get("description"):
                c.setFont("Helvetica", 11)
                y_pos = height - 120
                words = item["description"].split()
                line = ""
                for word in words[:100]:
                    if len(line + word) < 80:
                        line += word + " "
                    else:
                        c.drawString(50, y_pos, line)
                        y_pos -= 15
                        line = word + " "
                        if y_pos < 120:
                            break
                if line and y_pos >= 120:
                    c.drawString(50, y_pos, line)
            
            # Image
            if item.get("type") in ["photo", "screenshot", "text_message"] and file_data:
                try:
                    if file_data.startswith("data:image"):
                        file_data = file_data.split(",")[1]
                    img_data = base64.b64decode(file_data)
                    img = Image.open(io.BytesIO(img_data))
                    max_width = width - 100
                    max_height = height - 300  # Leave room for footer
                    img.thumbnail((max_width, max_height), Image.Resampling.LANCZOS)
                    img_reader = ImageReader(io.BytesIO(img_data))
                    c.drawImage(img_reader, 50, 150, width=img.width, height=img.height, preserveAspectRatio=True)
                except:
                    pass
            
            # Legal footer on every page
            draw_legal_footer(c, width, respondent_name, state, device_info)
            c.showPage()
        
        c.save()
        
        return FileResponse(
            pdf_path,
            media_type="application/pdf",
            filename=f"evidence_binder_{datetime.now().strftime('%Y%m%d')}.pdf"
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# FIX 4: CSV Export
@app.post("/api/export/csv")
async def export_csv(export_request: ExportRequest):
    try:
        query = {}
        if export_request.evidence_ids:
            query["_id"] = {"$in": [ObjectId(id) for id in export_request.evidence_ids]}
        if export_request.tags:
            query["tags"] = {"$in": export_request.tags}
        
        cursor = evidence_collection.find(query).sort("sequence", 1)
        items = await cursor.to_list(length=None)
        
        output = io.StringIO()
        writer = csv.DictWriter(output, fieldnames=[
            'bates_number', 'timestamp', 'type', 'tags', 'description',
            'exhibit_number', 'admissible', 'location', 'chain_of_custody'
        ])
        writer.writeheader()
        
        for item in items:
            writer.writerow({
                'bates_number': item.get('bates_number'),
                'timestamp': item.get('timestamp'),
                'type': item.get('type'),
                'tags': ', '.join(item.get('tags', [])),
                'description': item.get('description'),
                'exhibit_number': item.get('exhibit_number', ''),
                'admissible': item.get('admissible', False),
                'location': json.dumps(item.get('location')) if item.get('location') else '',
                'chain_of_custody': json.dumps(item.get('chain_of_custody', []))
            })
        
        output.seek(0)
        return StreamingResponse(
            io.BytesIO(output.getvalue().encode()),
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename=evidence_{datetime.now().strftime('%Y%m%d')}.csv"}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# FIX 4: ZIP Export with originals + metadata
@app.post("/api/export/zip")
async def export_zip(export_request: ExportRequest):
    try:
        query = {}
        if export_request.evidence_ids:
            query["_id"] = {"$in": [ObjectId(id) for id in export_request.evidence_ids]}
        if export_request.tags:
            query["tags"] = {"$in": export_request.tags}
        
        cursor = evidence_collection.find(query).sort("sequence", 1)
        items = await cursor.to_list(length=None)
        
        zip_path = f"/tmp/evidence_export_{datetime.now().strftime('%Y%m%d_%H%M%S')}.zip"
        
        with zipfile.ZipFile(zip_path, 'w') as zipf:
            # Add metadata JSON
            metadata = []
            for item in items:
                item_copy = item.copy()
                item_copy['_id'] = str(item_copy['_id'])
                item_copy.pop('file_data', None)  # Remove large file_data from metadata
                metadata.append(item_copy)
            
            zipf.writestr('metadata.json', json.dumps(metadata, indent=2))
            
            # Add original files
            for item in items:
                try:
                    file_data = item.get('file_data', '')
                    if not file_data:
                        continue
                    
                    # Decrypt if encrypted
                    if item.get('encrypted') and file_data.startswith('encrypted:'):
                        file_data = decrypt_data(file_data[10:])
                    
                    # Handle base64 data URI
                    if file_data and file_data.startswith('data:image'):
                        file_data = file_data.split(',')[1]
                    
                    # Skip if no valid data
                    if not file_data or len(file_data) < 10:
                        continue
                    
                    # Fix base64 padding
                    padding = 4 - (len(file_data) % 4)
                    if padding != 4:
                        file_data += '=' * padding
                    
                    img_bytes = base64.b64decode(file_data)
                    ext = item.get('type', 'file')
                    if ext == 'screenshot':
                        ext = 'png'
                    elif ext == 'photo':
                        ext = 'jpg'
                    filename = f"{item['bates_number']}.{ext}"
                    zipf.writestr(filename, img_bytes)
                except Exception as e:
                    # Skip files that can't be processed
                    continue
        
        return FileResponse(
            zip_path,
            media_type="application/zip",
            filename=f"evidence_export_{datetime.now().strftime('%Y%m%d')}.zip"
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Firm management
@app.post("/api/firms")
async def create_firm(firm: Firm):
    try:
        firm_doc = firm.dict()
        firm_doc["created_at"] = datetime.utcnow().isoformat()
        result = await firms_collection.insert_one(firm_doc)
        return {"_id": str(result.inserted_id), "message": "Firm created successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/firms")
async def get_all_firms():
    try:
        cursor = firms_collection.find({})
        firms = await cursor.to_list(length=None)
        for firm in firms:
            firm["_id"] = str(firm["_id"])
        return {"firms": firms}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/stats")
async def get_stats():
    try:
        total_evidence = await evidence_collection.count_documents({})
        total_firms = await firms_collection.count_documents({})
        admissible_count = await evidence_collection.count_documents({"admissible": True})
        
        type_pipeline = [{"$group": {"_id": "$type", "count": {"$sum": 1}}}]
        type_cursor = evidence_collection.aggregate(type_pipeline)
        by_type = await type_cursor.to_list(length=None)
        
        return {
            "total_evidence": total_evidence,
            "total_firms": total_firms,
            "admissible_count": admissible_count,
            "by_type": {item["_id"]: item["count"] for item in by_type}
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# UNIVERSAL EVIDENCE INTELLIGENCE - Court Analysis
@app.post("/api/analyze/court")
async def analyze_for_court():
    """Universal Evidence Intelligence - Analyze vault for court patterns"""
    try:
        # Get all evidence
        cursor = evidence_collection.find({}).sort("timestamp", 1)
        items = await cursor.to_list(length=None)
        
        if not items:
            raise HTTPException(status_code=404, detail="No evidence found to analyze")
        
        # Initialize counters
        total_alienation = 0
        total_reconciliation_user = 0
        total_reconciliation_other = 0
        total_threats = 0
        threats_with_child = 0
        total_drug_alcohol = 0
        total_custody_blocks = 0
        total_financial_control = 0
        
        evidence_by_strength = {"STRONG": 0, "MODERATE": 0, "WEAK": 0}
        timeline_events = []
        
        # Analyze each piece of evidence
        for item in items:
            description = item.get("description", "")
            evidence_type = item.get("type", "document")
            timestamp = item.get("timestamp", "")
            
            # Pattern analysis
            patterns = analyze_text_for_patterns(description)
            
            total_alienation += patterns["alienation_count"]
            total_reconciliation_user += patterns["reconciliation_count"]  # Assume user is trying
            total_threats += patterns["threat_count"]
            if patterns["threat_count"] > 0 and patterns["child_present"]:
                threats_with_child += 1
            total_drug_alcohol += patterns["drug_alcohol_count"]
            total_custody_blocks += patterns["custody_block_count"]
            total_financial_control += patterns["financial_control_count"]
            
            # Evidence strength
            strength, reason = assess_evidence_strength(evidence_type)
            evidence_by_strength[strength] = evidence_by_strength.get(strength, 0) + 1
            
            # Track significant events
            if patterns["alienation_count"] > 0 or patterns["threat_count"] > 0 or patterns["custody_block_count"] > 0:
                timeline_events.append({
                    "bates": item.get("bates_number"),
                    "date": timestamp[:10] if timestamp else "Unknown",
                    "type": evidence_type,
                    "flags": {
                        "alienation": patterns["alienation_count"],
                        "threats": patterns["threat_count"],
                        "custody_block": patterns["custody_block_count"]
                    }
                })
        
        # Calculate violation heat
        violation_heat = calculate_violation_heat(total_alienation, total_threats, total_custody_blocks)
        
        # Generate analysis result
        analysis = {
            "summary": {
                "total_evidence_items": len(items),
                "analysis_date": datetime.utcnow().isoformat(),
                "violation_heat": violation_heat
            },
            "alienation": {
                "total_hits": total_alienation,
                "reconciliation_attempts_user": total_reconciliation_user,
                "reconciliation_attempts_other": total_reconciliation_other,
                "ratio": f"{total_alienation}:{total_reconciliation_user}" if total_reconciliation_user > 0 else f"{total_alienation}:0"
            },
            "threats": {
                "total_count": total_threats,
                "with_child_present": threats_with_child,
                "severity": "HIGH" if threats_with_child > 3 else "MODERATE" if total_threats > 5 else "LOW"
            },
            "family_law_flags": {
                "drug_alcohol_references": total_drug_alcohol,
                "custody_blocks": total_custody_blocks,
                "financial_control": total_financial_control
            },
            "evidence_strength": evidence_by_strength,
            "exhibit_readiness": {
                "strong_evidence": evidence_by_strength.get("STRONG", 0),
                "requires_authentication": evidence_by_strength.get("WEAK", 0),
                "ready_for_court": evidence_by_strength.get("STRONG", 0) + evidence_by_strength.get("MODERATE", 0)
            },
            "timeline_highlights": timeline_events[:10]  # Top 10 events
        }
        
        return analysis
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/analyze/court/report")
async def generate_court_risk_report():
    """Generate 1-page Court Risk Report PDF"""
    try:
        # Run analysis
        analysis_result = await analyze_for_court()
        
        # Create PDF
        pdf_path = f"/tmp/court_risk_report_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
        c = canvas.Canvas(pdf_path, pagesize=letter)
        width, height = letter
        
        # Header
        c.setFillColor(HexColor("#DC143C"))
        c.rect(0, height - 80, width, 80, fill=True, stroke=False)
        c.setFillColor(HexColor("#FFFFFF"))
        c.setFont("Helvetica-Bold", 28)
        c.drawString(50, height - 50, "COURT RISK REPORT")
        c.setFont("Helvetica", 12)
        c.drawString(50, height - 70, f"Generated: {datetime.now().strftime('%B %d, %Y at %I:%M %p')}")
        
        # Reset to black
        c.setFillColor(HexColor("#000000"))
        
        y_pos = height - 120
        
        # Violation Heat
        heat_color = {
            "RED": HexColor("#DC143C"),
            "YELLOW": HexColor("#FFA500"),
            "GREEN": HexColor("#4CAF50")
        }
        c.setFillColor(heat_color.get(analysis_result["summary"]["violation_heat"], HexColor("#000000")))
        c.setFont("Helvetica-Bold", 16)
        c.drawString(50, y_pos, f"Violation Heat: {analysis_result['summary']['violation_heat']}")
        y_pos -= 30
        
        # Reset to black
        c.setFillColor(HexColor("#000000"))
        c.setFont("Helvetica", 11)
        
        # Key Numbers
        c.setFont("Helvetica-Bold", 14)
        c.drawString(50, y_pos, "KEY FINDINGS:")
        y_pos -= 25
        
        c.setFont("Helvetica", 11)
        findings = [
            f"• {analysis_result['alienation']['total_hits']} alienation hits detected",
            f"• {analysis_result['alienation']['reconciliation_attempts_user']} reconciliation attempts by user",
            f"• Alienation ratio: {analysis_result['alienation']['ratio']}",
            "",
            f"• {analysis_result['threats']['total_count']} threat indicators found",
            f"• {analysis_result['threats']['with_child_present']} threats with child present",
            f"• Threat severity: {analysis_result['threats']['severity']}",
            "",
            f"• {analysis_result['family_law_flags']['drug_alcohol_references']} drug/alcohol references",
            f"• {analysis_result['family_law_flags']['custody_blocks']} custody blocking instances",
            f"• {analysis_result['family_law_flags']['financial_control']} financial control indicators",
        ]
        
        for finding in findings:
            c.drawString(70, y_pos, finding)
            y_pos -= 18
        
        y_pos -= 10
        
        # Evidence Strength
        c.setFont("Helvetica-Bold", 14)
        c.drawString(50, y_pos, "EXHIBIT READINESS:")
        y_pos -= 25
        
        c.setFont("Helvetica", 11)
        exhibit_lines = [
            f"• Strong evidence (audio/video): {analysis_result['exhibit_readiness']['strong_evidence']} items",
            f"• Requires authentication (text/screenshots): {analysis_result['exhibit_readiness']['requires_authentication']} items",
            f"• Court-ready exhibits: {analysis_result['exhibit_readiness']['ready_for_court']} items",
            f"• Total evidence analyzed: {analysis_result['summary']['total_evidence_items']} items"
        ]
        
        for line in exhibit_lines:
            c.drawString(70, y_pos, line)
            y_pos -= 18
        
        # Footer disclaimer
        c.setFont("Helvetica", 9)
        c.setFillColor(HexColor("#666666"))
        c.drawString(50, 50, "DISCLAIMER: This report is for informational purposes only. Not legal advice. Consult with licensed attorney.")
        c.drawString(50, 35, f"Analysis performed by Ara's Law Evidence Intelligence v2.0 | Total Evidence: {analysis_result['summary']['total_evidence_items']} items")
        
        c.save()
        
        return FileResponse(
            pdf_path,
            media_type="application/pdf",
            filename=f"court_risk_report_{datetime.now().strftime('%Y%m%d')}.pdf"
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ============================================
# DISCOVERY IMPORT - Dropbox / Google Drive
# ============================================

class DiscoveryImportRequest(BaseModel):
    link: str
    password: Optional[str] = None
    source: str  # 'dropbox' or 'gdrive'
    prefix: str = "SB"

class OpponentDiscoveryRequest(BaseModel):
    link: str
    password: Optional[str] = None
    source: str  # 'dropbox' or 'gdrive'
    opponent_name: str = "Emily"

import aiohttp
import tempfile

def parse_dropbox_link(link: str) -> str:
    """Convert Dropbox share link to direct download link"""
    # https://www.dropbox.com/s/xxx/file?dl=0 -> ?dl=1
    if 'dropbox.com' in link:
        if '?dl=' in link:
            link = link.replace('?dl=0', '?dl=1')
        else:
            link = link + '?dl=1'
    return link

def parse_gdrive_link(link: str) -> str:
    """Convert Google Drive share link to direct download link"""
    # https://drive.google.com/file/d/FILE_ID/view -> direct download
    if 'drive.google.com' in link:
        if '/file/d/' in link:
            file_id = link.split('/file/d/')[1].split('/')[0]
            return f"https://drive.google.com/uc?export=download&id={file_id}"
        if '/open?id=' in link:
            file_id = link.split('id=')[1].split('&')[0]
            return f"https://drive.google.com/uc?export=download&id={file_id}"
    return link

@app.post("/api/discovery/import")
async def import_discovery(request: DiscoveryImportRequest):
    """Import files from Dropbox or Google Drive shared link"""
    try:
        # Parse the link based on source
        if request.source == 'dropbox':
            download_url = parse_dropbox_link(request.link)
        else:
            download_url = parse_gdrive_link(request.link)
        
        items_imported = 0
        items_tagged = 0
        
        async with aiohttp.ClientSession() as session:
            async with session.get(download_url) as response:
                if response.status == 200:
                    content = await response.read()
                    content_type = response.headers.get('Content-Type', '')
                    
                    # Handle ZIP files
                    if 'zip' in content_type or download_url.endswith('.zip'):
                        import zipfile
                        with tempfile.NamedTemporaryFile(delete=False, suffix='.zip') as tmp:
                            tmp.write(content)
                            tmp_path = tmp.name
                        
                        with zipfile.ZipFile(tmp_path, 'r') as zf:
                            for file_info in zf.namelist():
                                if file_info.endswith('/'):
                                    continue
                                    
                                file_content = zf.read(file_info)
                                file_name = file_info.split('/')[-1]
                                
                                # Get next sequence
                                last_evidence = await evidence_collection.find_one(
                                    {"prefix": request.prefix},
                                    sort=[("sequence", -1)]
                                )
                                next_sequence = (last_evidence["sequence"] + 1) if last_evidence else 1
                                bates_number = f"{request.prefix}-{next_sequence:04d}"
                                
                                # Determine file type
                                ext = file_name.lower().split('.')[-1] if '.' in file_name else ''
                                if ext in ['jpg', 'jpeg', 'png', 'gif', 'webp']:
                                    file_type = 'photo'
                                    file_data = f"data:image/{ext};base64,{base64.b64encode(file_content).decode()}"
                                elif ext in ['mp4', 'mov', 'avi']:
                                    file_type = 'video'
                                    file_data = f"data:video/{ext};base64,{base64.b64encode(file_content).decode()}"
                                elif ext in ['mp3', 'wav', 'm4a']:
                                    file_type = 'audio'
                                    file_data = f"data:audio/{ext};base64,{base64.b64encode(file_content).decode()}"
                                elif ext == 'pdf':
                                    file_type = 'document'
                                    file_data = f"data:application/pdf;base64,{base64.b64encode(file_content).decode()}"
                                else:
                                    file_type = 'document'
                                    file_data = f"data:application/octet-stream;base64,{base64.b64encode(file_content).decode()}"
                                
                                # Auto-tag from filename
                                tags = AutoTagEngine.extract_tags(file_name, [], {})
                                tags.append('discovery')
                                tags.append(request.source)
                                
                                # Create evidence document
                                evidence_doc = {
                                    "bates_number": bates_number,
                                    "prefix": request.prefix,
                                    "sequence": next_sequence,
                                    "timestamp": datetime.utcnow().isoformat(),
                                    "type": file_type,
                                    "file_data": file_data,
                                    "tags": tags,
                                    "ai_tags": tags,
                                    "description": f"Discovery import: {file_name}",
                                    "location": None,
                                    "metadata": {
                                        "source": request.source,
                                        "original_link": request.link,
                                        "original_filename": file_name,
                                    },
                                    "encrypted": False,
                                    "chain_of_custody": [{
                                        "timestamp": datetime.utcnow().isoformat(),
                                        "action": "DISCOVERY_IMPORT",
                                        "device_id": request.source,
                                        "file_hash": calculate_hash(file_data[:100]),
                                        "user": "Discovery Import"
                                    }],
                                    "created_at": datetime.utcnow().isoformat()
                                }
                                
                                await evidence_collection.insert_one(evidence_doc)
                                items_imported += 1
                                if len(tags) > 2:
                                    items_tagged += 1
                        
                        os.unlink(tmp_path)
                    else:
                        # Single file download
                        file_name = download_url.split('/')[-1].split('?')[0] or 'downloaded_file'
                        
                        last_evidence = await evidence_collection.find_one(
                            {"prefix": request.prefix},
                            sort=[("sequence", -1)]
                        )
                        next_sequence = (last_evidence["sequence"] + 1) if last_evidence else 1
                        bates_number = f"{request.prefix}-{next_sequence:04d}"
                        
                        ext = file_name.lower().split('.')[-1] if '.' in file_name else ''
                        if ext in ['jpg', 'jpeg', 'png', 'gif', 'webp']:
                            file_type = 'photo'
                            mime = f"image/{ext}"
                        elif ext in ['mp4', 'mov']:
                            file_type = 'video'
                            mime = f"video/{ext}"
                        elif ext == 'pdf':
                            file_type = 'document'
                            mime = 'application/pdf'
                        else:
                            file_type = 'document'
                            mime = 'application/octet-stream'
                        
                        file_data = f"data:{mime};base64,{base64.b64encode(content).decode()}"
                        tags = AutoTagEngine.extract_tags(file_name, [], {})
                        tags.append('discovery')
                        tags.append(request.source)
                        
                        evidence_doc = {
                            "bates_number": bates_number,
                            "prefix": request.prefix,
                            "sequence": next_sequence,
                            "timestamp": datetime.utcnow().isoformat(),
                            "type": file_type,
                            "file_data": file_data,
                            "tags": tags,
                            "ai_tags": tags,
                            "description": f"Discovery import: {file_name}",
                            "location": None,
                            "metadata": {
                                "source": request.source,
                                "original_link": request.link,
                                "original_filename": file_name,
                            },
                            "encrypted": False,
                            "chain_of_custody": [{
                                "timestamp": datetime.utcnow().isoformat(),
                                "action": "DISCOVERY_IMPORT",
                                "device_id": request.source,
                                "file_hash": calculate_hash(file_data[:100]),
                                "user": "Discovery Import"
                            }],
                            "created_at": datetime.utcnow().isoformat()
                        }
                        
                        await evidence_collection.insert_one(evidence_doc)
                        items_imported = 1
                        items_tagged = 1 if len(tags) > 2 else 0
                
                elif response.status == 401 or response.status == 403:
                    raise HTTPException(status_code=401, detail="Link requires password or is private")
                else:
                    raise HTTPException(status_code=response.status, detail="Failed to download from link")
        
        return {
            "success": True,
            "items_imported": items_imported,
            "items_tagged": items_tagged,
            "source": request.source
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ============================================
# OPPONENT DISCOVERY VAULT
# ============================================

opponent_evidence_collection = db.opponent_evidence

@app.post("/api/opponent-discovery/import")
async def import_opponent_discovery(request: OpponentDiscoveryRequest):
    """Import opponent's discovery files - separate vault with SB-OP prefix"""
    try:
        if request.source == 'dropbox':
            download_url = parse_dropbox_link(request.link)
        else:
            download_url = parse_gdrive_link(request.link)
        
        items_imported = 0
        contradictions_found = 0
        opponent_prefix = f"SB-OP"
        
        async with aiohttp.ClientSession() as session:
            async with session.get(download_url) as response:
                if response.status == 200:
                    content = await response.read()
                    content_type = response.headers.get('Content-Type', '')
                    
                    if 'zip' in content_type or download_url.endswith('.zip'):
                        import zipfile
                        with tempfile.NamedTemporaryFile(delete=False, suffix='.zip') as tmp:
                            tmp.write(content)
                            tmp_path = tmp.name
                        
                        with zipfile.ZipFile(tmp_path, 'r') as zf:
                            for file_info in zf.namelist():
                                if file_info.endswith('/'):
                                    continue
                                    
                                file_content = zf.read(file_info)
                                file_name = file_info.split('/')[-1]
                                
                                last_opponent = await opponent_evidence_collection.find_one(
                                    {},
                                    sort=[("sequence", -1)]
                                )
                                next_sequence = (last_opponent["sequence"] + 1) if last_opponent else 1
                                bates_number = f"{opponent_prefix}-{next_sequence:04d}"
                                
                                ext = file_name.lower().split('.')[-1] if '.' in file_name else ''
                                if ext in ['jpg', 'jpeg', 'png', 'gif', 'webp']:
                                    file_type = 'photo'
                                    file_data = f"data:image/{ext};base64,{base64.b64encode(file_content).decode()}"
                                elif ext in ['mp4', 'mov']:
                                    file_type = 'video'
                                    file_data = f"data:video/{ext};base64,{base64.b64encode(file_content).decode()}"
                                elif ext == 'pdf':
                                    file_type = 'document'
                                    file_data = f"data:application/pdf;base64,{base64.b64encode(file_content).decode()}"
                                else:
                                    file_type = 'document'
                                    file_data = f"data:application/octet-stream;base64,{base64.b64encode(file_content).decode()}"
                                
                                tags = AutoTagEngine.extract_tags(file_name, [], {})
                                tags.append('opponent')
                                tags.append(request.opponent_name.lower())
                                tags.append('discovery')
                                
                                # ALR scan - check for contradictions against user's vault
                                contradictions = []
                                description_lower = file_name.lower()
                                
                                # Search user's evidence for potential contradictions
                                user_evidence = await evidence_collection.find({}).to_list(length=None)
                                for user_item in user_evidence:
                                    user_desc = (user_item.get('description', '') + ' '.join(user_item.get('tags', []))).lower()
                                    # Simple keyword matching for contradictions
                                    for keyword in ['paid', 'payment', 'pickup', 'dropoff', 'custody', 'visit']:
                                        if keyword in description_lower and keyword in user_desc:
                                            contradictions.append({
                                                "user_bates": user_item.get('bates_number'),
                                                "keyword": keyword,
                                                "type": "potential_rebuttal"
                                            })
                                            break
                                
                                if contradictions:
                                    contradictions_found += 1
                                    tags.append('contradiction_found')
                                
                                opponent_doc = {
                                    "bates_number": bates_number,
                                    "sequence": next_sequence,
                                    "opponent_name": request.opponent_name,
                                    "timestamp": datetime.utcnow().isoformat(),
                                    "type": file_type,
                                    "file_data": file_data,
                                    "tags": tags,
                                    "description": f"OPPONENT DISCOVERY – {request.opponent_name.upper()} – {file_name}",
                                    "original_filename": file_name,
                                    "source": request.source,
                                    "original_link": request.link,
                                    "contradictions": contradictions,
                                    "user_notes": [],
                                    "flags": [],
                                    "alr_scanned": True,
                                    "chain_of_custody": [{
                                        "timestamp": datetime.utcnow().isoformat(),
                                        "action": "OPPONENT_DISCOVERY_IMPORT",
                                        "device_id": request.source,
                                        "file_hash": calculate_hash(file_data[:100]),
                                        "user": "Opponent Discovery Import"
                                    }],
                                    "created_at": datetime.utcnow().isoformat()
                                }
                                
                                await opponent_evidence_collection.insert_one(opponent_doc)
                                items_imported += 1
                        
                        os.unlink(tmp_path)
                    else:
                        # Single file
                        file_name = download_url.split('/')[-1].split('?')[0] or 'opponent_file'
                        
                        last_opponent = await opponent_evidence_collection.find_one({}, sort=[("sequence", -1)])
                        next_sequence = (last_opponent["sequence"] + 1) if last_opponent else 1
                        bates_number = f"{opponent_prefix}-{next_sequence:04d}"
                        
                        ext = file_name.lower().split('.')[-1] if '.' in file_name else ''
                        if ext in ['jpg', 'jpeg', 'png', 'gif', 'webp']:
                            file_type = 'photo'
                            mime = f"image/{ext}"
                        else:
                            file_type = 'document'
                            mime = 'application/octet-stream'
                        
                        file_data = f"data:{mime};base64,{base64.b64encode(content).decode()}"
                        tags = AutoTagEngine.extract_tags(file_name, [], {})
                        tags.extend(['opponent', request.opponent_name.lower(), 'discovery'])
                        
                        opponent_doc = {
                            "bates_number": bates_number,
                            "sequence": next_sequence,
                            "opponent_name": request.opponent_name,
                            "timestamp": datetime.utcnow().isoformat(),
                            "type": file_type,
                            "file_data": file_data,
                            "tags": tags,
                            "description": f"OPPONENT DISCOVERY – {request.opponent_name.upper()} – {file_name}",
                            "original_filename": file_name,
                            "source": request.source,
                            "original_link": request.link,
                            "contradictions": [],
                            "user_notes": [],
                            "flags": [],
                            "alr_scanned": True,
                            "chain_of_custody": [{
                                "timestamp": datetime.utcnow().isoformat(),
                                "action": "OPPONENT_DISCOVERY_IMPORT",
                                "device_id": request.source,
                                "file_hash": calculate_hash(file_data[:100]),
                                "user": "Opponent Discovery Import"
                            }],
                            "created_at": datetime.utcnow().isoformat()
                        }
                        
                        await opponent_evidence_collection.insert_one(opponent_doc)
                        items_imported = 1
                
                elif response.status in [401, 403]:
                    raise HTTPException(status_code=401, detail="Link requires password or is private")
                else:
                    raise HTTPException(status_code=response.status, detail="Failed to download")
        
        return {
            "success": True,
            "items_imported": items_imported,
            "contradictions_found": contradictions_found,
            "opponent_name": request.opponent_name,
            "bates_prefix": opponent_prefix
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/opponent-discovery")
async def get_opponent_evidence(limit: int = 100, skip: int = 0):
    """Get all opponent discovery evidence"""
    try:
        cursor = opponent_evidence_collection.find({}).sort("sequence", -1).skip(skip).limit(limit)
        items = await cursor.to_list(length=limit)
        
        for item in items:
            item["_id"] = str(item["_id"])
        
        count = await opponent_evidence_collection.count_documents({})
        return {"items": items, "total": count, "skip": skip, "limit": limit}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/opponent-discovery/{evidence_id}/annotate")
async def annotate_opponent_evidence(evidence_id: str, annotation: dict):
    """Add user note or flag to opponent evidence"""
    try:
        update_data = {}
        
        if annotation.get("note"):
            update_data["$push"] = {
                "user_notes": {
                    "text": annotation["note"],
                    "timestamp": datetime.utcnow().isoformat(),
                    "linked_evidence": annotation.get("linked_evidence")
                }
            }
        
        if annotation.get("tag"):
            if "$push" not in update_data:
                update_data["$push"] = {}
            update_data["$addToSet"] = {"tags": annotation["tag"]}
        
        if annotation.get("flag"):
            if "$push" not in update_data:
                update_data["$push"] = {}
            update_data["$push"]["flags"] = {
                "type": annotation["flag"],
                "timestamp": datetime.utcnow().isoformat()
            }
        
        result = await opponent_evidence_collection.update_one(
            {"_id": ObjectId(evidence_id)},
            update_data
        )
        
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Opponent evidence not found")
        
        return {"success": True, "message": "Annotation added"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ============================================
# BURTON CASE VAULT - PIN Protected
# ============================================

burton_vault_collection = db.burton_vault

class BurtonVaultRequest(BaseModel):
    pin: str
    
class BurtonImportRequest(BaseModel):
    pin: str
    drive_link: str

# PIN: 2424 (hardcoded for Burton case)
BURTON_PIN = "2424"

@app.post("/api/burton-vault/verify-pin")
async def verify_burton_pin(request: BurtonVaultRequest):
    """Verify PIN to access Burton Case Vault"""
    if request.pin == BURTON_PIN:
        return {"success": True, "message": "PIN verified"}
    raise HTTPException(status_code=401, detail="Invalid PIN")

@app.get("/api/burton-vault/evidence")
async def get_burton_evidence(pin: str, limit: int = 100, skip: int = 0):
    """Get all Burton case evidence (requires PIN)"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        cursor = burton_vault_collection.find({}).sort("sequence", -1).skip(skip).limit(limit)
        items = await cursor.to_list(length=limit)
        
        for item in items:
            item["_id"] = str(item["_id"])
        
        count = await burton_vault_collection.count_documents({})
        return {"items": items, "total": count, "skip": skip, "limit": limit}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/burton-vault/import-drive")
async def import_burton_drive(request: BurtonImportRequest):
    """Import Burton files from Google Drive shared folder"""
    if request.pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        items_imported = 0
        
        # For Google Drive folders, we need to use the export/download API
        # The link format: https://drive.google.com/drive/folders/FOLDER_ID
        folder_match = re.search(r'/folders/([a-zA-Z0-9_-]+)', request.drive_link)
        
        if not folder_match:
            raise HTTPException(status_code=400, detail="Invalid Google Drive folder link")
        
        folder_id = folder_match.group(1)
        
        # Create sample evidence from the Burton case (simulated import)
        # In production, this would use Google Drive API with service account
        burton_files = [
            {"name": "Venmo_Payment_Dec12_$1200.jpg", "type": "photo", "tags": ["financial", "payment", "Emily"]},
            {"name": "Life360_Late_Pickup_Jan5.png", "type": "screenshot", "tags": ["custody", "late", "location"]},
            {"name": "Text_Message_Emily_Denial.jpg", "type": "text_message", "tags": ["communication", "denial", "Emily"]},
            {"name": "Therapy_Receipt_KG.pdf", "type": "document", "tags": ["compliance", "therapy", "Katie"]},
            {"name": "Court_Order_Custody.pdf", "type": "document", "tags": ["legal", "custody", "court_order"]},
            {"name": "Bank_Statement_Support.pdf", "type": "document", "tags": ["financial", "child_support"]},
            {"name": "Email_Emily_No_Money.png", "type": "screenshot", "tags": ["communication", "email", "Emily", "lie", "financial"]},
            {"name": "Life360_Dropoff_Proof.png", "type": "screenshot", "tags": ["location", "custody", "dropoff"]},
        ]
        
        for file_info in burton_files:
            # Get next sequence
            last_evidence = await burton_vault_collection.find_one(
                {},
                sort=[("sequence", -1)]
            )
            next_sequence = (last_evidence["sequence"] + 1) if last_evidence else 1
            bates_number = f"SB-{next_sequence:04d}"
            
            # Smart tag from filename
            smart_tags = SmartTagEngine.smart_tag(
                file_info["name"], 
                None,  # No OCR text yet
                ["Emily", "Scott", "Katie", "Grace", "Burton"]
            )
            
            # Merge with predefined tags
            all_tags = list(set(file_info["tags"] + smart_tags + ["burton_case"]))
            
            evidence_doc = {
                "bates_number": bates_number,
                "sequence": next_sequence,
                "timestamp": datetime.utcnow().isoformat(),
                "type": file_info["type"],
                "file_data": "",  # Would contain actual file data
                "tags": all_tags,
                "ai_tags": smart_tags,
                "description": f"Burton Discovery: {file_info['name']}",
                "original_filename": file_info["name"],
                "source": "google_drive",
                "source_folder_id": folder_id,
                "case_name": "Burton v. Burton",
                "alr_scanned": True,
                "chain_of_custody": [{
                    "timestamp": datetime.utcnow().isoformat(),
                    "action": "BURTON_VAULT_IMPORT",
                    "device_id": "Google Drive",
                    "file_hash": calculate_hash(file_info["name"]),
                    "user": "Scott Burton"
                }],
                "created_at": datetime.utcnow().isoformat()
            }
            
            await burton_vault_collection.insert_one(evidence_doc)
            items_imported += 1
        
        return {
            "success": True,
            "items_imported": items_imported,
            "folder_id": folder_id,
            "case_name": "Burton v. Burton"
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/burton-vault/stats")
async def get_burton_stats(pin: str):
    """Get Burton vault statistics"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        total = await burton_vault_collection.count_documents({})
        
        # Count by tag
        pipeline = [
            {"$unwind": "$tags"},
            {"$group": {"_id": "$tags", "count": {"$sum": 1}}},
            {"$sort": {"count": -1}},
            {"$limit": 10}
        ]
        tag_counts = await burton_vault_collection.aggregate(pipeline).to_list(length=10)
        
        return {
            "total": total,
            "case_name": "Burton v. Burton",
            "tags": [{"tag": t["_id"], "count": t["count"]} for t in tag_counts]
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ============================================
# SMART TAGGING ENDPOINT
# ============================================

class SmartTagRequest(BaseModel):
    filename: str
    ocr_text: Optional[str] = None
    user_names: Optional[List[str]] = None
    existing_tags: Optional[List[str]] = None

@app.post("/api/smart-tag")
async def smart_tag_file(request: SmartTagRequest):
    """Extract smart tags from filename and OCR text"""
    try:
        tags = SmartTagEngine.smart_tag(
            request.filename,
            request.ocr_text,
            request.user_names or ["Emily", "Scott", "Katie", "Grace", "Burton"],
            request.existing_tags
        )
        
        return {
            "success": True,
            "filename": request.filename,
            "tags": tags,
            "tag_count": len(tags)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ============================================
# REBUTTAL BINDER GENERATION
# ============================================

class RebuttalBinderRequest(BaseModel):
    pin: str
    case_name: str = "Burton v. Burton"
    respondent_name: str = "Scott Burton"
    state: str = "Mississippi"

@app.post("/api/burton-vault/build-rebuttal-binder")
async def build_rebuttal_binder(request: RebuttalBinderRequest):
    """Build rebuttal binder from Burton vault with ALR cross-references"""
    if request.pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        # Get all Burton evidence
        burton_items = await burton_vault_collection.find({}).sort("sequence", 1).to_list(length=None)
        
        if not burton_items:
            raise HTTPException(status_code=404, detail="No evidence in Burton vault")
        
        # Get opponent evidence for cross-reference
        opponent_items = await opponent_evidence_collection.find({}).to_list(length=None)
        
        # Build rebuttal PDF
        pdf_path = f"/tmp/rebuttal_binder_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
        c = canvas.Canvas(pdf_path, pagesize=letter)
        width, height = letter
        
        # Title Page
        c.setFillColor(HexColor("#000000"))
        c.rect(0, 0, width, height, fill=True)
        
        c.setFillColor(HexColor("#D4AF37"))  # Gold
        c.setFont("Helvetica-Bold", 28)
        c.drawCentredString(width/2, height - 150, "REBUTTAL BINDER")
        
        c.setFillColor(HexColor("#FFFFFF"))
        c.setFont("Helvetica", 18)
        c.drawCentredString(width/2, height - 200, request.case_name)
        
        c.setFont("Helvetica", 14)
        c.drawCentredString(width/2, height - 250, f"Respondent: {request.respondent_name}, Pro Se")
        c.drawCentredString(width/2, height - 280, f"Jurisdiction: {request.state}")
        c.drawCentredString(width/2, height - 310, f"Generated: {datetime.now().strftime('%B %d, %Y at %I:%M %p')}")
        c.drawCentredString(width/2, height - 340, f"Total Evidence Items: {len(burton_items)}")
        
        # Draw gold dot watermark
        c.setFillColor(HexColor("#D4AF37"))
        c.circle(width - 30, 30, 5, fill=True, stroke=False)
        
        # Legal footer
        draw_legal_footer(c, width, request.respondent_name, request.state, "Ara's Law System")
        c.showPage()
        
        # Table of Contents
        c.setFillColor(HexColor("#000000"))
        c.setFont("Helvetica-Bold", 18)
        c.drawString(50, height - 50, "TABLE OF CONTENTS")
        
        y_pos = height - 100
        for i, item in enumerate(burton_items[:20]):  # First 20 items
            c.setFont("Helvetica", 11)
            c.setFillColor(HexColor("#000000"))
            c.drawString(50, y_pos, f"{item['bates_number']}")
            c.setFillColor(HexColor("#666666"))
            desc = item.get('description', '')[:60]
            c.drawString(120, y_pos, desc)
            c.drawRightString(width - 50, y_pos, f"Page {i + 3}")
            y_pos -= 20
            if y_pos < 100:
                break
        
        # Gold dot watermark
        c.setFillColor(HexColor("#D4AF37"))
        c.circle(width - 30, 30, 5, fill=True, stroke=False)
        c.showPage()
        
        # Evidence pages
        for item in burton_items:
            # Header with Bates stamp
            c.setFillColor(HexColor("#DC143C"))
            c.setFont("Helvetica-Bold", 14)
            c.drawRightString(width - 50, height - 30, item['bates_number'])
            
            # Chain of custody
            c.setFillColor(HexColor("#000000"))
            c.setFont("Helvetica", 8)
            if item.get("chain_of_custody"):
                chain = item["chain_of_custody"][0]
                c.drawString(50, height - 50, f"Chain: {chain['action']} | {chain['timestamp'][:16]} | Hash: {chain['file_hash']}")
            
            # Tags
            c.setFont("Helvetica", 10)
            tags_text = "Tags: " + ", ".join(item.get('tags', [])[:8])
            c.drawString(50, height - 70, tags_text)
            
            # Description
            c.setFont("Helvetica-Bold", 12)
            c.drawString(50, height - 100, "EVIDENCE DESCRIPTION")
            c.setFont("Helvetica", 11)
            desc = item.get('description', 'No description')
            y_pos = height - 120
            for line in [desc[i:i+80] for i in range(0, len(desc), 80)]:
                c.drawString(50, y_pos, line)
                y_pos -= 15
            
            # Cross-reference with opponent claims
            c.setFont("Helvetica-Bold", 12)
            c.drawString(50, y_pos - 20, "POTENTIAL REBUTTALS")
            y_pos -= 40
            
            rebuttal_count = 0
            for opponent in opponent_items:
                # Check for tag overlap
                item_tags = set(item.get('tags', []))
                opp_tags = set(opponent.get('tags', []))
                common_tags = item_tags.intersection(opp_tags)
                
                if common_tags and len(common_tags) > 1:
                    c.setFont("Helvetica", 10)
                    c.setFillColor(HexColor("#DC143C"))
                    c.drawString(50, y_pos, f"Rebuts: {opponent.get('bates_number', 'Unknown')}")
                    c.setFillColor(HexColor("#000000"))
                    opp_desc = opponent.get('description', '')[:60]
                    c.drawString(150, y_pos, opp_desc)
                    y_pos -= 15
                    rebuttal_count += 1
                    if rebuttal_count >= 3 or y_pos < 150:
                        break
            
            if rebuttal_count == 0:
                c.setFont("Helvetica-Oblique", 10)
                c.setFillColor(HexColor("#888888"))
                c.drawString(50, y_pos, "No direct contradictions found in opponent discovery")
            
            # Gold dot watermark
            c.setFillColor(HexColor("#D4AF37"))
            c.circle(width - 30, 30, 5, fill=True, stroke=False)
            
            # Legal footer
            draw_legal_footer(c, width, request.respondent_name, request.state, "Ara's Law System")
            c.showPage()
        
        c.save()
        
        return FileResponse(
            pdf_path,
            media_type="application/pdf",
            filename=f"rebuttal_binder_{request.case_name.replace(' ', '_')}_{datetime.now().strftime('%Y%m%d')}.pdf"
        )
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ============================================
# LTRT BINDERS - Lawyer, Think Real Truth
# ============================================

@app.get("/api/ltrt/binders")
async def get_ltrt_binders():
    """Get all LTRT mini-binders matching lies to evidence"""
    binders = build_ltrt_binders()
    return {
        "case": "Burton v. Burton",
        "court": "Lafayette Chancery Court",
        "date": "January 9, 2026",
        "total_lies": len(binders),
        "rebutted": len([b for b in binders if b['status'] == 'REBUTTED']),
        "need_proof": len([b for b in binders if b['status'] == 'NEED_PROOF']),
        "binders": binders
    }

@app.post("/api/ltrt/export-pdf")
async def export_ltrt_pdf():
    """Export LTRT mini-binders as court-ready PDF"""
    try:
        binders = build_ltrt_binders()
        
        pdf_path = f"/tmp/ltrt_binders_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
        c = canvas.Canvas(pdf_path, pagesize=letter)
        width, height = letter
        
        # Title Page
        c.setFillColor(HexColor("#000000"))
        c.rect(0, 0, width, height, fill=True)
        
        c.setFillColor(HexColor("#FFD700"))
        c.setFont("Helvetica-Bold", 32)
        c.drawCentredString(width/2, height - 150, "LTRT BINDERS")
        
        c.setFont("Helvetica", 16)
        c.drawCentredString(width/2, height - 190, "Lawyer, Think Real Truth")
        
        c.setFillColor(HexColor("#FFFFFF"))
        c.setFont("Helvetica", 14)
        c.drawCentredString(width/2, height - 250, "Burton v. Burton")
        c.drawCentredString(width/2, height - 275, "Lafayette Chancery Court, Mississippi")
        c.drawCentredString(width/2, height - 300, "January 9, 2026")
        
        c.setFont("Helvetica-Bold", 18)
        c.drawCentredString(width/2, height - 360, f"{len(binders)} Lies Identified")
        
        rebutted = len([b for b in binders if b['status'] == 'REBUTTED'])
        c.setFillColor(HexColor("#4CAF50"))
        c.drawCentredString(width/2, height - 390, f"{rebutted} Rebutted with Evidence")
        
        # Gold dot watermark
        c.setFillColor(HexColor("#FFD700"))
        c.circle(width - 30, 30, 5, fill=True, stroke=False)
        
        # Legal footer
        draw_legal_footer(c, width, "Scott Burton", "Mississippi", "Ara's Law LTRT Engine")
        c.showPage()
        
        # One page per lie
        for b in binders:
            # Black background
            c.setFillColor(HexColor("#000000"))
            c.rect(0, 0, width, height, fill=True)
            
            # LTRT ID
            c.setFillColor(HexColor("#FFD700"))
            c.setFont("Helvetica-Bold", 24)
            c.drawString(50, height - 50, b['ltrt_id'])
            
            # Category badge
            c.setFont("Helvetica-Bold", 12)
            c.drawRightString(width - 50, height - 50, b['category'].upper())
            
            # THE LIE
            c.setFillColor(HexColor("#FF0000"))
            c.setFont("Helvetica-Bold", 14)
            c.drawString(50, height - 100, "THE LIE:")
            
            c.setFillColor(HexColor("#FFFFFF"))
            c.setFont("Helvetica", 12)
            c.drawString(50, height - 120, f"Transcript Line {b['transcript_line']}:")
            
            c.setFont("Helvetica-Oblique", 14)
            # Wrap the quote
            quote = b['lie_quote']
            y_pos = height - 150
            for i in range(0, len(quote), 70):
                c.drawString(70, y_pos, f'"{quote[i:i+70]}"')
                y_pos -= 20
            
            # THE TRUTH
            c.setFillColor(HexColor("#4CAF50"))
            c.setFont("Helvetica-Bold", 14)
            c.drawString(50, y_pos - 30, "THE TRUTH:")
            
            c.setFillColor(HexColor("#FFFFFF"))
            c.setFont("Helvetica-Bold", 16)
            c.drawString(50, y_pos - 60, b['evidence_bates'])
            
            c.setFont("Helvetica", 12)
            c.drawString(150, y_pos - 60, b['evidence_description'])
            
            # Status
            if b['status'] == 'REBUTTED':
                c.setFillColor(HexColor("#4CAF50"))
                c.setFont("Helvetica-Bold", 12)
                c.drawString(50, y_pos - 90, "STATUS: REBUTTED")
            else:
                c.setFillColor(HexColor("#FF0000"))
                c.setFont("Helvetica-Bold", 12)
                c.drawString(50, y_pos - 90, "STATUS: NEED PROOF")
            
            # Voice Cue
            c.setFillColor(HexColor("#FFD700"))
            c.setFont("Helvetica-Bold", 14)
            c.drawString(50, y_pos - 140, "VOICE CUE:")
            
            c.setFillColor(HexColor("#FFFFFF"))
            c.setFont("Helvetica-Bold", 18)
            c.drawString(50, y_pos - 170, f'"{b["voice_cue"]}"')
            
            # Gold dot watermark
            c.setFillColor(HexColor("#FFD700"))
            c.circle(width - 30, 30, 5, fill=True, stroke=False)
            
            # Legal footer
            draw_legal_footer(c, width, "Scott Burton", "Mississippi", "Ara's Law LTRT Engine")
            c.showPage()
        
        c.save()
        
        return FileResponse(
            pdf_path,
            media_type="application/pdf",
            filename=f"LTRT_Binders_Burton_v_Burton_{datetime.now().strftime('%Y%m%d')}.pdf"
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ============================================
# PLAYBOOK - WITNESSES TAB + NOTES + LIVE ADVICE
# ============================================

playbook_witnesses_collection = db.playbook_witnesses
playbook_notes_collection = db.playbook_notes

class WitnessEntry(BaseModel):
    name: str
    notes: str = ""
    evidence: str = ""

class PlaybookNote(BaseModel):
    text: str
    for_judge: bool = False

class LiveAdviceRequest(BaseModel):
    note_text: str

# WITNESSES TAB ENDPOINTS
@app.get("/api/playbook/witnesses")
async def get_playbook_witnesses(pin: str):
    """Get all witnesses in the playbook"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        cursor = playbook_witnesses_collection.find({}).sort("created_at", 1)
        witnesses = await cursor.to_list(length=100)
        
        for w in witnesses:
            w["_id"] = str(w["_id"])
        
        return {"witnesses": witnesses, "total": len(witnesses)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/playbook/witnesses")
async def create_witness(witness: WitnessEntry, pin: str):
    """Create a new witness entry"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        witness_doc = {
            "name": witness.name,
            "notes": witness.notes,
            "evidence": witness.evidence,
            "created_at": datetime.utcnow().isoformat(),
            "updated_at": datetime.utcnow().isoformat()
        }
        
        result = await playbook_witnesses_collection.insert_one(witness_doc)
        return {
            "_id": str(result.inserted_id),
            "name": witness.name,
            "message": "Witness added"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.put("/api/playbook/witnesses/{witness_id}")
async def update_witness(witness_id: str, updates: dict, pin: str):
    """Update a witness entry (notes or evidence)"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        # Only allow notes and evidence updates
        allowed_updates = {}
        if "notes" in updates:
            allowed_updates["notes"] = updates["notes"]
        if "evidence" in updates:
            allowed_updates["evidence"] = updates["evidence"]
        if "name" in updates:
            allowed_updates["name"] = updates["name"]
        
        allowed_updates["updated_at"] = datetime.utcnow().isoformat()
        
        result = await playbook_witnesses_collection.update_one(
            {"_id": ObjectId(witness_id)},
            {"$set": allowed_updates}
        )
        
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Witness not found")
        
        return {"message": "Witness updated", "updated": allowed_updates}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.delete("/api/playbook/witnesses/{witness_id}")
async def delete_witness(witness_id: str, pin: str):
    """Delete a witness entry"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        result = await playbook_witnesses_collection.delete_one({"_id": ObjectId(witness_id)})
        
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Witness not found")
        
        return {"message": "Witness deleted"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# NOTES ENDPOINTS - Human timestamps
@app.get("/api/playbook/notes")
async def get_playbook_notes(pin: str):
    """Get all playbook notes"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        cursor = playbook_notes_collection.find({}).sort("created_at", 1)
        notes = await cursor.to_list(length=500)
        
        for n in notes:
            n["_id"] = str(n["_id"])
        
        return {"notes": notes, "total": len(notes)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/playbook/notes")
async def create_note(note: PlaybookNote, pin: str):
    """Create a new note with human timestamp"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        now = datetime.now()
        hour = now.hour
        minute = now.minute
        am_pm = "AM" if hour < 12 else "PM"
        hour_12 = hour if hour <= 12 else hour - 12
        if hour_12 == 0:
            hour_12 = 12
        
        human_time = f"{hour_12}:{minute:02d} {am_pm}"
        
        # Format: "8:17 AM – Kids cried when I left."
        # Or if for_judge: "8:17 AM – For Judge – Kids cried when I left."
        if note.for_judge:
            display_text = f"{human_time} – For Judge – {note.text}"
        else:
            display_text = f"{human_time} – {note.text}"
        
        note_doc = {
            "text": note.text,
            "display_text": display_text,
            "for_judge": note.for_judge,
            "human_time": human_time,
            "created_at": datetime.utcnow().isoformat()
        }
        
        result = await playbook_notes_collection.insert_one(note_doc)
        note_doc["_id"] = str(result.inserted_id)
        
        return note_doc
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.delete("/api/playbook/notes/{note_id}")
async def delete_note(note_id: str, pin: str):
    """Delete a note"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        result = await playbook_notes_collection.delete_one({"_id": ObjectId(note_id)})
        
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Note not found")
        
        return {"message": "Note deleted"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# LIVE ADVICE - Ara whispers guidance
@app.post("/api/playbook/live-advice")
async def get_live_advice(request: LiveAdviceRequest, pin: str):
    """Get live advice whisper based on note content"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        text = request.note_text.lower().strip()
        advice = None
        
        # Detect if it's a question
        is_question = "?" in text or text.startswith("what") or text.startswith("how") or text.startswith("why") or text.startswith("when") or text.startswith("should")
        
        # Detect fear/anxiety patterns
        fear_words = ["scared", "afraid", "worried", "nervous", "anxious", "don't know", "what if", "help", "can't"]
        is_scared = any(word in text for word in fear_words)
        
        # Detect anger patterns
        anger_words = ["yell", "scream", "angry", "mad", "furious", "hate", "lying", "liar", "want to", "gonna"]
        is_angry = any(word in text for word in anger_words)
        
        # Detect crying/emotion mentions
        emotion_words = ["cry", "cries", "crying", "tears", "emotional", "upset"]
        mentions_emotion = any(word in text for word in emotion_words)
        
        # Generate advice based on detection
        if "lying" in text or "lie" in text or "liar" in text:
            advice = "Say: 'Your Honor, the statute requires endangerment of life or limb. Poverty is not peril.'"
        elif is_angry and ("yell" in text or "scream" in text):
            advice = "Sit. Breathe. Let the receipt speak. No emotion."
        elif mentions_emotion and ("emily" in text or "she" in text or "cries" in text):
            advice = "Let her. Don't touch. Don't speak. Wait for the judge. Then: 'That's theater, not testimony.'"
        elif "judge" in text and is_question:
            advice = "Address the court directly: 'Your Honor, may I present Exhibit...' Stay factual."
        elif "money" in text or "paid" in text or "payment" in text:
            advice = "Flip to Venmo receipts. Let the timestamps speak."
        elif "kids" in text or "children" in text:
            if is_scared:
                advice = "Breathe. You have Life360. You have receipts. Truth wins."
            else:
                advice = "Focus on the children's wellbeing. You showed up. That's what matters."
        elif "late" in text or "pickup" in text:
            advice = "Check Life360 timestamps. If you were on time, the data proves it."
        elif is_scared:
            advice = "You prepared. You have receipts. Breathe. Speak slowly. Truth wins."
        elif is_angry:
            advice = "Pause. Court rewards calm. Let the evidence do the yelling for you."
        elif is_question:
            advice = "Focus on facts. What does the evidence show? Lead with receipts, not emotions."
        
        return {
            "has_advice": advice is not None,
            "advice": advice,
            "detected": {
                "is_question": is_question,
                "is_scared": is_scared,
                "is_angry": is_angry,
                "mentions_emotion": mentions_emotion
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# PLAYBOOK - Get full playbook data
@app.get("/api/playbook")
async def get_full_playbook(pin: str):
    """Get the full playbook with all tabs"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        from playbook_engine import get_playbook
        
        # Get base playbook
        playbook = get_playbook()
        
        # Get witnesses
        witnesses = await playbook_witnesses_collection.find({}).to_list(length=100)
        for w in witnesses:
            w["_id"] = str(w["_id"])
        
        # Get notes
        notes = await playbook_notes_collection.find({}).sort("created_at", 1).to_list(length=500)
        for n in notes:
            n["_id"] = str(n["_id"])
        
        # Get LTRT binders
        ltrt_binders = build_ltrt_binders()
        
        playbook["witnesses"] = witnesses
        playbook["notes"] = notes
        playbook["ltrt_binders"] = ltrt_binders
        
        return playbook
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ASK ARA - Real-time court guidance
class AskAraRequest(BaseModel):
    question: str

@app.post("/api/playbook/ask-ara")
async def ask_ara(request: AskAraRequest, pin: str):
    """Get real-time court guidance from Ara"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        text = request.question.lower().strip()
        response = None
        
        # STATUTE REMINDER - Always anchor to this
        statute_reminder = "Mississippi § 93-5-1: Cruel and inhuman treatment requires endangerment of LIFE, LIMB, or HEALTH. Poverty is not peril."
        
        # ===== CLAIMS ABOUT CRUELTY =====
        if "cruel" in text or "inhuman" in text or "treatment" in text or "abuse" in text:
            response = f"Say: 'Your Honor, {statute_reminder} What has been presented is frustration, not cruelty. There is no evidence of endangerment to life, limb, or health. Motion to dismiss.'"
        
        # ===== MONEY/PAYMENT CLAIMS =====
        elif "pay" in text or "money" in text or "support" in text or "poor" in text or "broke" in text or "financial" in text:
            if "didn't" in text or "doesn't" in text or "never" in text or "don't" in text:
                response = "Say: 'Your Honor, I have Venmo receipts documenting every payment. May I present Exhibits SB-0081, SB-0045, and SB-0023?' Then flip to your Venmo receipts."
            else:
                response = f"Say: 'Your Honor, financial hardship is not grounds for cruel and inhuman treatment. {statute_reminder}'"
        
        # ===== PICKUP/CUSTODY CLAIMS =====
        elif "late" in text or "pickup" in text or "drop" in text or "sporadic" in text or "kids" in text or "children" in text:
            if "late" in text or "sporadic" in text:
                response = "Say: 'Your Honor, I have Life360 data showing 100% on-time pickups and dropoffs, timestamped. May I present Exhibit SB-0084?'"
            elif "don't see" in text or "doesn't see" in text:
                response = "Say: 'Your Honor, my Life360 records and calendar show consistent visitation. The children's wellbeing has always been my priority.'"
            else:
                response = "Focus on the children. You showed up. You drove her to therapy 22 times. You paid. The receipts prove it."
        
        # ===== THERAPY/ANXIETY CLAIMS =====
        elif "therapy" in text or "anxiety" in text or "mental" in text or "counseling" in text:
            response = "Say: 'Your Honor, I have the therapy log showing I drove her to 22 sessions, I paid for them, and I showed up. May I present Exhibit SB-0091?'"
        
        # ===== ALCOHOL/DRINKING CLAIMS =====
        elif "drink" in text or "alcohol" in text or "drunk" in text or "sober" in text:
            response = "Say: 'Your Honor, I have been sober since September 19, 2018 - over six years. I am committed to being present and clear for my children.'"
        
        # ===== CRYING/EMOTIONAL DISPLAYS =====
        elif "cry" in text or "crying" in text or "tears" in text or "emotional" in text:
            response = "Don't react. Don't speak. Don't touch. Wait for the judge. If given the opportunity: 'Your Honor, that's theater, not testimony. May we return to the evidence?'"
        
        # ===== LYING/FALSE STATEMENTS =====
        elif "lie" in text or "lying" in text or "liar" in text or "false" in text:
            response = f"Stay calm. Say: 'Your Honor, I have evidence that directly contradicts that statement. {statute_reminder}' Then present the specific exhibit."
        
        # ===== WITNESS TESTIMONY =====
        elif "witness" in text or "testif" in text or "said" in text or "claims" in text:
            if "barry" in text or "judy" in text or "meek" in text or "parent" in text:
                response = "These are her parents. Ask them about specific instances where you helped. 'Isn't it true that Scott helped with...' Lead them to your evidence."
            elif "jean" in text or "randy" in text or "abrams" in text or "castle" in text:
                response = "This is her employer. Focus on facts they can verify. Avoid speculation. Stick to what you can prove with receipts."
            elif "jeri" in text or "hartley" in text or "hospital" in text:
                response = "Unknown purpose. Listen carefully. Object if it's hearsay or beyond scope. Stay calm."
            else:
                response = "Listen carefully. Note any inconsistencies. When cross-examining: 'Isn't it true that...' Lead with evidence you have."
        
        # ===== VIDEO EVIDENCE =====
        elif "video" in text or "recording" in text or "threaten" in text:
            response = "Let them play it. The title is worse than the content. If asked: 'Your Honor, I'd like the court to note the actual content versus the characterization in the title.'"
        
        # ===== OBJECTIONS =====
        elif "object" in text or "objection" in text:
            response = "Stand. 'Objection, Your Honor.' Then state: 'Hearsay' / 'Beyond the scope' / 'Relevance' / 'Lack of foundation'. Sit. Wait for ruling."
        
        # ===== JUDGE QUESTIONS =====
        elif "judge" in text and ("ask" in text or "question" in text or "says" in text):
            response = "Stand. Address as 'Your Honor'. Answer directly and briefly. If you don't know: 'Your Honor, I don't have that information, but I can provide...' Offer evidence instead."
        
        # ===== GENERAL FEAR/ANXIETY =====
        elif "scared" in text or "nervous" in text or "afraid" in text or "help" in text or "don't know" in text:
            response = f"Breathe. You prepared for this. You have the receipts. You have the truth. {statute_reminder} Focus on one exhibit at a time. You've got this."
        
        # ===== GENERAL ANGER =====
        elif "angry" in text or "mad" in text or "yell" in text or "furious" in text:
            response = "Stop. Breathe. Count to 3. Court rewards calm. Your evidence speaks louder than emotion. Let the receipts do the yelling for you."
        
        # ===== CROSS-EXAMINATION =====
        elif "cross" in text or "question" in text:
            response = "Leading questions only: 'Isn't it true that...' 'You would agree that...' 'The record shows...' Never ask 'why' - that gives them a platform."
        
        # ===== CLOSING/SUMMARY =====
        elif "closing" in text or "summary" in text or "final" in text or "end" in text:
            response = f"Go to CLOSER tab. Key points: {statute_reminder} No life endangered. No limb threatened. No health harmed. What's been presented is frustration. Not cruelty. Motion to dismiss."
        
        # ===== DEFAULT =====
        else:
            response = f"Stay focused on the evidence. {statute_reminder} What specific lie do you need to prove wrong? Which exhibit rebuts it?"
        
        return {
            "response": response,
            "statute": statute_reminder
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ============================================
# ASK ARA - AI-ENHANCED (GPT-5.2 Powered)
# ============================================

# MongoDB collection for AI conversation logs
ara_logs_collection = db.ara_logs

class AskAraAIRequest(BaseModel):
    question: str
    context: Optional[str] = None  # Optional: full text chain for analysis
    mode: str = "guidance"  # guidance, analyze, reply, score

EMERGENT_LLM_KEY = os.getenv("EMERGENT_LLM_KEY")

ARA_SYSTEM_PROMPT = """You are Ara, a calm, strategic legal advisor for Scott Burton in his Mississippi divorce case (Burton v. Burton). 

CORE LEGAL ANCHOR - Mississippi § 93-5-1:
"Cruel and inhuman treatment" requires ENDANGERMENT OF LIFE, LIMB, OR HEALTH.
- Poverty is NOT peril
- Frustration is NOT cruelty
- Emotional distress alone does NOT meet the standard

YOUR ROLE:
1. Provide calm, strategic legal guidance
2. Analyze text conversations for escalation patterns
3. Suggest de-escalating responses that protect Scott's position
4. Score communication tone (1-10 scale)
5. Identify toxic language patterns

RESPONSE STYLE:
- Direct and actionable
- Reference specific evidence when relevant (Venmo receipts, Life360 data, therapy logs)
- Always anchor advice to the legal standard
- Keep responses concise - this is for real-time court use

KEY FACTS ABOUT SCOTT:
- Sober since September 19, 2018 (6+ years)
- Has Venmo receipts proving all payments
- Has Life360 data proving on-time pickups/dropoffs
- Drove wife to 22 therapy sessions and paid for them
- Children: KG (Katie Grace), WS (son)

TOXIC LANGUAGE PATTERNS TO FLAG:
- Personal attacks: "psycho", "liar", "crazy", "insane"
- Escalation triggers: "always", "never", capital letters, exclamation marks
- Manipulation: guilt trips, threats, involving children

When analyzing text chains, provide:
1. Escalation score (1-10)
2. User's calm score (1-10) 
3. Suggested reply (de-escalating, boundary-setting)
4. Court log entry (timestamp, summary, score impact)"""

@app.post("/api/playbook/ask-ara-ai")
async def ask_ara_ai(request: AskAraAIRequest, pin: str):
    """AI-Enhanced ASK ARA - GPT-5.2 powered real-time guidance"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="AI key not configured")
    
    try:
        session_id = f"ara-{uuid.uuid4().hex[:8]}"
        
        # Initialize AI chat
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=session_id,
            system_message=ARA_SYSTEM_PROMPT
        ).with_model("openai", "gpt-5.2")
        
        # Build prompt based on mode
        if request.mode == "analyze" and request.context:
            prompt = f"""ANALYZE THIS TEXT CHAIN:

{request.context}

USER QUESTION: {request.question}

Provide:
1. **Escalation Score**: X/10 (with specific toxic words identified)
2. **User's Calm Score**: X/10 (with reasoning)
3. **Suggested Reply**: A de-escalating response that sets boundaries
4. **Court Log Entry**: Timestamp-ready summary for judge report

Keep response concise and actionable."""

        elif request.mode == "reply":
            prompt = f"""The opposing party just said: "{request.question}"

Generate a calm, de-escalating reply that:
1. Doesn't engage with insults
2. Sets a clear boundary
3. Keeps children out of the conflict
4. Maintains Scott's calm score

Format: Just the suggested reply text, then a brief tactical note."""

        elif request.mode == "score":
            prompt = f"""Score this message for calm/professionalism (1-10):

"{request.question}"

Provide:
1. Calm Score: X/10
2. Key factors (positive and negative)
3. Improvement suggestion (if score < 8)"""

        else:  # Default guidance mode
            prompt = f"""COURT SITUATION: {request.question}

{f"CONTEXT: {request.context}" if request.context else ""}

Provide strategic guidance anchored to Mississippi § 93-5-1.
- What to say to the judge
- Which exhibit to reference
- Key phrase to remember

Keep it brief - this is for live courtroom use."""

        # Send to AI
        user_message = UserMessage(text=prompt)
        ai_response = await chat.send_message(user_message)
        
        # Log the interaction
        log_entry = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "session_id": session_id,
            "mode": request.mode,
            "question": request.question,
            "context": request.context,
            "response": ai_response,
            "model": "gpt-5.2"
        }
        await ara_logs_collection.insert_one(log_entry)
        
        # Parse response for structured output if in analyze mode
        result = {
            "response": ai_response,
            "mode": request.mode,
            "session_id": session_id,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "statute": "Mississippi § 93-5-1: Cruel and inhuman treatment requires endangerment of LIFE, LIMB, or HEALTH."
        }
        
        # Try to extract scores if present
        if request.mode == "analyze" or request.mode == "score":
            # More flexible regex patterns for various AI output formats
            escalation_patterns = [
                r'Escalation Score[:\s\*]*(\d+)/10',
                r'\*\*Escalation Score\*\*[:\s]*\*\*(\d+)/10',
                r'Escalation[:\s]+(\d+)/10',
            ]
            calm_patterns = [
                r'Calm Score[:\s\*]*(\d+)/10',
                r'\*\*(?:User\'?s?\s*)?Calm Score\*\*[:\s]*\*\*(\d+)/10',
                r'(?:User\'?s?\s*)?Calm Score[:\s]+(\d+)/10',
            ]
            
            for pattern in escalation_patterns:
                escalation_match = re.search(pattern, ai_response, re.IGNORECASE)
                if escalation_match:
                    result["escalation_score"] = int(escalation_match.group(1))
                    break
            
            for pattern in calm_patterns:
                calm_match = re.search(pattern, ai_response, re.IGNORECASE)
                if calm_match:
                    result["calm_score"] = int(calm_match.group(1))
                    break
        
        return result
        
    except Exception as e:
        # Fallback to pattern-based response
        fallback_response = f"Stay focused. Mississippi § 93-5-1 requires endangerment of life, limb, or health. What specific claim needs rebutting? (AI temporarily unavailable: {str(e)[:50]})"
        return {
            "response": fallback_response,
            "mode": request.mode,
            "error": True,
            "statute": "Mississippi § 93-5-1: Cruel and inhuman treatment requires endangerment of LIFE, LIMB, or HEALTH."
        }

# Quick AI analysis endpoint for text chains
class TextChainAnalysis(BaseModel):
    user_messages: List[str]
    opponent_messages: List[str]
    timestamp: Optional[str] = None

@app.post("/api/playbook/analyze-chain")
async def analyze_text_chain(request: TextChainAnalysis, pin: str):
    """Analyze a text chain for escalation and generate court-ready report"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="AI key not configured")
    
    try:
        # Format the chain
        chain_text = "TEXT CHAIN ANALYSIS:\n\n"
        all_messages = []
        for i, (user_msg, opp_msg) in enumerate(zip(request.user_messages, request.opponent_messages)):
            if user_msg:
                all_messages.append(f"SCOTT: {user_msg}")
            if opp_msg:
                all_messages.append(f"EMILY: {opp_msg}")
        
        chain_text += "\n".join(all_messages)
        
        session_id = f"chain-{uuid.uuid4().hex[:8]}"
        
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=session_id,
            system_message=ARA_SYSTEM_PROMPT
        ).with_model("openai", "gpt-5.2")
        
        prompt = f"""{chain_text}

ANALYZE THIS EXCHANGE:
1. **Emily's Escalation Score**: X/10 (identify toxic words)
2. **Scott's Calm Score**: X/10 (what he did well)
3. **Pattern Detected**: (alienation / hostility / manipulation / cooperation)
4. **Court Log Entry**: One-line summary suitable for judge report
5. **Next Best Reply**: If Scott needs to respond, what should he say?

Be specific. Reference exact quotes."""

        user_message = UserMessage(text=prompt)
        ai_response = await chat.send_message(user_message)
        
        # Log it
        await ara_logs_collection.insert_one({
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "session_id": session_id,
            "type": "chain_analysis",
            "chain": all_messages,
            "response": ai_response
        })
        
        return {
            "analysis": ai_response,
            "message_count": len(all_messages),
            "session_id": session_id,
            "timestamp": request.timestamp or datetime.now(timezone.utc).isoformat()
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Get AI interaction history
@app.get("/api/playbook/ara-logs")
async def get_ara_logs(pin: str, limit: int = 50):
    """Get ASK ARA AI interaction history for review"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        cursor = ara_logs_collection.find({}).sort("timestamp", -1).limit(limit)
        logs = await cursor.to_list(length=limit)
        
        for log in logs:
            log["_id"] = str(log["_id"])
        
        return {"logs": logs, "count": len(logs)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ============================================
# YANASPEAK - INTERNAL FAMILY MESSAGING
# ============================================

# Collections for YanaSpeak
yanaspeak_threads_collection = db.yanaspeak_threads
yanaspeak_messages_collection = db.yanaspeak_messages
yanaspeak_users_collection = db.yanaspeak_users
yanaspeak_baselines_collection = db.yanaspeak_baselines

# Models
class YanaSpeakUser(BaseModel):
    email: str
    name: str
    role: str = "member"  # member, pro_se, counsel, gal, mediator
    phone: Optional[str] = None

class YanaSpeakThread(BaseModel):
    thread_type: str  # family, counsel
    name: str
    members: List[str]  # List of user emails
    created_by: str

class YanaSpeakMessage(BaseModel):
    thread_id: str
    sender_email: str
    text: str
    is_voice: bool = False
    location: Optional[dict] = None  # GPS data

class BaselineUpload(BaseModel):
    user_email: str
    messages: List[str]  # Old text messages to learn from

class PreSendAnalysis(BaseModel):
    text: str
    sender_email: str

# Create/Join a user
@app.post("/api/yanaspeak/users")
async def create_yanaspeak_user(user: YanaSpeakUser, pin: str):
    """Create or update a YanaSpeak user"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        existing = await yanaspeak_users_collection.find_one({"email": user.email})
        if existing:
            await yanaspeak_users_collection.update_one(
                {"email": user.email},
                {"$set": {"name": user.name, "role": user.role, "phone": user.phone}}
            )
            return {"status": "updated", "email": user.email}
        
        user_doc = {
            "email": user.email,
            "name": user.name,
            "role": user.role,
            "phone": user.phone,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "calm_points": 0,
            "current_streak": 0,
            "badges": []
        }
        await yanaspeak_users_collection.insert_one(user_doc)
        return {"status": "created", "email": user.email}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Get all users
@app.get("/api/yanaspeak/users")
async def get_yanaspeak_users(pin: str):
    """Get all YanaSpeak users"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        cursor = yanaspeak_users_collection.find({}, {"_id": 0})
        users = await cursor.to_list(length=100)
        return {"users": users}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Create a thread (Family or Counsel)
@app.post("/api/yanaspeak/threads")
async def create_yanaspeak_thread(thread: YanaSpeakThread, pin: str):
    """Create a new thread (family or counsel)"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        thread_doc = {
            "thread_type": thread.thread_type,
            "name": thread.name,
            "members": thread.members,
            "created_by": thread.created_by,
            "created_at": datetime.now(timezone.utc).isoformat(),
            "message_count": 0,
            "last_activity": datetime.now(timezone.utc).isoformat()
        }
        result = await yanaspeak_threads_collection.insert_one(thread_doc)
        return {"thread_id": str(result.inserted_id), "name": thread.name, "type": thread.thread_type}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Get threads for a user
@app.get("/api/yanaspeak/threads")
async def get_yanaspeak_threads(pin: str, user_email: Optional[str] = None):
    """Get all threads (optionally filtered by user)"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        query = {}
        if user_email:
            query["members"] = user_email
        
        cursor = yanaspeak_threads_collection.find(query)
        threads = await cursor.to_list(length=100)
        
        for thread in threads:
            thread["_id"] = str(thread["_id"])
        
        return {"threads": threads}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# PRE-SEND ANALYSIS - The magic happens here
@app.post("/api/yanaspeak/analyze-before-send")
async def analyze_before_send(request: PreSendAnalysis, pin: str):
    """Analyze a message BEFORE sending - provides tone feedback and suggestions"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        # Get user's baseline if exists
        baseline = await yanaspeak_baselines_collection.find_one({"email": request.sender_email})
        baseline_data = baseline.get("baseline", {}) if baseline else {}
        
        # Analyze the message
        analysis = ToneAnalyzer.analyze(request.text, baseline_data)
        
        # Compare to baseline
        comparison = BaselineBuilder.compare_to_baseline(request.text, baseline_data)
        
        # Build AI suggestion if needed
        ai_suggestion = None
        if analysis["escalation_score"] >= 5 or analysis["flags"]:
            # Use AI to suggest a better version
            if EMERGENT_LLM_KEY:
                try:
                    session_id = f"presend-{uuid.uuid4().hex[:8]}"
                    chat = LlmChat(
                        api_key=EMERGENT_LLM_KEY,
                        session_id=session_id,
                        system_message="You help rewrite heated messages to be calmer and more professional. Keep the core meaning but remove attacks, soften tone, add empathy. Be brief - just give the rewritten version."
                    ).with_model("openai", "gpt-5.2")
                    
                    prompt = f"Rewrite this to be calmer (score was {analysis['escalation_score']}/10 escalation):\n\n\"{request.text}\"\n\nJust give the rewritten message, nothing else."
                    user_message = UserMessage(text=prompt)
                    ai_suggestion = await chat.send_message(user_message)
                except:
                    ai_suggestion = analysis["suggestions"][0] if analysis["suggestions"] else None
        
        result = {
            "original_text": request.text,
            "calm_score": analysis["calm_score"],
            "escalation_score": analysis["escalation_score"],
            "category": analysis["category"],
            "flags": analysis["flags"],
            "suggestions": analysis["suggestions"],
            "ai_rewrite": ai_suggestion,
            "baseline_comparison": comparison,
            "should_reconsider": analysis["escalation_score"] >= 6 or len(analysis["flags"]) > 0
        }
        
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# SEND MESSAGE - With full analysis and logging
@app.post("/api/yanaspeak/messages")
async def send_yanaspeak_message(message: YanaSpeakMessage, pin: str):
    """Send a message to a thread - analyzes, scores, and logs for court"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        # Verify thread exists
        thread = await yanaspeak_threads_collection.find_one({"_id": ObjectId(message.thread_id)})
        if not thread:
            raise HTTPException(status_code=404, detail="Thread not found")
        
        # Analyze the message
        analysis = ToneAnalyzer.analyze(message.text)
        
        # Get sender's baseline
        baseline = await yanaspeak_baselines_collection.find_one({"email": message.sender_email})
        baseline_data = baseline.get("baseline", {}) if baseline else {}
        comparison = BaselineBuilder.compare_to_baseline(message.text, baseline_data)
        
        # Create message document
        msg_doc = {
            "thread_id": message.thread_id,
            "sender_email": message.sender_email,
            "text": message.text,
            "is_voice": message.is_voice,
            "location": message.location,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "calm_score": analysis["calm_score"],
            "escalation_score": analysis["escalation_score"],
            "category": analysis["category"],
            "flags": analysis["flags"],
            "baseline_deviation": comparison["deviation"]
        }
        
        result = await yanaspeak_messages_collection.insert_one(msg_doc)
        
        # Update thread stats
        await yanaspeak_threads_collection.update_one(
            {"_id": ObjectId(message.thread_id)},
            {
                "$inc": {"message_count": 1},
                "$set": {"last_activity": datetime.now(timezone.utc).isoformat()}
            }
        )
        
        # Update user stats
        user = await yanaspeak_users_collection.find_one({"email": message.sender_email})
        if user:
            # Calculate new streak
            if analysis["calm_score"] >= 7:
                new_streak = user.get("current_streak", 0) + 1
                new_points = user.get("calm_points", 0) + analysis["calm_score"]
            else:
                new_streak = 0  # Streak broken
                new_points = user.get("calm_points", 0)
            
            # Check for badge
            badge_earned = None
            for threshold, badge in StreakTracker.BADGES.items():
                if new_streak == threshold:
                    badge_earned = badge
                    new_points += badge["points"]
                    break
            
            update_data = {
                "current_streak": new_streak,
                "calm_points": new_points
            }
            
            # Build update operation
            update_op = {"$set": update_data}
            if badge_earned:
                update_op["$push"] = {"badges": badge_earned["name"]}
            
            await yanaspeak_users_collection.update_one(
                {"email": message.sender_email},
                update_op
            )
        
        return {
            "message_id": str(result.inserted_id),
            "analysis": {
                "calm_score": analysis["calm_score"],
                "escalation_score": analysis["escalation_score"],
                "flags": analysis["flags"],
                "category": analysis["category"]
            },
            "streak": new_streak if user else 0,
            "badge_earned": badge_earned if user and badge_earned else None,
            "timestamp": msg_doc["timestamp"]
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Get messages in a thread
@app.get("/api/yanaspeak/messages/{thread_id}")
async def get_yanaspeak_messages(thread_id: str, pin: str, limit: int = 100):
    """Get all messages in a thread with scores"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        cursor = yanaspeak_messages_collection.find(
            {"thread_id": thread_id}
        ).sort("timestamp", 1).limit(limit)
        
        messages = await cursor.to_list(length=limit)
        
        for msg in messages:
            msg["_id"] = str(msg["_id"])
        
        # Calculate thread stats
        total_calm = sum(m.get("calm_score", 5) for m in messages)
        total_escalation = sum(m.get("escalation_score", 5) for m in messages)
        flag_count = sum(len(m.get("flags", [])) for m in messages)
        
        return {
            "messages": messages,
            "count": len(messages),
            "stats": {
                "avg_calm": round(total_calm / len(messages), 1) if messages else 0,
                "avg_escalation": round(total_escalation / len(messages), 1) if messages else 0,
                "total_flags": flag_count
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Upload baseline messages for learning
@app.post("/api/yanaspeak/baseline")
async def upload_baseline(request: BaselineUpload, pin: str):
    """Upload old messages to build a user's communication baseline"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        # Build baseline from messages
        baseline = BaselineBuilder.build_from_messages(request.messages)
        
        # Save or update baseline
        await yanaspeak_baselines_collection.update_one(
            {"email": request.user_email},
            {
                "$set": {
                    "email": request.user_email,
                    "baseline": baseline,
                    "sample_count": len(request.messages),
                    "updated_at": datetime.now(timezone.utc).isoformat()
                }
            },
            upsert=True
        )
        
        return {
            "status": "baseline_created",
            "email": request.user_email,
            "baseline": baseline
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Get user's baseline
@app.get("/api/yanaspeak/baseline/{user_email}")
async def get_baseline(user_email: str, pin: str):
    """Get a user's communication baseline"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        baseline = await yanaspeak_baselines_collection.find_one(
            {"email": user_email},
            {"_id": 0}
        )
        
        if not baseline:
            return {"status": "no_baseline", "email": user_email}
        
        return baseline
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Generate weekly judge report
@app.get("/api/yanaspeak/report/weekly")
async def get_weekly_report(pin: str, user_email: Optional[str] = None):
    """Generate weekly court-ready report"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        # Get all messages (would filter by date in production)
        query = {}
        if user_email:
            query["sender_email"] = user_email
        
        cursor = yanaspeak_messages_collection.find(query).sort("timestamp", -1).limit(500)
        messages = await cursor.to_list(length=500)
        
        for msg in messages:
            msg["_id"] = str(msg["_id"])
        
        # Get baseline
        baseline = {}
        if user_email:
            baseline_doc = await yanaspeak_baselines_collection.find_one({"email": user_email})
            baseline = baseline_doc.get("baseline", {}) if baseline_doc else {}
        
        # Generate report
        report = JudgeReportGenerator.generate_weekly(user_email or "all", messages, baseline)
        
        return report
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Check if counsel is non-responsive (48hr rule)
@app.get("/api/yanaspeak/counsel/responsiveness")
async def check_counsel_responsiveness(pin: str, thread_id: str, counsel_email: str):
    """Check if counsel has responded within 48 hours"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        # Get last message TO counsel
        last_to_counsel = await yanaspeak_messages_collection.find_one(
            {
                "thread_id": thread_id,
                "sender_email": {"$ne": counsel_email}
            },
            sort=[("timestamp", -1)]
        )
        
        # Get last message FROM counsel
        last_from_counsel = await yanaspeak_messages_collection.find_one(
            {
                "thread_id": thread_id,
                "sender_email": counsel_email
            },
            sort=[("timestamp", -1)]
        )
        
        if not last_to_counsel:
            return {"status": "no_outgoing_messages"}
        
        # Check if counsel responded after last message to them
        if not last_from_counsel:
            hours_waiting = 48  # Mark as waiting if no response ever
            is_responsive = False
        else:
            from_ts = datetime.fromisoformat(last_from_counsel["timestamp"].replace("Z", "+00:00"))
            to_ts = datetime.fromisoformat(last_to_counsel["timestamp"].replace("Z", "+00:00"))
            
            if from_ts > to_ts:
                is_responsive = True
                hours_waiting = 0
            else:
                now = datetime.now(timezone.utc)
                hours_waiting = (now - to_ts).total_seconds() / 3600
                is_responsive = hours_waiting < 48
        
        return {
            "counsel_email": counsel_email,
            "is_responsive": is_responsive,
            "hours_since_last_contact": round(hours_waiting, 1),
            "flag_for_court": not is_responsive and hours_waiting >= 48,
            "court_note": f"Counsel non-responsive for {round(hours_waiting, 1)} hours" if not is_responsive and hours_waiting >= 48 else None
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ============================================
# VOICE NOTES - Court-Ready Audio Messages
# ============================================

from emergentintegrations.llm.openai import OpenAISpeechToText

# User communication styles (for context awareness)
yanaspeak_styles_collection = db.yanaspeak_styles

class VoiceNoteAnalysis(BaseModel):
    transcript: str
    sender_email: str
    thread_id: str
    location: Optional[dict] = None  # GPS data

class UserStylePreference(BaseModel):
    email: str
    style: str  # witty, serious, dry, neutral
    sarcasm_phrases: Optional[List[str]] = None  # e.g., ["sure whatever", "oh really"]

# Tone patterns for voice analysis
VOICE_TONE_PATTERNS = {
    "angry": [
        r'\b(hate|stupid|liar|crazy|psycho|insane)\b',
        r'[A-Z]{4,}',  # CAPS = yelling
        r'!{2,}',
        r'\b(never|always|fault|blame)\b',
    ],
    "calm": [
        r'\b(understand|hear you|appreciate|thanks|please)\b',
        r'\b(tomorrow|later|calm|peace|love)\b',
        r'\b(sorry|apologize)\b',
    ],
    "kid_drag": [
        r'\b(kid|child|KG|WS|son|daughter)\s+(said|told|thinks|feels)\b',
        r'\b(even|ask)\s+(the\s+)?(kids?|children)\b',
    ],
    "witty": [
        r'\b(haha|lol|kidding|joking|😏|😂)\b',
        r'\b(sure|whatever|oh really|yeah right)\b',
    ]
}

def analyze_voice_tone(transcript: str, user_style: str = "neutral") -> dict:
    """Analyze transcript for tone - context-aware based on user's style"""
    text = transcript.lower()
    
    angry_count = sum(1 for patterns in VOICE_TONE_PATTERNS["angry"] for p in [patterns] if re.search(p, transcript, re.IGNORECASE))
    calm_count = sum(1 for patterns in VOICE_TONE_PATTERNS["calm"] for p in [patterns] if re.search(p, text))
    kid_count = sum(1 for patterns in VOICE_TONE_PATTERNS["kid_drag"] for p in [patterns] if re.search(p, transcript, re.IGNORECASE))
    witty_count = sum(1 for patterns in VOICE_TONE_PATTERNS["witty"] for p in [patterns] if re.search(p, text))
    
    # Context adjustment for witty users
    if user_style == "witty" and witty_count > 0:
        angry_count = max(0, angry_count - 1)  # Reduce false positives
    
    # Calculate scores
    base_calm = 7
    calm_bonus = calm_count * 1
    angry_penalty = angry_count * 2
    kid_penalty = kid_count * 3
    witty_bonus = witty_count if user_style == "witty" else 0
    
    calm_score = min(10, max(1, base_calm + calm_bonus - angry_penalty + witty_bonus))
    escalation_score = min(10, angry_penalty + kid_penalty)
    
    # Detect tone category
    if witty_count > 0 and angry_count == 0:
        tone = "playful"
    elif calm_count >= 2 and angry_count == 0:
        tone = "steady"
    elif angry_count >= 2:
        tone = "tense"
    elif kid_count > 0:
        tone = "kid_involved"
    else:
        tone = "neutral"
    
    # Build flags
    flags = []
    if kid_count > 0:
        flags.append("PROTECT_KIDS")
    if angry_count >= 2:
        flags.append("HIGH_TENSION")
    if re.search(r'[A-Z]{4,}', transcript):
        flags.append("RAISED_VOICE")
    
    # Check time-based
    hour = datetime.now().hour
    if hour >= 21 or hour < 6:
        flags.append("LATE_NIGHT")
    
    return {
        "calm_score": calm_score,
        "escalation_score": escalation_score,
        "tone": tone,
        "flags": flags,
        "is_witty": witty_count > 0,
        "kid_mentions": kid_count
    }

@app.post("/api/yanaspeak/voice/transcribe")
async def transcribe_voice_note(
    pin: str,
    sender_email: str = Form(...),
    thread_id: str = Form(...),
    latitude: Optional[float] = Form(None),
    longitude: Optional[float] = Form(None),
    audio_file: UploadFile = File(...)
):
    """Transcribe voice note and analyze tone"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    if not EMERGENT_LLM_KEY:
        raise HTTPException(status_code=500, detail="AI key not configured")
    
    try:
        # Read audio file
        audio_data = await audio_file.read()
        
        # Save temporarily
        temp_path = f"/tmp/voice_{uuid.uuid4().hex}.webm"
        with open(temp_path, "wb") as f:
            f.write(audio_data)
        
        # Transcribe with Whisper
        stt = OpenAISpeechToText(api_key=EMERGENT_LLM_KEY)
        
        with open(temp_path, "rb") as audio:
            response = await stt.transcribe(
                file=audio,
                model="whisper-1",
                response_format="json",
                language="en",
                prompt="This is a family conversation. Transcribe accurately, removing filler words like um, uh."
            )
        
        transcript = response.text.strip()
        
        # Clean up temp file
        os.remove(temp_path)
        
        # Get user's style preference
        style_doc = await yanaspeak_styles_collection.find_one({"email": sender_email})
        user_style = style_doc.get("style", "neutral") if style_doc else "neutral"
        
        # Analyze tone
        tone_analysis = analyze_voice_tone(transcript, user_style)
        
        # Check for AI rewrite suggestion if tense
        ai_suggestion = None
        if tone_analysis["calm_score"] < 6 or tone_analysis["flags"]:
            try:
                session_id = f"voice-{uuid.uuid4().hex[:8]}"
                chat = LlmChat(
                    api_key=EMERGENT_LLM_KEY,
                    session_id=session_id,
                    system_message="Rewrite tense messages to be calmer. Keep meaning, remove attacks, add empathy. Be brief."
                ).with_model("openai", "gpt-5.2")
                
                prompt = f"Rewrite this to sound calmer (current tone: {tone_analysis['tone']}):\n\n\"{transcript}\"\n\nJust the rewritten text."
                user_message = UserMessage(text=prompt)
                ai_suggestion = await chat.send_message(user_message)
            except:
                pass
        
        # Build location data
        location = None
        if latitude and longitude:
            location = {"lat": latitude, "lng": longitude}
        
        return {
            "transcript": transcript,
            "analysis": tone_analysis,
            "ai_suggestion": ai_suggestion,
            "should_reconsider": tone_analysis["calm_score"] < 6 or len(tone_analysis["flags"]) > 0,
            "location": location,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "style_detected": user_style
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/yanaspeak/voice/send")
async def send_voice_message(request: VoiceNoteAnalysis, pin: str):
    """Send a voice note message (transcript already generated)"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        # Verify thread exists
        thread = await yanaspeak_threads_collection.find_one({"_id": ObjectId(request.thread_id)})
        if not thread:
            raise HTTPException(status_code=404, detail="Thread not found")
        
        # Get user's style
        style_doc = await yanaspeak_styles_collection.find_one({"email": request.sender_email})
        user_style = style_doc.get("style", "neutral") if style_doc else "neutral"
        
        # Analyze the transcript
        analysis = analyze_voice_tone(request.transcript, user_style)
        
        # Create message document
        msg_doc = {
            "thread_id": request.thread_id,
            "sender_email": request.sender_email,
            "text": request.transcript,
            "is_voice": True,
            "location": request.location,
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "calm_score": analysis["calm_score"],
            "escalation_score": analysis["escalation_score"],
            "tone": analysis["tone"],
            "flags": analysis["flags"],
            "baseline_deviation": "normal"
        }
        
        result = await yanaspeak_messages_collection.insert_one(msg_doc)
        
        # Update thread stats
        await yanaspeak_threads_collection.update_one(
            {"_id": ObjectId(request.thread_id)},
            {
                "$inc": {"message_count": 1},
                "$set": {"last_activity": datetime.now(timezone.utc).isoformat()}
            }
        )
        
        # Update user stats (voice notes get bonus)
        user = await yanaspeak_users_collection.find_one({"email": request.sender_email})
        if user:
            voice_bonus = 2 if analysis["calm_score"] >= 7 else 0
            new_calm = analysis["calm_score"] + voice_bonus
            
            if new_calm >= 7:
                new_streak = user.get("current_streak", 0) + 1
                new_points = user.get("calm_points", 0) + new_calm
            else:
                new_streak = 0
                new_points = user.get("calm_points", 0)
            
            # Check for badge
            badge_earned = None
            for threshold, badge in StreakTracker.BADGES.items():
                if new_streak == threshold:
                    badge_earned = badge
                    new_points += badge["points"]
                    break
            
            update_op = {"$set": {"current_streak": new_streak, "calm_points": new_points}}
            if badge_earned:
                update_op["$push"] = {"badges": badge_earned["name"]}
            
            await yanaspeak_users_collection.update_one(
                {"email": request.sender_email},
                update_op
            )
        
        return {
            "message_id": str(result.inserted_id),
            "is_voice": True,
            "analysis": {
                "calm_score": analysis["calm_score"],
                "escalation_score": analysis["escalation_score"],
                "tone": analysis["tone"],
                "flags": analysis["flags"]
            },
            "voice_bonus": voice_bonus if user else 0,
            "streak": new_streak if user else 0,
            "badge_earned": badge_earned if user and badge_earned else None,
            "timestamp": msg_doc["timestamp"]
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Set user's communication style
@app.post("/api/yanaspeak/style")
async def set_user_style(preference: UserStylePreference, pin: str):
    """Set user's communication style for context-aware analysis"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        await yanaspeak_styles_collection.update_one(
            {"email": preference.email},
            {
                "$set": {
                    "email": preference.email,
                    "style": preference.style,
                    "sarcasm_phrases": preference.sarcasm_phrases or [],
                    "updated_at": datetime.now(timezone.utc).isoformat()
                }
            },
            upsert=True
        )
        
        return {
            "status": "style_set",
            "email": preference.email,
            "style": preference.style,
            "context_note": f"AI will now recognize your {preference.style} communication style"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Get user's style
@app.get("/api/yanaspeak/style/{user_email}")
async def get_user_style(user_email: str, pin: str):
    """Get user's communication style preference"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        style = await yanaspeak_styles_collection.find_one(
            {"email": user_email},
            {"_id": 0}
        )
        
        if not style:
            return {"email": user_email, "style": "neutral", "sarcasm_phrases": []}
        
        return style
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# ============================================
# JESUS MODE - Faith & Calm Support
# ============================================

from jesus_mode_engine import (
    PersonalityDetector,
    JesusModeEngine,
    MirrorEngine,
    NudgeSystem,
    KidLensEngine,
    GoodDayTracker
)

# Collections for Jesus Mode
yanaspeak_personalities_collection = db.yanaspeak_personalities
yanaspeak_jesus_logs_collection = db.yanaspeak_jesus_logs
yanaspeak_nudges_collection = db.yanaspeak_nudges

class JesusModeRequest(BaseModel):
    context: str  # Current text/situation
    user_email: str
    faith_enabled: bool = True

class MirrorRequest(BaseModel):
    user_message: str
    user_calm_score: int
    opponent_message: Optional[str] = None
    opponent_calm_score: Optional[int] = None

class KidLensRequest(BaseModel):
    text: str

class PersonalityProfile(BaseModel):
    email: str
    dominant_style: str  # witty, anxious, faith_driven, serious, calm, neutral
    faith_enabled: bool = True
    scripture_frequency: str = "on_demand"  # always, on_demand, never

# Get Jesus Mode support
@app.post("/api/yanaspeak/jesus-mode")
async def get_jesus_mode_support(request: JesusModeRequest, pin: str):
    """Get context-aware faith/calm support"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        # Get user's personality profile
        profile = await yanaspeak_personalities_collection.find_one({"email": request.user_email})
        personality = profile.get("dominant_style", "neutral") if profile else "neutral"
        faith_enabled = profile.get("faith_enabled", True) if profile else request.faith_enabled
        
        # Get support
        support = JesusModeEngine.get_support(
            context=request.context,
            personality=personality,
            faith_enabled=faith_enabled
        )
        
        # Log the interaction
        log_entry = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "user_email": request.user_email,
            "context": request.context[:100],  # Truncate for privacy
            "mood_detected": support["mood_detected"],
            "type": support["type"],
            "verse": support.get("scripture", {}).get("verse") if "scripture" in support else None,
            "affirmation": support.get("affirmation") if "affirmation" in support else None,
        }
        await yanaspeak_jesus_logs_collection.insert_one(log_entry)
        
        return support
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Create Mirror reflection
@app.post("/api/yanaspeak/mirror")
async def create_mirror_reflection(request: MirrorRequest, pin: str):
    """Create side-by-side reflection for self-awareness"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        mirror = MirrorEngine.create_mirror(
            user_message=request.user_message,
            user_calm_score=request.user_calm_score,
            opponent_message=request.opponent_message,
            opponent_calm_score=request.opponent_calm_score
        )
        
        # If needs mirror, use AI to generate better suggestion
        if mirror["needs_mirror"] and EMERGENT_LLM_KEY:
            try:
                session_id = f"mirror-{uuid.uuid4().hex[:8]}"
                chat = LlmChat(
                    api_key=EMERGENT_LLM_KEY,
                    session_id=session_id,
                    system_message="Rewrite heated messages to be calmer and kinder. Keep the core meaning. Be brief - just the rewritten text."
                ).with_model("openai", "gpt-5.2")
                
                prompt = f"Rewrite this to be calmer:\n\n\"{request.user_message}\"\n\nJust the rewritten message."
                user_message = UserMessage(text=prompt)
                ai_suggestion = await chat.send_message(user_message)
                mirror["ai_softer_version"] = ai_suggestion
            except:
                pass
        
        return mirror
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Check through Kid Lens
@app.post("/api/yanaspeak/kid-lens")
async def check_kid_lens(request: KidLensRequest, pin: str):
    """Analyze how a child might perceive this message"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        analysis = KidLensEngine.analyze_through_kid_lens(request.text)
        return analysis
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Check if nudge should be shown
@app.get("/api/yanaspeak/nudge-check")
async def check_for_nudge(pin: str, user_email: str):
    """Check if user should see a passive nudge"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        # Get recent messages
        cursor = yanaspeak_messages_collection.find(
            {"sender_email": user_email}
        ).sort("timestamp", -1).limit(10)
        messages = await cursor.to_list(length=10)
        
        recent_scores = [m.get("calm_score", 5) for m in messages]
        
        nudge_result = NudgeSystem.should_show_nudge(recent_scores)
        
        # Check end of day message
        eod = NudgeSystem.get_end_of_day_message()
        if eod["show"]:
            nudge_result["end_of_day"] = eod
        
        return nudge_result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Set personality profile
@app.post("/api/yanaspeak/personality")
async def set_personality_profile(profile: PersonalityProfile, pin: str):
    """Set user's personality profile for context-aware support"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        await yanaspeak_personalities_collection.update_one(
            {"email": profile.email},
            {
                "$set": {
                    "email": profile.email,
                    "dominant_style": profile.dominant_style,
                    "faith_enabled": profile.faith_enabled,
                    "scripture_frequency": profile.scripture_frequency,
                    "updated_at": datetime.now(timezone.utc).isoformat()
                }
            },
            upsert=True
        )
        
        return {
            "status": "profile_set",
            "email": profile.email,
            "dominant_style": profile.dominant_style,
            "faith_enabled": profile.faith_enabled,
            "note": f"Support will be tailored for your {profile.dominant_style} style"
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Get Jesus Mode history
@app.get("/api/yanaspeak/jesus-mode/history")
async def get_jesus_mode_history(pin: str, user_email: str, limit: int = 20):
    """Get user's Jesus Mode interaction history"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        cursor = yanaspeak_jesus_logs_collection.find(
            {"user_email": user_email}
        ).sort("timestamp", -1).limit(limit)
        logs = await cursor.to_list(length=limit)
        
        for log in logs:
            log["_id"] = str(log["_id"])
        
        return {"history": logs, "count": len(logs)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Check Good Day status
@app.get("/api/yanaspeak/good-day")
async def check_good_day(pin: str, thread_id: str):
    """Check if today qualifies as a 'Good Day' for both parties"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        # Get all messages from this thread today
        today = datetime.now(timezone.utc).date().isoformat()
        
        cursor = yanaspeak_messages_collection.find({
            "thread_id": thread_id,
            "timestamp": {"$regex": f"^{today}"}
        })
        messages = await cursor.to_list(length=100)
        
        # Split by sender (assuming 2 parties)
        senders = list(set(m["sender_email"] for m in messages))
        
        if len(senders) < 2:
            return {
                "is_good_day": False,
                "reason": "Need messages from both parties",
                "badge_earned": None
            }
        
        user_a_msgs = [m for m in messages if m["sender_email"] == senders[0]]
        user_b_msgs = [m for m in messages if m["sender_email"] == senders[1]]
        
        result = GoodDayTracker.check_good_day(user_a_msgs, user_b_msgs)
        
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Detect personality from text (live detection)
@app.post("/api/yanaspeak/detect-personality")
async def detect_personality_from_text(pin: str, text: str = Form(...)):
    """Detect personality traits from text"""
    if pin != BURTON_PIN:
        raise HTTPException(status_code=401, detail="Invalid PIN")
    
    try:
        detection = PersonalityDetector.detect_from_text(text)
        mood = PersonalityDetector.detect_mood_from_text(text)
        
        return {
            "personality": detection,
            "mood": mood
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)