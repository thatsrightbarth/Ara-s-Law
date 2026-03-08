from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File, WebSocket, WebSocketDisconnect, Request, Header
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict, EmailStr
from typing import List, Optional, Dict
import uuid
from datetime import datetime, timezone, timedelta
import hashlib
import json
from jose import JWTError, jwt
from passlib.context import CryptContext
from emergentintegrations.llm.openai import OpenAISpeechToText
from emergentintegrations.llm.chat import LlmChat, UserMessage
from emergentintegrations.payments.stripe.checkout import StripeCheckout, CheckoutSessionResponse, CheckoutStatusResponse, CheckoutSessionRequest
import io
import fitz  # PyMuPDF
import requests
import tempfile
import re
from urllib.parse import urlparse, parse_qs

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ.get('MONGO_URL', os.environ.get('MONGODB_URL', 'mongodb://localhost:27017'))
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Security
SECRET_KEY = os.getenv("JWT_SECRET_KEY", "ara-law-secret-key-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# AI Integrations
EMERGENT_LLM_KEY = os.getenv("EMERGENT_LLM_KEY")
stt = OpenAISpeechToText(api_key=EMERGENT_LLM_KEY)

# Stripe
STRIPE_API_KEY = os.getenv("STRIPE_API_KEY")

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# ============= MODELS =============

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    email: EmailStr
    pin_hash: str
    subscription_tier: str = "free"  # free, premium, whitelabel
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    last_question_date: Optional[datetime] = None
    calm_streak: int = 0
    case_strength: float = 0.0

class UserCreate(BaseModel):
    email: EmailStr
    pin: str = "2424"

class UserLogin(BaseModel):
    email: EmailStr
    pin: str

class Token(BaseModel):
    access_token: str
    token_type: str

class VaultEntry(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    title: str
    content: str
    entry_type: str  # evidence, voice_recording, checkin, message
    tags: List[str] = []
    emotions: Optional[Dict[str, float]] = None
    bates_number: str
    chain_hash: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    metadata: Optional[Dict] = {}

class VaultEntryCreate(BaseModel):
    title: str
    content: str
    entry_type: str
    tags: List[str] = []
    metadata: Optional[Dict] = {}

class VoiceRecording(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    transcript: str
    emotions: Dict[str, float]
    keywords: List[str]
    audio_url: Optional[str] = None
    duration: float
    bates_number: str
    chain_hash: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class CheckIn(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    latitude: float
    longitude: float
    location_name: Optional[str] = None
    voice_note: Optional[str] = None
    emotions: Optional[Dict[str, float]] = None
    keywords: List[str] = []
    bates_number: str
    chain_hash: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class CheckInCreate(BaseModel):
    latitude: float
    longitude: float
    location_name: Optional[str] = None
    voice_note: Optional[str] = None

class Message(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    sender: str  # user, mediator, pearl
    content: str
    emotions: Optional[Dict[str, float]] = None
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class MessageCreate(BaseModel):
    content: str
    draft_for: Optional[str] = None  # "pearl" for calm drafts

class QuestionOfDay(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    question: str
    answer: Optional[str] = None
    emotions: Optional[Dict[str, float]] = None
    answered_at: Optional[datetime] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class PaymentTransaction(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: Optional[str] = None
    email: Optional[str] = None
    session_id: str
    amount: float
    currency: str
    payment_status: str  # initiated, paid, failed, expired
    tier: str  # premium, whitelabel
    metadata: Optional[Dict] = {}
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class CoParent(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str  # Person who sent invite
    coparent_email: str
    coparent_id: Optional[str] = None  # Set when accepted
    status: str = "pending"  # pending, active, declined
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    accepted_at: Optional[datetime] = None

class CoParentInvite(BaseModel):
    coparent_email: EmailStr

class DirectMessage(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    sender_id: str
    recipient_id: str
    content: str
    emotions: Optional[Dict[str, float]] = None
    is_calm_draft: bool = False
    read: bool = False
    bates_number: str
    chain_hash: str
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class MessageSend(BaseModel):
    content: str
    use_calm_draft: bool = True

class PushSubscription(BaseModel):
    model_config = ConfigDict(extra="ignore")
    
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    subscription_json: str  # Web Push subscription object as JSON
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

# ============= UTILITIES =============

def generate_bates_number(user_id: str, count: int) -> str:
    """Generate Bates numbering: ARA-BARTH-000001"""
    return f"ARA-BARTH-{count:06d}"

def generate_chain_hash(user_id: str, content: str, previous_hash: str = "0") -> str:
    """Generate blockchain-style hash"""
    data = f"{user_id}{content}{previous_hash}{datetime.now(timezone.utc).isoformat()}"
    return hashlib.sha256(data.encode()).hexdigest()[:16]

async def get_vault_count(user_id: str) -> int:
    """Get total vault entries for Bates numbering"""
    return await db.vault_entries.count_documents({"user_id": user_id})

async def analyze_emotion(text: str) -> Dict:
    """Analyze emotion using GPT-5.2"""
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"emotion-{uuid.uuid4()}",
            system_message="You are an emotion analyst. Analyze the text and return ONLY a JSON object with emotion scores (calm, anger, grief, resolve) from 1-10 and keywords array. Format: {\"emotions\": {\"calm\": 5, \"anger\": 2, \"grief\": 3, \"resolve\": 7}, \"keywords\": [\"keyword1\", \"keyword2\"]}"
        ).with_model("openai", "gpt-5.2")
        
        user_message = UserMessage(text=f"Analyze emotions in this text: {text}")
        response = await chat.send_message(user_message)
        
        # Parse JSON response
        result = json.loads(response)
        return result
    except Exception as e:
        logger.error(f"Emotion analysis failed: {e}")
        # Return default values
        return {
            "emotions": {"calm": 5, "anger": 2, "grief": 3, "resolve": 5},
            "keywords": []
        }

async def redact_names(text: str) -> str:
    """Auto-redact Scott→Barth, Emily/wife→Pearl"""
    replacements = {
        "Scott": "Barth",
        "scott": "Barth",
        "Emily": "Pearl",
        "emily": "Pearl",
        "wife": "Pearl",
        "Wife": "Pearl"
    }
    for old, new in replacements.items():
        text = text.replace(old, new)
    return text

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    """Create JWT token"""
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def verify_pin(plain_pin: str, hashed_pin: str) -> bool:
    """Verify PIN"""
    return pwd_context.verify(plain_pin, hashed_pin)

def get_pin_hash(pin: str) -> str:
    """Hash PIN"""
    return pwd_context.hash(pin)

async def get_current_user(authorization: str = Header(None)) -> dict:
    """Get current user from JWT token"""
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Not authenticated")
    
    token = authorization.split(" ")[1]
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        user_id: str = payload.get("sub")
        if user_id is None:
            raise HTTPException(status_code=401, detail="Invalid token")
        
        user = await db.users.find_one({"id": user_id}, {"_id": 0})
        if user is None:
            raise HTTPException(status_code=401, detail="User not found")
        
        return user
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")

async def calculate_case_strength(user_id: str) -> float:
    """Calculate Case Strength Score (0-100)"""
    # Evidence count (0-40 points)
    evidence_count = await db.vault_entries.count_documents({"user_id": user_id})
    evidence_score = min(evidence_count * 2, 40)
    
    # Calm streak (0-30 points)
    user = await db.users.find_one({"id": user_id})
    calm_score = min(user.get("calm_streak", 0) * 3, 30)
    
    # Check-in reliability (0-30 points)
    checkin_count = await db.checkins.count_documents({"user_id": user_id})
    checkin_score = min(checkin_count * 3, 30)
    
    total = evidence_score + calm_score + checkin_score
    return min(total, 100)

# ============= AUTH ENDPOINTS =============

@api_router.post("/auth/signup", response_model=Token)
async def signup(user_data: UserCreate):
    """Sign up with email and PIN"""
    # Check if user exists
    existing = await db.users.find_one({"email": user_data.email})
    if existing:
        raise HTTPException(status_code=400, detail="Email already registered")
    
    # Create user
    user = User(
        email=user_data.email,
        pin_hash=get_pin_hash(user_data.pin)
    )
    
    user_dict = user.model_dump()
    user_dict['created_at'] = user_dict['created_at'].isoformat()
    
    await db.users.insert_one(user_dict)
    
    # Create token
    access_token = create_access_token(data={"sub": user.id})
    return {"access_token": access_token, "token_type": "bearer"}

@api_router.post("/auth/login", response_model=Token)
async def login(user_data: UserLogin):
    """Login with email and PIN"""
    user = await db.users.find_one({"email": user_data.email}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="Invalid email or PIN")
    
    if not verify_pin(user_data.pin, user["pin_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or PIN")
    
    # Create token
    access_token = create_access_token(data={"sub": user["id"]})
    return {"access_token": access_token, "token_type": "bearer"}

@api_router.get("/auth/me")
async def get_me(authorization: str = Header(None)):
    """Get current user"""
    user = await get_current_user(authorization)
    # Update case strength
    strength = await calculate_case_strength(user["id"])
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"case_strength": strength}}
    )
    user["case_strength"] = strength
    return user

# ============= VOICE RECORDER ENDPOINTS =============

@api_router.post("/voice/upload")
async def upload_voice(
    audio: UploadFile = File(...),
    authorization: str = Header(None)
):
    """Upload voice recording, transcribe, and analyze emotion"""
    user = await get_current_user(authorization)
    
    try:
        # Read audio file
        audio_bytes = await audio.read()
        audio_file = io.BytesIO(audio_bytes)
        audio_file.name = audio.filename or "recording.mp3"
        
        # Transcribe using Whisper
        response = await stt.transcribe(
            file=audio_file,
            model="whisper-1",
            response_format="json"
        )
        transcript = response.text
        
        # Redact names
        transcript = await redact_names(transcript)
        
        # Analyze emotion
        emotion_data = await analyze_emotion(transcript)
        emotions = emotion_data.get("emotions", {})
        keywords = emotion_data.get("keywords", [])
        
        # Generate Bates and hash
        count = await get_vault_count(user["id"])
        bates = generate_bates_number(user["id"], count + 1)
        
        # Get previous hash
        last_entry = await db.vault_entries.find_one(
            {"user_id": user["id"]},
            sort=[("timestamp", -1)]
        )
        prev_hash = last_entry.get("chain_hash", "0") if last_entry else "0"
        chain_hash = generate_chain_hash(user["id"], transcript, prev_hash)
        
        # Save to vault
        voice_entry = VaultEntry(
            user_id=user["id"],
            title=f"Voice Memory: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M')}",
            content=transcript,
            entry_type="voice_recording",
            tags=keywords,
            emotions=emotions,
            bates_number=bates,
            chain_hash=chain_hash,
            metadata={"duration": len(audio_bytes) / 16000}  # Approximate duration
        )
        
        voice_dict = voice_entry.model_dump()
        voice_dict['timestamp'] = voice_dict['timestamp'].isoformat()
        
        await db.vault_entries.insert_one(voice_dict)
        
        return {
            "id": voice_entry.id,
            "transcript": transcript,
            "emotions": emotions,
            "keywords": keywords,
            "bates_number": bates,
            "chain_hash": chain_hash
        }
    
    except Exception as e:
        logger.error(f"Voice upload failed: {e}")
        raise HTTPException(status_code=500, detail=f"Voice processing failed: {str(e)}")

# ============= CHECK-IN ENDPOINTS =============

@api_router.post("/checkin")
async def create_checkin(
    checkin_data: CheckInCreate,
    authorization: str = Header(None)
):
    """Create GPS check-in with optional voice note"""
    user = await get_current_user(authorization)
    
    # Analyze voice note if provided
    emotions = None
    keywords = []
    if checkin_data.voice_note:
        emotion_data = await analyze_emotion(checkin_data.voice_note)
        emotions = emotion_data.get("emotions", {})
        keywords = emotion_data.get("keywords", [])
    
    # Generate Bates and hash
    count = await get_vault_count(user["id"])
    bates = generate_bates_number(user["id"], count + 1)
    
    last_entry = await db.vault_entries.find_one(
        {"user_id": user["id"]},
        sort=[("timestamp", -1)]
    )
    prev_hash = last_entry.get("chain_hash", "0") if last_entry else "0"
    
    content = f"Check-in at ({checkin_data.latitude}, {checkin_data.longitude})"
    if checkin_data.voice_note:
        content += f" - {checkin_data.voice_note}"
    
    chain_hash = generate_chain_hash(user["id"], content, prev_hash)
    
    # Create vault entry
    vault_entry = VaultEntry(
        user_id=user["id"],
        title=f"Check-in: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M')}",
        content=content,
        entry_type="checkin",
        tags=keywords,
        emotions=emotions,
        bates_number=bates,
        chain_hash=chain_hash,
        metadata={
            "latitude": checkin_data.latitude,
            "longitude": checkin_data.longitude,
            "location_name": checkin_data.location_name
        }
    )
    
    vault_dict = vault_entry.model_dump()
    vault_dict['timestamp'] = vault_dict['timestamp'].isoformat()
    
    await db.vault_entries.insert_one(vault_dict)
    
    # Update calm streak if emotions are calm
    if emotions and emotions.get("calm", 0) >= 7:
        await db.users.update_one(
            {"id": user["id"]},
            {"$inc": {"calm_streak": 1}}
        )
    
    return vault_entry.model_dump()

@api_router.get("/checkins")
async def get_checkins(authorization: str = Header(None)):
    """Get all check-ins for user"""
    user = await get_current_user(authorization)
    checkins = await db.vault_entries.find(
        {"user_id": user["id"], "entry_type": "checkin"},
        {"_id": 0}
    ).sort("timestamp", -1).to_list(100)
    return checkins

# ============= VAULT ENDPOINTS =============

@api_router.post("/vault")
async def create_vault_entry(
    entry_data: VaultEntryCreate,
    authorization: str = Header(None)
):
    """Create vault entry"""
    user = await get_current_user(authorization)
    
    # Redact names in content
    content = await redact_names(entry_data.content)
    
    # Generate Bates and hash
    count = await get_vault_count(user["id"])
    bates = generate_bates_number(user["id"], count + 1)
    
    last_entry = await db.vault_entries.find_one(
        {"user_id": user["id"]},
        sort=[("timestamp", -1)]
    )
    prev_hash = last_entry.get("chain_hash", "0") if last_entry else "0"
    chain_hash = generate_chain_hash(user["id"], content, prev_hash)
    
    vault_entry = VaultEntry(
        user_id=user["id"],
        title=entry_data.title,
        content=content,
        entry_type=entry_data.entry_type,
        tags=entry_data.tags,
        bates_number=bates,
        chain_hash=chain_hash,
        metadata=entry_data.metadata
    )
    
    vault_dict = vault_entry.model_dump()
    vault_dict['timestamp'] = vault_dict['timestamp'].isoformat()
    
    await db.vault_entries.insert_one(vault_dict)
    
    return vault_entry.model_dump()

@api_router.get("/vault")
async def get_vault_entries(authorization: str = Header(None)):
    """Get all vault entries for user"""
    user = await get_current_user(authorization)
    entries = await db.vault_entries.find(
        {"user_id": user["id"]},
        {"_id": 0}
    ).sort("timestamp", -1).to_list(1000)
    return entries

@api_router.get("/vault/{entry_id}")
async def get_vault_entry(entry_id: str, authorization: str = Header(None)):
    """Get specific vault entry"""
    user = await get_current_user(authorization)
    entry = await db.vault_entries.find_one(
        {"id": entry_id, "user_id": user["id"]},
        {"_id": 0}
    )
    if not entry:
        raise HTTPException(status_code=404, detail="Entry not found")
    return entry

# ============= MESSAGING HUB ENDPOINTS =============

@api_router.post("/messages/draft")
async def draft_message(
    message_data: MessageCreate,
    authorization: str = Header(None)
):
    """Draft calm message using AI"""
    user = await get_current_user(authorization)
    
    try:
        # Generate calm draft
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"draft-{uuid.uuid4()}",
            system_message="You are Ara, a mediator assistant. Create calm, respectful messages for co-parenting. Keep it brief, empathetic, and solution-focused. Use Barth and Pearl as names."
        ).with_model("openai", "gpt-5.2")
        
        user_message = UserMessage(text=f"Draft a calm message: {message_data.content}")
        response = await chat.send_message(user_message)
        
        # Analyze emotion
        emotion_data = await analyze_emotion(response)
        
        return {
            "draft": response,
            "emotions": emotion_data.get("emotions", {}),
            "original": message_data.content
        }
    except Exception as e:
        logger.error(f"Message draft failed: {e}")
        raise HTTPException(status_code=500, detail="Draft generation failed")

@api_router.post("/messages/webhook")
async def incoming_message_webhook(request: Request):
    """Webhook for incoming SMS/iMessage forwards"""
    try:
        data = await request.json()
        
        # Extract message data (format depends on Shortcuts setup)
        sender = data.get("sender", "unknown")
        content = data.get("content", "")
        user_id = data.get("user_id")  # User must include this in webhook
        
        if not user_id:
            return {"status": "error", "message": "user_id required"}
        
        # Redact names
        content = await redact_names(content)
        
        # Analyze emotion
        emotion_data = await analyze_emotion(content)
        
        # Generate Bates and hash
        count = await get_vault_count(user_id)
        bates = generate_bates_number(user_id, count + 1)
        
        last_entry = await db.vault_entries.find_one(
            {"user_id": user_id},
            sort=[("timestamp", -1)]
        )
        prev_hash = last_entry.get("chain_hash", "0") if last_entry else "0"
        chain_hash = generate_chain_hash(user_id, content, prev_hash)
        
        # Save to vault
        message_entry = VaultEntry(
            user_id=user_id,
            title=f"Message from {sender}: {datetime.now(timezone.utc).strftime('%Y-%m-%d %H:%M')}",
            content=content,
            entry_type="message",
            tags=emotion_data.get("keywords", []),
            emotions=emotion_data.get("emotions", {}),
            bates_number=bates,
            chain_hash=chain_hash,
            metadata={"sender": sender}
        )
        
        message_dict = message_entry.model_dump()
        message_dict['timestamp'] = message_dict['timestamp'].isoformat()
        
        await db.vault_entries.insert_one(message_dict)
        
        return {"status": "success", "bates": bates}
    
    except Exception as e:
        logger.error(f"Webhook failed: {e}")
        return {"status": "error", "message": str(e)}

@api_router.get("/messages")
async def get_messages(authorization: str = Header(None)):
    """Get all messages for user"""
    user = await get_current_user(authorization)
    messages = await db.vault_entries.find(
        {"user_id": user["id"], "entry_type": "message"},
        {"_id": 0}
    ).sort("timestamp", -1).to_list(100)
    return messages

# ============= CO-PARENT MESSAGING =============

@api_router.post("/coparents/invite")
async def invite_coparent(invite: CoParentInvite, authorization: str = Header(None)):
    """Send co-parent invitation"""
    user = await get_current_user(authorization)
    
    # Check if already connected
    existing = await db.coparents.find_one({
        "$or": [
            {"user_id": user["id"], "coparent_email": invite.coparent_email},
            {"coparent_email": user["email"], "user_id": {"$exists": True}}
        ]
    })
    
    if existing:
        raise HTTPException(status_code=400, detail="Already connected or invitation pending")
    
    # Create invitation
    coparent = CoParent(
        user_id=user["id"],
        coparent_email=invite.coparent_email
    )
    
    coparent_dict = coparent.model_dump()
    coparent_dict['created_at'] = coparent_dict['created_at'].isoformat()
    
    await db.coparents.insert_one(coparent_dict)
    
    return {"status": "invited", "coparent_email": invite.coparent_email}

@api_router.get("/coparents")
async def get_coparents(authorization: str = Header(None)):
    """Get all co-parents for user"""
    user = await get_current_user(authorization)
    
    # Find where I'm the sender
    sent = await db.coparents.find(
        {"user_id": user["id"]},
        {"_id": 0}
    ).to_list(100)
    
    # Find where I'm the recipient (by email match)
    received = await db.coparents.find(
        {"coparent_email": user["email"], "status": {"$in": ["pending", "active"]}},
        {"_id": 0}
    ).to_list(100)
    
    return {"sent": sent, "received": received}

@api_router.post("/coparents/{invite_id}/accept")
async def accept_coparent(invite_id: str, authorization: str = Header(None)):
    """Accept co-parent invitation"""
    user = await get_current_user(authorization)
    
    # Find invitation
    invite = await db.coparents.find_one(
        {"id": invite_id, "coparent_email": user["email"], "status": "pending"}
    )
    
    if not invite:
        raise HTTPException(status_code=404, detail="Invitation not found")
    
    # Update invitation
    await db.coparents.update_one(
        {"id": invite_id},
        {
            "$set": {
                "coparent_id": user["id"],
                "status": "active",
                "accepted_at": datetime.now(timezone.utc).isoformat()
            }
        }
    )
    
    return {"status": "accepted"}

@api_router.get("/coparents/{coparent_id}/messages")
async def get_coparent_messages(coparent_id: str, authorization: str = Header(None)):
    """Get message thread with co-parent"""
    user = await get_current_user(authorization)
    
    # Get messages
    messages = await db.direct_messages.find(
        {
            "$or": [
                {"sender_id": user["id"], "recipient_id": coparent_id},
                {"sender_id": coparent_id, "recipient_id": user["id"]}
            ]
        },
        {"_id": 0}
    ).sort("timestamp", 1).to_list(1000)
    
    # Mark as read
    await db.direct_messages.update_many(
        {"sender_id": coparent_id, "recipient_id": user["id"], "read": False},
        {"$set": {"read": True}}
    )
    
    return messages

@api_router.post("/coparents/{coparent_id}/messages")
async def send_coparent_message(
    coparent_id: str,
    message_data: MessageSend,
    authorization: str = Header(None)
):
    """Send message to co-parent"""
    user = await get_current_user(authorization)
    
    # Check if connected
    connection = await db.coparents.find_one({
        "$or": [
            {"user_id": user["id"], "coparent_id": coparent_id, "status": "active"},
            {"user_id": coparent_id, "coparent_id": user["id"], "status": "active"}
        ]
    })
    
    if not connection:
        raise HTTPException(status_code=403, detail="Not connected as co-parents")
    
    # Generate calm draft if requested
    content = message_data.content
    if message_data.use_calm_draft:
        try:
            chat = LlmChat(
                api_key=EMERGENT_LLM_KEY,
                session_id=f"calm-{uuid.uuid4()}",
                system_message="You are Ara, a co-parenting mediator. Rewrite messages to be calm, respectful, and focused on the children. Keep it brief. Use Barth/Pearl names."
            ).with_model("openai", "gpt-5.2")
            
            user_message = UserMessage(text=f"Make this calm and respectful: {message_data.content}")
            content = await chat.send_message(user_message)
        except Exception as e:
            logger.error(f"Calm draft failed: {e}")
    
    # Analyze emotion
    emotion_data = await analyze_emotion(content)
    
    # Generate Bates and hash
    last_message = await db.direct_messages.find_one(
        {"$or": [{"sender_id": user["id"]}, {"recipient_id": user["id"]}]},
        sort=[("timestamp", -1)]
    )
    
    # Count total messages for Bates
    message_count = await db.direct_messages.count_documents({
        "$or": [{"sender_id": user["id"]}, {"recipient_id": user["id"]}]
    })
    
    bates = f"ARA-MSG-{message_count + 1:06d}"
    prev_hash = last_message.get("chain_hash", "0") if last_message else "0"
    chain_hash = generate_chain_hash(user["id"], content, prev_hash)
    
    # Create message
    message = DirectMessage(
        sender_id=user["id"],
        recipient_id=coparent_id,
        content=content,
        emotions=emotion_data.get("emotions", {}),
        is_calm_draft=message_data.use_calm_draft,
        bates_number=bates,
        chain_hash=chain_hash
    )
    
    message_dict = message.model_dump()
    message_dict['timestamp'] = message_dict['timestamp'].isoformat()
    
    await db.direct_messages.insert_one(message_dict)
    
    # Try to send push notification to recipient
    try:
        subscriptions = await db.push_subscriptions.find(
            {"user_id": coparent_id},
            {"_id": 0}
        ).to_list(10)
        
        # Would send push here if web-push library installed
        # For now, just log
        logger.info(f"Would send push to {len(subscriptions)} subscriptions")
    except Exception as e:
        logger.error(f"Push notification failed: {e}")
    
    return message.model_dump()

@api_router.get("/coparents/{coparent_id}/unread-count")
async def get_unread_count(coparent_id: str, authorization: str = Header(None)):
    """Get count of unread messages from co-parent"""
    user = await get_current_user(authorization)
    
    count = await db.direct_messages.count_documents({
        "sender_id": coparent_id,
        "recipient_id": user["id"],
        "read": False
    })
    
    return {"count": count}

@api_router.post("/push/subscribe")
async def subscribe_push(subscription_data: dict, authorization: str = Header(None)):
    """Save push notification subscription"""
    user = await get_current_user(authorization)
    
    # Save subscription
    subscription = PushSubscription(
        user_id=user["id"],
        subscription_json=json.dumps(subscription_data)
    )
    
    sub_dict = subscription.model_dump()
    sub_dict['created_at'] = sub_dict['created_at'].isoformat()
    
    # Remove old subscriptions for this user
    await db.push_subscriptions.delete_many({"user_id": user["id"]})
    
    # Save new subscription
    await db.push_subscriptions.insert_one(sub_dict)
    
    return {"status": "subscribed"}

# ============= QUESTION OF THE DAY =============

@api_router.get("/question-of-day")
async def get_question_of_day(authorization: str = Header(None)):
    """Get daily question (only once per day)"""
    user = await get_current_user(authorization)
    
    # Check if already answered today
    today = datetime.now(timezone.utc).date()
    last_question_date = user.get("last_question_date")
    
    if last_question_date:
        if isinstance(last_question_date, str):
            last_question_date = datetime.fromisoformat(last_question_date).date()
        elif isinstance(last_question_date, datetime):
            last_question_date = last_question_date.date()
        
        if last_question_date == today:
            return {"question": None, "message": "You've already answered today's question"}
    
    # Generate question based on context
    questions = [
        "What's one thing that went right today?",
        "How did pickup feel? Early? Late?",
        "What's one moment you're proud of handling calmly?",
        "Did anything surprise you today?",
        "What's one thing you'd like to improve tomorrow?"
    ]
    
    # Simple rotation based on day
    day_index = datetime.now(timezone.utc).timetuple().tm_yday % len(questions)
    question = questions[day_index]
    
    # Save question
    q_entry = QuestionOfDay(
        user_id=user["id"],
        question=question
    )
    
    q_dict = q_entry.model_dump()
    q_dict['created_at'] = q_dict['created_at'].isoformat()
    
    await db.questions.insert_one(q_dict)
    
    return {"question_id": q_entry.id, "question": question}

@api_router.post("/question-of-day/{question_id}/answer")
async def answer_question(
    question_id: str,
    answer: str,
    authorization: str = Header(None)
):
    """Answer daily question"""
    user = await get_current_user(authorization)
    
    # Get question
    question = await db.questions.find_one(
        {"id": question_id, "user_id": user["id"]},
        {"_id": 0}
    )
    
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    
    # Analyze emotion in answer
    emotion_data = await analyze_emotion(answer)
    
    # Update question
    await db.questions.update_one(
        {"id": question_id},
        {
            "$set": {
                "answer": answer,
                "emotions": emotion_data.get("emotions", {}),
                "answered_at": datetime.now(timezone.utc).isoformat()
            }
        }
    )
    
    # Update user's last question date
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"last_question_date": datetime.now(timezone.utc).isoformat()}}
    )
    
    # If calm, increment streak
    emotions = emotion_data.get("emotions", {})
    if emotions.get("calm", 0) >= 7:
        await db.users.update_one(
            {"id": user["id"]},
            {"$inc": {"calm_streak": 1}}
        )
    
    return {"status": "answered", "emotions": emotions}

# ============= CASE STRENGTH =============

@api_router.get("/case-strength")
async def get_case_strength(authorization: str = Header(None)):
    """Get Case Strength Score"""
    user = await get_current_user(authorization)
    strength = await calculate_case_strength(user["id"])
    
    # Update in database
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"case_strength": strength}}
    )
    
    # Get breakdown
    evidence_count = await db.vault_entries.count_documents({"user_id": user["id"]})
    calm_streak = user.get("calm_streak", 0)
    checkin_count = await db.vault_entries.count_documents(
        {"user_id": user["id"], "entry_type": "checkin"}
    )
    
    return {
        "score": strength,
        "breakdown": {
            "evidence": min(evidence_count * 2, 40),
            "calm_streak": min(calm_streak * 3, 30),
            "reliability": min(checkin_count * 3, 30)
        },
        "evidence_count": evidence_count,
        "calm_streak": calm_streak,
        "checkin_count": checkin_count
    }

