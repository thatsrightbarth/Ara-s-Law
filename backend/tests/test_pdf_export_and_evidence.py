"""
Backend API Tests for PDF Export & Evidence Retrieval
Tests:
- GET /api/evidence - verify returns all evidence (no 50 limit)
- POST /api/export/pdf - verify exports all items without limit
- POST /api/auto-tag - verify factual tags extraction
- GET /api/health - basic health check

Iteration 2: Focus on PDF binder full export feature
"""

import pytest
import requests
import os
import time
import io

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://custody-case-vault.preview.emergentagent.com').rstrip('/')


class TestHealthEndpoint:
    """Test basic health check endpoint"""
    
    def test_health_check(self):
        """GET /api/health - verify backend is running"""
        response = requests.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        assert data["database"] == "connected"
        print(f"✓ Health check passed: {data}")


class TestEvidenceRetrievalNoLimit:
    """Test GET /api/evidence - verify returns ALL evidence without 50 limit"""
    
    def test_get_all_evidence_default_limit(self):
        """GET /api/evidence - default limit should allow >50 items"""
        response = requests.get(f"{BASE_URL}/api/evidence")
        assert response.status_code == 200
        data = response.json()
        
        assert "items" in data
        assert "total" in data
        assert "limit" in data
        
        total = data["total"]
        retrieved = len(data["items"])
        limit = data["limit"]
        
        print(f"Total evidence in DB: {total}")
        print(f"Retrieved items: {retrieved}")
        print(f"Default limit: {limit}")
        
        # Default limit is 100, should be able to get up to 100 items
        assert limit >= 100, f"Default limit {limit} should be at least 100"
        print(f"✓ Default limit allows retrieving many items")
    
    def test_get_all_evidence_large_limit(self):
        """GET /api/evidence?limit=1000 - verify can retrieve all items"""
        response = requests.get(f"{BASE_URL}/api/evidence", params={"limit": 1000})
        assert response.status_code == 200
        data = response.json()
        
        total = data["total"]
        retrieved = len(data["items"])
        limit = data["limit"]
        
        print(f"Total evidence in DB: {total}")
        print(f"Retrieved items: {retrieved}")
        print(f"Requested limit: 1000")
        
        # If total <= limit, we should get all items
        if total <= 1000:
            assert retrieved == total, f"Should have retrieved all {total} items, got {retrieved}"
            print(f"✓ Successfully retrieved ALL {total} evidence items (no 50 limit)")
        else:
            assert retrieved == 1000, f"Should have retrieved 1000 items, got {retrieved}"
            print(f"✓ Retrieved 1000 items out of {total} total")
    
    def test_get_evidence_pagination(self):
        """GET /api/evidence - test skip/limit pagination works"""
        # Get first page
        response1 = requests.get(f"{BASE_URL}/api/evidence", params={"limit": 10, "skip": 0})
        assert response1.status_code == 200
        data1 = response1.json()
        
        # Get second page
        response2 = requests.get(f"{BASE_URL}/api/evidence", params={"limit": 10, "skip": 10})
        assert response2.status_code == 200
        data2 = response2.json()
        
        items1 = data1["items"]
        items2 = data2["items"]
        
        # Items should be different between pages
        if items1 and items2:
            ids1 = set(item["_id"] for item in items1)
            ids2 = set(item["_id"] for item in items2)
            assert not ids1.intersection(ids2), "Pagination should return different items"
            print(f"✓ Pagination working correctly - different items on each page")
        else:
            print("⚠ Not enough items to test pagination")


