import asyncio
import os
import base64
from motor.motor_asyncio import AsyncIOMotorClient
from datetime import datetime, timedelta
import random
from dotenv import load_dotenv

load_dotenv()

# Sample tags from custody case
TAGS_POOL = [
    "NOLA", "custody", "alienation", "dog", "storm", "Emily",
    "text_message", "call_log", "Life360", "location", "scheduling",
    "conflict", "communication", "evidence", "court", "GAL"
]

TYPE_MAP = {
    "HEIC": "photo",
    "PNG": "screenshot",
    "jpg": "document",
    "jpeg": "document"
}

async def seed_evidence():
    """Seed database with real evidence files from Scott's case"""
    MONGO_URL = os.getenv("MONGO_URL", "mongodb://localhost:27017")
    client = AsyncIOMotorClient(MONGO_URL)
    db = client.aras_law
    evidence_collection = db.evidence_items
    
    # Clear existing evidence
    await evidence_collection.delete_many({})
    
    evidence_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "evidence_raw")
    
    # Get all evidence files
    files = []
    for filename in sorted(os.listdir(evidence_dir)):
        if filename.endswith(('.HEIC', '.PNG', '.jpg', '.jpeg', '.heic', '.png')):
            if 'SB_EB_TEXT_2025_' in filename or 'IMG_' in filename:
                files.append(filename)
    
    print(f"Found {len(files)} evidence files to seed")
    
    # Seed first 50 items for demo
    base_date = datetime(2024, 8, 15)  # August 15, 2024
    
    for idx, filename in enumerate(files[:50], start=1):
        file_path = os.path.join(evidence_dir, filename)
        
        try:
            # Read and encode file as base64
            with open(file_path, 'rb') as f:
                file_bytes = f.read()
                file_base64 = base64.b64encode(file_bytes).decode('utf-8')
            
            # Determine type
            ext = filename.split('.')[-1].upper()
            evidence_type = TYPE_MAP.get(ext, "document")
            
            # Generate timestamp (incrementing dates)
            timestamp = base_date + timedelta(days=idx // 3, hours=idx % 24)
            
            # Select random tags
            tags = random.sample(TAGS_POOL, k=random.randint(2, 5))
            
            # Create description based on filename
            if "TEXT" in filename:
                description = f"Text message screenshot - Evidence of communication regarding custody and parenting matters"
            elif "IMG" in filename:
                description = f"Photo evidence - Captured on {timestamp.strftime('%B %d, %Y')}"
            else:
                description = f"Documentary evidence - {filename}"
            
            # Create evidence document
            evidence_doc = {
                "bates_number": f"SB-{idx:04d}",
                "prefix": "SB",
                "sequence": idx,
                "timestamp": timestamp.isoformat(),
                "type": evidence_type,
                "file_data": f"data:image/{ext.lower()};base64,{file_base64}",
                "tags": tags,
                "description": description,
                "location": {
                    "lat": 29.9511 + random.uniform(-0.1, 0.1),  # New Orleans area
                    "lng": -90.0715 + random.uniform(-0.1, 0.1)
                },
                "metadata": {
                    "device": "iPhone 14 Pro",
                    "user": "Scott Burton",
                    "original_filename": filename,
                    "file_size": len(file_bytes)
                },
                "encrypted": False,  # Store unencrypted for demo speed
                "created_at": datetime.utcnow().isoformat()
            }
            
            await evidence_collection.insert_one(evidence_doc)
            print(f"Seeded: SB-{idx:04d} - {filename}")
            
        except Exception as e:
            print(f"Error seeding {filename}: {str(e)}")
            continue
    
    print(f"\nSuccessfully seeded {idx} evidence items")
    
    # Create indexes
    await evidence_collection.create_index("bates_number", unique=True)
    await evidence_collection.create_index("sequence")
    await evidence_collection.create_index("tags")
    await evidence_collection.create_index("timestamp")
    
    print("Created database indexes")
    
    client.close()

if __name__ == "__main__":
    asyncio.run(seed_evidence())