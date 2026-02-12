"""
Backend API Tests for Auto-Tag Feature
Tests POST /api/auto-tag, POST /api/evidence (with auto-tags), 
POST /api/evidence/{id}/auto-tag, POST /api/evidence/batch-auto-tag
GET /api/evidence, GET /api/health
"""

import pytest
import requests
import os
import time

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


class TestAutoTagEndpoint:
    """Test POST /api/auto-tag endpoint for extracting factual tags"""
    
    def test_auto_tag_basic_text(self):
        """POST /api/auto-tag - basic text with names and events"""
        response = requests.post(f"{BASE_URL}/api/auto-tag", json={
            "text": "Katie Grace late 9pm pickup",
            "user_profile": {},
            "existing_tags": []
        })
        assert response.status_code == 200
        data = response.json()
        assert "tags" in data
        assert "ai_suggested" in data
        tags = data["tags"]
        print(f"Input: 'Katie Grace late 9pm pickup'")
        print(f"Tags extracted: {tags}")
        
        # Should extract: katie, grace, late, 9pm, pickup
        expected_tags = ["katie", "grace", "late", "9pm", "pickup"]
        for tag in expected_tags:
            assert tag in tags, f"Expected tag '{tag}' not found in {tags}"
        print(f"✓ All expected tags found: {expected_tags}")
    
    def test_auto_tag_with_user_profile_names(self):
        """POST /api/auto-tag - verify names from user_profile are extracted"""
        response = requests.post(f"{BASE_URL}/api/auto-tag", json={
            "text": "Emily denied visitation for Jake today",
            "user_profile": {
                "exName": "Emily",
                "protectingNames": ["Jake", "Sophia"]
            },
            "existing_tags": []
        })
        assert response.status_code == 200
        data = response.json()
        tags = data["tags"]
        print(f"Input: 'Emily denied visitation for Jake today'")
        print(f"Tags extracted: {tags}")
        
        # Should include names from profile
        assert "emily" in tags, f"Name 'emily' not found in {tags}"
        assert "jake" in tags, f"Name 'jake' not found in {tags}"
        assert "denied" in tags, f"Keyword 'denied' not found in {tags}"
        print(f"✓ User profile names extracted correctly")
    
    def test_auto_tag_time_patterns(self):
        """POST /api/auto-tag - verify time extraction patterns"""
        response = requests.post(f"{BASE_URL}/api/auto-tag", json={
            "text": "Dropoff at 3:30pm, pickup at 7am from school",
            "user_profile": {},
            "existing_tags": []
        })
        assert response.status_code == 200
        data = response.json()
        tags = data["tags"]
        print(f"Input: 'Dropoff at 3:30pm, pickup at 7am from school'")
        print(f"Tags extracted: {tags}")
        
        # Should extract time patterns
        assert "dropoff" in tags
        assert "pickup" in tags
        assert "school" in tags
        # Time patterns - at least one time should be extracted
        time_found = any("am" in t or "pm" in t for t in tags)
        assert time_found, f"No time pattern found in {tags}"
        print(f"✓ Time patterns extracted correctly")
    
    def test_auto_tag_legal_keywords(self):
        """POST /api/auto-tag - verify legal/court keywords"""
        response = requests.post(f"{BASE_URL}/api/auto-tag", json={
            "text": "Called police after court order violation, CPS notified",
            "user_profile": {},
            "existing_tags": []
        })
        assert response.status_code == 200
        data = response.json()
        tags = data["tags"]
        print(f"Input: 'Called police after court order violation, CPS notified'")
        print(f"Tags extracted: {tags}")
        
        # Should extract legal keywords
        assert "police" in tags, f"'police' not found in {tags}"
        assert "court" in tags, f"'court' not found in {tags}"
        assert "cps" in tags, f"'cps' not found in {tags}"
        print(f"✓ Legal keywords extracted correctly")
    
    def test_auto_tag_clean_status(self):
        """POST /api/auto-tag - verify clean/status keywords like 'SB-0007 clean'"""
        response = requests.post(f"{BASE_URL}/api/auto-tag", json={
            "text": "SB-0007 shows house was clean, kids ready on time",
            "user_profile": {},
            "existing_tags": []
        })
        assert response.status_code == 200
        data = response.json()
        tags = data["tags"]
        print(f"Input: 'SB-0007 shows house was clean, kids ready on time'")
        print(f"Tags extracted: {tags}")
        
        assert "clean" in tags, f"'clean' not found in {tags}"
        print(f"✓ Status keywords extracted correctly")
    
    def test_auto_tag_with_existing_tags(self):
        """POST /api/auto-tag - verify existing tags are preserved"""
        response = requests.post(f"{BASE_URL}/api/auto-tag", json={
            "text": "text message about pickup",
            "user_profile": {},
            "existing_tags": ["important", "evidence-2024"]
        })
        assert response.status_code == 200
        data = response.json()
        tags = data["tags"]
        print(f"Tags extracted: {tags}")
        
        # Existing tags should be preserved
        assert "important" in tags, f"Existing tag 'important' not preserved"
        assert "evidence-2024" in tags, f"Existing tag 'evidence-2024' not preserved"
        # New tags should also be added
        assert "text" in tags
        assert "pickup" in tags
        print(f"✓ Existing tags preserved and new tags added")
    
    def test_auto_tag_empty_text(self):
        """POST /api/auto-tag - empty text should return empty/existing tags"""
        response = requests.post(f"{BASE_URL}/api/auto-tag", json={
            "text": "",
            "user_profile": {},
            "existing_tags": ["preset-tag"]
        })
        assert response.status_code == 200
        data = response.json()
        tags = data["tags"]
        print(f"Empty text tags: {tags}")
        
        # Should return existing tags only
        assert "preset-tag" in tags
        print(f"✓ Empty text handled correctly")


