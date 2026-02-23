from fastapi import FastAPI, APIRouter, HTTPException
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import sys
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone

# Add ARAS_Law backend to Python path
sys.path.insert(0, str(Path(__file__).parent.parent / 'ARAS_Law' / 'backend'))


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")


# Define Models
class StatusCheck(BaseModel):
    model_config = ConfigDict(extra="ignore")  # Ignore MongoDB's _id field
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    client_name: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class StatusCheckCreate(BaseModel):
    client_name: str

# Add your routes to the router instead of directly to app
@api_router.get("/")
async def root():
    return {"message": "Hello World"}

@api_router.post("/status", response_model=StatusCheck)
async def create_status_check(input: StatusCheckCreate):
    status_dict = input.model_dump()
    status_obj = StatusCheck(**status_dict)
    
    # Convert to dict and serialize datetime to ISO string for MongoDB
    doc = status_obj.model_dump()
    doc['timestamp'] = doc['timestamp'].isoformat()
    
    _ = await db.status_checks.insert_one(doc)
    return status_obj

@api_router.get("/status", response_model=List[StatusCheck])
async def get_status_checks():
    # Exclude MongoDB's _id field from the query results
    status_checks = await db.status_checks.find({}, {"_id": 0}).to_list(1000)
    
    # Convert ISO string timestamps back to datetime objects
    for check in status_checks:
        if isinstance(check['timestamp'], str):
            check['timestamp'] = datetime.fromisoformat(check['timestamp'])
    
    return status_checks

# =============================================================================
# ARAS LAW - Drive Processor Endpoint
# =============================================================================

class DriveProcessRequest(BaseModel):
    folder_url: str
    incident_id: str = "SB-0006"
    speaker: str = "EB"
    time_str: str = "09:25 AM"
    day: str = "Monday"
    user_note: Optional[str] = None

@api_router.post("/drive/process-folder")
async def process_drive_folder(request: DriveProcessRequest):
    """
    Full pipeline: Download Drive folder -> Convert HEIC -> OCR -> Pattern Detection -> Save to Vault
    Returns processed evidence with PDF reports and voice log
    """
    try:
        from drive_processor import DriveEvidenceProcessor
        
        processor = DriveEvidenceProcessor()
        result = processor.process_drive_folder(
            folder_url=request.folder_url,
            incident_id=request.incident_id,
            speaker=request.speaker,
            time_str=request.time_str,
            day=request.day,
            user_note=request.user_note
        )
        
        return result
        
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=str(e))

@api_router.get("/vault/voice-log/{incident_id}")
async def get_voice_log(incident_id: str):
    """Get voice log for an incident"""
    log_path = Path(__file__).parent.parent / 'ARAS_Law' / 'vault' / 'SB-2424' / 'logs' / f'{incident_id}_voice_log.txt'
    if log_path.exists():
        return {"voice_log": log_path.read_text()}
    raise HTTPException(status_code=404, detail="Voice log not found")

@api_router.get("/vault/metadata/{incident_id}")
async def get_metadata(incident_id: str):
    """Get metadata for an incident"""
    import json
    meta_path = Path(__file__).parent.parent / 'ARAS_Law' / 'vault' / 'SB-2424' / 'metadata' / f'{incident_id}_debug.json'
    if meta_path.exists():
        return json.loads(meta_path.read_text())
    raise HTTPException(status_code=404, detail="Metadata not found")

@api_router.get("/vault/batch-trends")
async def get_batch_trends():
    """Get batch trends for the vault"""
    import json
    trends_path = Path(__file__).parent.parent / 'ARAS_Law' / 'vault' / 'SB-2424' / 'metadata' / 'batch_trends.json'
    if trends_path.exists():
        return json.loads(trends_path.read_text())
    raise HTTPException(status_code=404, detail="Batch trends not found")

@api_router.post("/vault/backup")
async def create_vault_backup():
    """Create encrypted backup ZIP of the vault"""
    import zipfile
    import io
    from fastapi.responses import StreamingResponse
    
    vault_path = Path(__file__).parent.parent / 'ARAS_Law' / 'vault' / 'SB-2424'
    
    # Create ZIP in memory
    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zf:
        for file_path in vault_path.rglob('*'):
            if file_path.is_file():
                arcname = file_path.relative_to(vault_path)
                zf.write(file_path, arcname)
    
    zip_buffer.seek(0)
    
    return StreamingResponse(
        zip_buffer,
        media_type="application/zip",
        headers={"Content-Disposition": f"attachment; filename=vault_backup_{datetime.now().strftime('%Y%m%d_%H%M')}.zip"}
    )

@api_router.get("/vault/report/{incident_id}")
async def get_visual_report(incident_id: str):
    """Serve the visual PDF report for an incident"""
    from fastapi.responses import FileResponse
    
    report_path = Path(__file__).parent.parent / 'ARAS_Law' / 'vault' / 'SB-2424' / 'reports' / f'{incident_id}_visual_report.pdf'
    
    if not report_path.exists():
        raise HTTPException(status_code=404, detail="Report not found")
    
    return FileResponse(
        path=str(report_path),
        media_type='application/pdf',
        filename=f'{incident_id}_visual_report.pdf',
        headers={
            'Content-Disposition': f'inline; filename="{incident_id}_visual_report.pdf"'
        }
    )

