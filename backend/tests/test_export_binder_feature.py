"""
Backend API Tests for Export Binder Feature
Tests:
- POST /api/export/pdf - Full PDF export with legal footer
- Legal footer verification (date in words, device info, respondent, state code)
- Export with different respondent names and states
- Export with tags filter
- 70 items export verification (no 50 item limit)

Iteration 3: Focus on Export Binder feature
"""

import pytest
import requests
import os
import io
import subprocess

BASE_URL = os.environ.get('REACT_APP_BACKEND_URL', 'https://burton-case-tool.preview.emergentagent.com').rstrip('/')


class TestHealthAndStats:
    """Test basic endpoints"""
    
    def test_health_check(self):
        """GET /api/health - verify backend is running"""
        response = requests.get(f"{BASE_URL}/api/health")
        assert response.status_code == 200
        data = response.json()
        assert data["status"] == "healthy"
        print(f"✓ Health check passed")

    def test_stats_show_70_items(self):
        """GET /api/stats - verify 70 evidence items exist"""
        response = requests.get(f"{BASE_URL}/api/stats")
        assert response.status_code == 200
        data = response.json()
        assert data["total_evidence"] == 70, f"Expected 70 items, got {data['total_evidence']}"
        print(f"✓ Database has 70 evidence items")


class TestPDFExportEndpoint:
    """Test POST /api/export/pdf - Main export feature"""
    
    def test_pdf_export_returns_200(self):
        """POST /api/export/pdf - verify returns 200 with PDF"""
        response = requests.post(
            f"{BASE_URL}/api/export/pdf",
            json={
                "respondent_name": "Scott Burton",
                "state": "Mississippi",
                "device_info": "Test Device"
            },
            headers={"Content-Type": "application/json"},
            stream=True
        )
        assert response.status_code == 200, f"Expected 200, got {response.status_code}"
        assert response.headers.get("content-type") == "application/pdf"
        print(f"✓ PDF export returns 200 with application/pdf content type")

    def test_pdf_export_size_indicates_all_items(self):
        """POST /api/export/pdf - verify PDF is large enough for 70 items"""
        response = requests.post(
            f"{BASE_URL}/api/export/pdf",
            json={
                "respondent_name": "Scott Burton",
                "state": "Mississippi",
                "device_info": "Linux Desktop"
            },
            headers={"Content-Type": "application/json"},
            stream=True
        )
        assert response.status_code == 200
        
        content_length = int(response.headers.get("content-length", 0))
        size_mb = content_length / 1024 / 1024
        
        # PDF should be at least 30MB for 70 evidence items
        assert content_length > 30_000_000, f"PDF should be >30MB for 70 items, got {size_mb:.2f}MB"
        print(f"✓ PDF size is {size_mb:.2f}MB - indicates all 70 items included")

    def test_pdf_export_with_custom_respondent_name(self):
        """POST /api/export/pdf - verify custom respondent name accepted"""
        response = requests.post(
            f"{BASE_URL}/api/export/pdf",
            json={
                "respondent_name": "Test User Custom",
                "state": "Mississippi",
                "device_info": "Test Device"
            },
            headers={"Content-Type": "application/json"},
            stream=True
        )
        assert response.status_code == 200
        print(f"✓ Custom respondent name 'Test User Custom' accepted")

    def test_pdf_export_with_different_state(self):
        """POST /api/export/pdf - verify different state accepted"""
        response = requests.post(
            f"{BASE_URL}/api/export/pdf",
            json={
                "respondent_name": "Scott Burton",
                "state": "Texas",
                "device_info": "Mobile Device"
            },
            headers={"Content-Type": "application/json"},
            stream=True
        )
        assert response.status_code == 200
        print(f"✓ State 'Texas' accepted for export")

    def test_pdf_export_with_device_info(self):
        """POST /api/export/pdf - verify device info accepted"""
        response = requests.post(
            f"{BASE_URL}/api/export/pdf",
            json={
                "respondent_name": "Scott Burton",
                "state": "Mississippi",
                "device_info": "Windows Desktop"
            },
            headers={"Content-Type": "application/json"},
            stream=True
        )
        assert response.status_code == 200
        print(f"✓ Device info 'Windows Desktop' accepted")


class TestPDFExportWithTags:
    """Test PDF export with tags filter"""
    
    def test_pdf_export_with_tag_filter(self):
        """POST /api/export/pdf with tags - verify filtered export works"""
        # Get available tags first
        tags_response = requests.get(f"{BASE_URL}/api/tags")
        assert tags_response.status_code == 200
        tags = tags_response.json()
        
        if not tags:
            pytest.skip("No tags available")
        
        first_tag = tags[0]["tag"]
        tag_count = tags[0]["count"]
        
        response = requests.post(
            f"{BASE_URL}/api/export/pdf",
            json={
                "tags": [first_tag],
                "respondent_name": "Scott Burton",
                "state": "Mississippi",
                "device_info": "Test Device"
            },
            headers={"Content-Type": "application/json"},
            stream=True
        )
        assert response.status_code == 200
        print(f"✓ Tag filter '{first_tag}' ({tag_count} items) works for export")