# ============= STRIPE PAYMENTS =============

@api_router.post("/payments/checkout")
async def create_checkout(
    tier: str,
    origin_url: str,
    authorization: str = Header(None)
):
    """Create Stripe checkout session"""
    user = await get_current_user(authorization)
    
    # Define packages
    PACKAGES = {
        "premium": {"amount": 9.0, "name": "Premium"},
        "whitelabel": {"amount": 99.0, "name": "White-label"}
    }
    
    if tier not in PACKAGES:
        raise HTTPException(status_code=400, detail="Invalid tier")
    
    package = PACKAGES[tier]
    
    # Build URLs
    success_url = f"{origin_url}/success?session_id={{CHECKOUT_SESSION_ID}}"
    cancel_url = f"{origin_url}/pricing"
    
    # Create webhook URL
    webhook_url = f"{origin_url}/api/webhook/stripe"
    
    # Initialize Stripe
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    
    # Create checkout session
    checkout_request = CheckoutSessionRequest(
        amount=package["amount"],
        currency="usd",
        success_url=success_url,
        cancel_url=cancel_url,
        metadata={
            "user_id": user["id"],
            "email": user["email"],
            "tier": tier
        }
    )
    
    session = await stripe_checkout.create_checkout_session(checkout_request)
    
    # Save transaction
    transaction = PaymentTransaction(
        user_id=user["id"],
        email=user["email"],
        session_id=session.session_id,
        amount=package["amount"],
        currency="usd",
        payment_status="initiated",
        tier=tier,
        metadata={"package_name": package["name"]}
    )
    
    trans_dict = transaction.model_dump()
    trans_dict['created_at'] = trans_dict['created_at'].isoformat()
    trans_dict['updated_at'] = trans_dict['updated_at'].isoformat()
    
    await db.payment_transactions.insert_one(trans_dict)
    
    return {"url": session.url, "session_id": session.session_id}

