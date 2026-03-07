from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File, WebSocket, WebSocketDisconnect, Request, Header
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

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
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
