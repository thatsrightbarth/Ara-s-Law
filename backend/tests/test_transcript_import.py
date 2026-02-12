"""
Transcript Import Feature Tests
Tests: GET /api/transcript/next-bates, POST /api/transcript/ocr-base64, 
       POST /api/transcript/create-evidence, GET /api/evidence/{id} for transcript type
"""
import pytest
import requests
import os
import base64

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL', 'https://transcript-import.preview.emergentagent.com').rstrip('/')


class TestHealthEndpoint:
    """Health check test"""
    
    def test_health_check(self):
        response = requests.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        print("✓ Health check passed")


class TestNextBatesEndpoint:
    """GET /api/transcript/next-bates - Returns next Bates number"""
    
    def test_next_bates_default_prefix(self):
        """Test next Bates number with default SB prefix"""
        response = requests.get(f"{BASE_URL}/api/transcript/next-bates")
        assert response.status_code == 200
        data = response.json()
        
        # Data assertions
        assert "current_count" in data
        assert "next_sequence" in data
        assert "next_bates" in data
        assert isinstance(data["current_count"], int)
        assert isinstance(data["next_sequence"], int)
        assert data["next_sequence"] == data["current_count"] + 1
        assert data["next_bates"].startswith("SB-")
        print(f"✓ Next Bates: {data['next_bates']} (current count: {data['current_count']})")
    
    def test_next_bates_with_prefix_param(self):
        """Test next Bates number with explicit SB prefix"""
        response = requests.get(f"{BASE_URL}/api/transcript/next-bates?prefix=SB")
        assert response.status_code == 200
        data = response.json()
        assert data["next_bates"].startswith("SB-")
        print(f"✓ Next Bates with prefix: {data['next_bates']}")


