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

type Step = 'select-pdf' | 'processing' | 'enter-page' | 'enter-quote' | 'enter-person' | 'enter-note' | 'review' | 'saving';

interface PageText {
  page: number;
  text: string;
}

export default function CourtVaultScreen() {
  const router = useRouter();
  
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
  const [userNote, setUserNote] = useState<string>('');
  
  // Next Bates number
  const [nextBates, setNextBates] = useState<string>('');

  // Select PDF
  const selectPDF = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: 'application/pdf',
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      const asset = result.assets[0];
      if (!asset?.uri) {
        Alert.alert('Error', 'Could not read file');
        return;
      }

      setPdfFilename(asset.name || 'court-document.pdf');
      setStep('processing');
      setLoading(true);

      // Read as base64
      let base64Data: string;
      if (Platform.OS === 'web') {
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
        base64Data = await FileSystem.readAsStringAsync(asset.uri, {
          encoding: 'base64' as const,
        });
      }

      setPdfBase64(base64Data);

      // OCR
      const ocrResponse = await fetch(`${BACKEND_URL}/api/transcript/ocr-base64`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ pdf_base64: base64Data, filename: asset.name }),
      });

      if (!ocrResponse.ok) throw new Error('OCR failed');

      const ocrData = await ocrResponse.json();
      setPagesText(ocrData.pages);
      setTotalPages(ocrData.total_pages);

      // Get next Bates
      const batesResponse = await fetch(`${BACKEND_URL}/api/transcript/next-bates?prefix=SB`);
      if (batesResponse.ok) {
        const batesData = await batesResponse.json();
        setNextBates(batesData.next_bates);
      }

      setLoading(false);
      setStep('enter-page');

    } catch (error) {
      console.error('Error:', error);
      setLoading(false);
      setStep('select-pdf');
      Alert.alert('Error', 'Failed to process PDF');
    }
  };

  const getPageText = (pageNum: number): string => {
    const page = pagesText.find(p => p.page === pageNum);
    return page?.text || 'No text found.';
  };

  const submitPageNumber = () => {
    const num = parseInt(pageNumber);
    if (isNaN(num) || num < 1 || num > totalPages) {
      Alert.alert('Invalid', `Enter 1-${totalPages}`);
      return;
    }
    setStep('enter-quote');
  };

  const submitQuote = () => {
    if (!quote.trim()) {
      Alert.alert('Required', 'Type the lie or claim');
      return;
    }
    setStep('enter-person');
  };

  const submitPerson = () => {
    if (!personName.trim()) {
      Alert.alert('Required', 'Who said it?');
      return;
    }
    setStep('enter-note');
  };

  const submitNote = () => {
    setStep('review');
  };

  const saveEvidence = async () => {
    setStep('saving');
    setLoading(true);

    try {
      // Extract date from filename if possible
      const dateMatch = pdfFilename.match(/(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s*\d+/i);
      const dateStr = dateMatch ? dateMatch[0] : new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });

      const response = await fetch(`${BACKEND_URL}/api/court-doc/create`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          pdf_file_base64: pdfBase64,
          pdf_filename: pdfFilename,
          page_number: parseInt(pageNumber),
          quote: quote.trim(),
          person_name: personName.trim(),
          date_str: dateStr,
          user_note: userNote.trim() || null,
        }),
      });

      if (!response.ok) throw new Error('Save failed');

      const result = await response.json();

      Alert.alert(
        'Saved',
        `${result.bates_number}\n${result.title}`,
        [
          { text: 'Vault', onPress: () => router.push('/vault') },
          { text: 'Add Another', onPress: resetForm },
        ]
      );

    } catch (error) {
      console.error('Error:', error);
      Alert.alert('Error', 'Failed to save');
      setStep('review');
    } finally {
      setLoading(false);
    }
  };

  const resetForm = () => {
    setStep('select-pdf');
    setPdfBase64('');
    setPdfFilename('');
    setPagesText([]);
    setTotalPages(0);
    setPageNumber('');
    setQuote('');
    setPersonName('');
    setUserNote('');
    setNextBates('');
  };

  const previewTitle = `${nextBates} – Page ${pageNumber} – ${personName}`;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Court Doc Vault</Text>
        <View style={styles.alrBadge}>
          <Text style={styles.alrText}>ALR</Text>
        </View>
      </View>

      {/* Step: Select PDF */}
      {step === 'select-pdf' && (
        <View style={styles.stepBox}>
          <Ionicons name="document-attach" size={80} color="#DC143C" />
          <Text style={styles.stepTitle}>Upload Court Document</Text>
          <Text style={styles.stepSub}>Order, transcript, subpoena—anything</Text>
          <TouchableOpacity style={styles.primaryBtn} onPress={selectPDF} data-testid="select-pdf-btn">
            <Ionicons name="folder-open" size={20} color="#FFF" />
            <Text style={styles.primaryBtnText}>SELECT PDF</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Step: Processing */}
      {step === 'processing' && (
        <View style={styles.stepBox}>
          <ActivityIndicator size="large" color="#DC143C" />
          <Text style={styles.stepTitle}>Processing...</Text>
          <Text style={styles.stepSub}>Running OCR on {pdfFilename}</Text>
        </View>
      )}

      {/* Step: Enter Page */}
      {step === 'enter-page' && (
        <View style={styles.stepBox}>
          <Text style={styles.stepTitle}>What page?</Text>
          <Text style={styles.stepSub}>{pdfFilename} ({totalPages} pages)</Text>
          <TextInput
            style={styles.input}
            placeholder="Page number"
            placeholderTextColor="#666"
            value={pageNumber}
            onChangeText={setPageNumber}
            keyboardType="number-pad"
            autoFocus
            data-testid="page-input"
          />
          {pageNumber && parseInt(pageNumber) >= 1 && parseInt(pageNumber) <= totalPages && (
            <View style={styles.preview}>
              <Text style={styles.previewLabel}>Page {pageNumber}:</Text>
              <ScrollView style={styles.previewScroll} nestedScrollEnabled>
                <Text style={styles.previewText} selectable>
                  {getPageText(parseInt(pageNumber))}
                </Text>
              </ScrollView>
            </View>
          )}
          <TouchableOpacity style={styles.primaryBtn} onPress={submitPageNumber} data-testid="next-page-btn">
            <Text style={styles.primaryBtnText}>NEXT</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Step: Enter Quote */}
      {step === 'enter-quote' && (
        <View style={styles.stepBox}>
          <Text style={styles.stepTitle}>Type the lie</Text>
          <Text style={styles.stepSub}>From page {pageNumber}</Text>
          <View style={styles.preview}>
            <Text style={styles.previewLabel}>Page {pageNumber} text:</Text>
            <ScrollView style={styles.previewScrollLg} nestedScrollEnabled>
              <Text style={styles.previewText} selectable>
                {getPageText(parseInt(pageNumber))}
              </Text>
            </ScrollView>
          </View>
          <TextInput
            style={[styles.input, styles.multiline]}
            placeholder="Type or paste the claim..."
            placeholderTextColor="#666"
            value={quote}
            onChangeText={setQuote}
            multiline
            numberOfLines={4}
            data-testid="quote-input"
          />
          <TouchableOpacity style={styles.primaryBtn} onPress={submitQuote} data-testid="next-quote-btn">
            <Text style={styles.primaryBtnText}>NEXT</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Step: Enter Person */}
      {step === 'enter-person' && (
        <View style={styles.stepBox}>
          <Text style={styles.stepTitle}>Who said it?</Text>
          <Text style={styles.stepSub}>Emily, Judge, Attorney, etc.</Text>
          <TextInput
            style={styles.input}
            placeholder="Name"
            placeholderTextColor="#666"
            value={personName}
            onChangeText={setPersonName}
            autoCapitalize="words"
            autoFocus
            data-testid="person-input"
          />
          <TouchableOpacity style={styles.primaryBtn} onPress={submitPerson} data-testid="next-person-btn">
            <Text style={styles.primaryBtnText}>NEXT</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Step: Enter Note */}
      {step === 'enter-note' && (
        <View style={styles.stepBox}>
          <View style={styles.noteHeader}>
            <View style={styles.noteTag}><Text style={styles.noteTagText}>Note</Text></View>
            <Text style={styles.optional}>Optional</Text>
          </View>
          <Text style={styles.stepTitle}>Your context</Text>
          <Text style={styles.stepSub}>Why it's false. Your truth.</Text>
          <TextInput
            style={[styles.input, styles.multiline]}
            placeholder="e.g., I have Venmo receipts proving otherwise"
            placeholderTextColor="#666"
            value={userNote}
            onChangeText={setUserNote}
            multiline
            numberOfLines={3}
            data-testid="note-input"
          />
          <View style={styles.btnRow}>
            <TouchableOpacity style={styles.secondaryBtn} onPress={() => { setUserNote(''); submitNote(); }}>
              <Text style={styles.secondaryBtnText}>SKIP</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.primaryBtn} onPress={submitNote} data-testid="next-note-btn">
              <Text style={styles.primaryBtnText}>NEXT</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Step: Review */}
      {step === 'review' && (
        <View style={styles.stepBox}>
          <Text style={styles.stepTitle}>Review</Text>
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <View style={styles.batesStamp}><Text style={styles.batesText}>{nextBates}</Text></View>
              <View style={styles.alrBadgeSm}><Text style={styles.alrTextSm}>ALR</Text></View>
            </View>
            <Text style={styles.cardTitle}>{previewTitle}</Text>
            <View style={styles.cardSection}>
              <Text style={styles.cardLabel}>CLAIM</Text>
              <Text style={styles.cardQuote}>"{quote}"</Text>
            </View>
            {userNote && (
              <View style={styles.cardSection}>
                <View style={styles.noteTagSm}><Text style={styles.noteTagTextSm}>Note</Text></View>
                <Text style={styles.cardNote}>{userNote}</Text>
              </View>
            )}
            <View style={styles.cardTags}>
              {['court-document', personName.toLowerCase()].map((tag, i) => (
                <View key={i} style={styles.tag}><Text style={styles.tagText}>{tag}</Text></View>
              ))}
            </View>
            <View style={styles.cardMeta}>
              <Ionicons name="document-text" size={14} color="#888" />
              <Text style={styles.cardMetaText}>{pdfFilename} • Page {pageNumber}</Text>
            </View>
          </View>
          <TouchableOpacity style={styles.primaryBtn} onPress={saveEvidence} data-testid="save-btn">
            <Ionicons name="checkmark-circle" size={20} color="#FFF" />
            <Text style={styles.primaryBtnText}>SAVE</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.secondaryBtn} onPress={() => setStep('enter-page')}>
            <Text style={styles.secondaryBtnText}>START OVER</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* Step: Saving */}
      {step === 'saving' && (
        <View style={styles.stepBox}>
          <ActivityIndicator size="large" color="#DC143C" />
          <Text style={styles.stepTitle}>Saving...</Text>
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#000' },
  content: { paddingBottom: 40 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: '#1A1A1A' },
  backBtn: { padding: 8 },
  headerTitle: { color: '#FFF', fontSize: 18, fontWeight: '700', flex: 1, textAlign: 'center' },
  alrBadge: { backgroundColor: '#D4AF37', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 4 },
  alrText: { color: '#000', fontSize: 12, fontWeight: '800' },
  stepBox: { padding: 24, alignItems: 'center' },
  stepTitle: { color: '#FFF', fontSize: 22, fontWeight: '700', textAlign: 'center', marginTop: 16, marginBottom: 8 },
  stepSub: { color: '#888', fontSize: 14, textAlign: 'center', marginBottom: 24 },
  input: { width: '100%', backgroundColor: '#1A1A1A', color: '#FFF', paddingHorizontal: 16, paddingVertical: 14, borderRadius: 8, fontSize: 18, marginBottom: 16 },
  multiline: { minHeight: 100, textAlignVertical: 'top' },
  primaryBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#DC143C', paddingHorizontal: 32, paddingVertical: 16, borderRadius: 12, gap: 8, marginTop: 8 },
  primaryBtnText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  secondaryBtn: { paddingHorizontal: 24, paddingVertical: 14, marginTop: 12 },
  secondaryBtnText: { color: '#888', fontSize: 14, fontWeight: '600' },
  btnRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  preview: { width: '100%', backgroundColor: '#1A1A1A', borderRadius: 8, padding: 12, marginBottom: 16 },
  previewLabel: { color: '#888', fontSize: 12, fontWeight: '600', marginBottom: 8 },
  previewScroll: { maxHeight: 150 },
  previewScrollLg: { maxHeight: 200 },
  previewText: { color: '#CCC', fontSize: 12, lineHeight: 18 },
  noteHeader: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8 },
  noteTag: { backgroundColor: '#666', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 4 },
  noteTagText: { color: '#FFF', fontSize: 11, fontWeight: '700' },
  optional: { color: '#666', fontSize: 12 },
  card: { width: '100%', backgroundColor: '#1A1A1A', borderRadius: 12, padding: 16, marginBottom: 24, borderLeftWidth: 4, borderLeftColor: '#DC143C' },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  batesStamp: { backgroundColor: '#DC143C', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 4 },
  batesText: { color: '#FFF', fontSize: 14, fontWeight: '700' },
  alrBadgeSm: { backgroundColor: '#D4AF37', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 3 },
  alrTextSm: { color: '#000', fontSize: 10, fontWeight: '800' },
  cardTitle: { color: '#FFF', fontSize: 14, fontWeight: '600', marginBottom: 16 },
  cardSection: { marginBottom: 12 },
  cardLabel: { color: '#888', fontSize: 10, fontWeight: '700', letterSpacing: 1, marginBottom: 4 },
  cardQuote: { color: '#FFF', fontSize: 14, fontStyle: 'italic', lineHeight: 20 },
  noteTagSm: { backgroundColor: '#666', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 3, alignSelf: 'flex-start', marginBottom: 4 },
  noteTagTextSm: { color: '#FFF', fontSize: 9, fontWeight: '700' },
  cardNote: { color: '#AAA', fontSize: 13, lineHeight: 18 },
  cardTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 12, marginBottom: 12 },
  tag: { backgroundColor: '#2A2A2A', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
  tagText: { color: '#DC143C', fontSize: 12, fontWeight: '600' },
  cardMeta: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingTop: 12, borderTopWidth: 1, borderTopColor: '#2A2A2A' },
  cardMetaText: { color: '#888', fontSize: 11 },
});
