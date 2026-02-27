import requests
import sys
import json
from datetime import datetime

class ArasLawAPITester:
    def __init__(self):
        self.base_url = "https://aras-platform-2.preview.emergentagent.com/api"
        self.tests_run = 0
        self.tests_passed = 0

    def run_test(self, name, method, endpoint, expected_status, data=None, headers=None):
        """Run a single API test"""
        url = f"{self.base_url}/{endpoint}" if endpoint else f"{self.base_url}/"
        default_headers = {'Content-Type': 'application/json'}
        if headers:
            default_headers.update(headers)

        self.tests_run += 1
        print(f"\n🔍 Testing {name}...")
        print(f"   URL: {url}")
        
        try:
            if method == 'GET':
                response = requests.get(url, headers=default_headers)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=default_headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=default_headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=default_headers)

            success = response.status_code == expected_status
            if success:
                self.tests_passed += 1
                print(f"✅ Passed - Status: {response.status_code}")
                try:
                    response_data = response.json()
                    print(f"   Response: {json.dumps(response_data, indent=2)[:200]}...")
                except:
                    print(f"   Response: {response.text[:100]}...")
            else:
                print(f"❌ Failed - Expected {expected_status}, got {response.status_code}")
                print(f"   Response: {response.text[:200]}")

            return success, response.json() if response.headers.get('content-type', '').startswith('application/json') else response.text

        except Exception as e:
            print(f"❌ Failed - Error: {str(e)}")
            return False, {}

    def test_root_endpoint(self):
        """Test root API endpoint"""
        return self.run_test("Root API Endpoint", "GET", "", 200)

    def test_health_endpoint(self):
        """Test health check endpoint"""
        return self.run_test("Health Check", "GET", "health", 200)

    def test_stats_endpoint(self):
        """Test stats endpoint"""
        return self.run_test("Stats Endpoint", "GET", "stats", 200)

    def test_tags_endpoint(self):
        """Test tags endpoint"""
        return self.run_test("Tags Endpoint", "GET", "tags", 200)

    def test_evidence_list(self):
        """Test evidence list endpoint"""
        return self.run_test("Evidence List", "GET", "evidence?limit=10", 200)

    def test_seed_database(self):
        """Test database seeding"""
        return self.run_test("Seed Database", "POST", "seed", 200)

    def test_create_evidence(self):
        """Test creating new evidence"""
        test_evidence = {
            "timestamp": datetime.now().isoformat(),
            "type": "photo",
            "file_data": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
            "tags": ["test", "api"],
            "description": "Test evidence from API test suite",
            "metadata": {"device": "API Test", "user": "Test User"}
        }
        return self.run_test("Create Evidence", "POST", "evidence", 200, test_evidence)

    def test_search_evidence(self):
        """Test evidence search"""
        search_data = {
            "query": "test"
        }
        return self.run_test("Search Evidence", "POST", "evidence/search", 200, search_data)

    def test_auto_tag(self):
        """Test auto-tagging functionality"""
        tag_data = {
            "text": "This is a test message about custody and communication",
            "existing_tags": ["test"],
            "user_profile": {}
        }
        return self.run_test("Auto Tag", "POST", "auto-tag", 200, tag_data)

    def test_export_pdf(self):
        """Test PDF export"""
        export_data = {
            "format": "pdf"
        }
        return self.run_test("Export PDF", "POST", "export/pdf", 200, export_data)

    def test_export_csv(self):
        """Test CSV export"""
        export_data = {
            "format": "csv"
        }
        return self.run_test("Export CSV", "POST", "export/csv", 200, export_data)

    def test_court_analysis(self):
        """Test court analysis"""
        return self.run_test("Court Analysis", "POST", "analyze/court", 200)

    def test_extract_timestamp_single(self):
        """Test single image EXIF timestamp extraction"""
        # Sample small base64 image (1x1 pixel PNG)
        image_data = {
            "image_data": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="
        }
        return self.run_test("Extract Single Timestamp", "POST", "extract-timestamp", 200, image_data)

    def test_extract_timestamps_batch(self):
        """Test batch image EXIF timestamp extraction"""
        batch_data = {
            "images": [
                {
                    "file_data": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
                    "filename": "test1.png"
                },
                {
                    "file_data": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
                    "filename": "test2.png"
                }
            ]
        }
        return self.run_test("Extract Batch Timestamps", "POST", "extract-timestamps-batch", 200, batch_data)

    def test_create_evidence_batch(self):
        """Test batch evidence creation with event grouping"""
        current_time = datetime.now().isoformat()
        batch_evidence = {
            "images": [
                {
                    "file_data": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
                    "filename": "batch_test1.png",
                    "timestamp": current_time,
                    "timestamp_source": "fallback"
                },
                {
                    "file_data": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
                    "filename": "batch_test2.png", 
                    "timestamp": current_time,
                    "timestamp_source": "fallback"
                }
            ],
            "event_timestamp": current_time,
            "description": "Batch test evidence - Multiple files uploaded together",
            "tags": ["batch", "test", "exif"],
            "prefix": "SB"
        }
        return self.run_test("Create Batch Evidence", "POST", "evidence/batch", 200, batch_evidence)

    def test_create_evidence_batch_with_gps(self):
        """Test batch evidence creation with GPS location data"""
        current_time = datetime.now().isoformat()
        # Mock GPS coordinates (New Orleans area)
        mock_gps = {
            "latitude": 29.9511,
            "longitude": -90.0715,
            "source": "exif",
            "map_url": "https://www.google.com/maps/@29.9511,-90.0715,15z"
        }
        
        batch_evidence = {
            "images": [
                {
                    "file_data": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
                    "filename": "gps_test1.png",
                    "timestamp": current_time,
                    "timestamp_source": "exif",
                    "gps": mock_gps
                },
                {
                    "file_data": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
                    "filename": "gps_test2.png", 
                    "timestamp": current_time,
                    "timestamp_source": "exif"
                }
            ],
            "event_timestamp": current_time,
            "event_gps": mock_gps,
            "description": "GPS test evidence - Images with location data from EXIF",
            "tags": ["gps", "test", "location", "exif"],
            "prefix": "SB"
        }
        return self.run_test("Create Batch Evidence with GPS", "POST", "evidence/batch", 200, batch_evidence)

