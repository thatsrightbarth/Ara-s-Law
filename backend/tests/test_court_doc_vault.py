"""
Test Court Doc Vault - POST /api/court-doc/create endpoint
Tests:
- Create court-document evidence with ALR badge
- Verify evidence fields (bates_number, title, tags, badge)
- Verify evidence can be retrieved from vault
"""
import pytest
import requests
import os
import base64

BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL', 'https://transcript-import.preview.emergentagent.com').rstrip('/')

# Sample minimal PDF base64 (1x1 pixel PDF placeholder)
SAMPLE_PDF_BASE64 = "JVBERi0xLjQKMSAwIG9iago8PAovVHlwZSAvQ2F0YWxvZwovUGFnZXMgMiAwIFIKPj4KZW5kb2JqCjIgMCBvYmoKPDwKL1R5cGUgL1BhZ2VzCi9LaWRzIFszIDAgUl0KL0NvdW50IDEKL01lZGlhQm94IFswIDAgNjEyIDc5Ml0KPj4KZW5kb2JqCjMgMCBvYmoKPDwKL1R5cGUgL1BhZ2UKL1BhcmVudCAyIDAgUgo+PgplbmRvYmoKeHJlZgowIDQKMDAwMDAwMDAwMCA2NTUzNSBmIAowMDAwMDAwMDA5IDAwMDAwIG4gCjAwMDAwMDAwNTggMDAwMDAgbiAKMDAwMDAwMDE0NyAwMDAwMCBuIAp0cmFpbGVyCjw8Ci9TaXplIDQKL1Jvb3QgMSAwIFIKPj4Kc3RhcnR4cmVmCjE5OAolJUVPRg=="

class TestHealthCheck:
    """Basic health check"""
    
    def test_health_check(self):
        response = requests.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        print("✓ Health check passed")

class TestCourtDocCreate:
    """Test POST /api/court-doc/create endpoint"""
    
    def test_create_court_doc_evidence_basic(self):
        """Create a basic court-document evidence item"""
        payload = {
            "pdf_file_base64": SAMPLE_PDF_BASE64,
            "pdf_filename": "test_court_doc.pdf",
            "page_number": 5,
            "quote": "Test claim from court document",
            "person_name": "TestPerson",
            "date_str": "Jan 15 2026"
        }
        
        response = requests.post(f"{BASE_URL}/api/court-doc/create", json=payload)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        
        # Verify required fields
        assert "_id" in data, "Response must include _id"
        assert "bates_number" in data, "Response must include bates_number"
        assert data["bates_number"].startswith("SB-"), f"Bates should start with SB-, got {data['bates_number']}"
        assert "badge" in data, "Response must include badge"
        assert data["badge"] == "ALR", f"Badge should be 'ALR', got {data['badge']}"
        assert "title" in data, "Response must include title"
        assert "tags" in data, "Response must include tags"
        assert "court-document" in data["tags"], "Tags should include 'court-document'"
        assert "testperson" in data["tags"], "Tags should include person name lowercase"
        
        print(f"✓ Created court-document: {data['bates_number']} with ALR badge")
        return data["_id"]
    
    def test_create_court_doc_with_note(self):
        """Create court-document with user note"""
        payload = {
            "pdf_file_base64": SAMPLE_PDF_BASE64,
            "pdf_filename": "burton_v_burton.pdf",
            "page_number": 12,
            "quote": "Emily stated Sugar Bowl never contributed financially",
            "person_name": "Emily",
            "date_str": "Jan 24 2026",
            "user_note": "Life360 and bank records prove otherwise"
        }
        
        response = requests.post(f"{BASE_URL}/api/court-doc/create", json=payload)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        
        # Verify ALR badge
        assert data["badge"] == "ALR", f"Badge should be 'ALR', got {data.get('badge')}"
        
        # Verify tags include emily
        assert "emily" in data["tags"], f"Tags should include 'emily': {data['tags']}"
        
        print(f"✓ Created court-document with note: {data['bates_number']}")
        return data["_id"]
    
    def test_create_court_doc_title_format(self):
        """Verify title format: SB-XXXX – [Date] – Page [Number] – [Person]"""
        payload = {
            "pdf_file_base64": SAMPLE_PDF_BASE64,
            "pdf_filename": "court_order.pdf",
            "page_number": 7,
            "quote": "The court orders joint custody",
            "person_name": "Judge",
            "date_str": "Feb 10 2026"
        }
        
        response = requests.post(f"{BASE_URL}/api/court-doc/create", json=payload)
        assert response.status_code == 200
        
        data = response.json()
        title = data["title"]
        
        # Title should follow format: SB-XXXX – Feb 10 2026 – Page 7 – Judge
        assert data["bates_number"] in title, f"Title should contain bates: {title}"
        assert "Feb 10 2026" in title, f"Title should contain date: {title}"
        assert "Page 7" in title, f"Title should contain page number: {title}"
        assert "Judge" in title, f"Title should contain person: {title}"
        
        print(f"✓ Title format correct: {title}")