class TestGetEvidenceEndpoint:
    """Test GET /api/evidence endpoint with ai_tags field"""
    
    def test_get_all_evidence_has_ai_tags_field(self):
        """GET /api/evidence - verify evidence items have ai_tags field"""
        response = requests.get(f"{BASE_URL}/api/evidence", params={"limit": 10})
        assert response.status_code == 200
        data = response.json()
        
        assert "items" in data
        assert "total" in data
        print(f"Total evidence items: {data['total']}")
        
        items = data["items"]
        if items:
            # Check first few items for ai_tags field
            for item in items[:5]:
                assert "bates_number" in item
                assert "tags" in item
                print(f"  {item.get('bates_number')}: tags={item.get('tags', [])[:5]}, ai_tags={item.get('ai_tags', [])[:3]}")
            print(f"✓ Evidence items retrieved successfully with tag fields")
        else:
            print("⚠ No evidence items found in database")


class TestCreateEvidenceWithAutoTag:
    """Test POST /api/evidence - verify auto-tags are generated"""
    
    def test_create_evidence_auto_tags(self):
        """POST /api/evidence - verify auto-tags are generated on create"""
        test_description = "TEST Katie late 8pm dropoff denied at school"
        
        response = requests.post(f"{BASE_URL}/api/evidence", json={
            "prefix": "TEST",
            "timestamp": "2026-01-15T20:00:00Z",
            "type": "text_message",
            "file_data": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
            "tags": ["manual-tag"],
            "description": test_description,
            "metadata": {
                "user_profile": {
                    "protectingNames": ["Katie", "Jake"],
                    "exName": "Emily"
                }
            },
            "encrypted": False
        })
        
        assert response.status_code == 200
        data = response.json()
        print(f"Created evidence: {data.get('bates_number')}")
        print(f"Tags: {data.get('tags')}")
        print(f"AI-suggested tags: {data.get('ai_tags')}")
        
        # Verify auto-tags are present
        assert "tags" in data
        assert "ai_tags" in data
        tags = data["tags"]
        ai_tags = data["ai_tags"]
        
        # Manual tag should be preserved
        assert "manual-tag" in tags
        
        # Auto-extracted tags should be present
        assert "late" in tags, f"'late' not auto-extracted from '{test_description}'"
        assert "dropoff" in tags, f"'dropoff' not auto-extracted"
        assert "denied" in tags, f"'denied' not auto-extracted"
        assert "school" in tags, f"'school' not auto-extracted"
        
        # AI tags should only contain AI-suggested ones (not manual-tag)
        assert "manual-tag" not in ai_tags, "AI tags should not include manual tags"
        
        print(f"✓ Evidence created with auto-generated tags")
        return data.get("_id")


class TestAutoTagSingleEvidence:
    """Test POST /api/evidence/{id}/auto-tag endpoint"""
    
    def test_auto_tag_existing_evidence(self):
        """POST /api/evidence/{id}/auto-tag - re-process existing evidence"""
        # First, get an evidence item
        response = requests.get(f"{BASE_URL}/api/evidence", params={"limit": 1})
        assert response.status_code == 200
        items = response.json().get("items", [])
        
        if not items:
            pytest.skip("No evidence items available for auto-tag test")
        
        evidence_id = items[0].get("_id")
        bates_number = items[0].get("bates_number")
        original_tags = items[0].get("tags", [])
        
        print(f"Testing auto-tag on: {bates_number}")
        print(f"Original tags: {original_tags}")
        
        # Re-process with auto-tag
        response = requests.post(
            f"{BASE_URL}/api/evidence/{evidence_id}/auto-tag",
            json={"protectingNames": ["Test Child"], "exName": "Test Ex"}
        )
        assert response.status_code == 200
        data = response.json()
        
        print(f"After auto-tag:")
        print(f"  New tags: {data.get('new_tags')}")
        print(f"  AI suggested: {data.get('ai_suggested')}")
        
        assert "evidence_id" in data
        assert "new_tags" in data
        assert "ai_suggested" in data
        print(f"✓ Auto-tag endpoint processed evidence successfully")