@api_router.get("/payments/status/{session_id}")
async def check_payment_status(session_id: str):
    """Check payment status"""
    # Get transaction
    transaction = await db.payment_transactions.find_one(
        {"session_id": session_id},
        {"_id": 0}
    )
    
    if not transaction:
        raise HTTPException(status_code=404, detail="Transaction not found")
    
    # If already paid, return status
    if transaction["payment_status"] == "paid":
        return transaction
    
    # Check with Stripe
    webhook_url = "http://localhost:8001/api/webhook/stripe"  # Placeholder
    stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
    
    try:
        status = await stripe_checkout.get_checkout_status(session_id)
        
        # Update transaction
        new_status = "paid" if status.payment_status == "paid" else "pending"
        
        if new_status == "paid" and transaction["payment_status"] != "paid":
            # Update user subscription
            await db.users.update_one(
                {"id": transaction["user_id"]},
                {"$set": {"subscription_tier": transaction["tier"]}}
            )
        
        await db.payment_transactions.update_one(
            {"session_id": session_id},
            {
                "$set": {
                    "payment_status": new_status,
                    "updated_at": datetime.now(timezone.utc).isoformat()
                }
            }
        )
        
        transaction["payment_status"] = new_status
        return transaction
    
    except Exception as e:
        logger.error(f"Payment status check failed: {e}")
        return transaction

