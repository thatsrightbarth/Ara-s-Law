from fastapi import FastAPI, File, UploadFile, HTTPException, Form
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel
from typing import List, Optional
from datetime import datetime
from bson import ObjectId
import os
import base64
import io
from PIL import Image
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader
from Crypto.Cipher import AES
from Crypto.Random import get_random_bytes
from Crypto.Util.Padding import pad, unpad
import hashlib
from dotenv import load_dotenv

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

# Models
class EvidenceItem(BaseModel):
    bates_number: Optional[str] = None
    prefix: str = "SB"
    sequence: Optional[int] = None
    timestamp: str
    type: str  # text_message, photo, audio, video, screenshot, document
    file_data: str  # base64 encoded
    tags: List[str] = []
    description: str = ""
    location: Optional[dict] = None
    metadata: Optional[dict] = None
    encrypted: bool = True

class Firm(BaseModel):
    name: str
    bates_prefix: str
    logo: Optional[str] = None
    color_scheme: Optional[dict] = None
    contact_email: str = ""

class TagsRequest(BaseModel):
    tags: List[str]

class ExportRequest(BaseModel):
    evidence_ids: Optional[List[str]] = None
    tags: Optional[List[str]] = None

# Encryption utilities
ENCRYPTION_KEY = b'AraSLawEvidence2025SecureVault32'  # 32 bytes for AES-256

def encrypt_data(data: str) -> str:
    """Encrypt data using AES-256"""
    cipher = AES.new(ENCRYPTION_KEY, AES.MODE_CBC)
    ct_bytes = cipher.encrypt(pad(data.encode('utf-8'), AES.block_size))
    iv = base64.b64encode(cipher.iv).decode('utf-8')
    ct = base64.b64encode(ct_bytes).decode('utf-8')
    return f"{iv}::{ct}"

def decrypt_data(encrypted_data: str) -> str:
    """Decrypt AES-256 encrypted data"""
    try:
        iv, ct = encrypted_data.split('::')
        cipher = AES.new(ENCRYPTION_KEY, AES.MODE_CBC, base64.b64decode(iv))
        pt = unpad(cipher.decrypt(base64.b64decode(ct)), AES.block_size)
        return pt.decode('utf-8')
    except:
        return encrypted_data  # Return as-is if decryption fails

@app.get("/")
async def root():
    return {"message": "Ara's Law - Evidence Vault API", "version": "1.0.0"}

@app.get("/api/health")
async def health():
    return {"status": "healthy", "database": "connected"}

