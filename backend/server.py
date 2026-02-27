from fastapi import FastAPI, APIRouter, File, UploadFile, HTTPException, Form, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, StreamingResponse
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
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
import hashlib
from dotenv import load_dotenv
from pathlib import Path
from PIL import Image
from PIL.ExifTags import TAGS, GPSTAGS
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader
from reportlab.lib.colors import HexColor
from auto_tag_engine import AutoTagEngine
import piexif

# HEIC support
try:
    from pillow_heif import register_heif_opener
    register_heif_opener()
    HEIC_SUPPORTED = True
except ImportError:
    HEIC_SUPPORTED = False

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

app = FastAPI(title="Ara's Law API", version="2.0.0")
api_router = APIRouter(prefix="/api")

# MongoDB connection
MONGO_URL = os.environ.get("MONGO_URL", "mongodb://localhost:27017")
DB_NAME = os.environ.get("DB_NAME", "aras_law")
client = AsyncIOMotorClient(MONGO_URL)
db = client[DB_NAME]

# Collections
evidence_collection = db.evidence_items
firms_collection = db.firms

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Pattern Detection Keywords
ALIENATION_KEYWORDS = [
    "get used to no", "says you're bad", "crying because of you",
    "doesn't want to see", "afraid of you", "doesn't love you"
]
THREAT_KEYWORDS = ["cops", "police", "psycho", "insane", "stalker", "crazy", "restraining order"]
CUSTODY_BLOCK_KEYWORDS = ["won't let you see", "lost rights", "no visitation", "not allowed"]

def analyze_text_for_patterns(text: str) -> dict:
    text_lower = text.lower()
    return {
        "alienation_count": sum(1 for kw in ALIENATION_KEYWORDS if kw in text_lower),
        "threat_count": sum(1 for kw in THREAT_KEYWORDS if kw in text_lower),
        "custody_block_count": sum(1 for kw in CUSTODY_BLOCK_KEYWORDS if kw in text_lower),
    }

def calculate_hash(data: str) -> str:
    return hashlib.sha256(data.encode()).hexdigest()[:16]

def convert_gps_to_decimal(gps_coords, gps_ref):
    """Convert GPS coordinates from EXIF format to decimal degrees"""
    try:
        # GPS coords come as ((deg, 1), (min, 1), (sec, 100)) or similar
        if isinstance(gps_coords[0], tuple):
            degrees = gps_coords[0][0] / gps_coords[0][1]
            minutes = gps_coords[1][0] / gps_coords[1][1]
            seconds = gps_coords[2][0] / gps_coords[2][1]
        else:
            degrees = float(gps_coords[0])
            minutes = float(gps_coords[1])
            seconds = float(gps_coords[2])
        
        decimal = degrees + (minutes / 60.0) + (seconds / 3600.0)
        
        if gps_ref in ['S', 'W']:
            decimal = -decimal
        
        return round(decimal, 6)
    except Exception:
        return None