@api_router.post("/webhook/stripe")
async def stripe_webhook(request: Request):
    """Stripe webhook handler"""
    try:
        body = await request.body()
        signature = request.headers.get("Stripe-Signature")
        
        webhook_url = "http://localhost:8001/api/webhook/stripe"
        stripe_checkout = StripeCheckout(api_key=STRIPE_API_KEY, webhook_url=webhook_url)
        
        webhook_response = await stripe_checkout.handle_webhook(body, signature)
        
        # Update transaction
        if webhook_response.payment_status == "paid":
            transaction = await db.payment_transactions.find_one(
                {"session_id": webhook_response.session_id}
            )
            
            if transaction and transaction["payment_status"] != "paid":
                # Update user subscription
                await db.users.update_one(
                    {"id": transaction["user_id"]},
                    {"$set": {"subscription_tier": transaction["tier"]}}
                )
                
                # Update transaction
                await db.payment_transactions.update_one(
                    {"session_id": webhook_response.session_id},
                    {
                        "$set": {
                            "payment_status": "paid",
                            "updated_at": datetime.now(timezone.utc).isoformat()
                        }
                    }
                )
        
        return {"status": "success"}
    
    except Exception as e:
        logger.error(f"Webhook failed: {e}")
        return {"status": "error", "message": str(e)}