# Evidence endpoints
@app.post("/api/evidence")
async def create_evidence(evidence: EvidenceItem):
    """Create new evidence item with auto-Bates numbering"""
    try:
        # Get next sequence number for this prefix
        last_evidence = await evidence_collection.find_one(
            {"prefix": evidence.prefix},
            sort=[("sequence", -1)]
        )
        
        next_sequence = (last_evidence["sequence"] + 1) if last_evidence else 1
        bates_number = f"{evidence.prefix}-{next_sequence:04d}"
        
        # Encrypt file data if not already encrypted
        file_data = evidence.file_data
        if evidence.encrypted and not file_data.startswith("encrypted:"):
            file_data = f"encrypted:{encrypt_data(file_data)}"
        
        evidence_doc = {
            "bates_number": bates_number,
            "prefix": evidence.prefix,
            "sequence": next_sequence,
            "timestamp": evidence.timestamp,
            "type": evidence.type,
            "file_data": file_data,
            "tags": evidence.tags,
            "description": evidence.description,
            "location": evidence.location,
            "metadata": evidence.metadata,
            "encrypted": evidence.encrypted,
            "created_at": datetime.utcnow().isoformat()
        }
        
        result = await evidence_collection.insert_one(evidence_doc)
        return {
            "_id": str(result.inserted_id),
            "bates_number": bates_number,
            "sequence": next_sequence
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/evidence")
async def get_all_evidence(
    prefix: Optional[str] = None,
    tags: Optional[str] = None,
    limit: int = 100,
    skip: int = 0
):
    """Get all evidence items with optional filtering"""
    try:
        query = {}
        if prefix:
            query["prefix"] = prefix
        if tags:
            tag_list = [t.strip() for t in tags.split(",")]
            query["tags"] = {"$in": tag_list}
        
        cursor = evidence_collection.find(query).sort("sequence", -1).skip(skip).limit(limit)
        items = await cursor.to_list(length=limit)
        
        # Decrypt file_data for transmission
        for item in items:
            item["_id"] = str(item["_id"])
            if item.get("encrypted") and item.get("file_data", "").startswith("encrypted:"):
                encrypted_part = item["file_data"][10:]  # Remove "encrypted:" prefix
                item["file_data"] = decrypt_data(encrypted_part)
        
        count = await evidence_collection.count_documents(query)
        
        return {
            "items": items,
            "total": count,
            "skip": skip,
            "limit": limit
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/evidence/{evidence_id}")
async def get_evidence_by_id(evidence_id: str):
    """Get single evidence item by ID"""
    try:
        evidence = await evidence_collection.find_one({"_id": ObjectId(evidence_id)})
        if not evidence:
            raise HTTPException(status_code=404, detail="Evidence not found")
        
        evidence["_id"] = str(evidence["_id"])
        
        # Decrypt file_data
        if evidence.get("encrypted") and evidence.get("file_data", "").startswith("encrypted:"):
            encrypted_part = evidence["file_data"][10:]
            evidence["file_data"] = decrypt_data(encrypted_part)
        
        return evidence
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/evidence/bates/{bates_number}")
async def get_evidence_by_bates(bates_number: str):
    """Get evidence by Bates number"""
    try:
        evidence = await evidence_collection.find_one({"bates_number": bates_number})
        if not evidence:
            raise HTTPException(status_code=404, detail="Evidence not found")
        
        evidence["_id"] = str(evidence["_id"])
        
        # Decrypt file_data
        if evidence.get("encrypted") and evidence.get("file_data", "").startswith("encrypted:"):
            encrypted_part = evidence["file_data"][10:]
            evidence["file_data"] = decrypt_data(encrypted_part)
        
        return evidence
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.put("/api/evidence/{evidence_id}/tags")
async def update_tags(evidence_id: str, tags_request: TagsRequest):
    """Update tags for an evidence item"""
    try:
        result = await evidence_collection.update_one(
            {"_id": ObjectId(evidence_id)},
            {"$set": {"tags": tags_request.tags}}
        )
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Evidence not found")
        return {"message": "Tags updated successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.delete("/api/evidence/{evidence_id}")
async def delete_evidence(evidence_id: str):
    """Delete evidence item"""
    try:
        result = await evidence_collection.delete_one({"_id": ObjectId(evidence_id)})
        if result.deleted_count == 0:
            raise HTTPException(status_code=404, detail="Evidence not found")
        return {"message": "Evidence deleted successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/tags")
async def get_all_tags():
    """Get all unique tags used across evidence"""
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

@app.post("/api/export/pdf")
async def export_pdf(export_request: ExportRequest):
    """Export evidence items as PDF binder with Bates stamps"""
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
        
        # Create PDF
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
            # Decrypt if needed
            file_data = item.get("file_data", "")
            if item.get("encrypted") and file_data.startswith("encrypted:"):
                encrypted_part = file_data[10:]
                file_data = decrypt_data(encrypted_part)
            
            # Bates stamp (red, top-right)
            c.setFillColorRGB(0.8, 0, 0)  # Red color
            c.setFont("Helvetica-Bold", 14)
            bates_text = f"{item['bates_number']} | {item['timestamp'][:10]}"
            c.drawRightString(width - 50, height - 30, bates_text)
            
            # Reset to black for content
            c.setFillColorRGB(0, 0, 0)
            
            # Tags
            if item.get("tags"):
                c.setFont("Helvetica", 10)
                tags_text = "Tags: " + ", ".join(item["tags"])
                c.drawString(50, height - 70, tags_text)
            
            # Description
            if item.get("description"):
                c.setFont("Helvetica", 11)
                y_pos = height - 100
                # Wrap text
                words = item["description"].split()
                line = ""
                for word in words[:100]:  # Limit to first 100 words
                    if len(line + word) < 80:
                        line += word + " "
                    else:
                        c.drawString(50, y_pos, line)
                        y_pos -= 15
                        line = word + " "
                        if y_pos < 100:
                            break
                if line and y_pos >= 100:
                    c.drawString(50, y_pos, line)
            
            # Image if type is photo/screenshot
            if item.get("type") in ["photo", "screenshot", "text_message"] and file_data:
                try:
                    # Handle base64 image
                    if file_data.startswith("data:image"):
                        file_data = file_data.split(",")[1]
                    
                    img_data = base64.b64decode(file_data)
                    img = Image.open(io.BytesIO(img_data))
                    
                    # Resize to fit page
                    max_width = width - 100
                    max_height = height - 250
                    img.thumbnail((max_width, max_height), Image.Resampling.LANCZOS)
                    
                    img_reader = ImageReader(io.BytesIO(img_data))
                    c.drawImage(img_reader, 50, 150, width=img.width, height=img.height, preserveAspectRatio=True)
                except Exception as img_error:
                    c.setFont("Helvetica", 10)
                    c.drawString(50, height - 150, f"[Image could not be rendered: {str(img_error)[:50]}]")
            
            c.showPage()
        
        c.save()
        
        return FileResponse(
            pdf_path,
            media_type="application/pdf",
            filename=f"evidence_binder_{datetime.now().strftime('%Y%m%d')}.pdf"
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

# Firm management endpoints
@app.post("/api/firms")
async def create_firm(firm: Firm):
    """Create new law firm for white-label"""
    try:
        firm_doc = firm.dict()
        firm_doc["created_at"] = datetime.utcnow().isoformat()
        result = await firms_collection.insert_one(firm_doc)
        return {"_id": str(result.inserted_id), "message": "Firm created successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/firms")
async def get_all_firms():
    """Get all registered firms"""
    try:
        cursor = firms_collection.find({})
        firms = await cursor.to_list(length=None)
        for firm in firms:
            firm["_id"] = str(firm["_id"])
        return {"firms": firms}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/firms/{firm_id}")
async def get_firm(firm_id: str):
    """Get firm by ID"""
    try:
        firm = await firms_collection.find_one({"_id": ObjectId(firm_id)})
        if not firm:
            raise HTTPException(status_code=404, detail="Firm not found")
        firm["_id"] = str(firm["_id"])
        return firm
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.put("/api/firms/{firm_id}")
async def update_firm(firm_id: str, firm: Firm):
    """Update firm details"""
    try:
        result = await firms_collection.update_one(
            {"_id": ObjectId(firm_id)},
            {"$set": firm.dict()}
        )
        if result.matched_count == 0:
            raise HTTPException(status_code=404, detail="Firm not found")
        return {"message": "Firm updated successfully"}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/stats")
async def get_stats():
    """Get statistics about evidence collection"""
    try:
        total_evidence = await evidence_collection.count_documents({})
        total_firms = await firms_collection.count_documents({})
        
        # Evidence by type
        type_pipeline = [
            {"$group": {"_id": "$type", "count": {"$sum": 1}}}
        ]
        type_cursor = evidence_collection.aggregate(type_pipeline)
        by_type = await type_cursor.to_list(length=None)
        
        return {
            "total_evidence": total_evidence,
            "total_firms": total_firms,
            "by_type": {item["_id"]: item["count"] for item in by_type}
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)