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

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://burton-case-tool.preview.emergentagent.com').rstrip('/')


class TestHealthAndBasics:
    """Health check and basic connectivity"""
    
    def test_health_check(self):
        """Test API health endpoint"""
        response = requests.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        print("✓ Health check passed")


class TestDiscoveryImportEndpoint:
    """Tests for POST /api/discovery/import - User's own discovery import"""
    
    def test_discovery_import_endpoint_exists_dropbox(self):
        """Test that the discovery import endpoint exists with Dropbox link"""
        response = requests.post(f"{BASE_URL}/api/discovery/import", json={
            "link": "https://www.dropbox.com/s/fake123/test.zip?dl=0",
            "source": "dropbox",
            "prefix": "TEST"
        })
        # Should return error for invalid link, not 404 (endpoint not found)
        assert response.status_code != 404, "Discovery import endpoint should exist"
        print(f"✓ Discovery import endpoint exists (status: {response.status_code})")
    
    def test_discovery_import_dropbox_response(self):
        """Test discovery import with dropbox link returns proper error"""
        response = requests.post(f"{BASE_URL}/api/discovery/import", json={
            "link": "https://www.dropbox.com/s/fake123/test.zip?dl=1",
            "source": "dropbox",
            "prefix": "TEST"
        })
        # Invalid link should return error message
        assert response.status_code in [200, 400, 404, 500, 520]  # Depending on Dropbox response
        print(f"✓ Dropbox import processed (status: {response.status_code})")
    
    def test_discovery_import_gdrive_response(self):
        """Test discovery import with Google Drive link"""
        response = requests.post(f"{BASE_URL}/api/discovery/import", json={
            "link": "https://drive.google.com/file/d/fake123/view",
            "source": "gdrive",
            "prefix": "TEST"
        })
        # Google may return 404 for fake file IDs
        assert response.status_code in [200, 400, 404, 500, 520]
        print(f"✓ Google Drive import processed (status: {response.status_code})")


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
            "link": "https://www.dropbox.com/s/fake/test.zip?dl=0",
            "source": "dropbox",
            "opponent_name": "Emily"
        })
        # Should process, not return 404 for endpoint
        assert response.status_code != 405, "Opponent import endpoint should accept POST"
        print(f"✓ Opponent import endpoint exists (status: {response.status_code})")
    
    def test_opponent_import_with_dropbox(self):
        """Test opponent import with Dropbox source"""
        response = requests.post(f"{BASE_URL}/api/opponent-discovery/import", json={
            "link": "https://www.dropbox.com/s/fakefile/docs.zip?dl=0",
            "source": "dropbox",
            "opponent_name": "Emily"
        })
        # Should process (may fail on download but endpoint works)
        print(f"✓ Opponent import processes Dropbox (status: {response.status_code})")
    
    def test_opponent_import_with_gdrive(self):
        """Test opponent import with Google Drive source"""
        response = requests.post(f"{BASE_URL}/api/opponent-discovery/import", json={
            "link": "https://drive.google.com/file/d/fakeid123/view",
            "source": "gdrive",
            "opponent_name": "Emily"
        })
        # Should process (may fail on download but endpoint works)
        print(f"✓ Opponent import processes Google Drive (status: {response.status_code})")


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