# ============= WEBSOCKET FOR LIVE CHAT =============

class ConnectionManager:
    def __init__(self):
        self.active_connections: Dict[str, WebSocket] = {}
    
    async def connect(self, websocket: WebSocket, user_id: str):
        await websocket.accept()
        self.active_connections[user_id] = websocket
    
    def disconnect(self, user_id: str):
        if user_id in self.active_connections:
            del self.active_connections[user_id]
    
    async def send_message(self, message: str, user_id: str):
        if user_id in self.active_connections:
            await self.active_connections[user_id].send_text(message)

manager = ConnectionManager()

@app.websocket("/api/ws/mediator/{user_id}")
async def websocket_mediator(websocket: WebSocket, user_id: str):
    """WebSocket for live mediator chat"""
    await manager.connect(websocket, user_id)
    
    try:
        while True:
            # Receive message from client
            data = await websocket.receive_text()
            
            # Generate AI response
            chat = LlmChat(
                api_key=EMERGENT_LLM_KEY,
                session_id=f"ws-{user_id}",
                system_message="You are Ara, a calm co-parenting mediator. Help Barth communicate with Pearl effectively. Keep responses brief and actionable."
            ).with_model("openai", "gpt-5.2")
            
            user_message = UserMessage(text=data)
            response = await chat.send_message(user_message)
            
            # Send response back
            await manager.send_message(json.dumps({
                "type": "message",
                "content": response,
                "timestamp": datetime.now(timezone.utc).isoformat()
            }), user_id)
    
    except WebSocketDisconnect:
        manager.disconnect(user_id)
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
        manager.disconnect(user_id)