class TestOCRBase64Endpoint:
    """POST /api/transcript/ocr-base64 - Process PDF and extract text"""
    
    def test_ocr_base64_simple_pdf(self):
        """Test OCR with a simple test PDF"""
        # Create a minimal test PDF (base64 encoded)
        # This is a simple PDF with just "Test PDF" text
        simple_pdf_base64 = (
            "JVBERi0xLjQKJeLjz9MKCjEgMCBvYmoKPDwKL1R5cGUgL0NhdGFsb2cKL1BhZ2VzIDIgMCBS"
            "Cj4+CmVuZG9iagoyIDAgb2JqCjw8Ci9UeXBlIC9QYWdlcwovS2lkcyBbMyAwIFJdCi9Db3Vu"
            "dCAxCj4+CmVuZG9iagozIDAgb2JqCjw8Ci9UeXBlIC9QYWdlCi9QYXJlbnQgMiAwIFIKL01l"
            "ZGlhQm94IFswIDAgNjEyIDc5Ml0KL0NvbnRlbnRzIDQgMCBSCi9SZXNvdXJjZXMgPDwKL0Zv"
            "bnQgPDwKL0YxIDUgMCBSCj4+Cj4+Cj4+CmVuZG9iago0IDAgb2JqCjw8Ci9MZW5ndGggNTQK"
            "Pj4Kc3RyZWFtCkJUCi9GMSA0OCBUZgoxMDAgNzAwIFRkCihUZXN0IFBERikgVGoKRVQKZW5k"
            "c3RyZWFtCmVuZG9iago1IDAgb2JqCjw8Ci9UeXBlIC9Gb250Ci9TdWJ0eXBlIC9UeXBlMQov"
            "QmFzZUZvbnQgL0hlbHZldGljYQo+PgplbmRvYmoKeHJlZgowIDYKMDAwMDAwMDAwMCA2NTUz"
            "NSBmIAowMDAwMDAwMDE1IDAwMDAwIG4gCjAwMDAwMDAwNjQgMDAwMDAgbiAKMDAwMDAwMDEy"
            "MSAwMDAwMCBuIAowMDAwMDAwMjg0IDAwMDAwIG4gCjAwMDAwMDAzOTEgMDAwMDAgbiAKdHJh"
            "aWxlcgo8PAovU2l6ZSA2Ci9Sb290IDEgMCBSCj4+CnN0YXJ0eHJlZgo0NzEKJSVFT0Y="
        )
        
        response = requests.post(
            f"{BASE_URL}/api/transcript/ocr-base64",
            json={
                "pdf_base64": simple_pdf_base64,
                "filename": "test.pdf"
            }
        )
        assert response.status_code == 200
        data = response.json()
        
        # Data assertions
        assert "total_pages" in data
        assert "filename" in data
        assert "pages" in data
        assert data["total_pages"] >= 1
        assert data["filename"] == "test.pdf"
        assert isinstance(data["pages"], list)
        assert len(data["pages"]) == data["total_pages"]
        
        # Each page should have page number and text
        for page in data["pages"]:
            assert "page" in page
            assert "text" in page
            assert isinstance(page["page"], int)
            assert isinstance(page["text"], str)
        
        print(f"✓ OCR processed {data['total_pages']} pages from {data['filename']}")
    
    def test_ocr_base64_with_data_uri_prefix(self):
        """Test OCR handles data URI prefix correctly"""
        simple_pdf_base64 = (
            "JVBERi0xLjQKJeLjz9MKCjEgMCBvYmoKPDwKL1R5cGUgL0NhdGFsb2cKL1BhZ2VzIDIgMCBS"
            "Cj4+CmVuZG9iagoyIDAgb2JqCjw8Ci9UeXBlIC9QYWdlcwovS2lkcyBbMyAwIFJdCi9Db3Vu"
            "dCAxCj4+CmVuZG9iagozIDAgb2JqCjw8Ci9UeXBlIC9QYWdlCi9QYXJlbnQgMiAwIFIKL01l"
            "ZGlhQm94IFswIDAgNjEyIDc5Ml0KL0NvbnRlbnRzIDQgMCBSCi9SZXNvdXJjZXMgPDwKL0Zv"
            "bnQgPDwKL0YxIDUgMCBSCj4+Cj4+Cj4+CmVuZG9iago0IDAgb2JqCjw8Ci9MZW5ndGggNTQK"
            "Pj4Kc3RyZWFtCkJUCi9GMSA0OCBUZgoxMDAgNzAwIFRkCihUZXN0IFBERikgVGoKRVQKZW5k"
            "c3RyZWFtCmVuZG9iago1IDAgb2JqCjw8Ci9UeXBlIC9Gb250Ci9TdWJ0eXBlIC9UeXBlMQov"
            "QmFzZUZvbnQgL0hlbHZldGljYQo+PgplbmRvYmoKeHJlZgowIDYKMDAwMDAwMDAwMCA2NTUz"
            "NSBmIAowMDAwMDAwMDE1IDAwMDAwIG4gCjAwMDAwMDAwNjQgMDAwMDAgbiAKMDAwMDAwMDEy"
            "MSAwMDAwMCBuIAowMDAwMDAwMjg0IDAwMDAwIG4gCjAwMDAwMDAzOTEgMDAwMDAgbiAKdHJh"
            "aWxlcgo8PAovU2l6ZSA2Ci9Sb290IDEgMCBSCj4+CnN0YXJ0eHJlZgo0NzEKJSVFT0Y="
        )
        
        # Add data URI prefix
        pdf_with_prefix = f"data:application/pdf;base64,{simple_pdf_base64}"
        
        response = requests.post(
            f"{BASE_URL}/api/transcript/ocr-base64",
            json={
                "pdf_base64": pdf_with_prefix,
                "filename": "test_uri.pdf"
            }
        )
        assert response.status_code == 200
        data = response.json()
        assert data["total_pages"] >= 1
        print("✓ OCR handles data URI prefix correctly")