class TestCourtDocRetrieval:
    """Test retrieving court-document evidence"""
    
    def test_get_existing_court_doc(self):
        """Get the court-document evidence created via API: SB-0075"""
        evidence_id = "698e0cd18719477b06f80ab8"
        
        response = requests.get(f"{BASE_URL}/api/evidence/{evidence_id}")
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        
        data = response.json()
        
        # Verify court-document type
        assert data.get("type") == "court-document", f"Type should be 'court-document', got {data.get('type')}"
        
        # Verify ALR badge
        assert data.get("badge") == "ALR", f"Badge should be 'ALR', got {data.get('badge')}"
        
        # Verify description (claim/quote)
        assert data.get("description"), "Description (claim) should exist"
        
        # Verify person_name
        assert data.get("person_name"), "person_name should exist"
        
        # Verify page_number
        assert data.get("page_number"), "page_number should exist"
        
        # Verify user_note exists if provided
        if data.get("user_note"):
            assert data.get("note_timestamp"), "note_timestamp should exist when user_note exists"
        
        # Verify tags include court-document
        assert "court-document" in data.get("tags", []), f"Tags should include 'court-document': {data.get('tags')}"
        
        print(f"✓ Retrieved court-document {data.get('bates_number')}: type={data.get('type')}, badge={data.get('badge')}, person={data.get('person_name')}")
        
    def test_court_doc_in_vault_list(self):
        """Verify court-document items appear in vault list"""
        response = requests.get(f"{BASE_URL}/api/evidence?limit=100")
        assert response.status_code == 200
        
        data = response.json()
        items = data.get("items", [])
        
        # Find court-document type items
        court_docs = [item for item in items if item.get("type") == "court-document"]
        
        assert len(court_docs) > 0, "Should have at least 1 court-document in vault"
        
        # Verify court-doc has ALR badge
        for doc in court_docs:
            assert doc.get("badge") == "ALR", f"Court-doc {doc.get('bates_number')} should have ALR badge"
        
        print(f"✓ Found {len(court_docs)} court-document items in vault with ALR badge")
        
    def test_court_doc_bates_auto_increment(self):
        """Verify Bates number auto-increments"""
        # Get current next bates
        response1 = requests.get(f"{BASE_URL}/api/transcript/next-bates?prefix=SB")
        assert response1.status_code == 200
        next_bates_before = response1.json()["next_bates"]
        
        # Create new court doc
        payload = {
            "pdf_file_base64": SAMPLE_PDF_BASE64,
            "pdf_filename": "test_increment.pdf",
            "page_number": 1,
            "quote": "Test auto increment",
            "person_name": "Tester",
            "date_str": "Jan 20 2026"
        }
        
        create_response = requests.post(f"{BASE_URL}/api/court-doc/create", json=payload)
        assert create_response.status_code == 200
        created_bates = create_response.json()["bates_number"]
        
        # The created bates should match the next_bates_before
        assert created_bates == next_bates_before, f"Created bates {created_bates} should match predicted {next_bates_before}"
        
        # Get next bates again - should be incremented
        response2 = requests.get(f"{BASE_URL}/api/transcript/next-bates?prefix=SB")
        next_bates_after = response2.json()["next_bates"]
        
        # Extract sequence numbers
        seq_before = int(next_bates_before.split("-")[1])
        seq_after = int(next_bates_after.split("-")[1])
        
        assert seq_after == seq_before + 1, f"Bates should increment: {seq_before} -> {seq_after}"
        
        print(f"✓ Bates auto-increment working: {next_bates_before} -> {next_bates_after}")

class TestCourtDocValidation:
    """Test validation and edge cases"""
    
    def test_create_court_doc_missing_required_field(self):
        """Test that missing required fields are handled"""
        # Missing quote
        payload = {
            "pdf_file_base64": SAMPLE_PDF_BASE64,
            "pdf_filename": "test.pdf",
            "page_number": 1,
            "person_name": "Test",
            "date_str": "Jan 1 2026"
            # Missing "quote"
        }
        
        response = requests.post(f"{BASE_URL}/api/court-doc/create", json=payload)
        # Should fail with 422 validation error
        assert response.status_code == 422, f"Expected 422 for missing field, got {response.status_code}"
        print("✓ Validation error for missing required field")
    
    def test_court_doc_special_characters_in_quote(self):
        """Test quote with special characters"""
        payload = {
            "pdf_file_base64": SAMPLE_PDF_BASE64,
            "pdf_filename": "special_test.pdf",
            "page_number": 3,
            "quote": "Quote with 'quotes' and \"double quotes\" and special $chars% & more!",
            "person_name": "Emily O'Brien",
            "date_str": "Jan 25 2026",
            "user_note": "Testing special characters: <>&'\""
        }
        
        response = requests.post(f"{BASE_URL}/api/court-doc/create", json=payload)
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert data["badge"] == "ALR"
        
        # Retrieve and verify the quote was saved correctly
        evidence_id = data["_id"]
        get_response = requests.get(f"{BASE_URL}/api/evidence/{evidence_id}")
        assert get_response.status_code == 200
        
        evidence = get_response.json()
        assert "quotes" in evidence["description"], "Quote should preserve special characters"
        
        print("✓ Special characters handled correctly")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