# ============= DEMO MODE DATA =============

@api_router.post("/demo/seed")
async def seed_demo_data(authorization: str = Header(None)):
    """Seed demo data for personal mode"""
    user = await get_current_user(authorization)
    
    # Create 29 demo items
    demo_items = [
        {"title": "Drug Test Result", "content": "Amphetamines positive - Adderall prescribed", "type": "evidence", "tags": ["Medical", "Rebuttal"]},
        {"title": "Right Track Adderall Letter", "content": "Prescription verification for Adderall treatment", "type": "evidence", "tags": ["Medical", "Documentation"]},
        {"title": "Uber Income: $9,111", "content": "Monthly income proof from Uber driving", "type": "evidence", "tags": ["Financial", "Income"]},
        {"title": "Temporary Custody Order", "content": "Court order for temporary custody arrangement", "type": "evidence", "tags": ["Legal", "Custody"]},
        {"title": "Mediation Transcript", "content": "Full transcript from mediation session", "type": "evidence", "tags": ["Legal", "Mediation"]},
    ]
    
    for i, item in enumerate(demo_items):
        bates = generate_bates_number(user["id"], i + 1)
        prev_hash = "0" if i == 0 else generate_chain_hash(user["id"], demo_items[i-1]["content"], "0")
        chain_hash = generate_chain_hash(user["id"], item["content"], prev_hash)
        
        entry = VaultEntry(
            user_id=user["id"],
            title=item["title"],
            content=item["content"],
            entry_type=item["type"],
            tags=item["tags"],
            bates_number=bates,
            chain_hash=chain_hash
        )
        
        entry_dict = entry.model_dump()
        entry_dict['timestamp'] = entry_dict['timestamp'].isoformat()
        
        await db.vault_entries.insert_one(entry_dict)
    
    # Set case strength to 78
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {"case_strength": 78.0, "calm_streak": 15}}
    )
    
    return {"status": "Demo data seeded", "items": len(demo_items)}

# ============= DOCUMENT IMPORT & ANALYSIS =============

async def extract_text_from_pdf(pdf_bytes: bytes) -> str:
    """Extract text from PDF using PyMuPDF"""
    try:
        doc = fitz.open(stream=pdf_bytes, filetype="pdf")
        text = ""
        for page in doc:
            text += page.get_text()
        doc.close()
        return text
    except Exception as e:
        logger.error(f"PDF extraction failed: {e}")
        return ""

async def analyze_document(text: str, filename: str) -> Dict:
    """Analyze document using AI to identify type and extract key facts"""
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"doc-analysis-{uuid.uuid4()}",
            system_message="""You are a legal document analyst for custody cases. Analyze documents and return JSON with:
{
  "document_type": "drug_test|prescription|transcript|financial|custody_order|medical|cannabis_card|job_application|photo|text_message|other",
  "category": "Medical|Financial|Legal|Custody|Employment|Communication",
  "key_facts": ["fact1", "fact2"],
  "dates": ["YYYY-MM-DD"],
  "people_mentioned": ["name1", "name2"],
  "claims_or_allegations": ["claim1"],
  "opponent_claims": ["claim from opposing party with context"],
  "evidence_type": "positive|negative|neutral|rebuttal",
  "tags": ["tag1", "tag2"],
  "summary": "one sentence summary",
  "location_mentions": ["city/place mentioned"],
  "activities_mentioned": ["activity1", "activity2"],
  "transcript_quotes": ["exact quote with context if this is a transcript"]
}
For transcripts: Extract EXACT quotes from opposing party, especially claims about drinking, lateness, neglect, substance use.
For job docs: Note dates, company names, application status.
For photos: Note timestamps, locations visible.
For texts: Note time, notification type."""
        ).with_model("openai", "gpt-5.2")
        
        analysis_prompt = f"Analyze this document:\n\nFilename: {filename}\n\nContent:\n{text[:5000]}"
        user_message = UserMessage(text=analysis_prompt)
        response = await chat.send_message(user_message)
        
        # Parse JSON response
        result = json.loads(response)
        return result
    except Exception as e:
        logger.error(f"Document analysis failed: {e}")
        return {
            "document_type": "other",
            "category": "Other",
            "key_facts": [],
            "dates": [],
            "people_mentioned": [],
            "claims_or_allegations": [],
            "opponent_claims": [],
            "evidence_type": "neutral",
            "tags": [],
            "summary": "Document uploaded",
            "location_mentions": [],
            "activities_mentioned": [],
            "transcript_quotes": []
        }