class TestBatchAutoTag:
    """Test POST /api/evidence/batch-auto-tag endpoint"""
    
    def test_batch_auto_tag(self):
        """POST /api/evidence/batch-auto-tag - process all evidence"""
        response = requests.post(
            f"{BASE_URL}/api/evidence/batch-auto-tag",
            json={"protectingNames": ["Katie", "Jake"], "exName": "Emily"}
        )
        assert response.status_code == 200
        data = response.json()
        
        print(f"Batch auto-tag results:")
        print(f"  Processed: {data.get('processed')}")
        print(f"  Updated: {data.get('updated')}")
        
        assert "processed" in data
        assert "updated" in data
        assert "results" in data
        
        # Show some updated items
        results = data.get("results", [])[:5]
        for r in results:
            print(f"    {r.get('bates_number')}: new AI tags = {r.get('new_ai_tags')}")
        
        print(f"✓ Batch auto-tag completed successfully")


class TestAutoTagEngineLogic:
    """Test specific tag extraction logic via /api/auto-tag"""
    
    def test_no_emotional_tags(self):
        """Verify FACTUAL tags only - no emotions extracted"""
        # Test with emotional text - all lowercase to avoid proper noun extraction
        response = requests.post(f"{BASE_URL}/api/auto-tag", json={
            "text": "i was so angry and frustrated when she was late. feeling sad and hurt.",
            "user_profile": {},
            "existing_tags": []
        })
        assert response.status_code == 200
        tags = response.json().get("tags", [])
        print(f"Tags from emotional text: {tags}")
        
        # Emotional words should NOT be extracted (since they're not in FACTUAL_KEYWORDS)
        emotional_words = ["angry", "frustrated", "sad", "hurt", "feeling"]
        for word in emotional_words:
            assert word not in tags, f"Emotional word '{word}' should not be in tags"
        
        # But factual keyword 'late' should be
        assert "late" in tags
        print(f"✓ Emotional words correctly excluded, factual words included")
    
    def test_initials_extraction(self):
        """Verify initials like 'KG', 'EB' are extracted"""
        response = requests.post(f"{BASE_URL}/api/auto-tag", json={
            "text": "KG and EB met at school for pickup",
            "user_profile": {},
            "existing_tags": []
        })
        assert response.status_code == 200
        tags = response.json().get("tags", [])
        print(f"Tags with initials: {tags}")
        
        assert "kg" in tags, f"Initials 'kg' not found in {tags}"
        assert "eb" in tags, f"Initials 'eb' not found in {tags}"
        print(f"✓ Initials extracted correctly")
    
    def test_financial_keywords(self):
        """Verify financial/money keywords"""
        response = requests.post(f"{BASE_URL}/api/auto-tag", json={
            "text": "Child support payment received via Venmo, $500 cash",
            "user_profile": {},
            "existing_tags": []
        })
        assert response.status_code == 200
        tags = response.json().get("tags", [])
        print(f"Financial tags: {tags}")
        
        assert "support" in tags or "payment" in tags
        assert "venmo" in tags
        assert "cash" in tags
        print(f"✓ Financial keywords extracted correctly")


class TestEdgeCases:
    """Test edge cases and error handling"""
    
    def test_auto_tag_invalid_evidence_id(self):
        """POST /api/evidence/{id}/auto-tag with invalid ID"""
        invalid_id = "000000000000000000000000"  # Valid ObjectId format but doesn't exist
        response = requests.post(f"{BASE_URL}/api/evidence/{invalid_id}/auto-tag", json={})
        # Backend returns 404/500 but Cloudflare may wrap it as 520
        # Check response body for error detail
        data = response.json()
        assert "detail" in data
        assert "not found" in data["detail"].lower() or "404" in data["detail"]
        print(f"✓ Invalid evidence ID returns error: {data['detail']}")
    
    def test_auto_tag_malformed_id(self):
        """POST /api/evidence/{id}/auto-tag with malformed ID"""
        malformed_id = "not-a-valid-objectid"
        response = requests.post(f"{BASE_URL}/api/evidence/{malformed_id}/auto-tag", json={})
        # Backend returns 500 but Cloudflare may wrap it as 520
        # Check response body for ObjectId error
        data = response.json()
        assert "detail" in data
        assert "ObjectId" in data["detail"] or "invalid" in data["detail"].lower()
        print(f"✓ Malformed ID handled correctly: {data['detail']}")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
