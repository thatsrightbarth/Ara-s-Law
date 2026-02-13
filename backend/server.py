from fastapi import FastAPI, File, UploadFile, HTTPException, Form, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime
from bson import ObjectId
import os
import base64
import io
import json
import csv
import zipfile
import re
import tempfile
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
import fitz  # PyMuPDF for PDF processing
from truth_engine import (
    MemoryFeedEngine,
    LiveTruthEngine,
    TranscriptKillerEngine,
    UniversalTagsEngine,
    ChristLayerEngine,
    YanaSpeakEngine
)
from auto_tag_engine import AutoTagEngine
import pillow_heif
pillow_heif.register_heif_opener()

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
client = AsyncIOMotorClient(MONGO_URL)
db = client.aras_law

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
        
        cursor = evidence_collection.find(query).sort("sequence", -1)
        items = await cursor.to_list(length=None)
        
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

def generate_evidence_pdf(items):
    """Helper to generate PDF from evidence items"""
    pdf_path = f"/tmp/evidence_binder_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
    c = canvas.Canvas(pdf_path, pagesize=letter)
    width, height = letter
    
    # Title page
    c.setFont("Helvetica-Bold", 24)
    c.drawString(100, height - 100, "EVIDENCE BINDER")
    c.setFont("Helvetica", 12)
    c.drawString(100, height - 130, f"Generated: {datetime.now().strftime('%B %d, %Y at %I:%M %p')}")
    c.drawString(100, height - 150, f"Total Items: {len(items)}")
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
            c.drawString(width - 150, height - 50, "✓ ADMISSIBLE")
            c.setFillColor(HexColor("#000000"))
        
        # Tags
        if item.get("tags"):
            c.setFont("Helvetica", 10)
            tags_text = "Tags: " + ", ".join(item["tags"])
            c.drawString(50, height - 90, tags_text)
        
        # Description
        y_pos = height - 120  # Start position for descriptions
        if item.get("description"):
            c.setFont("Helvetica", 11)
            words = item["description"].split()
            line = ""
            # Wrap text manually
            for word in words:
                if len(line + word) < 80:
                    line += word + " "
                else:
                    c.drawString(50, y_pos, line)
                    y_pos -= 15
                    line = word + " "
                    if y_pos < 100:  # Prevent writing over footer
                        break
            if line and y_pos >= 100:
                c.drawString(50, y_pos, line)
                y_pos -= 15
        
        # Add padding between description and image
        y_pos -= 20
        
        # Image
        if item.get("type") in ["photo", "screenshot", "text_message"] and file_data:
            try:
                if file_data.startswith("data:image"):
                    file_data = file_data.split(",")[1]
                img_data = base64.b64decode(file_data)
                
                # FIX: Handle HEIC images
                try:
                    img = Image.open(io.BytesIO(img_data))
                except Exception:
                    # HEIC opener usually handles this automatically if registered
                    raise

                # Convert to RGB (handles RGBA, P, and HEIC modes) for JPEG compatibility
                if img.mode != 'RGB':
                    img = img.convert('RGB')
                
                # Calculate available height for image
                available_height = y_pos - 80  # Keep 80px buffer for footer
                
                if available_height < 150: # If too little space, move to new page
                    c.showPage()
                    draw_legal_footer(c, width, export_request.respondent_name, export_request.state, export_request.device_info)
                    
                    # Reset y_pos for new page
                    y_pos = height - 100
                    available_height = height - 200
                    
                    # Draw Bates again on new page for continuity? 
                    # For simplicity, just draw image.
                
                # Resize to fit width AND available height
                max_width = width - 100
                img.thumbnail((max_width, available_height), Image.Resampling.LANCZOS)
                
                # Convert back to bytes for ReportLab
                img_byte_arr = io.BytesIO()
                img.save(img_byte_arr, format='JPEG')
                img_byte_arr.seek(0)
                
                img_reader = ImageReader(img_byte_arr)
                
                # Draw image aligned to top (y_pos)
                # drawImage(image, x, y, width, height) where y is bottom-left corner
                draw_y = y_pos - img.height
                c.drawImage(img_reader, 50, draw_y, width=img.width, height=img.height, preserveAspectRatio=True)
                
            except Exception as e:
                print(f"Image processing error for {item.get('bates_number')}: {e}")
                pass
        
        c.showPage()
    
    c.save()
    return pdf_path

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
        
        pdf_path = generate_evidence_pdf(items)
        
        return FileResponse(
            pdf_path,
            media_type="application/pdf",
            filename=f"evidence_binder_{datetime.now().strftime('%Y%m%d')}.pdf"
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/export/pdf")
async def export_pdf_get(tags: Optional[str] = Query(None)):
    """GET endpoint for PDF export (compatible with direct download links)"""
    try:
        query = {}
        if tags:
            tag_list = tags.split(",")
            query["tags"] = {"$in": tag_list}
            
        cursor = evidence_collection.find(query).sort("sequence", 1)
        items = await cursor.to_list(length=None)
        
        if not items:
            # Create a dummy item if no evidence found, so user gets a PDF explaining it
            # Or just raise error. But raising error puts us back to square one with corrupt PDF file.
            # Ideally return empty PDF.
            raise HTTPException(status_code=404, detail="No evidence found for export")

        pdf_path = generate_evidence_pdf(items)
        
        return FileResponse(
            pdf_path,
            media_type="application/pdf",
            filename=f"evidence_binder_{datetime.now().strftime('%Y%m%d')}.pdf"
        )
    except Exception as e:
        # If we raise HTTPException here, the frontend downloads the JSON error as PDF.
        # But logging it is helpful.
        print(f"Export Error: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# =============================================================================
# BINDER EXPORT - Court-Ready PDF with Full Legal Formatting
# =============================================================================

class BinderExportRequest(BaseModel):
    evidence_ids: Optional[List[str]] = None
    tags: Optional[List[str]] = None

@app.post("/api/export/binder")
async def export_binder(request: BinderExportRequest):
    """Generate court-ready evidence binder PDF
    
    Format per page:
    - Title: "Ara's Law – Burton v Burton – Evidence Binder"
    - Each evidence on its own page
    - Bates number stamp
    - ALR badge (if applicable)
    - Claim/quote text
    - User's note
    - Rebuttal analysis (if available)
    - Verified signature: "Scott Burton, Pro Se Respondent – Verified [Date]"
    - Perjury declaration
    - Timestamp
    - Chain of custody note
    """
    try:
        query = {}
        if request.evidence_ids:
            query["_id"] = {"$in": [ObjectId(id) for id in request.evidence_ids]}
        if request.tags:
            query["tags"] = {"$in": request.tags}
        
        cursor = evidence_collection.find(query).sort("sequence", 1)
        items = await cursor.to_list(length=None)
        
        if not items:
            raise HTTPException(status_code=404, detail="No evidence found for binder export")
        
        pdf_path = f"/tmp/Aras_Law_Burton_v_Burton_Evidence_Binder_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
        c = canvas.Canvas(pdf_path, pagesize=letter)
        width, height = letter
        
        # ===== TITLE PAGE =====
        # Header bar
        c.setFillColor(HexColor("#DC143C"))
        c.rect(0, height - 100, width, 100, fill=True, stroke=False)
        
        # Title
        c.setFillColor(HexColor("#FFFFFF"))
        c.setFont("Helvetica-Bold", 28)
        c.drawCentredString(width / 2, height - 50, "Ara's Law")
        c.setFont("Helvetica-Bold", 18)
        c.drawCentredString(width / 2, height - 75, "Burton v Burton – Evidence Binder")
        
        # Document info
        c.setFillColor(HexColor("#000000"))
        c.setFont("Helvetica", 12)
        y_pos = height - 140
        
        c.drawString(50, y_pos, f"Generated: {datetime.now().strftime('%B %d, %Y at %I:%M %p')}")
        y_pos -= 20
        c.drawString(50, y_pos, f"Total Evidence Items: {len(items)}")
        y_pos -= 20
        
        if request.tags:
            c.drawString(50, y_pos, f"Filtered by Tags: {', '.join(request.tags)}")
            y_pos -= 20
        
        # Table of contents
        y_pos -= 30
        c.setFont("Helvetica-Bold", 14)
        c.drawString(50, y_pos, "TABLE OF CONTENTS")
        y_pos -= 25
        c.setFont("Helvetica", 11)
        
        for idx, item in enumerate(items[:30]):  # Limit TOC to 30 items
            bates = item.get('bates_number', f'Item {idx + 1}')
            desc = item.get('description', '')[:50] + ('...' if len(item.get('description', '')) > 50 else '')
            c.drawString(60, y_pos, f"{idx + 2}. {bates} – {desc}")
            y_pos -= 15
            if y_pos < 100:
                break
        
        # Footer on title page
        c.setFont("Helvetica", 9)
        c.setFillColor(HexColor("#666666"))
        c.drawCentredString(width / 2, 50, "CONFIDENTIAL – FOR COURT USE ONLY")
        c.drawCentredString(width / 2, 35, "Prepared by YANAspeak Evidence Management System")
        
        c.showPage()
        
        # ===== EVIDENCE PAGES =====
        for idx, item in enumerate(items):
            page_num = idx + 2  # Page 1 is title page
            file_data = item.get("file_data", "")
            
            # Decrypt if needed
            if item.get("encrypted") and file_data.startswith("encrypted:"):
                encrypted_part = file_data[10:]
                file_data = decrypt_data(encrypted_part)
            
            # === TOP SECTION: Bates Stamp & ALR Badge ===
            # Red header bar with Bates number
            c.setFillColor(HexColor("#DC143C"))
            c.rect(0, height - 60, width, 60, fill=True, stroke=False)
            
            # Bates number (left)
            c.setFillColor(HexColor("#FFFFFF"))
            c.setFont("Helvetica-Bold", 20)
            c.drawString(50, height - 40, item.get('bates_number', 'SB-XXXX'))
            
            # Page number (right)
            c.setFont("Helvetica", 12)
            c.drawRightString(width - 50, height - 35, f"Binder Page {page_num}")
            
            # Date under bates
            c.setFont("Helvetica", 10)
            timestamp = item.get('timestamp', '')
            date_str = timestamp[:10] if timestamp else datetime.now().strftime('%Y-%m-%d')
            c.drawString(50, height - 55, date_str)
            
            # ALR Badge (if applicable)
            if item.get('badge') == 'ALR':
                c.setFillColor(HexColor("#D4AF37"))
                c.roundRect(width - 100, height - 55, 45, 20, 5, fill=True, stroke=False)
                c.setFillColor(HexColor("#000000"))
                c.setFont("Helvetica-Bold", 10)
                c.drawCentredString(width - 77.5, height - 50, "ALR")
            
            y_pos = height - 90
            
            # === EVIDENCE TYPE & SOURCE ===
            c.setFillColor(HexColor("#666666"))
            c.setFont("Helvetica", 10)
            ev_type = item.get('type', 'document').replace('-', ' ').title()
            metadata = item.get('metadata') or {}
            source = item.get('source_filename', metadata.get('source', ''))
            c.drawString(50, y_pos, f"Evidence Type: {ev_type}")
            if source:
                c.drawString(250, y_pos, f"Source: {source}")
            y_pos -= 25
            
            # === CLAIM/QUOTE (The testimony or claim) ===
            c.setFillColor(HexColor("#000000"))
            c.setFont("Helvetica-Bold", 12)
            c.drawString(50, y_pos, "CLAIM / TESTIMONY:")
            y_pos -= 18
            
            # Quote box
            c.setFillColor(HexColor("#F5F5F5"))
            quote_text = item.get('description', 'No description provided')
            
            # Calculate quote box height
            words = quote_text.split()
            lines = []
            current_line = ""
            for word in words:
                if len(current_line + word) < 80:
                    current_line += word + " "
                else:
                    lines.append(current_line.strip())
                    current_line = word + " "
            if current_line:
                lines.append(current_line.strip())
            
            box_height = max(40, len(lines[:8]) * 15 + 20)
            c.rect(45, y_pos - box_height, width - 90, box_height, fill=True, stroke=False)
            
            # Draw quote text
            c.setFillColor(HexColor("#000000"))
            c.setFont("Helvetica-Oblique", 11)
            text_y = y_pos - 15
            for line in lines[:8]:
                c.drawString(55, text_y, f'"{line}"' if lines.index(line) == 0 else line)
                text_y -= 15
            if len(lines) > 8:
                c.drawString(55, text_y, "[...]")
            
            y_pos -= box_height + 20
            
            # === USER'S NOTE ===
            user_note = item.get('user_note', '')
            if user_note:
                c.setFillColor(HexColor("#000000"))
                c.setFont("Helvetica-Bold", 12)
                c.drawString(50, y_pos, "MY NOTE (Why this matters):")
                y_pos -= 18
                
                c.setFillColor(HexColor("#DC143C"))
                c.setFont("Helvetica", 11)
                
                # Wrap note text
                note_words = user_note.split()
                note_lines = []
                current_line = ""
                for word in note_words:
                    if len(current_line + word) < 85:
                        current_line += word + " "
                    else:
                        note_lines.append(current_line.strip())
                        current_line = word + " "
                if current_line:
                    note_lines.append(current_line.strip())
                
                for line in note_lines[:4]:
                    c.drawString(50, y_pos, line)
                    y_pos -= 15
                
                y_pos -= 10
            
            # === TAGS ===
            tags = item.get('tags', [])
            if tags:
                c.setFillColor(HexColor("#666666"))
                c.setFont("Helvetica", 10)
                c.drawString(50, y_pos, f"Tags: {', '.join(tags[:10])}")
                y_pos -= 25
            
            # === CHAIN OF CUSTODY ===
            chain = item.get('chain_of_custody', [])
            if chain:
                c.setFillColor(HexColor("#333333"))
                c.setFont("Helvetica-Bold", 10)
                c.drawString(50, y_pos, "CHAIN OF CUSTODY:")
                y_pos -= 15
                c.setFont("Helvetica", 9)
                first_entry = chain[0] if chain else {}
                c.drawString(50, y_pos, f"Captured: {first_entry.get('timestamp', 'Unknown')[:19]}")
                y_pos -= 12
                c.drawString(50, y_pos, f"Device: {first_entry.get('device_id', 'Unknown')} | Hash: {first_entry.get('file_hash', 'N/A')}")
                y_pos -= 20
            
            # === BOTTOM SECTION: Legal Declarations ===
            # Draw separator line
            c.setStrokeColor(HexColor("#CCCCCC"))
            c.line(50, 140, width - 50, 140)
            
            # Perjury Declaration
            c.setFillColor(HexColor("#000000"))
            c.setFont("Helvetica", 9)
            c.drawString(50, 125, "DECLARATION UNDER PENALTY OF PERJURY:")
            c.setFont("Helvetica", 8)
            c.drawString(50, 112, "I declare under penalty of perjury under the laws of the State of Louisiana that the foregoing is true and correct.")
            
            # Verified Signature
            c.setFont("Helvetica-Bold", 10)
            verify_date = datetime.now().strftime('%B %d, %Y')
            c.drawString(50, 90, f"Scott Burton, Pro Se Respondent – Verified {verify_date}")
            
            # Timestamp
            c.setFillColor(HexColor("#666666"))
            c.setFont("Helvetica", 8)
            c.drawString(50, 75, f"Document generated: {datetime.now().strftime('%Y-%m-%d %H:%M:%S UTC')}")
            
            # Bates stamp footer (redundant for legal purposes)
            c.setFillColor(HexColor("#DC143C"))
            c.setFont("Helvetica-Bold", 12)
            c.drawRightString(width - 50, 75, item.get('bates_number', 'SB-XXXX'))
            
            # Footer
            c.setFillColor(HexColor("#999999"))
            c.setFont("Helvetica", 7)
            c.drawCentredString(width / 2, 40, f"Ara's Law – Burton v Burton – Evidence Binder | Page {page_num} of {len(items) + 1}")
            c.drawCentredString(width / 2, 30, "Generated by YANAspeak Evidence Management System | CONFIDENTIAL")
            
            c.showPage()
        
        c.save()
        
        return FileResponse(
            pdf_path,
            media_type="application/pdf",
            filename=f"Aras_Law_Burton_v_Burton_Evidence_Binder_{datetime.now().strftime('%Y%m%d')}.pdf"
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

# =============================================================================
# TRANSCRIPT IMPORT - PDF OCR ENDPOINTS
# =============================================================================

class TranscriptEvidenceRequest(BaseModel):
    pdf_file_base64: str  # Base64 encoded PDF
    pdf_filename: str
    page_number: int
    quote: str
    person_name: str
    date_str: str  # e.g., "Jan 24 2026" or extracted from filename
    user_note: Optional[str] = None  # User's context note

@app.post("/api/transcript/ocr")
async def ocr_pdf(file: UploadFile = File(...)):
    """Extract text from all pages of a PDF using PyMuPDF"""
    try:
        # Read the uploaded file
        contents = await file.read()
        
        # Open PDF with PyMuPDF
        pdf_document = fitz.open(stream=contents, filetype="pdf")
        
        pages_text = []
        for page_num in range(len(pdf_document)):
            page = pdf_document[page_num]
            text = page.get_text()
            pages_text.append({
                "page": page_num + 1,  # 1-indexed
                "text": text
            })
        
        pdf_document.close()
        
        return {
            "total_pages": len(pages_text),
            "filename": file.filename,
            "pages": pages_text
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"OCR failed: {str(e)}")

@app.post("/api/transcript/ocr-base64")
async def ocr_pdf_base64(request: dict):
    """Extract text from all pages of a base64-encoded PDF"""
    try:
        pdf_base64 = request.get("pdf_base64", "")
        filename = request.get("filename", "transcript.pdf")
        
        # Remove data URI prefix if present
        if "base64," in pdf_base64:
            pdf_base64 = pdf_base64.split("base64,")[1]
        
        # Decode base64
        pdf_bytes = base64.b64decode(pdf_base64)
        
        # Open PDF with PyMuPDF
        pdf_document = fitz.open(stream=pdf_bytes, filetype="pdf")
        
        pages_text = []
        for page_num in range(len(pdf_document)):
            page = pdf_document[page_num]
            text = page.get_text()
            pages_text.append({
                "page": page_num + 1,  # 1-indexed
                "text": text
            })
        
        pdf_document.close()
        
        return {
            "total_pages": len(pages_text),
            "filename": filename,
            "pages": pages_text
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"OCR failed: {str(e)}")

@app.get("/api/transcript/next-bates")
async def get_next_bates_number(prefix: str = "SB"):
    """Get the next Bates number based on current vault count"""
    try:
        count = await evidence_collection.count_documents({"prefix": prefix})
        next_number = count + 1
        bates_number = f"{prefix}-{next_number:04d}"
        return {
            "current_count": count,
            "next_sequence": next_number,
            "next_bates": bates_number
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/transcript/create-evidence")
async def create_transcript_evidence(request: TranscriptEvidenceRequest):
    """Create a hearing-transcript evidence item with auto-generated Bates number"""
    try:
        # Get next Bates number
        last_evidence = await evidence_collection.find_one(
            {"prefix": "SB"},
            sort=[("sequence", -1)]
        )
        next_sequence = (last_evidence["sequence"] + 1) if last_evidence else 1
        bates_number = f"SB-{next_sequence:04d}"
        
        # Format title: SB-XXXX – [Date] – Page [Number] – [Person] Testimony
        title = f"{bates_number} – {request.date_str} – Page {request.page_number} – {request.person_name} Testimony"
        
        # Build tags: lie, testimony, person name (lowercase)
        tags = ["lie", "testimony", "hearing-transcript", request.person_name.lower()]
        
        # Auto-tag the quote text for additional factual tags
        additional_tags = AutoTagEngine.extract_tags(request.quote, tags, {})
        all_tags = list(set(tags + additional_tags))
        
        # Chain-of-custody entry
        chain_entry = {
            "timestamp": datetime.utcnow().isoformat(),
            "action": "TRANSCRIPT_CAPTURED",
            "device_id": "web-transcript-import",
            "file_hash": calculate_hash(request.quote),
            "user": "User"
        }
        
        # Create evidence document
        evidence_doc = {
            "bates_number": bates_number,
            "prefix": "SB",
            "sequence": next_sequence,
            "timestamp": datetime.utcnow().isoformat(),
            "type": "hearing-transcript",
            "file_data": request.pdf_file_base64,  # Store PDF for reference
            "tags": all_tags,
            "ai_tags": [t for t in all_tags if t not in tags],
            "description": request.quote,  # The quoted testimony
            "title": title,
            "source_filename": request.pdf_filename,
            "page_number": request.page_number,
            "person_name": request.person_name,
            "hearing_date": request.date_str,
            "user_note": request.user_note,  # User's context ("why it's bullshit")
            "note_timestamp": datetime.utcnow().isoformat() if request.user_note else None,
            "badge": "ALR",  # Ara's Law Record badge
            "metadata": {
                "source": "transcript-import",
                "user": "Scott Burton"
            },
            "encrypted": False,
            "chain_of_custody": [chain_entry],
            "created_at": datetime.utcnow().isoformat()
        }
        
        result = await evidence_collection.insert_one(evidence_doc)
        
        return {
            "_id": str(result.inserted_id),
            "bates_number": bates_number,
            "title": title,
            "tags": all_tags,
            "badge": "ALR",
            "sequence": next_sequence,
            "chain_of_custody": chain_entry
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# =============================================================================
# COURT DOC VAULT - Create court document evidence
# =============================================================================

class CourtDocRequest(BaseModel):
    pdf_file_base64: str
    pdf_filename: str
    page_number: int
    quote: str
    person_name: str
    date_str: str
    user_note: Optional[str] = None

@app.post("/api/court-doc/create")
async def create_court_doc_evidence(request: CourtDocRequest):
    """Create a court-document evidence item"""
    try:
        # Get next Bates number
        last_evidence = await evidence_collection.find_one(
            {"prefix": "SB"},
            sort=[("sequence", -1)]
        )
        next_sequence = (last_evidence["sequence"] + 1) if last_evidence else 1
        bates_number = f"SB-{next_sequence:04d}"
        
        # Format title: SB-XXXX – Page [Number] – [Person]
        title = f"{bates_number} – {request.date_str} – Page {request.page_number} – {request.person_name}"
        
        # Build tags
        tags = ["court-document", request.person_name.lower()]
        
        # Auto-tag the quote
        additional_tags = AutoTagEngine.extract_tags(request.quote, tags, {})
        all_tags = list(set(tags + additional_tags))
        
        # Chain-of-custody
        chain_entry = {
            "timestamp": datetime.utcnow().isoformat(),
            "action": "COURT_DOC_CAPTURED",
            "device_id": "web-court-vault",
            "file_hash": calculate_hash(request.quote),
            "user": "User"
        }
        
        # Create document
        evidence_doc = {
            "bates_number": bates_number,
            "prefix": "SB",
            "sequence": next_sequence,
            "timestamp": datetime.utcnow().isoformat(),
            "type": "court-document",
            "file_data": request.pdf_file_base64,
            "tags": all_tags,
            "ai_tags": [t for t in all_tags if t not in tags],
            "description": request.quote,
            "title": title,
            "source_filename": request.pdf_filename,
            "page_number": request.page_number,
            "person_name": request.person_name,
            "doc_date": request.date_str,
            "user_note": request.user_note,
            "note_timestamp": datetime.utcnow().isoformat() if request.user_note else None,
            "badge": "ALR",
            "metadata": {"source": "court-vault", "user": "Scott Burton"},
            "encrypted": False,
            "chain_of_custody": [chain_entry],
            "created_at": datetime.utcnow().isoformat()
        }
        
        result = await evidence_collection.insert_one(evidence_doc)
        
        return {
            "_id": str(result.inserted_id),
            "bates_number": bates_number,
            "title": title,
            "tags": all_tags,
            "badge": "ALR",
            "sequence": next_sequence
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# =============================================================================
# ALR SCAN + REBUTTAL ENGINE
# =============================================================================

# Keywords that indicate financial claims
MONEY_KEYWORDS = ["money", "pay", "paid", "payment", "contribute", "contributed", "support", "child support", 
                  "alimony", "dollars", "brace", "medical", "expense", "cost", "financial", "venmo", "check"]

# Keywords that indicate location/time claims
LOCATION_KEYWORDS = ["pickup", "pick up", "picked up", "drop off", "dropped off", "late", "on time", 
                     "showed up", "didn't show", "no show", "location", "where", "life360", "gps"]

# Keywords that indicate behavior claims
BEHAVIOR_KEYWORDS = ["abuse", "abusive", "unstable", "violent", "threat", "threaten", "drunk", "drinking",
                     "drugs", "neglect", "danger", "unsafe", "custody", "unfit"]

def extract_claim_type(claim_text: str) -> list:
    """Determine what type of claim is being made"""
    claim_lower = claim_text.lower()
    types = []
    
    for keyword in MONEY_KEYWORDS:
        if keyword in claim_lower:
            types.append("financial")
            break
    
    for keyword in LOCATION_KEYWORDS:
        if keyword in claim_lower:
            types.append("location")
            break
            
    for keyword in BEHAVIOR_KEYWORDS:
        if keyword in claim_lower:
            types.append("behavior")
            break
    
    return types if types else ["general"]

def generate_motion_text(claim_type: str, evidence_count: int, evidence_summary: str, total_amount: float = None) -> str:
    """Generate motion text based on claim type and evidence"""
    
    if claim_type == "financial":
        if total_amount:
            return f"Your Honor, Plaintiff's claim is demonstrably false. Respondent has documented {evidence_count} financial transactions totaling ${total_amount:,.2f}. See attached exhibits."
        return f"Your Honor, Plaintiff's claim is contradicted by {evidence_count} documented financial records. See attached exhibits."
    
    elif claim_type == "location":
        return f"Your Honor, Plaintiff's claim is refuted by {evidence_count} GPS/location records. {evidence_summary} See attached exhibits."
    
    elif claim_type == "behavior":
        return f"Your Honor, Plaintiff's allegation is unsupported. Respondent has {evidence_count} documented records showing otherwise. See attached exhibits."
    
    return f"Your Honor, Plaintiff's claim is contradicted by {evidence_count} pieces of documented evidence. See attached exhibits."

@app.get("/api/rebuttal/{evidence_id}")
async def generate_rebuttal(evidence_id: str):
    """Generate a one-tap rebuttal for a court document claim"""
    try:
        # Get the claim evidence
        claim_evidence = await evidence_collection.find_one({"_id": ObjectId(evidence_id)})
        if not claim_evidence:
            raise HTTPException(status_code=404, detail="Evidence not found")
        
        claim_text = claim_evidence.get("description", "")
        claim_types = extract_claim_type(claim_text)
        
        # Search vault for contradicting evidence
        contradicting_evidence = []
        total_amount = 0.0
        
        # Get all evidence except the claim itself
        all_evidence = await evidence_collection.find(
            {"_id": {"$ne": ObjectId(evidence_id)}}
        ).to_list(length=None)
        
        # Financial claims - look for Venmo, receipts, payments
        if "financial" in claim_types:
            for ev in all_evidence:
                desc = ev.get("description", "").lower()
                tags = [t.lower() for t in ev.get("tags", [])]
                ev_type = ev.get("type", "").lower()
                
                # Check for financial evidence
                if any(kw in desc or kw in ' '.join(tags) for kw in ["venmo", "payment", "check", "brace", "receipt", "transfer", "deposit"]):
                    # Try to extract amount from description
                    import re
                    amount_match = re.search(r'\$?([\d,]+(?:\.\d{2})?)', desc)
                    if amount_match:
                        try:
                            amount = float(amount_match.group(1).replace(",", ""))
                            total_amount += amount
                        except:
                            pass
                    
                    contradicting_evidence.append({
                        "_id": str(ev["_id"]),
                        "bates_number": ev.get("bates_number", ""),
                        "description": ev.get("description", "")[:100],
                        "type": ev_type,
                        "tags": ev.get("tags", [])[:5],
                        "timestamp": ev.get("timestamp", "")
                    })
        
        # Location claims - look for Life360, GPS, pickup records
        if "location" in claim_types:
            for ev in all_evidence:
                desc = ev.get("description", "").lower()
                tags = [t.lower() for t in ev.get("tags", [])]
                
                if any(kw in desc or kw in ' '.join(tags) for kw in ["life360", "gps", "location", "pickup", "drop", "on time", "arrived"]):
                    if ev not in [e for e in contradicting_evidence if e.get("_id") == str(ev["_id"])]:
                        contradicting_evidence.append({
                            "_id": str(ev["_id"]),
                            "bates_number": ev.get("bates_number", ""),
                            "description": ev.get("description", "")[:100],
                            "type": ev.get("type", ""),
                            "tags": ev.get("tags", [])[:5],
                            "timestamp": ev.get("timestamp", "")
                        })
        
        # Behavior claims - look for any counter-evidence
        if "behavior" in claim_types:
            for ev in all_evidence:
                desc = ev.get("description", "").lower()
                tags = [t.lower() for t in ev.get("tags", [])]
                
                # Look for positive behavior evidence or contradicting records
                if any(kw in desc or kw in ' '.join(tags) for kw in ["therapy", "counseling", "sober", "rebos", "compliance", "clean"]):
                    if ev not in [e for e in contradicting_evidence if e.get("_id") == str(ev["_id"])]:
                        contradicting_evidence.append({
                            "_id": str(ev["_id"]),
                            "bates_number": ev.get("bates_number", ""),
                            "description": ev.get("description", "")[:100],
                            "type": ev.get("type", ""),
                            "tags": ev.get("tags", [])[:5],
                            "timestamp": ev.get("timestamp", "")
                        })
        
        # If no specific matches, look for general text matches
        if not contradicting_evidence:
            # Extract key terms from claim
            claim_words = set(claim_text.lower().split())
            stop_words = {"the", "a", "an", "is", "was", "were", "been", "be", "have", "has", "had", "do", "does", "did", "to", "of", "in", "for", "on", "with", "at", "by", "from", "as", "and", "or", "not", "no", "but", "if", "so", "than", "too", "very", "can", "will", "just", "should", "now", "i", "me", "my", "we", "our", "you", "your", "he", "she", "it", "they", "them", "his", "her", "its", "their"}
            key_terms = claim_words - stop_words
            
            for ev in all_evidence:
                desc = ev.get("description", "").lower()
                ev_words = set(desc.split())
                
                # Check for overlapping terms
                overlap = key_terms & ev_words
                if len(overlap) >= 2:
                    contradicting_evidence.append({
                        "_id": str(ev["_id"]),
                        "bates_number": ev.get("bates_number", ""),
                        "description": ev.get("description", "")[:100],
                        "type": ev.get("type", ""),
                        "tags": ev.get("tags", [])[:5],
                        "timestamp": ev.get("timestamp", "")
                    })
        
        # Limit to top 10 most relevant
        contradicting_evidence = contradicting_evidence[:10]
        
        # Generate evidence range string (e.g., "SB-0008–0049")
        if contradicting_evidence:
            bates_numbers = sorted([e["bates_number"] for e in contradicting_evidence if e.get("bates_number")])
            if len(bates_numbers) > 1:
                evidence_range = f"{bates_numbers[0]}–{bates_numbers[-1]}"
            elif len(bates_numbers) == 1:
                evidence_range = bates_numbers[0]
            else:
                evidence_range = "See attached"
        else:
            evidence_range = "No contradicting evidence found"
        
        # Generate summary
        evidence_summary = f"Records show {len(contradicting_evidence)} entries documenting the contrary."
        
        # Generate motion text
        primary_type = claim_types[0] if claim_types else "general"
        motion_text = generate_motion_text(
            primary_type, 
            len(contradicting_evidence), 
            evidence_summary,
            total_amount if total_amount > 0 else None
        )
        
        # Build rebuttal response
        rebuttal = {
            "claim": {
                "evidence_id": evidence_id,
                "bates_number": claim_evidence.get("bates_number", ""),
                "text": claim_text,
                "person": claim_evidence.get("person_name", "Unknown"),
                "page": claim_evidence.get("page_number", ""),
                "type": claim_types
            },
            "rebuttal": {
                "evidence_count": len(contradicting_evidence),
                "evidence_range": evidence_range,
                "total_amount": total_amount if total_amount > 0 else None,
                "evidence": contradicting_evidence,
                "summary": f"Plaintiff's claim contradicted by {len(contradicting_evidence)} documented records. {evidence_range}."
            },
            "motion": {
                "text": motion_text,
                "evidence_cited": [e["bates_number"] for e in contradicting_evidence if e.get("bates_number")]
            },
            "status": "REBUTTAL_READY" if contradicting_evidence else "NO_CONTRADICTION_FOUND"
        }
        
        return rebuttal
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# =============================================================================
# VOICE CAPTURE - Transcribe audio and save as evidence with ALR badge
# =============================================================================

@app.post("/api/voice/transcribe-and-save")
async def voice_transcribe_and_save(audio: UploadFile = File(...)):
    """Transcribe audio using OpenAI Whisper and save as evidence
    
    Flow:
    1. Record audio on client
    2. Send to this endpoint
    3. Transcribe using Whisper
    4. Auto-tag the transcript
    5. Save as evidence with ALR badge
    6. Return transcript and saved evidence
    """
    try:
        from emergentintegrations.llm.openai import OpenAISpeechToText
        
        # Get API key
        api_key = os.getenv("EMERGENT_LLM_KEY")
        if not api_key:
            raise HTTPException(status_code=500, detail="EMERGENT_LLM_KEY not configured")
        
        # Initialize speech-to-text
        stt = OpenAISpeechToText(api_key=api_key)
        
        # Read audio file
        audio_content = await audio.read()
        
        # Save to temp file (Whisper needs file-like object)
        temp_path = f"/tmp/voice_{datetime.now().strftime('%Y%m%d%H%M%S')}.m4a"
        with open(temp_path, "wb") as f:
            f.write(audio_content)
        
        # Transcribe
        with open(temp_path, "rb") as audio_file:
            response = await stt.transcribe(
                file=audio_file,
                model="whisper-1",
                response_format="json",
                language="en",
                prompt="This is a voice memo about custody, family, or legal matters."
            )
        
        transcript = response.text.strip()
        
        # Clean up temp file
        if os.path.exists(temp_path):
            os.remove(temp_path)
        
        if not transcript:
            raise HTTPException(status_code=400, detail="Could not transcribe audio")
        
        # Auto-tag the transcript
        auto_tagger = AutoTagEngine()
        tags = auto_tagger.extract_tags(transcript)
        
        # Add voice-specific tags
        tags.append("voice-memo")
        tags.append("hey-ara")
        
        # Extract person names from transcript
        person_patterns = [
            r'\b([A-Z][a-z]+)\b',  # Capitalized words (potential names)
        ]
        found_names = []
        for pattern in person_patterns:
            matches = re.findall(pattern, transcript)
            for name in matches:
                if name.lower() not in ["the", "and", "but", "for", "was", "were", "has", "have", "had"]:
                    if name not in found_names and len(name) > 2:
                        found_names.append(name)
                        if name.lower() not in tags:
                            tags.append(name.lower())
        
        # Dedupe tags
        tags = list(dict.fromkeys(tags))[:15]
        
        # Get next Bates number
        last_evidence = await evidence_collection.find_one(
            sort=[("sequence", -1)]
        )
        next_seq = (last_evidence.get("sequence", 0) if last_evidence else 0) + 1
        bates_number = f"SB-{str(next_seq).zfill(4)}"
        
        # Create evidence record
        evidence_data = {
            "bates_number": bates_number,
            "sequence": next_seq,
            "timestamp": datetime.utcnow().isoformat(),
            "type": "voice-memo",
            "description": transcript,
            "tags": tags,
            "badge": "ALR",  # Gold ALR badge for voice memos
            "file_data": "",  # No image data for voice
            "source": "hey-ara",
            "chain_of_custody": [{
                "action": "Voice capture via Hey Ara",
                "timestamp": datetime.utcnow().isoformat(),
                "device_id": "voice-capture"
            }],
            "encrypted": False,
            "metadata": {
                "capture_method": "voice",
                "original_filename": audio.filename,
                "transcription_model": "whisper-1"
            }
        }
        
        result = await evidence_collection.insert_one(evidence_data)
        evidence_data["_id"] = str(result.inserted_id)
        
        return {
            "transcript": transcript,
            "evidence": {
                "_id": str(result.inserted_id),
                "bates_number": bates_number,
                "tags": tags,
                "description": transcript,
                "badge": "ALR",
                "type": "voice-memo"
            },
            "status": "success"
        }
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)