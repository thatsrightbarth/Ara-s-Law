import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ArrowLeft, Upload, Link as LinkIcon, FileText, CheckCircle, AlertCircle } from 'lucide-react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';

export default function DocumentImport({ user }) {
  const [uploading, setUploading] = useState(false);
  const [cloudUrl, setCloudUrl] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');
  const navigate = useNavigate();

  const handleFileUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError('');
    const formData = new FormData();
    formData.append('file', file);

    try {
      const response = await axios.post('/documents/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setResult(response.data);
    } catch (err) {
      console.error('Upload failed:', err);
      setError(err.response?.data?.detail || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleCloudImport = async () => {
    if (!cloudUrl.trim()) return;

    setUploading(true);
    setError('');

    try {
      const response = await axios.post('/documents/import', {
        source: cloudUrl.includes('dropbox') ? 'dropbox' : 'drive',
        url: cloudUrl,
        filename: 'cloud_document.pdf'
      });
      setResult(response.data);
      setCloudUrl('');
    } catch (err) {
      console.error('Import failed:', err);
      setError(err.response?.data?.detail || 'Import failed');
    } finally {
      setUploading(false);
    }
  };

  const getCategoryColor = (category) => {
    const colors = {
      Medical: 'bg-green-500',
      Financial: 'bg-blue-500',
      Legal: 'bg-purple-500',
      Custody: 'bg-amber-500'
    };
    return colors[category] || 'bg-gray-500';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-amber-50 to-orange-50 p-4 md:p-8">
      <div className="max-w-4xl mx-auto">
        <Button
          onClick={() => navigate('/dashboard')}
          variant="outline"
          className="mb-4 border-amber-400"
        >
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back to Dashboard
        </Button>

        <Card className="border-4 border-amber-400 bg-white/90">
          <CardHeader>
            <CardTitle className="text-2xl text-amber-900 flex items-center gap-2">
              <Upload className="w-8 h-8" />
              Import Documents
            </CardTitle>
            <p className="text-amber-700">
              Upload discovery documents and Ara will automatically analyze, link related items, and generate rebuttals
            </p>
          </CardHeader>
          
          <CardContent>
            <Tabs defaultValue="upload" className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="upload">Upload File</TabsTrigger>
                <TabsTrigger value="cloud">Cloud Link</TabsTrigger>
              </TabsList>
              
              <TabsContent value="upload" className="space-y-4">
                <div className="border-2 border-dashed border-amber-300 rounded-lg p-8 text-center">
                  <Upload className="w-16 h-16 text-amber-600 mx-auto mb-4" />
                  <Label htmlFor="file-upload" className="cursor-pointer">
                    <span className="text-amber-900 font-semibold">Click to upload</span>
                    <span className="text-amber-700"> or drag and drop</span>
                  </Label>
                  <p className="text-sm text-amber-600 mt-2">PDF documents up to 10MB</p>
                  <Input
                    id="file-upload"
                    type="file"
                    accept=".pdf"
                    onChange={handleFileUpload}
                    className="hidden"
                    disabled={uploading}
                  />
                </div>
              </TabsContent>
              
              <TabsContent value="cloud" className="space-y-4">
                <div>
                  <Label htmlFor="cloud-url" className="text-amber-900">
                    Dropbox or Google Drive Share Link
                  </Label>
                  <div className="flex gap-2 mt-2">
                    <Input
                      id="cloud-url"
                      value={cloudUrl}
                      onChange={(e) => setCloudUrl(e.target.value)}
                      placeholder="https://www.dropbox.com/... or https://drive.google.com/..."
                      className="border-amber-300"
                      disabled={uploading}
                    />
                    <Button
                      onClick={handleCloudImport}
                      disabled={uploading || !cloudUrl.trim()}
                      className="bg-amber-600 hover:bg-amber-700 text-white"
                    >
                      <LinkIcon className="w-4 h-4 mr-2" />
                      Import
                    </Button>
                  </div>
                  <p className="text-xs text-amber-700 mt-2">
                    Make sure the link is publicly accessible
                  </p>
                </div>
              </TabsContent>
            </Tabs>

            {uploading && (
              <div className="mt-6 text-center">
                <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-amber-600"></div>
                <p className="text-amber-900 mt-2">Analyzing document...</p>
              </div>
            )}

            {error && (
              <div className="mt-6 bg-red-100 border-2 border-red-400 rounded-lg p-4 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="text-red-900 font-semibold">Import Failed</p>
                  <p className="text-red-800 text-sm">{error}</p>
                </div>
              </div>
            )}

            {result && (
              <div className="mt-6 space-y-4">
                <div className="bg-green-100 border-2 border-green-400 rounded-lg p-4 flex items-start gap-3">
                  <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <p className="text-green-900 font-semibold">✓ Document Imported!</p>
                    <p className="text-green-800 text-sm">Bates: {result.bates_number}</p>
                  </div>
                </div>

                <div className="bg-white p-4 rounded-lg border-2 border-amber-300 space-y-3">
                  <div>
                    <h3 className="font-semibold text-amber-900 mb-2">Document Analysis</h3>
                    <div className="flex flex-wrap gap-2 mb-3">
                      <Badge className={`${getCategoryColor(result.category)} text-white`}>
                        {result.category}
                      </Badge>
                      <Badge variant="outline" className="border-amber-400 text-amber-900">
                        {result.document_type?.replace('_', ' ')}
                      </Badge>
                    </div>
                    <p className="text-amber-800 text-sm">{result.summary}</p>
                  </div>

                  {result.key_facts && result.key_facts.length > 0 && (
                    <div>
                      <h4 className="font-semibold text-amber-900 text-sm mb-2">Key Facts:</h4>
                      <ul className="list-disc list-inside space-y-1">
                        {result.key_facts.map((fact, idx) => (
                          <li key={idx} className="text-amber-800 text-sm">{fact}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {result.tags && result.tags.length > 0 && (
                    <div>
                      <h4 className="font-semibold text-amber-900 text-sm mb-2">Tags:</h4>
                      <div className="flex flex-wrap gap-2">
                        {result.tags.map((tag, idx) => (
                          <Badge key={idx} className="bg-amber-600 text-white text-xs">{tag}</Badge>
                        ))}
                      </div>
                    </div>
                  )}

                  {result.related_documents && result.related_documents.length > 0 && (
                    <div>
                      <h4 className="font-semibold text-green-900 text-sm mb-2">
                        🔗 Related Documents Found ({result.related_documents.length}):
                      </h4>
                      <ul className="space-y-1">
                        {result.related_documents.map((doc, idx) => (
                          <li key={idx} className="text-green-800 text-sm flex items-center gap-2">
                            <FileText className="w-4 h-4" />
                            {doc.title}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {result.rebuttal && (
                    <div className="bg-gradient-to-br from-green-50 to-emerald-50 p-4 rounded-lg border-2 border-green-300">
                      <h4 className="font-semibold text-green-900 mb-2">🎯 Auto-Generated Rebuttal:</h4>
                      <p className="text-green-900 leading-relaxed">{result.rebuttal}</p>
                    </div>
                  )}
                </div>

                <div className="flex gap-2">
                  <Button
                    onClick={() => {
                      setResult(null);
                      setError('');
                    }}
                    className="flex-1 bg-amber-600 hover:bg-amber-700 text-white"
                  >
                    Import Another
                  </Button>
                  <Button
                    onClick={() => navigate('/dashboard#vault-section')}
                    variant="outline"
                    className="flex-1 border-amber-400"
                  >
                    View in Vault
                  </Button>
                </div>
              </div>
            )}
          </CardContent>
        </Card>

        <div className="mt-6 bg-blue-50 border-2 border-blue-300 rounded-lg p-4">
          <h3 className="font-semibold text-blue-900 mb-2">🤖 How Ara's Smart Analysis Works:</h3>
          <ul className="space-y-2 text-sm text-blue-800">
            <li className="flex gap-2">
              <span>✓</span>
              <span><strong>Auto-detects document type:</strong> Drug test, prescription, transcript, financial, etc.</span>
            </li>
            <li className="flex gap-2">
              <span>✓</span>
              <span><strong>Extracts key facts:</strong> Dates, names, claims, evidence</span>
            </li>
            <li className="flex gap-2">
              <span>✓</span>
              <span><strong>Links related documents:</strong> Finds your prescription when you upload a drug test</span>
            </li>
            <li className="flex gap-2">
              <span>✓</span>
              <span><strong>Generates rebuttals:</strong> "Claim: Positive for amphetamines. Proof: Valid Adderall prescription below therapeutic levels."</span>
            </li>
            <li className="flex gap-2">
              <span>✓</span>
              <span><strong>Organizes automatically:</strong> Medical, Financial, Legal, Custody categories</span>
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
}
