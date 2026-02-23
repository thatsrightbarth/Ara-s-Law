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

# Include the router in the main app
app.include_router(api_router)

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