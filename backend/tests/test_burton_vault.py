"""
Burton Case Vault Tests - PIN lock, smart tagging, Google Drive import, rebuttal binder
Tests PIN verification (2424), smart tag parsing, evidence retrieval, and PDF generation
"""
import pytest
import requests
import os

# Get backend URL from environment
BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', '').rstrip('/')
if not BASE_URL:
    BASE_URL = os.environ.get('EXPO_PUBLIC_BACKEND_URL', '').rstrip('/')

BURTON_PIN = "2424"


class TestSmartTagEngine:
    """Smart tag extraction from filenames - parses custody/financial/name tags"""
    
    def test_smart_tag_late_pickup_emily(self):
        """Test 'try1-late-pickup-emily.jpg' extracts custody, late, Emily tags"""
        response = requests.post(
            f"{BASE_URL}/api/smart-tag",
            json={
                "filename": "try1-late-pickup-emily.jpg",
                "user_names": ["Emily", "Scott", "Katie"]
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert data["success"] is True
        
        tags = data["tags"]
        # Verify expected tags are present
        assert "custody" in tags, f"Expected 'custody' in tags, got {tags}"
        assert "late" in tags, f"Expected 'late' in tags, got {tags}"
        assert "Emily" in tags, f"Expected 'Emily' in tags, got {tags}"
        assert "pickup" in tags, f"Expected 'pickup' in tags, got {tags}"
        print(f"✓ Smart tag 'try1-late-pickup-emily.jpg' -> {tags}")
    
    def test_smart_tag_financial_payment(self):
        """Test financial/payment tags from venmo filename"""
        response = requests.post(
            f"{BASE_URL}/api/smart-tag",
            json={
                "filename": "try2-money-venmo.pdf",
                "user_names": ["Emily", "Scott"]
            }
        )
        assert response.status_code == 200
        
        data = response.json()
        tags = data["tags"]
        assert "financial" in tags, f"Expected 'financial' in tags, got {tags}"
        assert "payment" in tags, f"Expected 'payment' in tags, got {tags}"
        print(f"✓ Smart tag 'try2-money-venmo.pdf' -> {tags}")
    
    def test_smart_tag_location_life360(self):
        """Test location tags from life360 filename"""
        response = requests.post(
            f"{BASE_URL}/api/smart-tag",
            json={
                "filename": "life360-location-proof.png",
            }
        )
        assert response.status_code == 200
        
        data = response.json()
        tags = data["tags"]
        assert "location" in tags, f"Expected 'location' in tags, got {tags}"
        assert "life360" in tags, f"Expected 'life360' in tags, got {tags}"
        print(f"✓ Smart tag 'life360-location-proof.png' -> {tags}")


class TestBurtonVaultPIN:
    """PIN verification tests for Burton Case Vault (PIN: 2424)"""
    
    def test_verify_pin_correct(self):
        """Test correct PIN 2424 allows access"""
        response = requests.post(
            f"{BASE_URL}/api/burton-vault/verify-pin",
            json={"pin": BURTON_PIN}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert data["success"] is True
        assert "verified" in data.get("message", "").lower()
        print(f"✓ PIN {BURTON_PIN} verified successfully")
    
    def test_verify_pin_incorrect(self):
        """Test incorrect PIN returns 401"""
        response = requests.post(
            f"{BASE_URL}/api/burton-vault/verify-pin",
            json={"pin": "9999"}
        )
        assert response.status_code == 401, f"Expected 401 for wrong PIN, got {response.status_code}"
        print("✓ Incorrect PIN correctly rejected with 401")
    
    def test_verify_pin_empty(self):
        """Test empty PIN returns error"""
        response = requests.post(
            f"{BASE_URL}/api/burton-vault/verify-pin",
            json={"pin": ""}
        )
        assert response.status_code == 401, f"Expected 401 for empty PIN, got {response.status_code}"
        print("✓ Empty PIN correctly rejected")


class TestBurtonVaultImport:
    """Google Drive import tests (MOCKED - uses predefined file list)"""
    
    def test_import_drive_files(self):
        """Test importing files from Google Drive (simulated)"""
        drive_link = "https://drive.google.com/drive/folders/19lwSvBoHkphQ-9N4Ky8PtW_o5GKHstPR"
        
        response = requests.post(
            f"{BASE_URL}/api/burton-vault/import-drive",
            json={
                "pin": BURTON_PIN,
                "drive_link": drive_link
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert data["success"] is True
        assert data["items_imported"] == 8, f"Expected 8 items imported, got {data['items_imported']}"
        assert data["case_name"] == "Burton v. Burton"
        print(f"✓ Imported {data['items_imported']} files from Google Drive (MOCKED)")
    
    def test_import_drive_wrong_pin(self):
        """Test import fails with wrong PIN"""
        response = requests.post(
            f"{BASE_URL}/api/burton-vault/import-drive",
            json={
                "pin": "1111",
                "drive_link": "https://drive.google.com/drive/folders/test"
            }
        )
        assert response.status_code == 401
        print("✓ Import correctly rejected with wrong PIN")
    
    def test_import_drive_invalid_link(self):
        """Test import fails with invalid Drive link"""
        response = requests.post(
            f"{BASE_URL}/api/burton-vault/import-drive",
            json={
                "pin": BURTON_PIN,
                "drive_link": "https://invalid-link.com/folder"
            }
        )
        assert response.status_code == 400, f"Expected 400 for invalid link, got {response.status_code}"
        print("✓ Invalid Drive link correctly rejected")


class TestBurtonVaultEvidence:
    """Evidence retrieval tests - verify 8 files with SB-0001 to SB-0008"""
    
    def test_get_evidence_with_pin(self):
        """Test fetching evidence with valid PIN"""
        response = requests.get(
            f"{BASE_URL}/api/burton-vault/evidence",
            params={"pin": BURTON_PIN}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "items" in data
        assert "total" in data
        
        items = data["items"]
        print(f"✓ Retrieved {len(items)} evidence items, total: {data['total']}")
        return items
    
    def test_evidence_has_8_files(self):
        """Verify Burton vault has 8 files after import"""
        # First ensure files are imported
        drive_link = "https://drive.google.com/drive/folders/19lwSvBoHkphQ-9N4Ky8PtW_o5GKHstPR"
        requests.post(
            f"{BASE_URL}/api/burton-vault/import-drive",
            json={"pin": BURTON_PIN, "drive_link": drive_link}
        )
        
        # Now get evidence
        response = requests.get(
            f"{BASE_URL}/api/burton-vault/evidence",
            params={"pin": BURTON_PIN}
        )
        assert response.status_code == 200
        
        data = response.json()
        items = data["items"]
        
        # Check we have at least 8 files (may have more from multiple imports)
        assert len(items) >= 8, f"Expected at least 8 files, got {len(items)}"
        print(f"✓ Burton vault has {len(items)} files (expected ≥8)")
    
    def test_evidence_has_sb_numbers(self):
        """Verify evidence has SB-numbered Bates stamps"""
        response = requests.get(
            f"{BASE_URL}/api/burton-vault/evidence",
            params={"pin": BURTON_PIN}
        )
        assert response.status_code == 200
        
        data = response.json()
        items = data["items"]
        
        # Check at least first 8 items have SB-XXXX format
        sb_numbers = [item["bates_number"] for item in items[:8]]
        
        for bates in sb_numbers:
            assert bates.startswith("SB-"), f"Expected SB- prefix, got {bates}"
        
        print(f"✓ Evidence items have SB-numbered Bates stamps: {sb_numbers[:4]}...")
    
    def test_evidence_has_tags(self):
        """Verify evidence items have smart tags"""
        response = requests.get(
            f"{BASE_URL}/api/burton-vault/evidence",
            params={"pin": BURTON_PIN}
        )
        assert response.status_code == 200
        
        data = response.json()
        items = data["items"]
        
        # Check all items have tags
        for item in items:
            assert "tags" in item, f"Item {item.get('bates_number')} missing tags"
            assert len(item["tags"]) > 0, f"Item {item.get('bates_number')} has empty tags"
        
        # Verify expected tags are present across collection
        all_tags = set()
        for item in items:
            all_tags.update(item["tags"])
        
        expected_tags = ["burton_case", "Emily", "financial", "custody"]
        for tag in expected_tags:
            assert tag in all_tags, f"Expected tag '{tag}' in collection tags: {all_tags}"
        
        print(f"✓ Evidence items have tags. Collection tags: {list(all_tags)[:10]}...")
    
    def test_get_evidence_wrong_pin(self):
        """Test evidence retrieval fails with wrong PIN"""
        response = requests.get(
            f"{BASE_URL}/api/burton-vault/evidence",
            params={"pin": "0000"}
        )
        assert response.status_code == 401
        print("✓ Evidence retrieval correctly rejected with wrong PIN")


class TestBurtonVaultStats:
    """Vault statistics tests"""
    
    def test_get_stats(self):
        """Test getting vault statistics"""
        response = requests.get(
            f"{BASE_URL}/api/burton-vault/stats",
            params={"pin": BURTON_PIN}
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        data = response.json()
        assert "total" in data
        assert "case_name" in data
        assert "tags" in data
        
        assert data["case_name"] == "Burton v. Burton"
        print(f"✓ Stats: {data['total']} items, case: {data['case_name']}, top tags: {data['tags'][:3]}")


class TestRebuttalBinder:
    """Rebuttal binder PDF generation tests"""
    
    def test_build_binder_returns_pdf(self):
        """Test rebuttal binder generates PDF"""
        # Ensure files exist
        drive_link = "https://drive.google.com/drive/folders/19lwSvBoHkphQ-9N4Ky8PtW_o5GKHstPR"
        requests.post(
            f"{BASE_URL}/api/burton-vault/import-drive",
            json={"pin": BURTON_PIN, "drive_link": drive_link}
        )
        
        response = requests.post(
            f"{BASE_URL}/api/burton-vault/build-rebuttal-binder",
            json={
                "pin": BURTON_PIN,
                "case_name": "Burton v. Burton",
                "respondent_name": "Scott Burton",
                "state": "Mississippi"
            }
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}: {response.text}"
        
        # Verify PDF response
        content_type = response.headers.get("content-type", "")
        assert "application/pdf" in content_type, f"Expected PDF content-type, got {content_type}"
        
        # Verify file has content
        assert len(response.content) > 1000, "PDF too small, expected at least 1KB"
        
        # Verify PDF magic bytes
        assert response.content[:4] == b"%PDF", "Response is not a valid PDF"
        
        print(f"✓ Rebuttal binder generated, size: {len(response.content)} bytes")
    
    def test_build_binder_wrong_pin(self):
        """Test binder generation fails with wrong PIN"""
        response = requests.post(
            f"{BASE_URL}/api/burton-vault/build-rebuttal-binder",
            json={
                "pin": "0000",
                "case_name": "Test Case",
                "respondent_name": "Test User",
                "state": "Mississippi"
            }
        )
        assert response.status_code == 401
        print("✓ Binder generation correctly rejected with wrong PIN")


class TestHealthCheck:
    """Basic health check"""
    
    def test_health_endpoint(self):
        """Test API health endpoint"""
        response = requests.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        print("✓ API health check passed")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