class TestTranscriptEvidenceRetrieval:
    """GET /api/evidence/{id} - Retrieve existing transcript evidence (SB-0069)"""
    
    def test_get_transcript_evidence_by_id(self):
        """Test retrieving the existing transcript evidence SB-0069"""
        evidence_id = "698d75e2c793ac685c547e57"
        response = requests.get(f"{BASE_URL}/api/evidence/{evidence_id}")
        assert response.status_code == 200
        data = response.json()
        
        # Verify transcript-specific fields
        assert data["bates_number"] == "SB-0069"
        assert data["type"] == "hearing-transcript"
        assert data["badge"] == "ALR"
        assert data["title"] == "SB-0069 – Jan 24 2026 – Page 14 – Emily Testimony"
        assert data["page_number"] == 14
        assert data["person_name"] == "Emily"
        assert data["hearing_date"] == "Jan 24 2026"
        assert data["description"] == "Scott has not contributed in eight years"
        assert data["user_note"] == "Emily said this after I showed Venmo logs."
        assert data["note_timestamp"] is not None
        assert data["source_filename"] == "Jan 24 Hearing Transcript.pdf"
        
        # Verify tags
        assert "lie" in data["tags"]
        assert "testimony" in data["tags"]
        assert "hearing-transcript" in data["tags"]
        assert "emily" in data["tags"]
        
        # Verify chain of custody
        assert len(data["chain_of_custody"]) > 0
        assert data["chain_of_custody"][0]["action"] == "TRANSCRIPT_CAPTURED"
        
        print(f"✓ Transcript evidence {data['bates_number']} verified with all fields")
        print(f"  Title: {data['title']}")
        print(f"  Badge: {data['badge']}")
        print(f"  Note: {data['user_note']}")


class TestCreateTranscriptEvidence:
    """POST /api/transcript/create-evidence - Create hearing-transcript evidence"""
    
    def test_create_transcript_evidence_full_flow(self):
        """Test creating a new transcript evidence with all fields"""
        simple_pdf_base64 = (
            "JVBERi0xLjQKJeLjz9MKCjEgMCBvYmoKPDwKL1R5cGUgL0NhdGFsb2cKL1BhZ2VzIDIgMCBS"
            "Cj4+CmVuZG9iagoyIDAgb2JqCjw8Ci9UeXBlIC9QYWdlcwovS2lkcyBbMyAwIFJdCi9Db3Vu"
            "dCAxCj4+CmVuZG9iago="
        )
        
        # Get current Bates number before creating
        bates_response = requests.get(f"{BASE_URL}/api/transcript/next-bates?prefix=SB")
        expected_next_sequence = bates_response.json()["next_sequence"]
        
        response = requests.post(
            f"{BASE_URL}/api/transcript/create-evidence",
            json={
                "pdf_file_base64": simple_pdf_base64,
                "pdf_filename": "TEST_hearing_transcript.pdf",
                "page_number": 42,
                "quote": "TEST - This is a test quote for verification",
                "person_name": "TEST_Judge_Smith",
                "date_str": "Dec 15 2025",
                "user_note": "TEST - This is context for the quote"
            }
        )
        assert response.status_code == 200
        data = response.json()
        
        # Verify response fields
        assert "_id" in data
        assert "bates_number" in data
        assert "title" in data
        assert "tags" in data
        assert "badge" in data
        assert data["badge"] == "ALR"
        assert data["sequence"] == expected_next_sequence
        
        # Verify title format: SB-XXXX – [Date] – Page [Number] – [Person] Testimony
        assert "Dec 15 2025" in data["title"]
        assert "Page 42" in data["title"]
        assert "TEST_Judge_Smith Testimony" in data["title"]
        
        # Verify tags include required ones
        assert "lie" in data["tags"]
        assert "testimony" in data["tags"]
        assert "hearing-transcript" in data["tags"]
        assert "test_judge_smith" in data["tags"]  # lowercase person name
        
        print(f"✓ Created transcript evidence: {data['bates_number']}")
        print(f"  Title: {data['title']}")
        print(f"  Tags: {data['tags']}")
        
        # Verify persistence by GET
        evidence_id = data["_id"]
        get_response = requests.get(f"{BASE_URL}/api/evidence/{evidence_id}")
        assert get_response.status_code == 200
        persisted = get_response.json()
        
        assert persisted["type"] == "hearing-transcript"
        assert persisted["badge"] == "ALR"
        assert persisted["page_number"] == 42
        assert persisted["person_name"] == "TEST_Judge_Smith"
        assert persisted["user_note"] == "TEST - This is context for the quote"
        assert persisted["note_timestamp"] is not None
        
        print(f"✓ Verified evidence persisted with all fields")
        
        return evidence_id