def extract_image_metadata(image_data: str) -> dict:
    """Extract timestamp AND GPS from image EXIF metadata
    Returns: {timestamp, source, gps: {latitude, longitude, source}}
    """
    result = {
        "timestamp": None,
        "source": "none",
        "gps": None
    }
    
    try:
        # Remove data URI prefix
        if ',' in image_data:
            image_data = image_data.split(',')[1]
        
        # Decode base64
        img_bytes = base64.b64decode(image_data)
        img = Image.open(io.BytesIO(img_bytes))
        
        # Try to get EXIF data using PIL
        exif_data = img._getexif()
        
        if exif_data:
            # Extract timestamp
            timestamp_tags = {
                36867: 'DateTimeOriginal',
                36868: 'DateTimeDigitized', 
                306: 'DateTime'
            }
            
            for tag_id, tag_name in timestamp_tags.items():
                if tag_id in exif_data and result["timestamp"] is None:
                    date_str = exif_data[tag_id]
                    try:
                        dt = datetime.strptime(date_str, "%Y:%m:%d %H:%M:%S")
                        result["timestamp"] = dt.isoformat()
                        result["source"] = "exif"
                        result["exif_tag"] = tag_name
                    except ValueError:
                        continue
            
            # Extract GPS (tag 34853 is GPSInfo)
            if 34853 in exif_data:
                gps_info = exif_data[34853]
                gps_data = {}
                
                for key in gps_info.keys():
                    decode = GPSTAGS.get(key, key)
                    gps_data[decode] = gps_info[key]
                
                if 'GPSLatitude' in gps_data and 'GPSLongitude' in gps_data:
                    lat = convert_gps_to_decimal(
                        gps_data['GPSLatitude'],
                        gps_data.get('GPSLatitudeRef', 'N')
                    )
                    lng = convert_gps_to_decimal(
                        gps_data['GPSLongitude'],
                        gps_data.get('GPSLongitudeRef', 'W')
                    )
                    
                    if lat is not None and lng is not None:
                        result["gps"] = {
                            "latitude": lat,
                            "longitude": lng,
                            "source": "exif",
                            "map_url": f"https://www.google.com/maps/@{lat},{lng},15z"
                        }
        
        # Try piexif for more thorough extraction (especially for HEIC)
        try:
            exif_dict = piexif.load(img_bytes)
            
            # Timestamp from piexif if not found yet
            if result["timestamp"] is None:
                if piexif.ExifIFD.DateTimeOriginal in exif_dict.get('Exif', {}):
                    date_bytes = exif_dict['Exif'][piexif.ExifIFD.DateTimeOriginal]
                    date_str = date_bytes.decode('utf-8') if isinstance(date_bytes, bytes) else date_bytes
                    dt = datetime.strptime(date_str, "%Y:%m:%d %H:%M:%S")
                    result["timestamp"] = dt.isoformat()
                    result["source"] = "exif"
                    result["exif_tag"] = "DateTimeOriginal"
            
            # GPS from piexif if not found yet
            if result["gps"] is None and 'GPS' in exif_dict and exif_dict['GPS']:
                gps = exif_dict['GPS']
                
                # piexif GPS tags
                lat_tag = piexif.GPSIFD.GPSLatitude  # 2
                lat_ref_tag = piexif.GPSIFD.GPSLatitudeRef  # 1
                lng_tag = piexif.GPSIFD.GPSLongitude  # 4
                lng_ref_tag = piexif.GPSIFD.GPSLongitudeRef  # 3
                
                if lat_tag in gps and lng_tag in gps:
                    lat_ref = gps.get(lat_ref_tag, b'N')
                    lng_ref = gps.get(lng_ref_tag, b'W')
                    
                    if isinstance(lat_ref, bytes):
                        lat_ref = lat_ref.decode('utf-8')
                    if isinstance(lng_ref, bytes):
                        lng_ref = lng_ref.decode('utf-8')
                    
                    lat = convert_gps_to_decimal(gps[lat_tag], lat_ref)
                    lng = convert_gps_to_decimal(gps[lng_tag], lng_ref)
                    
                    if lat is not None and lng is not None:
                        result["gps"] = {
                            "latitude": lat,
                            "longitude": lng,
                            "source": "exif",
                            "map_url": f"https://www.google.com/maps/@{lat},{lng},15z"
                        }
        except Exception:
            pass
        
        return result
        
    except Exception as e:
        result["error"] = str(e)
        return result

# Legacy function for backwards compatibility
def extract_image_timestamp(image_data: str) -> dict:
    """Extract timestamp from image EXIF metadata (legacy wrapper)"""
    result = extract_image_metadata(image_data)
    return {
        "timestamp": result.get("timestamp"),
        "source": result.get("source", "none"),
        "exif_tag": result.get("exif_tag"),
        "gps": result.get("gps"),
        "error": result.get("error")
    }
        }

# Models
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
    encrypted: bool = False

class SearchRequest(BaseModel):
    query: Optional[str] = None
    tags: Optional[List[str]] = None
    date_from: Optional[str] = None
    date_to: Optional[str] = None

class ExportRequest(BaseModel):
    evidence_ids: Optional[List[str]] = None
    tags: Optional[List[str]] = None
    format: str = "pdf"

class Firm(BaseModel):
    name: str
    bates_prefix: str
    logo: Optional[str] = None
    contact_email: str = ""

# Root endpoint
@api_router.get("/")
async def root():
    return {"message": "Ara's Law - Evidence Vault API", "version": "2.0.0", "tagline": "Receipts in. Proof out."}