async def find_related_documents(user_id: str, doc_analysis: Dict) -> List[Dict]:
    """Find related documents in vault based on document type and content"""
    related = []
    
    # Get all user's documents
    all_docs = await db.vault_entries.find(
        {"user_id": user_id, "entry_type": "document"},
        {"_id": 0}
    ).to_list(1000)
    
    doc_type = doc_analysis.get("document_type", "")
    opponent_claims = doc_analysis.get("opponent_claims", [])
    location_mentions = doc_analysis.get("location_mentions", [])
    
    # If this is a transcript with claims, find ALL supporting evidence
    if doc_type == "transcript" and opponent_claims:
        # Look for evidence that counters claims
        for doc in all_docs:
            doc_meta = doc.get("metadata", {})
            doc_tags = doc.get("tags", [])
            doc_type_check = doc_meta.get("document_type", "")
            
            # Check for drinking claims → find ETG tests, GPS logs, activity records
            if any("drink" in claim.lower() or "alcohol" in claim.lower() or "bourbon" in claim.lower() 
                   for claim in opponent_claims):
                if doc_type_check in ["drug_test", "checkin", "financial"] or "ETG" in doc.get("title", ""):
                    related.append(doc)
            
            # Check for late/notification claims → find GPS, texts, check-ins
            if any("late" in claim.lower() or "notif" in claim.lower() or "call" in claim.lower() 
                   for claim in opponent_claims):
                if doc_type_check in ["checkin", "text_message"] or "GPS" in doc.get("title", ""):
                    related.append(doc)
            
            # Check for location-specific claims (NOLA, New Orleans)
            if location_mentions:
                for location in location_mentions:
                    if location.lower() in doc.get("title", "").lower() or \
                       location.lower() in doc_meta.get("summary", "").lower():
                        related.append(doc)
            
            # Check for employment/job hunting → find job apps, resumes
            if any("job" in claim.lower() or "work" in claim.lower() or "employ" in claim.lower() 
                   for claim in opponent_claims):
                if doc_type_check in ["job_application", "financial"] or \
                   any(tag.lower() in ["employment", "work", "income"] for tag in doc_tags):
                    related.append(doc)
    
    # If this is a drug test, find prescriptions
    elif doc_type == "drug_test":
        for doc in all_docs:
            if doc.get("metadata", {}).get("document_type") == "prescription":
                related.append(doc)
            # Also find cannabis card if THC positive
            if "THC" in doc_analysis.get("summary", "") or "cannabis" in doc_analysis.get("summary", "").lower():
                if doc.get("metadata", {}).get("document_type") == "cannabis_card":
                    related.append(doc)
    
    # If this is a prescription, find drug tests
    elif doc_type == "prescription":
        for doc in all_docs:
            if doc.get("metadata", {}).get("document_type") == "drug_test":
                related.append(doc)
    
    # If this is a job application, find other job docs and NOLA evidence
    elif doc_type == "job_application":
        for doc in all_docs:
            doc_tags = doc.get("tags", [])
            if any(tag.lower() in ["employment", "nola", "new orleans"] for tag in doc_tags):
                related.append(doc)
    
    # Remove duplicates
    seen_ids = set()
    unique_related = []
    for doc in related:
        if doc["id"] not in seen_ids:
            seen_ids.add(doc["id"])
            unique_related.append(doc)
    
    return unique_related[:10]  # Return max 10 related docs

async def generate_rebuttal(document: Dict, related_docs: List[Dict]) -> str:
    """Generate smart rebuttal text linking documents together"""
    try:
        chat = LlmChat(
            api_key=EMERGENT_LLM_KEY,
            session_id=f"rebuttal-{uuid.uuid4()}",
            system_message="""You are a legal rebuttal assistant for custody cases. Create clear, factual rebuttals. 
Format: "Claim: [exact quote or paraphrase]. Proof: [your evidence from related documents]. Context: [explanation]."
Be specific: cite document types (Uber logs, GPS check-in, ETG test, job application, photos with timestamps).
Use Barth/Pearl names. Be factual, calm, and court-ready.
For drinking claims: cite ETG test, GPS logs, activity records.
For late claims: cite GPS check-ins, notification texts, timestamps.
For employment/NOLA: cite job applications, photos, timestamps showing work focus."""
        ).with_model("openai", "gpt-5.2")
        
        # Build context
        doc_meta = document.get('metadata', {})
        context = f"Main document: {document.get('title')}\n"
        context += f"Type: {doc_meta.get('document_type', 'unknown')}\n"
        context += f"Summary: {doc_meta.get('summary', '')}\n"
        
        # Include opponent claims if this is a transcript
        if doc_meta.get('opponent_claims'):
            context += f"\nOpponent's Claims:\n"
            for claim in doc_meta.get('opponent_claims', []):
                context += f"- {claim}\n"
        
        if doc_meta.get('transcript_quotes'):
            context += f"\nTranscript Quotes:\n"
            for quote in doc_meta.get('transcript_quotes', []):
                context += f"- {quote}\n"
        
        context += f"\nKey facts: {', '.join(doc_meta.get('key_facts', []))}\n"
        context += f"Locations mentioned: {', '.join(doc_meta.get('location_mentions', []))}\n"
        context += f"Activities mentioned: {', '.join(doc_meta.get('activities_mentioned', []))}\n\n"
        
        if related_docs:
            context += "Related Evidence Documents:\n"
            for doc in related_docs:
                doc_meta = doc.get('metadata', {})
                context += f"\n- {doc.get('title')} ({doc_meta.get('document_type', 'document')})\n"
                context += f"  Summary: {doc_meta.get('summary', '')}\n"
                if doc_meta.get('key_facts'):
                    context += f"  Facts: {', '.join(doc_meta.get('key_facts', [])[:3])}\n"
        
        prompt = f"""Generate a comprehensive rebuttal based on these documents.

{context}

Create a rebuttal that:
1. States the claim clearly (use exact transcript quote if available)
2. Provides specific proof from related documents
3. Explains the context and why the evidence disproves the claim
4. Cites specific document types (e.g., "Uber logs show active rides", "ETG test negative", "GPS check-in early")

Format as: "Claim: [quote]. Proof: [evidence]. Context: [explanation]." """
        
        user_message = UserMessage(text=prompt)
        response = await chat.send_message(user_message)
        
        return response
    except Exception as e:
        logger.error(f"Rebuttal generation failed: {e}")
        return "Documents uploaded and linked."

def download_from_dropbox(url: str) -> bytes:
    """Download file from Dropbox share link"""
    # Convert share link to direct download link
    if "?dl=0" in url:
        url = url.replace("?dl=0", "?dl=1")
    elif "dl=0" in url:
        url = url.replace("dl=0", "dl=1")
    else:
        url += "?dl=1"
    
    response = requests.get(url, timeout=30)
    response.raise_for_status()
    return response.content

