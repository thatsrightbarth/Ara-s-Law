import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Share,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import { BACKEND_URL } from '../constants/Config';

export default function ExportScreen() {
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState({ total: 0, byTag: {} });
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [allTags, setAllTags] = useState<any[]>([]);

  useEffect(() => {
    fetchStats();
    fetchTags();
  }, []);

  const fetchStats = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/stats`);
      const data = await response.json();
      setStats({
        total: data.total_evidence || 0,
        byTag: {},
      });
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const fetchTags = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/tags`);
      const data = await response.json();
      setAllTags(data || []);
    } catch (error) {
      console.error('Error fetching tags:', error);
    }
  };

  const toggleTag = (tag: string) => {
    if (selectedTags.includes(tag)) {
      setSelectedTags(selectedTags.filter(t => t !== tag));
    } else {
      setSelectedTags([...selectedTags, tag]);
    }
  };

  const exportPDF = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (selectedTags.length > 0) {
        params.append('tags', selectedTags.join(','));
      }

      const url = `${BACKEND_URL}/api/export/pdf?${params.toString()}`;
      
      // WEB SPECIFIC DOWNLOAD
      if (Platform.OS === 'web') {
        const response = await fetch(url);
        if (!response.ok) throw new Error('Export failed');
        
        const blob = await response.blob();
        const blobUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = blobUrl;
        link.download = `evidence_binder_${Date.now()}.pdf`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(blobUrl);
        
        Alert.alert('Success', 'PDF Binder downloaded to your computer.');
        return;
      }

      // NATIVE SPECIFIC DOWNLOAD
      Alert.alert(
        'Export Ready',
        `Generating PDF binder with ${selectedTags.length > 0 ? 'filtered' : 'all'} evidence items...`,
        [
          {
            text: 'Download',
            onPress: async () => {
              try {
                // FIX: Use downloadAsync instead of createDownloadResumable (deprecated)
                const fileUri = FileSystem.documentDirectory + `evidence_binder_${Date.now()}.pdf`;
                const result = await FileSystem.downloadAsync(url, fileUri);

                if (result && result.uri) {
                  const canShare = await Sharing.isAvailableAsync();
                  if (canShare) {
                    await Sharing.shareAsync(result.uri);
                  } else {
                    Alert.alert('Success', `PDF saved to: ${result.uri}`);
                  }
                }
              } catch (error) {
                console.error('Download error:', error);
                Alert.alert('Error', 'Failed to download PDF');
              }
            },
          },
          { text: 'Cancel', style: 'cancel' },
        ]
      );
    } catch (error) {
      console.error('Export error:', error);
      Alert.alert('Error', 'Failed to generate PDF');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Header */}
      <View style={styles.header}>
        <Ionicons name="document-text" size={64} color="#DC143C" />
        <Text style={styles.title}>Export Evidence Binder</Text>
        <Text style={styles.subtitle}>
          Generate court-ready PDF with Bates stamps, timeline, and index
        </Text>
      </View>

      {/* Stats */}
      <View style={styles.statsCard}>
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Total Evidence Items:</Text>
          <Text style={styles.statValue}>{stats.total}</Text>
        </View>
        <View style={styles.statRow}>
          <Text style={styles.statLabel}>Selected for Export:</Text>
          <Text style={styles.statValue}>
            {selectedTags.length > 0 ? 'Filtered' : 'All Items'}
          </Text>
        </View>
      </View>

      {/* Filter by Tags */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>FILTER BY TAGS</Text>
        <Text style={styles.sectionSubtitle}>
          Select tags to include only specific evidence
        </Text>
        <View style={styles.tagsContainer}>
          {allTags.map((tagData, idx) => {
            const isSelected = selectedTags.includes(tagData.tag);
            return (
              <TouchableOpacity
                key={idx}
                style={[
                  styles.tagButton,
                  isSelected && styles.tagButtonSelected,
                ]}
                onPress={() => toggleTag(tagData.tag)}
              >
                <Text
                  style={[
                    styles.tagButtonText,
                    isSelected && styles.tagButtonTextSelected,
                  ]}
                >
                  {tagData.tag} ({tagData.count})
                </Text>
                {isSelected && (
                  <Ionicons name="checkmark-circle" size={18} color="#FFFFFF" />
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Export Options */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>EXPORT FORMAT</Text>
        <View style={styles.formatCard}>
          <View style={styles.formatHeader}>
            <Ionicons name="document" size={32} color="#DC143C" />
            <View style={styles.formatInfo}>
              <Text style={styles.formatTitle}>PDF Binder</Text>
              <Text style={styles.formatDesc}>Court-ready format</Text>
            </View>
          </View>
          <View style={styles.featuresList}>
            <View style={styles.featureItem}>
              <Ionicons name="checkmark-circle" size={16} color="#4CAF50" />
              <Text style={styles.featureText}>Red Bates stamps (top-right)</Text>
            </View>
            <View style={styles.featureItem}>
              <Ionicons name="checkmark-circle" size={16} color="#4CAF50" />
              <Text style={styles.featureText}>Chronological timeline</Text>
            </View>
            <View style={styles.featureItem}>
              <Ionicons name="checkmark-circle" size={16} color="#4CAF50" />
              <Text style={styles.featureText}>Searchable tag index</Text>
            </View>
            <View style={styles.featureItem}>
              <Ionicons name="checkmark-circle" size={16} color="#4CAF50" />
              <Text style={styles.featureText}>Full-size images</Text>
            </View>
          </View>
        </View>
      </View>

      {/* Export Button */}
      <TouchableOpacity
        style={[styles.exportButton, loading && styles.exportButtonDisabled]}
        onPress={exportPDF}
        disabled={loading}
      >
        {loading ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <>
            <Ionicons name="download" size={24} color="#FFFFFF" />
            <Text style={styles.exportButtonText}>GENERATE PDF BINDER</Text>
          </>
        )}
      </TouchableOpacity>

      {/* Info */}
      <View style={styles.infoBox}>
        <Ionicons name="information-circle" size={20} color="#888888" />
        <Text style={styles.infoText}>
          The PDF will include all evidence with proper Bates numbering, timestamps,
          and tags. Ready for court submission or GAL review.
        </Text>
      </View>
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
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 24,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 16,
  },
  subtitle: {
    fontSize: 14,
    color: '#888888',
    textAlign: 'center',
    marginTop: 8,
  },
  statsCard: {
    backgroundColor: '#1A1A1A',
    marginHorizontal: 16,
    marginBottom: 24,
    padding: 16,
    borderRadius: 12,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  statLabel: {
    color: '#888888',
    fontSize: 14,
  },
  statValue: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  section: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  sectionTitle: {
    color: '#888888',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 4,
  },
  sectionSubtitle: {
    color: '#666666',
    fontSize: 14,
    marginBottom: 12,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#333333',
    gap: 6,
  },
  tagButtonSelected: {
    backgroundColor: '#DC143C',
    borderColor: '#DC143C',
  },
  tagButtonText: {
    color: '#888888',
    fontSize: 14,
  },
  tagButtonTextSelected: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  formatCard: {
    backgroundColor: '#1A1A1A',
    padding: 16,
    borderRadius: 12,
  },
  formatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  formatInfo: {
    flex: 1,
  },
  formatTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  formatDesc: {
    color: '#888888',
    fontSize: 14,
  },
  featuresList: {
    gap: 8,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  featureText: {
    color: '#888888',
    fontSize: 14,
  },
  exportButton: {
    backgroundColor: '#DC143C',
    marginHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 12,
    marginBottom: 16,
  },
  exportButtonDisabled: {
    opacity: 0.6,
  },
  exportButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  infoBox: {
    flexDirection: 'row',
    backgroundColor: '#1A1A1A',
    marginHorizontal: 16,
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  infoText: {
    flex: 1,
    color: '#888888',
    fontSize: 13,
    lineHeight: 20,
  },
});