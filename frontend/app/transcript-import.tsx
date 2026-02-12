import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  TextInput,
  Alert,
  ActivityIndicator,
  ScrollView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system';
import Constants from 'expo-constants';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

type Step = 'select-pdf' | 'processing' | 'enter-page' | 'enter-quote' | 'enter-person' | 'enter-date' | 'enter-note' | 'review' | 'saving';

interface PageText {
  page: number;
  text: string;
}

export default function TranscriptImportScreen() {
  const router = useRouter();
  
  // Flow state
  const [step, setStep] = useState<Step>('select-pdf');
  const [loading, setLoading] = useState(false);
  
  // PDF data
  const [pdfBase64, setPdfBase64] = useState<string>('');
  const [pdfFilename, setPdfFilename] = useState<string>('');
  const [pagesText, setPagesText] = useState<PageText[]>([]);
  const [totalPages, setTotalPages] = useState(0);
  
  // User inputs
  const [pageNumber, setPageNumber] = useState<string>('');
  const [quote, setQuote] = useState<string>('');
  const [personName, setPersonName] = useState<string>('');
  const [dateStr, setDateStr] = useState<string>('');
  const [userNote, setUserNote] = useState<string>('');
  
  // Next Bates number preview
  const [nextBates, setNextBates] = useState<string>('');

  // Step 1: Select PDF
  const selectPDF = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });

      if (result.canceled) {
        return;
      }

      const asset = result.assets[0];
      if (!asset || !asset.uri) {
        Alert.alert('Error', 'Could not read the selected file');
        return;
      }

      setPdfFilename(asset.name || 'transcript.pdf');
      setStep('processing');
      setLoading(true);

      // Read file as base64
      let base64Data: string;
      if (Platform.OS === 'web') {
        // For web, fetch the blob and convert
        const response = await fetch(asset.uri);
        const blob = await response.blob();
        base64Data = await new Promise((resolve) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const result = reader.result as string;
            resolve(result.split(',')[1] || result);
          };
          reader.readAsDataURL(blob);
        });
      } else {
        // For native, use FileSystem
        base64Data = await FileSystem.readAsStringAsync(asset.uri, {
          encoding: FileSystem.EncodingType.Base64,
        });
      }

      setPdfBase64(base64Data);

      // Try to extract date from filename (e.g., "Jan 24" from filename)
      const dateMatch = asset.name?.match(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s*\d+/i);
      if (dateMatch) {
        setDateStr(dateMatch[0]);
      }

      // Call OCR endpoint
      const ocrResponse = await fetch(`${BACKEND_URL}/api/transcript/ocr-base64`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pdf_base64: base64Data,
          filename: asset.name,
        }),
      });

      if (!ocrResponse.ok) {
        throw new Error('OCR processing failed');
      }

      const ocrData = await ocrResponse.json();
      setPagesText(ocrData.pages);
      setTotalPages(ocrData.total_pages);

      // Get next Bates number
      const batesResponse = await fetch(`${BACKEND_URL}/api/transcript/next-bates?prefix=SB`);
      if (batesResponse.ok) {
        const batesData = await batesResponse.json();
        setNextBates(batesData.next_bates);
      }

      setLoading(false);
      setStep('enter-page');

    } catch (error) {
      console.error('Error selecting PDF:', error);
      setLoading(false);
      setStep('select-pdf');
      Alert.alert('Error', 'Failed to process PDF. Please try again.');
    }
  };

  // Get text for a specific page
  const getPageText = (pageNum: number): string => {
    const page = pagesText.find(p => p.page === pageNum);
    return page?.text || 'No text found on this page.';
  };

  // Step: Enter page number
  const submitPageNumber = () => {
    const num = parseInt(pageNumber);
    if (isNaN(num) || num < 1 || num > totalPages) {
      Alert.alert('Invalid Page', `Please enter a page number between 1 and ${totalPages}`);
      return;
    }
    setStep('enter-quote');
  };

  // Step: Enter quote
  const submitQuote = () => {
    if (!quote.trim()) {
      Alert.alert('Quote Required', 'Please type or paste the exact quote.');
      return;
    }
    setStep('enter-person');
  };

  // Step: Enter person name
  const submitPerson = () => {
    if (!personName.trim()) {
      Alert.alert('Name Required', 'Please enter who said this (e.g., Emily, Judge, Attorney).');
      return;
    }
    setStep('enter-date');
  };

  // Step: Enter date
  const submitDate = () => {
    if (!dateStr.trim()) {
      Alert.alert('Date Required', 'Please enter the hearing date (e.g., Jan 24 2026).');
      return;
    }
    setStep('enter-note');
  };

  // Step: Enter optional note
  const submitNote = () => {
    setStep('review');
  };

  // Step: Save evidence
  const saveEvidence = async () => {
    setStep('saving');
    setLoading(true);

    try {
      const response = await fetch(`${BACKEND_URL}/api/transcript/create-evidence`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pdf_file_base64: pdfBase64,
          pdf_filename: pdfFilename,
          page_number: parseInt(pageNumber),
          quote: quote.trim(),
          person_name: personName.trim(),
          date_str: dateStr.trim(),
          user_note: userNote.trim() || null,
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to save evidence');
      }

      const result = await response.json();

      Alert.alert(
        'Evidence Captured',
        `${result.bates_number}\n${result.title}`,
        [
          { text: 'View Vault', onPress: () => router.push('/vault') },
          { text: 'Import Another', onPress: () => resetForm() },
        ]
      );

    } catch (error) {
      console.error('Error saving evidence:', error);
      Alert.alert('Error', 'Failed to save evidence. Please try again.');
      setStep('review');
    } finally {
      setLoading(false);
    }
  };

  // Reset form for another import
  const resetForm = () => {
    setStep('select-pdf');
    setPdfBase64('');
    setPdfFilename('');
    setPagesText([]);
    setTotalPages(0);
    setPageNumber('');
    setQuote('');
    setPersonName('');
    setDateStr('');
    setUserNote('');
    setNextBates('');
  };

  // Generate preview title
  const previewTitle = `${nextBates} – ${dateStr} – Page ${pageNumber} – ${personName} Testimony`;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Import Hearing Transcript</Text>
        <View style={styles.alrBadge}>
          <Text style={styles.alrText}>ALR</Text>
        </View>
      </View>

      {/* Step: Select PDF */}
      {step === 'select-pdf' && (
        <View style={styles.stepContainer}>
          <Ionicons name="document-text" size={80} color="#DC143C" />
          <Text style={styles.stepTitle}>Select Transcript PDF</Text>
          <Text style={styles.stepSubtitle}>
            Choose a hearing transcript to extract testimony
          </Text>
          <TouchableOpacity 
            style={styles.primaryButton} 
            onPress={selectPDF}
            data-testid="select-pdf-btn"
          >
            <Ionicons name="folder-open" size={20} color="#FFFFFF" />
            <Text style={styles.primaryButtonText}>SELECT PDF</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Step: Processing */}
      {step === 'processing' && (
        <View style={styles.stepContainer}>
          <ActivityIndicator size="large" color="#DC143C" />
          <Text style={styles.stepTitle}>Processing PDF...</Text>
          <Text style={styles.stepSubtitle}>
            Running OCR on all pages
          </Text>
        </View>
      )}

      {/* Step: Enter Page Number */}
      {step === 'enter-page' && (
        <View style={styles.stepContainer}>
          <Text style={styles.stepTitle}>What page is the lie on?</Text>
          <Text style={styles.stepSubtitle}>
            PDF: {pdfFilename} ({totalPages} pages)
          </Text>
          <TextInput
            style={styles.input}
            placeholder="Page number"
            placeholderTextColor="#666666"
            value={pageNumber}
            onChangeText={setPageNumber}
            keyboardType="number-pad"
            autoFocus
            data-testid="page-number-input"
          />
          {pageNumber && parseInt(pageNumber) >= 1 && parseInt(pageNumber) <= totalPages && (
            <View style={styles.pagePreview}>
              <Text style={styles.pagePreviewTitle}>Page {pageNumber} Preview:</Text>
              <ScrollView style={styles.pageTextScroll} nestedScrollEnabled>
                <Text style={styles.pageText}>
                  {getPageText(parseInt(pageNumber)).substring(0, 500)}...
                </Text>
              </ScrollView>
            </View>
          )}
          <TouchableOpacity 
            style={styles.primaryButton} 
            onPress={submitPageNumber}
            data-testid="submit-page-btn"
          >
            <Text style={styles.primaryButtonText}>NEXT</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Step: Enter Quote */}
      {step === 'enter-quote' && (
        <View style={styles.stepContainer}>
          <Text style={styles.stepTitle}>Type or paste the exact quote</Text>
          <Text style={styles.stepSubtitle}>
            From page {pageNumber}
          </Text>
          <View style={styles.pagePreview}>
            <Text style={styles.pagePreviewTitle}>Page {pageNumber} Text:</Text>
            <ScrollView style={styles.pageTextScrollLarge} nestedScrollEnabled>
              <Text style={styles.pageText} selectable>
                {getPageText(parseInt(pageNumber))}
              </Text>
            </ScrollView>
          </View>
          <TextInput
            style={[styles.input, styles.multilineInput]}
            placeholder="Paste or type the exact quote here..."
            placeholderTextColor="#666666"
            value={quote}
            onChangeText={setQuote}
            multiline
            numberOfLines={4}
            data-testid="quote-input"
          />
          <TouchableOpacity 
            style={styles.primaryButton} 
            onPress={submitQuote}
            data-testid="submit-quote-btn"
          >
            <Text style={styles.primaryButtonText}>NEXT</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Step: Enter Person Name */}
      {step === 'enter-person' && (
        <View style={styles.stepContainer}>
          <Text style={styles.stepTitle}>Who said this?</Text>
          <Text style={styles.stepSubtitle}>
            Enter the person's name (e.g., Emily, Judge, Attorney)
          </Text>
          <TextInput
            style={styles.input}
            placeholder="Person name"
            placeholderTextColor="#666666"
            value={personName}
            onChangeText={setPersonName}
            autoCapitalize="words"
            autoFocus
            data-testid="person-name-input"
          />
          <TouchableOpacity 
            style={styles.primaryButton} 
            onPress={submitPerson}
            data-testid="submit-person-btn"
          >
            <Text style={styles.primaryButtonText}>NEXT</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Step: Enter Date */}
      {step === 'enter-date' && (
        <View style={styles.stepContainer}>
          <Text style={styles.stepTitle}>Hearing Date</Text>
          <Text style={styles.stepSubtitle}>
            Enter the date of the hearing (e.g., Jan 24 2026)
          </Text>
          <TextInput
            style={styles.input}
            placeholder="e.g., Jan 24 2026"
            placeholderTextColor="#666666"
            value={dateStr}
            onChangeText={setDateStr}
            autoFocus
            data-testid="date-input"
          />
          <TouchableOpacity 
            style={styles.primaryButton} 
            onPress={submitDate}
            data-testid="submit-date-btn"
          >
            <Text style={styles.primaryButtonText}>NEXT</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Step: Enter Note (Optional) */}
      {step === 'enter-note' && (
        <View style={styles.stepContainer}>
          <View style={styles.noteHeader}>
            <View style={styles.noteTag}>
              <Text style={styles.noteTagText}>Note</Text>
            </View>
            <Text style={styles.optionalText}>Optional</Text>
          </View>
          <Text style={styles.stepTitle}>Add your context</Text>
          <Text style={styles.stepSubtitle}>
            Quote = what they said.{'\n'}Note = why it's bullshit.
          </Text>
          <TextInput
            style={[styles.input, styles.multilineInput]}
            placeholder="e.g., Emily said this after I showed Venmo logs."
            placeholderTextColor="#666666"
            value={userNote}
            onChangeText={setUserNote}
            multiline
            numberOfLines={3}
            data-testid="note-input"
          />
          <View style={styles.buttonRow}>
            <TouchableOpacity 
              style={styles.secondaryButton} 
              onPress={() => { setUserNote(''); submitNote(); }}
            >
              <Text style={styles.secondaryButtonText}>SKIP</Text>
            </TouchableOpacity>
            <TouchableOpacity 
              style={styles.primaryButton} 
              onPress={submitNote}
              data-testid="submit-note-btn"
            >
              <Text style={styles.primaryButtonText}>NEXT</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Step: Review */}
      {step === 'review' && (
        <View style={styles.stepContainer}>
          <Text style={styles.stepTitle}>Review Evidence</Text>
          
          {/* Preview Card */}
          <View style={styles.previewCard}>
            <View style={styles.previewHeader}>
              <View style={styles.batesStamp}>
                <Text style={styles.batesText}>{nextBates}</Text>
              </View>
              <View style={styles.alrBadgeSmall}>
                <Text style={styles.alrTextSmall}>ALR</Text>
              </View>
            </View>
            
            <Text style={styles.previewTitle}>{previewTitle}</Text>
            
            <View style={styles.previewSection}>
              <Text style={styles.previewLabel}>QUOTE</Text>
              <Text style={styles.previewQuote}>"{quote}"</Text>
            </View>
            
            {userNote && (
              <View style={styles.previewSection}>
                <View style={styles.noteTagSmall}>
                  <Text style={styles.noteTagTextSmall}>Note</Text>
                </View>
                <Text style={styles.previewNote}>{userNote}</Text>
              </View>
            )}
            
            <View style={styles.previewTags}>
              {['lie', 'testimony', personName.toLowerCase()].map((tag, idx) => (
                <View key={idx} style={styles.tag}>
                  <Text style={styles.tagText}>{tag}</Text>
                </View>
              ))}
            </View>
            
            <View style={styles.previewMeta}>
              <Ionicons name="document-text" size={14} color="#888888" />
              <Text style={styles.previewMetaText}>
                {pdfFilename} • Page {pageNumber}
              </Text>
            </View>
          </View>
          
          <TouchableOpacity 
            style={styles.primaryButton} 
            onPress={saveEvidence}
            data-testid="save-evidence-btn"
          >
            <Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
            <Text style={styles.primaryButtonText}>SAVE EVIDENCE</Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.secondaryButton} 
            onPress={() => setStep('enter-page')}
          >
            <Text style={styles.secondaryButtonText}>START OVER</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Step: Saving */}
      {step === 'saving' && (
        <View style={styles.stepContainer}>
          <ActivityIndicator size="large" color="#DC143C" />
          <Text style={styles.stepTitle}>Saving Evidence...</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  content: {
    paddingBottom: 40,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1A1A',
  },
  backButton: {
    padding: 8,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
  },
  alrBadge: {
    backgroundColor: '#D4AF37',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
  },
  alrText: {
    color: '#000000',
    fontSize: 12,
    fontWeight: '800',
  },
  stepContainer: {
    padding: 24,
    alignItems: 'center',
  },
  stepTitle: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '700',
    textAlign: 'center',
    marginTop: 16,
    marginBottom: 8,
  },
  stepSubtitle: {
    color: '#888888',
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 24,
    lineHeight: 20,
  },
  input: {
    width: '100%',
    backgroundColor: '#1A1A1A',
    color: '#FFFFFF',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: 8,
    fontSize: 18,
    marginBottom: 16,
  },
  multilineInput: {
    minHeight: 100,
    textAlignVertical: 'top',
  },
  primaryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#DC143C',
    paddingHorizontal: 32,
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
    marginTop: 8,
  },
  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  secondaryButton: {
    paddingHorizontal: 24,
    paddingVertical: 14,
    marginTop: 12,
  },
  secondaryButtonText: {
    color: '#888888',
    fontSize: 14,
    fontWeight: '600',
  },
  buttonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  pagePreview: {
    width: '100%',
    backgroundColor: '#1A1A1A',
    borderRadius: 8,
    padding: 12,
    marginBottom: 16,
  },
  pagePreviewTitle: {
    color: '#888888',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  pageTextScroll: {
    maxHeight: 120,
  },
  pageTextScrollLarge: {
    maxHeight: 200,
  },
  pageText: {
    color: '#CCCCCC',
    fontSize: 12,
    lineHeight: 18,
  },
  noteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 8,
  },
  noteTag: {
    backgroundColor: '#666666',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
  },
  noteTagText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  optionalText: {
    color: '#666666',
    fontSize: 12,
  },
  previewCard: {
    width: '100%',
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 16,
    marginBottom: 24,
    borderLeftWidth: 4,
    borderLeftColor: '#DC143C',
  },
  previewHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  batesStamp: {
    backgroundColor: '#DC143C',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 4,
  },
  batesText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  alrBadgeSmall: {
    backgroundColor: '#D4AF37',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 3,
  },
  alrTextSmall: {
    color: '#000000',
    fontSize: 10,
    fontWeight: '800',
  },
  previewTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 16,
  },
  previewSection: {
    marginBottom: 12,
  },
  previewLabel: {
    color: '#888888',
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 4,
  },
  previewQuote: {
    color: '#FFFFFF',
    fontSize: 14,
    fontStyle: 'italic',
    lineHeight: 20,
  },
  noteTagSmall: {
    backgroundColor: '#666666',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 3,
    alignSelf: 'flex-start',
    marginBottom: 4,
  },
  noteTagTextSmall: {
    color: '#FFFFFF',
    fontSize: 9,
    fontWeight: '700',
  },
  previewNote: {
    color: '#AAAAAA',
    fontSize: 13,
    lineHeight: 18,
  },
  previewTags: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 12,
    marginBottom: 12,
  },
  tag: {
    backgroundColor: '#2A2A2A',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  tagText: {
    color: '#DC143C',
    fontSize: 12,
    fontWeight: '600',
  },
  previewMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#2A2A2A',
  },
  previewMetaText: {
    color: '#888888',
    fontSize: 11,
  },
});