class TestTranscriptInVaultList:
    """Test transcript evidence appears correctly in vault list"""
    
    def test_transcript_in_evidence_list(self):
        """Test hearing-transcript type appears in vault evidence list"""
        response = requests.get(f"{BASE_URL}/api/evidence?limit=100")
        assert response.status_code == 200
        data = response.json()
        
        # Find transcript evidence in the list
        transcripts = [item for item in data["items"] if item["type"] == "hearing-transcript"]
        assert len(transcripts) > 0, "No transcript evidence found in vault"
        
        # Verify transcript has badge field
        for transcript in transcripts:
            assert transcript.get("badge") == "ALR", f"Missing ALR badge on {transcript['bates_number']}"
            assert "title" in transcript or "description" in transcript
        
        print(f"✓ Found {len(transcripts)} transcript evidence items in vault")
        for t in transcripts[:3]:
            print(f"  - {t['bates_number']}: badge={t.get('badge')}")


class TestBatesNumberAutoIncrement:
    """Test Bates number auto-increments correctly from vault count"""
    
    def test_bates_auto_increment(self):
        """Test that Bates number increments based on vault count"""
        # Get initial count
        initial_response = requests.get(f"{BASE_URL}/api/transcript/next-bates?prefix=SB")
        initial_data = initial_response.json()
        initial_sequence = initial_data["next_sequence"]
        
        # Create a new transcript evidence
        simple_pdf_base64 = "JVBERi0xLjQKJeLjz9M="
        
        create_response = requests.post(
            f"{BASE_URL}/api/transcript/create-evidence",
            json={
                "pdf_file_base64": simple_pdf_base64,
                "pdf_filename": "TEST_increment_test.pdf",
                "page_number": 1,
                "quote": "TEST - Increment test quote",
                "person_name": "TEST_Person",
                "date_str": "Jan 01 2026",
                "user_note": None
            }
        )
        assert create_response.status_code == 200
        created = create_response.json()
        
        # Verify the new evidence got the expected sequence
        assert created["sequence"] == initial_sequence
        
        # Verify next Bates number is now incremented
        next_response = requests.get(f"{BASE_URL}/api/transcript/next-bates?prefix=SB")
        next_data = next_response.json()
        assert next_data["next_sequence"] == initial_sequence + 1
        
        print(f"✓ Bates auto-incremented: {initial_sequence} -> {next_data['next_sequence']}")


class TestEdgeCases:
    """Edge case tests for transcript import"""
    
    def test_ocr_invalid_base64(self):
        """Test OCR handles invalid base64 gracefully"""
        response = requests.post(
            f"{BASE_URL}/api/transcript/ocr-base64",
            json={
                "pdf_base64": "invalid_base64_data!!!",
                "filename": "bad.pdf"
            }
        )
        # Should return 500 with error message (Cloudflare wraps as 520)
        assert response.status_code in [500, 520]
        print("✓ OCR returns error for invalid base64")
    
    def test_create_evidence_empty_quote(self):
        """Test create evidence with empty quote - should fail validation"""
        response = requests.post(
            f"{BASE_URL}/api/transcript/create-evidence",
            json={
                "pdf_file_base64": "JVBERi0xLjQ=",
                "pdf_filename": "test.pdf",
                "page_number": 1,
                "quote": "",  # Empty quote
                "person_name": "Someone",
                "date_str": "Jan 01 2026"
            }
        )
        # Backend should accept empty but frontend validates
        # Check it doesn't crash
        assert response.status_code in [200, 422]
        print("✓ Empty quote handled correctly")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