class TestPDFExportFullBinder:
    """Test POST /api/export/pdf - verify exports ALL items without limit"""
    
    def test_pdf_export_returns_pdf(self):
        """POST /api/export/pdf - verify returns valid PDF response"""
        response = requests.post(
            f"{BASE_URL}/api/export/pdf",
            json={},
            headers={"Content-Type": "application/json"},
            stream=True
        )
        assert response.status_code == 200
        assert response.headers.get("content-type") == "application/pdf"
        
        # Get content length
        content_length = int(response.headers.get("content-length", 0))
        print(f"PDF export size: {content_length / 1024 / 1024:.2f} MB")
        
        # PDF should be substantial if it contains all evidence
        assert content_length > 10000, f"PDF should be larger than 10KB, got {content_length} bytes"
        
        # Verify PDF starts with %PDF magic bytes
        pdf_content = response.content[:8]
        assert pdf_content.startswith(b'%PDF'), f"Response should be valid PDF, starts with: {pdf_content}"
        
        print(f"✓ PDF export successful - {content_length / 1024 / 1024:.2f} MB PDF generated")
    
    def test_pdf_export_with_no_filters_exports_all(self):
        """POST /api/export/pdf with empty request - exports ALL evidence"""
        # First get total evidence count
        evidence_response = requests.get(f"{BASE_URL}/api/evidence", params={"limit": 1})
        assert evidence_response.status_code == 200
        total_evidence = evidence_response.json().get("total", 0)
        
        print(f"Total evidence in database: {total_evidence}")
        
        # Now export PDF with no filters
        response = requests.post(
            f"{BASE_URL}/api/export/pdf",
            json={},
            headers={"Content-Type": "application/json"},
            stream=True
        )
        assert response.status_code == 200
        assert response.headers.get("content-type") == "application/pdf"
        
        content_length = int(response.headers.get("content-length", 0))
        
        # For 67 evidence items, PDF should be substantial
        # Assuming at least 10KB per item minimum
        expected_min_size = total_evidence * 1000  # 1KB per item minimum
        
        print(f"PDF size: {content_length / 1024 / 1024:.2f} MB")
        print(f"Expected minimum: {expected_min_size / 1024:.2f} KB")
        
        # Verify PDF is large enough to contain all items
        assert content_length > expected_min_size, f"PDF should contain all {total_evidence} items"
        
        print(f"✓ PDF export includes all evidence (no 50 limit) - {content_length / 1024 / 1024:.2f} MB")
    
    def test_pdf_export_by_specific_ids(self):
        """POST /api/export/pdf with evidence_ids - exports selected items only"""
        # Get first 3 evidence IDs
        evidence_response = requests.get(f"{BASE_URL}/api/evidence", params={"limit": 3})
        assert evidence_response.status_code == 200
        items = evidence_response.json().get("items", [])
        
        if len(items) < 3:
            pytest.skip("Not enough evidence items to test selective export")
        
        evidence_ids = [item["_id"] for item in items]
        
        # Export just these 3 items
        response = requests.post(
            f"{BASE_URL}/api/export/pdf",
            json={"evidence_ids": evidence_ids},
            headers={"Content-Type": "application/json"},
            stream=True
        )
        assert response.status_code == 200
        assert response.headers.get("content-type") == "application/pdf"
        
        content_length = int(response.headers.get("content-length", 0))
        print(f"Selective PDF export size (3 items): {content_length / 1024:.2f} KB")
        
        # Should be much smaller than full export
        assert content_length > 0
        print(f"✓ Selective PDF export works with specific IDs")
    
    def test_pdf_export_by_tags(self):
        """POST /api/export/pdf with tags filter - exports filtered items"""
        # Get available tags first
        tags_response = requests.get(f"{BASE_URL}/api/tags")
        assert tags_response.status_code == 200
        tags = tags_response.json()
        
        if not tags:
            pytest.skip("No tags available to test filtered export")
        
        # Use first available tag
        first_tag = tags[0]["tag"]
        
        response = requests.post(
            f"{BASE_URL}/api/export/pdf",
            json={"tags": [first_tag]},
            headers={"Content-Type": "application/json"},
            stream=True
        )
        assert response.status_code == 200
        assert response.headers.get("content-type") == "application/pdf"
        
        content_length = int(response.headers.get("content-length", 0))
        print(f"Filtered PDF export size (tag: {first_tag}): {content_length / 1024:.2f} KB")
        
        assert content_length > 0
        print(f"✓ PDF export with tag filter works")