def main():
    print("🏛️  ARA'S LAW - API Testing Suite")
    print("=" * 50)
    
    tester = ArasLawAPITester()
    
    # Core API Tests
    print("\n📋 CORE API TESTS")
    print("-" * 30)
    tester.test_root_endpoint()
    tester.test_health_endpoint()
    tester.test_stats_endpoint()
    tester.test_tags_endpoint()
    
    # Evidence Tests
    print("\n📂 EVIDENCE TESTS")
    print("-" * 30)
    tester.test_evidence_list()
    
    # Check if evidence exists, if not seed the database
    success, response = tester.test_stats_endpoint()
    if success and isinstance(response, dict):
        total_evidence = response.get('total_evidence', 0)
        print(f"\n📊 Current evidence count: {total_evidence}")
        
        if total_evidence < 50:
            print("🌱 Seeding database with evidence...")
            tester.test_seed_database()
            # Check stats again after seeding
            tester.test_stats_endpoint()
    
    # More Evidence Tests
    tester.test_create_evidence()
    tester.test_search_evidence()
    
    # Advanced Features  
    print("\n🔍 ADVANCED FEATURES")
    print("-" * 30)
    tester.test_auto_tag()
    
    # NEW EXIF Features
    print("\n📸 EXIF TIMESTAMP & GPS FEATURES")
    print("-" * 30)
    tester.test_extract_timestamp_single()
    tester.test_extract_timestamps_batch() 
    tester.test_create_evidence_batch()
    tester.test_create_evidence_batch_with_gps()
    
    # Export Tests (these might fail if no evidence exists)
    print("\n📤 EXPORT TESTS")
    print("-" * 30)
    tester.test_export_pdf()
    tester.test_export_csv()
    tester.test_court_analysis()

    # Print final results
    print("\n" + "=" * 50)
    print(f"📊 FINAL RESULTS: {tester.tests_passed}/{tester.tests_run} tests passed")
    success_rate = (tester.tests_passed / tester.tests_run) * 100 if tester.tests_run > 0 else 0
    print(f"📈 Success Rate: {success_rate:.1f}%")
    
    if tester.tests_passed == tester.tests_run:
        print("🎉 ALL TESTS PASSED!")
        return 0
    else:
        print("❌ Some tests failed. Check the output above.")
        return 1

if __name__ == "__main__":
    sys.exit(main())