@api_router.get("/health")
async def health():
    try:
        await evidence_collection.find_one()
        return {"status": "healthy", "database": "connected"}
    except Exception:
        return {"status": "unhealthy", "database": "disconnected"}

# Evidence CRUD
@api_router.post("/evidence")
async def create_evidence(evidence: EvidenceItem):
    try:
        last_evidence = await evidence_collection.find_one(
            {"prefix": evidence.prefix},
            sort=[("sequence", -1)]
        )
        next_sequence = (last_evidence["sequence"] + 1) if last_evidence else 1
        bates_number = f"{evidence.prefix}-{next_sequence:04d}"
        
        # Auto-tag
        user_profile = evidence.metadata.get("user_profile", {}) if evidence.metadata else {}
        auto_tags = AutoTagEngine.extract_tags(evidence.description, evidence.tags, user_profile)
        
        # Chain-of-custody entry
        chain_entry = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "action": "CAPTURED",
            "device_id": evidence.metadata.get("device", "web") if evidence.metadata else "web",
            "file_hash": calculate_hash(evidence.file_data[:100] if evidence.file_data else ""),
            "user": evidence.metadata.get("user", "User") if evidence.metadata else "User"
        }
        
        evidence_doc = {
            "bates_number": bates_number,
            "prefix": evidence.prefix,
            "sequence": next_sequence,
            "timestamp": evidence.timestamp,
            "type": evidence.type,
            "file_data": evidence.file_data,
            "tags": auto_tags,
            "ai_tags": [t for t in auto_tags if t not in (evidence.tags or [])],
            "description": evidence.description,
            "location": evidence.location,
            "metadata": evidence.metadata,
            "encrypted": evidence.encrypted,
            "chain_of_custody": [chain_entry],
            "created_at": datetime.now(timezone.utc).isoformat()
        }
        
        result = await evidence_collection.insert_one(evidence_doc)
        return {
            "_id": str(result.inserted_id),
            "bates_number": bates_number,
            "sequence": next_sequence,
            "tags": auto_tags,
            "chain_of_custody": chain_entry
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/evidence")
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
        
        cursor = evidence_collection.find(query, {"_id": 1, "bates_number": 1, "prefix": 1, "sequence": 1, "timestamp": 1, "type": 1, "tags": 1, "description": 1, "location": 1, "metadata": 1, "chain_of_custody": 1}).sort("sequence", -1).skip(skip).limit(limit)
        items = await cursor.to_list(length=limit)
        
        for item in items:
            item["_id"] = str(item["_id"])
        
        count = await evidence_collection.count_documents(query)
        return {"items": items, "total": count, "skip": skip, "limit": limit}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/evidence/{evidence_id}")
async def get_evidence_by_id(evidence_id: str):
    try:
        evidence = await evidence_collection.find_one({"_id": ObjectId(evidence_id)})
        if not evidence:
            raise HTTPException(status_code=404, detail="Evidence not found")
        evidence["_id"] = str(evidence["_id"])
        return evidence
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/evidence/bates/{bates_number}")
async def get_evidence_by_bates(bates_number: str):
    try:
        evidence = await evidence_collection.find_one({"bates_number": bates_number})
        if not evidence:
            raise HTTPException(status_code=404, detail="Evidence not found")
        evidence["_id"] = str(evidence["_id"])
        return evidence
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.put("/evidence/{evidence_id}")
async def update_evidence(evidence_id: str, updates: dict):
    try:
        chain_entry = {
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "action": "UPDATED",
            "device_id": "web",
            "file_hash": calculate_hash(str(updates)),
            "user": "System"
        }
        
        update_data = {k: v for k, v in updates.items() if k != "_id"}
        
        result = await evidence_collection.update_one(
            {"_id": ObjectId(evidence_id)},
            {
                "$set": update_data,
                "$push": {"chain_of_custody": chain_entry}
            }
        )
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Evidence not found")
        return {"message": "Evidence updated", "chain_entry": chain_entry}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.delete("/evidence/{evidence_id}")
async def delete_evidence(evidence_id: str):
    try:
        result = await evidence_collection.delete_one({"_id": ObjectId(evidence_id)})
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Evidence not found")
        return {"message": "Evidence deleted"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/evidence/search")
async def search_evidence(search: SearchRequest):
    try:
        query = {}
        if search.query:
            query["$or"] = [
                {"bates_number": {"$regex": search.query, "$options": "i"}},
                {"description": {"$regex": search.query, "$options": "i"}},
                {"tags": {"$regex": search.query, "$options": "i"}}
            ]
        if search.tags:
            query["tags"] = {"$all": search.tags}
        if search.date_from or search.date_to:
            query["timestamp"] = {}
            if search.date_from:
                query["timestamp"]["$gte"] = search.date_from
            if search.date_to:
                query["timestamp"]["$lte"] = search.date_to
        
        cursor = evidence_collection.find(query, {"file_data": 0}).sort("sequence", -1)
        items = await cursor.to_list(length=None)
        for item in items:
            item["_id"] = str(item["_id"])
        return {"items": items, "total": len(items)}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Tags
@api_router.get("/tags")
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

# Auto-tag
@api_router.post("/auto-tag")
async def auto_tag_text(request: dict):
    try:
        text = request.get("text", "")
        user_profile = request.get("user_profile", {})
        existing_tags = request.get("existing_tags", [])
        tags = AutoTagEngine.extract_tags(text, existing_tags, user_profile)
        ai_suggested = AutoTagEngine.get_ai_suggested_tags(text, existing_tags)
        return {"tags": tags, "ai_suggested": ai_suggested}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Extract timestamp from image
@api_router.post("/extract-timestamp")
async def extract_timestamp(request: dict):
    """Extract EXIF timestamp from base64 image data
    Input: {"image_data": "data:image/jpeg;base64,..."}
    Output: {"timestamp": "2026-02-11T08:37:00", "source": "exif"}
    """
    try:
        image_data = request.get("image_data", "")
        if not image_data:
            raise HTTPException(status_code=400, detail="No image data provided")
        
        result = extract_image_timestamp(image_data)
        return result
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Batch extract timestamps
@api_router.post("/extract-timestamps-batch")
async def extract_timestamps_batch(request: dict):
    """Extract timestamps AND GPS from multiple images
    Input: {"images": [{"file_data": "...", "filename": "..."}, ...]}
    Output: {"results": [...], "event_timestamp": "...", "event_gps": {...}, "file_count": N}
    """
    try:
        images = request.get("images", [])
        if not images:
            raise HTTPException(status_code=400, detail="No images provided")
        
        results = []
        timestamps = []
        gps_locations = []
        
        for idx, img in enumerate(images):
            file_data = img.get("file_data", "")
            filename = img.get("filename", f"file_{idx}")
            
            # Use the new combined extraction function
            metadata = extract_image_metadata(file_data)
            metadata["filename"] = filename
            results.append(metadata)
            
            if metadata.get("timestamp"):
                timestamps.append(metadata["timestamp"])
            
            if metadata.get("gps"):
                gps_locations.append(metadata["gps"])
        
        # Find earliest timestamp for event grouping
        event_timestamp = None
        if timestamps:
            timestamps.sort()
            event_timestamp = timestamps[0]
        
        # Use first GPS location found for event
        event_gps = gps_locations[0] if gps_locations else None
        
        return {
            "results": results,
            "event_timestamp": event_timestamp,
            "event_gps": event_gps,
            "file_count": len(images),
            "timestamps_found": len(timestamps),
            "gps_found": len(gps_locations)
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Batch create evidence (event grouping)
class BatchEvidenceRequest(BaseModel):
    images: List[dict]  # [{file_data, filename, timestamp, gps}, ...]
    event_timestamp: str  # The event time (earliest from batch)
    event_gps: Optional[dict] = None  # GPS location for event
    description: str = ""
    tags: List[str] = []
    prefix: str = "SB"

@api_router.post("/evidence/batch")
async def create_evidence_batch(request: BatchEvidenceRequest):
    """Create multiple evidence items grouped under one event
    All items share the same event timestamp, GPS, and description
    Each gets its own Bates number
    """
    try:
        if not request.images:
            raise HTTPException(status_code=400, detail="No images provided")
        
        # Get starting sequence
        last_evidence = await evidence_collection.find_one(
            {"prefix": request.prefix},
            sort=[("sequence", -1)]
        )
        next_sequence = (last_evidence["sequence"] + 1) if last_evidence else 1
        
        # Auto-tag from description
        auto_tags = AutoTagEngine.extract_tags(request.description, request.tags, {})
        
        created_items = []
        event_id = hashlib.md5(f"{request.event_timestamp}_{datetime.now().isoformat()}".encode()).hexdigest()[:12]
        
        for idx, img in enumerate(request.images):
            bates_number = f"{request.prefix}-{next_sequence:04d}"
            
            # Use individual image timestamp if available, else event timestamp
            img_timestamp = img.get("timestamp") or request.event_timestamp
            
            # Use individual GPS or event GPS
            img_gps = img.get("gps") or request.event_gps
            
            # Build location object
            location = None
            if img_gps:
                location = {
                    "lat": img_gps.get("latitude"),
                    "lng": img_gps.get("longitude"),
                    "source": img_gps.get("source", "exif"),
                    "map_url": img_gps.get("map_url")
                }
            
            chain_entry = {
                "timestamp": datetime.now(timezone.utc).isoformat(),
                "action": "BATCH_CAPTURED",
                "device_id": "web",
                "file_hash": calculate_hash(img.get("file_data", "")[:100]),
                "user": "User",
                "event_id": event_id,
                "location": f"{location['lat']}, {location['lng']} (EXIF)" if location else None
            }
            
            evidence_doc = {
                "bates_number": bates_number,
                "prefix": request.prefix,
                "sequence": next_sequence,
                "timestamp": img_timestamp,  # The ACTUAL event time
                "event_timestamp": request.event_timestamp,  # Group timestamp
                "event_id": event_id,
                "type": "screenshot" if "screenshot" in img.get("filename", "").lower() or "png" in img.get("filename", "").lower() else "photo",
                "file_data": img.get("file_data", ""),
                "tags": auto_tags,
                "description": request.description,
                "location": location,
                "metadata": {
                    "device": "Web Browser",
                    "user": "User",
                    "original_filename": img.get("filename", ""),
                    "timestamp_source": img.get("timestamp_source", "unknown"),
                    "gps_source": img_gps.get("source") if img_gps else None,
                    "batch_index": idx,
                    "batch_total": len(request.images)
                },
                "encrypted": False,
                "chain_of_custody": [chain_entry],
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            
            result = await evidence_collection.insert_one(evidence_doc)
            created_items.append({
                "_id": str(result.inserted_id),
                "bates_number": bates_number,
                "timestamp": img_timestamp,
                "filename": img.get("filename", ""),
                "gps": location
            })
            })
            
            next_sequence += 1
        
        return {
            "event_id": event_id,
            "event_timestamp": request.event_timestamp,
            "items_created": len(created_items),
            "items": created_items,
            "tags": auto_tags
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Stats
@api_router.get("/stats")
async def get_stats():
    try:
        total_evidence = await evidence_collection.count_documents({})
        type_pipeline = [{"$group": {"_id": "$type", "count": {"$sum": 1}}}]
        type_cursor = evidence_collection.aggregate(type_pipeline)
        by_type = await type_cursor.to_list(length=None)
        
        return {
            "total_evidence": total_evidence,
            "by_type": {item["_id"]: item["count"] for item in by_type if item["_id"]}
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# PDF Export
@api_router.post("/export/pdf")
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
            raise HTTPException(status_code=404, detail="No evidence found")
        
        pdf_path = f"/tmp/evidence_binder_{datetime.now().strftime('%Y%m%d_%H%M%S')}.pdf"
        c = canvas.Canvas(pdf_path, pagesize=letter)
        width, height = letter
        
        # Title page
        c.setFillColor(HexColor("#DC143C"))
        c.rect(0, height - 100, width, 100, fill=True, stroke=False)
        c.setFillColor(HexColor("#FFFFFF"))
        c.setFont("Helvetica-Bold", 28)
        c.drawCentredString(width / 2, height - 50, "ARA'S LAW")
        c.setFont("Helvetica-Bold", 16)
        c.drawCentredString(width / 2, height - 75, "EVIDENCE BINDER")
        
        c.setFillColor(HexColor("#000000"))
        c.setFont("Helvetica", 12)
        c.drawString(50, height - 140, f"Generated: {datetime.now().strftime('%B %d, %Y at %I:%M %p')}")
        c.drawString(50, height - 160, f"Total Items: {len(items)}")
        c.drawString(50, height - 180, '"Receipts in. Proof out."')
        c.showPage()
        
        # Evidence pages
        for item in items:
            # Bates stamp
            c.setFillColor(HexColor("#DC143C"))
            c.setFont("Helvetica-Bold", 14)
            bates_text = f"{item['bates_number']} | {item.get('timestamp', '')[:10]}"
            c.drawRightString(width - 50, height - 30, bates_text)
            
            # Chain of custody
            c.setFillColor(HexColor("#666666"))
            c.setFont("Helvetica", 8)
            if item.get("chain_of_custody"):
                chain = item["chain_of_custody"][0]
                chain_text = f"Chain: {chain['action']} {chain['timestamp'][:16]} | Hash: {chain['file_hash']}"
                c.drawString(50, height - 50, chain_text)
            
            # Location (GPS from EXIF)
            location = item.get("location")
            if location and location.get("lat") and location.get("lng"):
                c.setFillColor(HexColor("#3B82F6"))  # Blue for GPS
                c.setFont("Helvetica-Bold", 9)
                loc_text = f"Location: {location['lat']:.6f}, {location['lng']:.6f} (EXIF)"
                c.drawString(50, height - 65, loc_text)
                y_offset = 85
            else:
                y_offset = 65
            
            # Tags
            c.setFillColor(HexColor("#000000"))
            c.setFont("Helvetica", 10)
            if item.get("tags"):
                c.drawString(50, height - y_offset - 15, f"Tags: {', '.join(item['tags'][:8])}")
                y_offset += 25
            
            # Description
            c.setFont("Helvetica", 11)
            y_pos = height - y_offset - 30
            desc = item.get("description", "")
            words = desc.split()
            line = ""
            for word in words[:100]:
                if len(line + word) < 80:
                    line += word + " "
                else:
                    c.drawString(50, y_pos, line)
                    y_pos -= 15
                    line = word + " "
                    if y_pos < 150:
                        break
            if line and y_pos >= 150:
                c.drawString(50, y_pos, line)
            
            # Image if available
            file_data = item.get("file_data", "")
            if item.get("type") in ["photo", "screenshot"] and file_data:
                try:
                    if file_data.startswith("data:image"):
                        file_data = file_data.split(",")[1]
                    img_data = base64.b64decode(file_data)
                    img = Image.open(io.BytesIO(img_data))
                    max_width = width - 100
                    max_height = 350
                    img.thumbnail((max_width, max_height), Image.Resampling.LANCZOS)
                    
                    img_buffer = io.BytesIO()
                    if img.mode in ('RGBA', 'P'):
                        img = img.convert('RGB')
                    img.save(img_buffer, format='JPEG')
                    img_buffer.seek(0)
                    
                    img_reader = ImageReader(img_buffer)
                    c.drawImage(img_reader, 50, 150, width=img.width, height=img.height, preserveAspectRatio=True)
                except Exception:
                    pass
            
            c.showPage()
        
        c.save()
        
        return FileResponse(
            pdf_path,
            media_type="application/pdf",
            filename=f"ArasLaw_Evidence_Binder_{datetime.now().strftime('%Y%m%d')}.pdf"
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# CSV Export
@api_router.post("/export/csv")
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
            'bates_number', 'timestamp', 'type', 'tags', 'description', 'location'
        ])
        writer.writeheader()
        
        for item in items:
            writer.writerow({
                'bates_number': item.get('bates_number'),
                'timestamp': item.get('timestamp'),
                'type': item.get('type'),
                'tags': ', '.join(item.get('tags', [])),
                'description': item.get('description'),
                'location': json.dumps(item.get('location')) if item.get('location') else ''
            })
        
        output.seek(0)
        return StreamingResponse(
            io.BytesIO(output.getvalue().encode()),
            media_type="text/csv",
            headers={"Content-Disposition": f"attachment; filename=evidence_{datetime.now().strftime('%Y%m%d')}.csv"}
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Court Analysis
@api_router.post("/analyze/court")
async def analyze_for_court():
    try:
        cursor = evidence_collection.find({}).sort("timestamp", 1)
        items = await cursor.to_list(length=None)
        
        if not items:
            raise HTTPException(status_code=404, detail="No evidence to analyze")
        
        total_alienation = 0
        total_threats = 0
        total_custody_blocks = 0
        
        for item in items:
            patterns = analyze_text_for_patterns(item.get("description", ""))
            total_alienation += patterns["alienation_count"]
            total_threats += patterns["threat_count"]
            total_custody_blocks += patterns["custody_block_count"]
        
        total_score = total_alienation + (total_threats * 2) + (total_custody_blocks * 1.5)
        violation_heat = "RED" if total_score >= 10 else "YELLOW" if total_score >= 5 else "GREEN"
        
        return {
            "summary": {
                "total_evidence_items": len(items),
                "analysis_date": datetime.now(timezone.utc).isoformat(),
                "violation_heat": violation_heat
            },
            "patterns": {
                "alienation_hits": total_alienation,
                "threat_hits": total_threats,
                "custody_blocks": total_custody_blocks
            }
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Seed endpoint
@api_router.post("/seed")
async def seed_database():
    """Seed database with evidence from evidence_raw folder"""
    try:
        evidence_dir = "/app/evidence_raw"
        if not os.path.exists(evidence_dir):
            return {"message": "No evidence_raw folder found", "seeded": 0}
        
        # Clear existing
        await evidence_collection.delete_many({})
        
        TAGS_POOL = ["NOLA", "custody", "alienation", "Emily", "text_message", "communication", "evidence", "court"]
        TYPE_MAP = {"HEIC": "photo", "PNG": "screenshot", "jpg": "photo", "jpeg": "photo"}
        
        import random
        from datetime import timedelta
        
        files = []
        for filename in sorted(os.listdir(evidence_dir)):
            if filename.endswith(('.HEIC', '.PNG', '.jpg', '.jpeg', '.heic', '.png')):
                files.append(filename)
        
        base_date = datetime(2024, 8, 15)
        seeded = 0
        
        for idx, filename in enumerate(files[:50], start=1):
            file_path = os.path.join(evidence_dir, filename)
            try:
                with open(file_path, 'rb') as f:
                    file_bytes = f.read()
                    file_base64 = base64.b64encode(file_bytes).decode('utf-8')
                
                ext = filename.split('.')[-1].upper()
                evidence_type = TYPE_MAP.get(ext, "document")
                timestamp = base_date + timedelta(days=idx // 3, hours=idx % 24)
                tags = random.sample(TAGS_POOL, k=random.randint(2, 5))
                
                description = f"Text message screenshot - Evidence of communication" if "TEXT" in filename else f"Photo evidence - Captured on {timestamp.strftime('%B %d, %Y')}"
                
                evidence_doc = {
                    "bates_number": f"SB-{idx:04d}",
                    "prefix": "SB",
                    "sequence": idx,
                    "timestamp": timestamp.isoformat(),
                    "type": evidence_type,
                    "file_data": f"data:image/{ext.lower()};base64,{file_base64}",
                    "tags": tags,
                    "description": description,
                    "location": {"lat": 29.9511 + random.uniform(-0.1, 0.1), "lng": -90.0715 + random.uniform(-0.1, 0.1)},
                    "metadata": {"device": "iPhone 14 Pro", "user": "Scott Burton", "original_filename": filename, "file_size": len(file_bytes)},
                    "encrypted": False,
                    "chain_of_custody": [{
                        "timestamp": datetime.now(timezone.utc).isoformat(),
                        "action": "SEEDED",
                        "device_id": "system",
                        "file_hash": calculate_hash(file_base64[:50]),
                        "user": "System"
                    }],
                    "created_at": datetime.now(timezone.utc).isoformat()
                }
                
                await evidence_collection.insert_one(evidence_doc)
                seeded += 1
            except Exception:
                continue
        
        await evidence_collection.create_index("bates_number", unique=True)
        await evidence_collection.create_index("sequence")
        await evidence_collection.create_index("tags")
        
        return {"message": f"Seeded {seeded} evidence items", "seeded": seeded}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Include router
app.include_router(api_router)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()