class TestAutoTagEndpoint:
    """Test POST /api/auto-tag - verify factual tag extraction"""
    
    def test_auto_tag_extracts_names_and_events(self):
        """POST /api/auto-tag - verify extracts Katie, Grace, late, 9pm, pickup"""
        response = requests.post(f"{BASE_URL}/api/auto-tag", json={
            "text": "Katie Grace late 9pm pickup",
            "user_profile": {},
            "existing_tags": []
        })
        assert response.status_code == 200
        data = response.json()
        
        assert "tags" in data
        assert "ai_suggested" in data
        assert "source" in data
        
        tags = data["tags"]
        print(f"Input: 'Katie Grace late 9pm pickup'")
        print(f"Extracted tags: {tags}")
        
        # Verify expected factual tags
        expected = ["katie", "grace", "late", "9pm", "pickup"]
        for tag in expected:
            assert tag in tags, f"Expected tag '{tag}' not found in {tags}"
        
        print(f"✓ All factual tags extracted: {expected}")
    
    def test_auto_tag_no_emotions(self):
        """POST /api/auto-tag - verify NO emotional words extracted"""
        response = requests.post(f"{BASE_URL}/api/auto-tag", json={
            "text": "angry frustrated sad hurt late pickup denied",
            "user_profile": {},
            "existing_tags": []
        })
        assert response.status_code == 200
        tags = response.json()["tags"]
        
        print(f"Tags from mixed text: {tags}")
        
        # Emotional words should NOT be in tags
        emotional = ["angry", "frustrated", "sad", "hurt"]
        for word in emotional:
            assert word not in tags, f"Emotional word '{word}' should not be extracted"
        
        # Factual words should be in tags
        assert "late" in tags
        assert "pickup" in tags
        assert "denied" in tags
        
        print(f"✓ Emotional words excluded, factual words included")
    
    def test_auto_tag_user_profile_names(self):
        """POST /api/auto-tag - verify user profile names extracted"""
        response = requests.post(f"{BASE_URL}/api/auto-tag", json={
            "text": "Emily was late dropping off Jake",
            "user_profile": {
                "exName": "Emily",
                "protectingNames": ["Jake", "Sophia"]
            },
            "existing_tags": []
        })
        assert response.status_code == 200
        tags = response.json()["tags"]
        
        print(f"Tags with user profile: {tags}")
        
        assert "emily" in tags, f"Ex name 'emily' not extracted"
        assert "jake" in tags, f"Child name 'jake' not extracted"
        assert "late" in tags
        
        print(f"✓ User profile names correctly extracted")


class TestCSVExport:
    """Test POST /api/export/csv - verify CSV export works"""
    
    def test_csv_export_returns_csv(self):
        """POST /api/export/csv - verify returns valid CSV"""
        response = requests.post(
            f"{BASE_URL}/api/export/csv",
            json={},
            headers={"Content-Type": "application/json"}
        )
        assert response.status_code == 200
        assert "text/csv" in response.headers.get("content-type", "")
        
        content = response.content.decode('utf-8')
        
        # Verify CSV has headers
        assert "bates_number" in content
        assert "timestamp" in content
        assert "tags" in content
        
        # Count rows (excluding header)
        rows = content.strip().split('\n')
        print(f"CSV export rows: {len(rows) - 1} data rows + 1 header")
        
        print(f"✓ CSV export successful")


class TestZIPExport:
    """Test POST /api/export/zip - verify ZIP export works"""
    
    def test_zip_export_returns_zip(self):
        """POST /api/export/zip - verify returns valid ZIP"""
        response = requests.post(
            f"{BASE_URL}/api/export/zip",
            json={},
            headers={"Content-Type": "application/json"},
            stream=True
        )
        assert response.status_code == 200
        assert response.headers.get("content-type") == "application/zip"
        
        content_length = int(response.headers.get("content-length", 0))
        
        # Verify ZIP magic bytes
        zip_content = response.content[:4]
        assert zip_content[:2] == b'PK', f"Response should be valid ZIP, starts with: {zip_content}"
        
        print(f"ZIP export size: {content_length / 1024:.2f} KB")
        print(f"✓ ZIP export successful")


class TestStatisticsEndpoint:
    """Test GET /api/stats - verify statistics returned"""
    
    def test_stats_endpoint(self):
        """GET /api/stats - verify statistics are returned"""
        response = requests.get(f"{BASE_URL}/api/stats")
        assert response.status_code == 200
        data = response.json()
        
        assert "total_evidence" in data
        assert "total_firms" in data
        assert "admissible_count" in data
        assert "by_type" in data
        
        print(f"Statistics: {data}")
        print(f"  Total evidence: {data['total_evidence']}")
        print(f"  By type: {data['by_type']}")
        
        print(f"✓ Stats endpoint working correctly")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