def download_from_google_drive(url: str) -> bytes:
    """Download file from Google Drive share link"""
    # Extract file ID from various Google Drive URL formats
    file_id = None
    
    if "/file/d/" in url:
        file_id = url.split("/file/d/")[1].split("/")[0]
    elif "id=" in url:
        file_id = parse_qs(urlparse(url).query).get("id", [None])[0]
    
    if not file_id:
        raise ValueError("Invalid Google Drive URL")
    
    # Use direct download URL
    download_url = f"https://drive.google.com/uc?export=download&id={file_id}"
    response = requests.get(download_url, timeout=30)
    response.raise_for_status()
    return response.content

class DocumentImport(BaseModel):
    source: str  # "upload", "dropbox", "drive"
    url: Optional[str] = None
    filename: Optional[str] = None

@api_router.post("/documents/import")
async def import_document(
    doc_import: Optional[DocumentImport] = None,
    file: Optional[UploadFile] = File(None),
    authorization: str = Header(None)
):
    """Import document from upload or cloud link"""
    user = await get_current_user(authorization)
    
    try:
        # Get file content
        file_bytes = None
        filename = "document.pdf"
        
        if file:
            # Direct upload
            file_bytes = await file.read()
            filename = file.filename or "document.pdf"
        elif doc_import and doc_import.url:
            # Cloud link
            if "dropbox" in doc_import.url.lower():
                file_bytes = download_from_dropbox(doc_import.url)
                filename = doc_import.filename or "dropbox_document.pdf"
            elif "drive.google" in doc_import.url.lower():
                file_bytes = download_from_google_drive(doc_import.url)
                filename = doc_import.filename or "drive_document.pdf"
            else:
                raise HTTPException(status_code=400, detail="Unsupported URL")
        else:
            raise HTTPException(status_code=400, detail="No file or URL provided")
        
        # Extract text from PDF
        text = await extract_text_from_pdf(file_bytes)
        
        # Redact names
        text = await redact_names(text)
        filename = await redact_names(filename)
        
        # Analyze document
        analysis = await analyze_document(text, filename)
        
        # Find related documents
        related_docs = await find_related_documents(user["id"], analysis)
        
        # Generate Bates and hash
        count = await get_vault_count(user["id"])
        bates = generate_bates_number(user["id"], count + 1)
        
        last_entry = await db.vault_entries.find_one(
            {"user_id": user["id"]},
            sort=[("timestamp", -1)]
        )
        prev_hash = last_entry.get("chain_hash", "0") if last_entry else "0"
        chain_hash = generate_chain_hash(user["id"], text, prev_hash)
        
        # Create vault entry
        vault_entry = VaultEntry(
            user_id=user["id"],
            title=filename,
            content=text[:500] + ("..." if len(text) > 500 else ""),
            entry_type="document",
            tags=analysis.get("tags", []) + [analysis.get("category", "Other")],
            bates_number=bates,
            chain_hash=chain_hash,
            metadata={
                "document_type": analysis.get("document_type"),
                "category": analysis.get("category"),
                "key_facts": analysis.get("key_facts", []),
                "dates": analysis.get("dates", []),
                "claims": analysis.get("claims_or_allegations", []),
                "opponent_claims": analysis.get("opponent_claims", []),
                "transcript_quotes": analysis.get("transcript_quotes", []),
                "location_mentions": analysis.get("location_mentions", []),
                "activities_mentioned": analysis.get("activities_mentioned", []),
                "evidence_type": analysis.get("evidence_type"),
                "summary": analysis.get("summary"),
                "full_text": text,
                "related_doc_ids": [doc["id"] for doc in related_docs]
            }
        )
        
        vault_dict = vault_entry.model_dump()
        vault_dict['timestamp'] = vault_dict['timestamp'].isoformat()
        
        await db.vault_entries.insert_one(vault_dict)
        
        # Generate rebuttal if related docs found
        rebuttal_text = None
        if related_docs:
            rebuttal_text = await generate_rebuttal(vault_dict, related_docs)
        
        return {
            "id": vault_entry.id,
            "bates_number": bates,
            "document_type": analysis.get("document_type"),
            "category": analysis.get("category"),
            "summary": analysis.get("summary"),
            "key_facts": analysis.get("key_facts", []),
            "related_documents": [{"id": doc["id"], "title": doc["title"]} for doc in related_docs],
            "rebuttal": rebuttal_text,
            "tags": vault_entry.tags
        }
    
    except Exception as e:
        logger.error(f"Document import failed: {e}")
        raise HTTPException(status_code=500, detail=f"Import failed: {str(e)}")

@api_router.get("/documents/{doc_id}/related")
async def get_related_documents(doc_id: str, authorization: str = Header(None)):
    """Get documents related to this one"""
    user = await get_current_user(authorization)
    
    # Get document
    doc = await db.vault_entries.find_one(
        {"id": doc_id, "user_id": user["id"]},
        {"_id": 0}
    )
    
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    
    # Get related doc IDs from metadata
    related_ids = doc.get("metadata", {}).get("related_doc_ids", [])
    
    # Fetch related documents
    related_docs = await db.vault_entries.find(
        {"id": {"$in": related_ids}, "user_id": user["id"]},
        {"_id": 0}
    ).to_list(100)
    
    return related_docs

@api_router.post("/documents/{doc_id}/generate-rebuttal")
async def generate_document_rebuttal(doc_id: str, authorization: str = Header(None)):
    """Generate or regenerate rebuttal for document"""
    user = await get_current_user(authorization)
    
    # Get document
    doc = await db.vault_entries.find_one(
        {"id": doc_id, "user_id": user["id"]},
        {"_id": 0}
    )
    
    if not doc:
        raise HTTPException(status_code=404, detail="Document not found")
    
    # Get related documents
    related_ids = doc.get("metadata", {}).get("related_doc_ids", [])
    related_docs = await db.vault_entries.find(
        {"id": {"$in": related_ids}, "user_id": user["id"]},
        {"_id": 0}
    ).to_list(100)
    
    # Generate rebuttal
    rebuttal_text = await generate_rebuttal(doc, related_docs)
    
    return {"rebuttal": rebuttal_text, "related_count": len(related_docs)}

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

# Serve static frontend files (for Railway deployment)
static_dir = ROOT_DIR / "static"
if static_dir.exists():
    app.mount("/static", StaticFiles(directory=str(static_dir)), name="static")
    
    @app.get("/{full_path:path}")
    async def serve_frontend(full_path: str):
        """Serve React frontend for all non-API routes"""
        if full_path.startswith("api/"):
            raise HTTPException(status_code=404)
        
        file_path = static_dir / full_path
        if file_path.is_file():
            return FileResponse(file_path)
        
        # Serve index.html for all other routes (React Router)
        return FileResponse(static_dir / "index.html")