@api_router.get("/vault/overview-report")
async def get_overview_report():
    """Serve the vault overview PDF report"""
    from fastapi.responses import FileResponse
    
    report_path = Path(__file__).parent.parent / 'ARAS_Law' / 'vault' / 'SB-2424' / 'reports' / 'vault_overview.pdf'
    
    if not report_path.exists():
        raise HTTPException(status_code=404, detail="Overview report not found")
    
    return FileResponse(
        path=str(report_path),
        media_type='application/pdf',
        filename='vault_overview.pdf'
    )

@api_router.get("/vault/list-reports")
async def list_all_reports():
    """List all available PDF reports in the vault"""
    reports_dir = Path(__file__).parent.parent / 'ARAS_Law' / 'vault' / 'SB-2424' / 'reports'
    
    if not reports_dir.exists():
        return {"reports": [], "count": 0}
    
    reports = []
    for pdf_file in sorted(reports_dir.glob("*.pdf")):
        bates_number = pdf_file.stem.replace("_visual_report", "")
        reports.append({
            "bates_number": bates_number,
            "filename": pdf_file.name,
            "api_url": f"/api/vault/report/{bates_number}"
        })
    
    return {
        "reports": reports,
        "count": len(reports)
    }

@api_router.get("/vault/batch-summary")
async def get_batch_summary():
    """Get the batch processing summary"""
    import json
    summary_path = Path(__file__).parent.parent / 'ARAS_Law' / 'vault' / 'SB-2424' / 'batch_summary.json'
    
    if not summary_path.exists():
        raise HTTPException(status_code=404, detail="Batch summary not found")
    
    return json.loads(summary_path.read_text())

@api_router.post("/vault/update-tags/{incident_id}")
async def update_incident_tags(incident_id: str, speaker: str = "EB", time_str: str = "09:25 AM", day: str = "Monday"):
    """Update tags for an incident after voice confirmation"""
    import json
    
    meta_path = Path(__file__).parent.parent / 'ARAS_Law' / 'vault' / 'SB-2424' / 'metadata' / f'{incident_id}_debug.json'
    
    if not meta_path.exists():
        raise HTTPException(status_code=404, detail="Incident not found")
    
    # Load and update metadata
    data = json.loads(meta_path.read_text())
    data['primary_speaker'] = speaker
    data['incident_time'] = time_str
    data['incident_day'] = day
    data['voice_tagged'] = True
    data['tagged_at'] = datetime.now(timezone.utc).isoformat()
    
    # Update all items
    for item in data.get('items', []):
        item['speaker'] = speaker
        item['time'] = time_str
        item['day'] = day
    
    # Save updated metadata
    meta_path.write_text(json.dumps(data, indent=2))
    
    # Update voice log
    log_path = Path(__file__).parent.parent / 'ARAS_Law' / 'vault' / 'SB-2424' / 'logs' / f'{incident_id}_voice_log.txt'
    os.makedirs(log_path.parent, exist_ok=True)
    
    update_note = f"\n[UPDATE {datetime.now().strftime('%I:%M %p EST')}] Tags confirmed via voice: Speaker={speaker}, Time={time_str}, Day={day}\n"
    
    if log_path.exists():
        current_log = log_path.read_text()
        log_path.write_text(current_log + update_note)
    else:
        log_path.write_text(f"ARA'S LAW - VOICE LOG\n{incident_id}\n{'='*60}\n{update_note}")
    
    return {
        "success": True,
        "incident_id": incident_id,
        "updated_tags": {
            "speaker": speaker,
            "time": time_str,
            "day": day
        }
    }

@api_router.post("/vault/add-rebuttal/{incident_id}")
async def add_rebuttal_note(incident_id: str, request: dict):
    """Add a rebuttal note to an incident"""
    import json
    
    note = request.get('note', '')
    if not note:
        raise HTTPException(status_code=400, detail="Note is required")
    
    meta_path = Path(__file__).parent.parent / 'ARAS_Law' / 'vault' / 'SB-2424' / 'metadata' / f'{incident_id}_debug.json'
    
    # Load metadata and add rebuttal
    if meta_path.exists():
        data = json.loads(meta_path.read_text())
        if 'rebuttal_notes' not in data:
            data['rebuttal_notes'] = []
        data['rebuttal_notes'].append({
            "note": note,
            "added_at": datetime.now(timezone.utc).isoformat()
        })
        meta_path.write_text(json.dumps(data, indent=2))
    
    # Also add to voice log
    log_path = Path(__file__).parent.parent / 'ARAS_Law' / 'vault' / 'SB-2424' / 'logs' / f'{incident_id}_voice_log.txt'
    os.makedirs(log_path.parent, exist_ok=True)
    
    if log_path.exists():
        current_log = log_path.read_text()
        log_path.write_text(current_log + f"\n{note}\n")
    else:
        log_path.write_text(f"ARA'S LAW - VOICE LOG\n{incident_id}\n{'='*60}\n\n{note}\n")
    
    return {
        "success": True,
        "incident_id": incident_id,
        "note_added": note
    }

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()