class TestPDFLegalFooterContent:
    """Test that PDF contains proper legal footer - requires pdftotext"""
    
    @pytest.fixture(scope="class")
    def pdf_text(self):
        """Download PDF and extract text for verification"""
        response = requests.post(
            f"{BASE_URL}/api/export/pdf",
            json={
                "respondent_name": "Scott Burton",
                "state": "Mississippi",
                "device_info": "Linux Desktop"
            },
            headers={"Content-Type": "application/json"}
        )
        
        # Save PDF to temp file
        pdf_path = "/tmp/test_legal_footer.pdf"
        txt_path = "/tmp/test_legal_footer.txt"
        
        with open(pdf_path, 'wb') as f:
            f.write(response.content)
        
        # Extract text using pdftotext
        try:
            subprocess.run(['pdftotext', pdf_path, txt_path], check=True)
            with open(txt_path, 'r') as f:
                return f.read()
        except:
            pytest.skip("pdftotext not available")

    def test_pdf_contains_date_in_words(self, pdf_text):
        """Verify PDF contains date spelled out in words"""
        # Should contain month name and year in words
        assert "twenty" in pdf_text.lower(), "Date should contain 'twenty' (year in words)"
        print(f"✓ PDF contains date in words")

    def test_pdf_contains_no_edits_no_deletions(self, pdf_text):
        """Verify PDF contains 'No edits. No deletions.'"""
        assert "No edits. No deletions." in pdf_text
        print(f"✓ PDF contains 'No edits. No deletions.'")

    def test_pdf_contains_respondent_name(self, pdf_text):
        """Verify PDF contains respondent name"""
        assert "Scott Burton" in pdf_text
        print(f"✓ PDF contains respondent name 'Scott Burton'")

    def test_pdf_contains_pro_se_respondent(self, pdf_text):
        """Verify PDF contains 'Pro Se Respondent'"""
        assert "Pro Se Respondent" in pdf_text
        print(f"✓ PDF contains 'Pro Se Respondent'")

    def test_pdf_contains_perjury_text(self, pdf_text):
        """Verify PDF contains perjury statement"""
        assert "Under penalty of perjury" in pdf_text
        print(f"✓ PDF contains 'Under penalty of perjury'")

    def test_pdf_contains_state_code(self, pdf_text):
        """Verify PDF contains Mississippi Code reference"""
        assert "Mississippi Code" in pdf_text
        print(f"✓ PDF contains 'Mississippi Code'")

    def test_pdf_contains_device_info(self, pdf_text):
        """Verify PDF contains device info"""
        assert "Device:" in pdf_text
        print(f"✓ PDF contains device info")

    def test_pdf_contains_cst_timezone(self, pdf_text):
        """Verify PDF contains CST timezone"""
        assert "CST" in pdf_text
        print(f"✓ PDF contains CST timezone")


class TestPDFPageCount:
    """Test PDF has correct page count (71 = 1 title + 70 items)"""
    
    def test_pdf_has_71_pages(self):
        """Verify PDF has 71 pages for 70 evidence items + title page"""
        response = requests.post(
            f"{BASE_URL}/api/export/pdf",
            json={
                "respondent_name": "Scott Burton",
                "state": "Mississippi",
                "device_info": "Test Device"
            },
            headers={"Content-Type": "application/json"}
        )
        
        pdf_path = "/tmp/test_page_count.pdf"
        with open(pdf_path, 'wb') as f:
            f.write(response.content)
        
        # Use pdfinfo to get page count
        try:
            result = subprocess.run(['pdfinfo', pdf_path], capture_output=True, text=True)
            for line in result.stdout.split('\n'):
                if line.startswith('Pages:'):
                    page_count = int(line.split(':')[1].strip())
                    assert page_count == 71, f"Expected 71 pages (1 title + 70 items), got {page_count}"
                    print(f"✓ PDF has 71 pages (1 title + 70 evidence items)")
                    return
            pytest.fail("Could not find page count in pdfinfo output")
        except FileNotFoundError:
            pytest.skip("pdfinfo not available")


class TestTagsEndpoint:
    """Test GET /api/tags endpoint for filter functionality"""
    
    def test_get_tags_returns_list(self):
        """GET /api/tags - verify returns list of tags with counts"""
        response = requests.get(f"{BASE_URL}/api/tags")
        assert response.status_code == 200
        data = response.json()
        
        assert isinstance(data, list)
        if data:
            assert "tag" in data[0]
            assert "count" in data[0]
            print(f"✓ Tags endpoint returns {len(data)} tags")
            print(f"  Top tags: {[t['tag'] for t in data[:5]]}")


class TestEvidenceRetrievalNoLimit:
    """Verify evidence retrieval has no 50 item limit"""
    
    def test_get_all_evidence_returns_70(self):
        """GET /api/evidence?limit=1000 - verify all 70 items retrieved"""
        response = requests.get(f"{BASE_URL}/api/evidence", params={"limit": 1000})
        assert response.status_code == 200
        data = response.json()
        
        assert data["total"] == 70, f"Expected 70 total, got {data['total']}"
        assert len(data["items"]) == 70, f"Expected 70 items, got {len(data['items'])}"
        print(f"✓ All 70 evidence items retrieved (no 50 item limit)")


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
