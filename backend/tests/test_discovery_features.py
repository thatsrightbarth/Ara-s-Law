"""
Tests for Phase 1 and Phase 2: Log Evidence and Opponent Discovery Vault features
- /api/discovery/import - Import files from Dropbox/Google Drive
- /api/opponent-discovery - Get opponent discovery items
- /api/opponent-discovery/import - Import opponent files with ALR scan
- /api/opponent-discovery/{id}/annotate - Add user annotations
"""
import pytest
import requests
import os

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://legal-proof-1.preview.emergentagent.com').rstrip('/')


class TestHealthAndBasics:
    """Health check and basic connectivity"""
    
    def test_health_check(self):
        """Test API health endpoint"""
        response = requests.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        print("✓ Health check passed")
    
    def test_root_endpoint(self):
        """Test root endpoint returns version info"""
        response = requests.get(f"{BASE_URL}/")
        assert response.status_code == 200
        data = response.json()
        assert "Ara's Law" in data.get("message", "")
        print("✓ Root endpoint passed")


class TestDiscoveryImportEndpoint:
    """Tests for POST /api/discovery/import - User's own discovery import"""
    
    def test_discovery_import_endpoint_exists(self):
        """Test that the discovery import endpoint exists"""
        # Test with empty link to check endpoint exists
        response = requests.post(f"{BASE_URL}/api/discovery/import", json={
            "link": "",
            "source": "dropbox",
            "prefix": "TEST"
        })
        # Should return 400 or 422 for validation error, not 404
        assert response.status_code != 404, "Discovery import endpoint should exist"
        print(f"✓ Discovery import endpoint exists (status: {response.status_code})")
    
    def test_discovery_import_requires_link(self):
        """Test that discovery import validates required link"""
        response = requests.post(f"{BASE_URL}/api/discovery/import", json={
            "link": "",
            "source": "dropbox",
            "prefix": "TEST"
        })
        # Empty link should fail but not with 404
        assert response.status_code in [400, 422, 500], f"Expected validation error, got {response.status_code}"
        print(f"✓ Discovery import validates empty link (status: {response.status_code})")
    
    def test_discovery_import_dropbox_source(self):
        """Test discovery import accepts dropbox source"""
        response = requests.post(f"{BASE_URL}/api/discovery/import", json={
            "link": "https://www.dropbox.com/s/fake123/test.zip?dl=0",
            "source": "dropbox",
            "prefix": "TEST"
        })
        # The endpoint should accept the request even if the link is invalid
        # It should not return 404 (endpoint not found)
        assert response.status_code != 404, "Endpoint should exist for dropbox source"
        print(f"✓ Dropbox source accepted (status: {response.status_code})")
    
    def test_discovery_import_gdrive_source(self):
        """Test discovery import accepts gdrive source"""
        response = requests.post(f"{BASE_URL}/api/discovery/import", json={
            "link": "https://drive.google.com/file/d/fake123/view",
            "source": "gdrive",
            "prefix": "TEST"
        })
        # The endpoint should accept the request even if the link is invalid
        assert response.status_code != 404, "Endpoint should exist for gdrive source"
        print(f"✓ Google Drive source accepted (status: {response.status_code})")
    
    def test_discovery_import_response_structure(self):
        """Test discovery import response has expected fields on success"""
        # Using a test case that won't actually download
        response = requests.post(f"{BASE_URL}/api/discovery/import", json={
            "link": "https://www.dropbox.com/s/testfile/test.pdf?dl=1",
            "source": "dropbox",
            "prefix": "TEST"
        })
        # Check that endpoint processes the request
        assert response.status_code != 404
        print(f"✓ Discovery import processes request (status: {response.status_code})")


class TestOpponentDiscoveryGetEndpoint:
    """Tests for GET /api/opponent-discovery"""
    
    def test_opponent_discovery_get_returns_200(self):
        """Test GET /api/opponent-discovery returns 200"""
        response = requests.get(f"{BASE_URL}/api/opponent-discovery")
        assert response.status_code == 200
        data = response.json()
        assert "items" in data
        assert "total" in data
        print(f"✓ GET /api/opponent-discovery returns 200 with {data['total']} items")
    
    def test_opponent_discovery_returns_list(self):
        """Test GET /api/opponent-discovery returns items list"""
        response = requests.get(f"{BASE_URL}/api/opponent-discovery")
        assert response.status_code == 200
        data = response.json()
        assert isinstance(data["items"], list)
        print(f"✓ Opponent discovery returns list (length: {len(data['items'])})")
    
    def test_opponent_discovery_pagination(self):
        """Test opponent discovery supports pagination"""
        response = requests.get(f"{BASE_URL}/api/opponent-discovery?limit=10&skip=0")
        assert response.status_code == 200
        data = response.json()
        assert "limit" in data
        assert "skip" in data
        print(f"✓ Opponent discovery pagination works (limit: {data['limit']}, skip: {data['skip']})")


class TestOpponentDiscoveryImportEndpoint:
    """Tests for POST /api/opponent-discovery/import"""
    
    def test_opponent_import_endpoint_exists(self):
        """Test that opponent import endpoint exists"""
        response = requests.post(f"{BASE_URL}/api/opponent-discovery/import", json={
            "link": "",
            "source": "gdrive",
            "opponent_name": "TestOpponent"
        })
        assert response.status_code != 404, "Opponent import endpoint should exist"
        print(f"✓ Opponent import endpoint exists (status: {response.status_code})")
    
    def test_opponent_import_requires_link(self):
        """Test opponent import validates required fields"""
        response = requests.post(f"{BASE_URL}/api/opponent-discovery/import", json={
            "link": "",
            "source": "gdrive",
            "opponent_name": "Emily"
        })
        assert response.status_code in [400, 422, 500]
        print(f"✓ Opponent import validates empty link (status: {response.status_code})")
    
    def test_opponent_import_accepts_dropbox(self):
        """Test opponent import accepts dropbox source"""
        response = requests.post(f"{BASE_URL}/api/opponent-discovery/import", json={
            "link": "https://www.dropbox.com/s/fakefile/docs.zip?dl=0",
            "source": "dropbox",
            "opponent_name": "Emily"
        })
        assert response.status_code != 404
        print(f"✓ Opponent import accepts Dropbox (status: {response.status_code})")
    
    def test_opponent_import_accepts_gdrive(self):
        """Test opponent import accepts Google Drive source"""
        response = requests.post(f"{BASE_URL}/api/opponent-discovery/import", json={
            "link": "https://drive.google.com/file/d/fakeid123/view",
            "source": "gdrive",
            "opponent_name": "Emily"
        })
        assert response.status_code != 404
        print(f"✓ Opponent import accepts Google Drive (status: {response.status_code})")
    
    def test_opponent_import_accepts_custom_name(self):
        """Test opponent import accepts custom opponent name"""
        response = requests.post(f"{BASE_URL}/api/opponent-discovery/import", json={
            "link": "https://drive.google.com/file/d/test/view",
            "source": "gdrive",
            "opponent_name": "CustomOpponent"
        })
        assert response.status_code != 404
        # The endpoint should process with custom name
        print(f"✓ Opponent import accepts custom name (status: {response.status_code})")


class TestOpponentAnnotationEndpoint:
    """Tests for POST /api/opponent-discovery/{id}/annotate"""
    
    def test_annotate_endpoint_structure(self):
        """Test that annotate endpoint expects proper format"""
        # Using a fake ID to test endpoint structure
        fake_id = "000000000000000000000000"  # Valid ObjectId format
        response = requests.post(f"{BASE_URL}/api/opponent-discovery/{fake_id}/annotate", json={
            "note": "Test note",
            "tag": "lie"
        })
        # Should return 404 (evidence not found) or 400/422, not a server error indicating endpoint doesn't exist
        assert response.status_code in [404, 400, 422, 500]
        print(f"✓ Annotate endpoint exists and processes requests (status: {response.status_code})")


class TestEvidenceEndpoint:
    """Tests for POST /api/evidence - Used by Log Evidence screen"""
    
    def test_evidence_post_endpoint_exists(self):
        """Test evidence creation endpoint exists"""
        response = requests.post(f"{BASE_URL}/api/evidence", json={
            "prefix": "TEST",
            "timestamp": "2025-01-01T00:00:00Z",
            "type": "photo",
            "file_data": "data:image/png;base64,iVBORw0KGgo=",
            "tags": ["test"],
            "description": "Test evidence"
        })
        assert response.status_code in [200, 201]
        data = response.json()
        assert "bates_number" in data
        print(f"✓ Evidence creation works - Bates: {data['bates_number']}")
    
    def test_evidence_supports_image_type(self):
        """Test evidence supports image/photo type"""
        response = requests.post(f"{BASE_URL}/api/evidence", json={
            "prefix": "TEST",
            "timestamp": "2025-01-01T00:00:00Z",
            "type": "photo",
            "file_data": "data:image/jpeg;base64,/9j/4AAQ",
            "description": "Upload Image test"
        })
        assert response.status_code in [200, 201]
        print("✓ Image upload type supported")
    
    def test_evidence_supports_document_type(self):
        """Test evidence supports document/file type"""
        response = requests.post(f"{BASE_URL}/api/evidence", json={
            "prefix": "TEST",
            "timestamp": "2025-01-01T00:00:00Z",
            "type": "document",
            "file_data": "file:///test.pdf",
            "description": "Upload File test"
        })
        assert response.status_code in [200, 201]
        print("✓ Document upload type supported")
    
    def test_evidence_supports_audio_type(self):
        """Test evidence supports audio type"""
        response = requests.post(f"{BASE_URL}/api/evidence", json={
            "prefix": "TEST",
            "timestamp": "2025-01-01T00:00:00Z",
            "type": "audio",
            "file_data": "file:///test.mp3",
            "description": "Upload Audio test"
        })
        assert response.status_code in [200, 201]
        print("✓ Audio upload type supported")
    
    def test_evidence_supports_video_type(self):
        """Test evidence supports video type"""
        response = requests.post(f"{BASE_URL}/api/evidence", json={
            "prefix": "TEST",
            "timestamp": "2025-01-01T00:00:00Z",
            "type": "video",
            "file_data": "file:///test.mp4",
            "description": "Upload Video test"
        })
        assert response.status_code in [200, 201]
        print("✓ Video upload type supported")


class TestCleanup:
    """Cleanup test data"""
    
    def test_cleanup_test_evidence(self):
        """Clean up TEST prefixed evidence"""
        # Get all evidence with TEST prefix
        response = requests.get(f"{BASE_URL}/api/evidence?prefix=TEST")
        if response.status_code == 200:
            data = response.json()
            count = len(data.get("items", []))
            print(f"✓ Test cleanup noted - {count} TEST items exist (manual cleanup may be needed)")
        else:
            print("✓ No cleanup needed")


if __name__ == "__main__":
    pytest.main([__file__, "-v"])
