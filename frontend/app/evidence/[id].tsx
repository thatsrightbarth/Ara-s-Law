import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Share,
  Modal,
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

// Rebuttal interface
interface RebuttalData {
  claim: {
    evidence_id: string;
    bates_number: string;
    text: string;
    person: string;
    page: number;
    type: string[];
  };
  rebuttal: {
    evidence_count: number;
    evidence_range: string;
    total_amount: number | null;
    evidence: Array<{
      _id: string;
      bates_number: string;
      description: string;
      type: string;
      tags: string[];
    }>;
    summary: string;
  };
  motion: {
    text: string;
    evidence_cited: string[];
  };
  status: string;
}

// Mississippi Law Synopsis - Plain citations for court
const MS_LAW_SYNOPSIS: { [key: string]: { title: string; citation: string; relevance: string } } = {
  custody: {
    title: "Best Interest Standard",
    citation: "Albright v. Albright, 437 So.2d 1003 (Miss. 1983)",
    relevance: "Court weighs 12 factors: age, health, continuity, moral fitness, home stability, employment, parenting skills, emotional ties, willingness to facilitate relationship, preference of child, stability of home environment, physical/mental health."
  },
  visitation: {
    title: "Visitation Rights",
    citation: "UCCR 8.05 - Uniform Chancery Court Rules",
    relevance: "Standard visitation: alternate weekends, alternating holidays, extended summer. Denial of court-ordered visitation is contempt."
  },
  contempt: {
    title: "Contempt of Court",
    citation: "Farese v. Farese, 595 So.2d 1268 (Miss. 1992)",
    relevance: "Willful disobedience of court order. Must prove: valid order existed, party knew of order, party violated order. Penalty: fine and/or jail."
  },
  alienation: {
    title: "Parental Alienation",
    citation: "MS Code § 93-5-24(5)(e)",
    relevance: "Willingness to facilitate relationship with other parent is Albright factor. Documented alienation behavior is grounds for modification."
  },
  modification: {
    title: "Modification of Custody",
    citation: "Riley v. Doerner, 677 So.2d 740 (Miss. 1996)",
    relevance: "Material change in circumstances required. Change must adversely affect child. Burden on moving party."
  },
  evidence: {
    title: "Evidence Authentication",
    citation: "MRE 901 - Mississippi Rules of Evidence",
    relevance: "Screenshots/texts require authentication. Audio/video strongest. Metadata supports chain of custody."
  }
};

function getSynopsisForEvidence(tags: string[], description: string): { title: string; citation: string; relevance: string } | null {
  const text = (tags.join(' ') + ' ' + description).toLowerCase();
  
  if (text.includes('denied') || text.includes('blocked') || text.includes('cancel')) {
    return MS_LAW_SYNOPSIS.contempt;
  }
  if (text.includes('late') || text.includes('pickup') || text.includes('dropoff') || text.includes('visit')) {
    return MS_LAW_SYNOPSIS.visitation;
  }
  if (text.includes('custody') || text.includes('court') || text.includes('judge')) {
    return MS_LAW_SYNOPSIS.custody;
  }
  if (text.includes('alienat') || text.includes('bad') || text.includes('hate') || text.includes('against')) {
    return MS_LAW_SYNOPSIS.alienation;
  }
  if (text.includes('change') || text.includes('modify') || text.includes('move')) {
    return MS_LAW_SYNOPSIS.modification;
  }
  // Default to evidence authentication
  return MS_LAW_SYNOPSIS.evidence;
}

interface Evidence {
  _id: string;
  bates_number: string;
  timestamp: string;
  type: string;
  tags: string[];
  description: string;
  file_data: string;
  location?: { lat: number; lng: number };
  metadata?: any;
  // Document-specific fields
  title?: string;
  badge?: string;
  page_number?: number;
  person_name?: string;
  hearing_date?: string;
  doc_date?: string;
  source_filename?: string;
  user_note?: string;
  note_timestamp?: string;
}

export default function EvidenceDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [evidence, setEvidence] = useState<Evidence | null>(null);
  const [loading, setLoading] = useState(true);
  const [rebuttal, setRebuttal] = useState<RebuttalData | null>(null);
  const [rebuttalLoading, setRebuttalLoading] = useState(false);
  const [showRebuttalModal, setShowRebuttalModal] = useState(false);

  useEffect(() => {
    fetchEvidence();
  }, [id]);

  const fetchEvidence = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/evidence/${id}`);
      if (response.ok) {
        const data = await response.json();
        setEvidence(data);
      } else {
        Alert.alert('Error', 'Evidence not found');
        router.back();
      }
    } catch (error) {
      console.error('Error fetching evidence:', error);
      Alert.alert('Error', 'Failed to load evidence');
      router.back();
    } finally {
      setLoading(false);
    }
  };

  const fetchRebuttal = async () => {
    if (!evidence) return;
    setRebuttalLoading(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/rebuttal/${id}`);
      if (response.ok) {
        const data = await response.json();
        setRebuttal(data);
        setShowRebuttalModal(true);
      } else {
        Alert.alert('Error', 'Could not generate rebuttal');
      }
    } catch (error) {
      console.error('Error fetching rebuttal:', error);
      Alert.alert('Error', 'Failed to generate rebuttal');
    } finally {
      setRebuttalLoading(false);
    }
  };

  const handleShare = async () => {
    if (!evidence) return;
    
    try {
      await Share.share({
        message: `Evidence: ${evidence.bates_number}\n${evidence.description}\nTags: ${evidence.tags.join(', ')}`,
      });
    } catch (error) {
      console.error('Error sharing:', error);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Delete Evidence',
      `Are you sure you want to delete ${evidence?.bates_number}? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const response = await fetch(`${BACKEND_URL}/api/evidence/${id}`, {
                method: 'DELETE',
              });
              if (response.ok) {
                Alert.alert('Deleted', 'Evidence has been removed');
                router.back();
              }
            } catch (error) {
              console.error('Error deleting:', error);
              Alert.alert('Error', 'Failed to delete evidence');
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#DC143C" />
      </View>
    );
  }

  if (!evidence) {
    return (
      <View style={styles.loadingContainer}>
        <Text style={styles.errorText}>Evidence not found</Text>
      </View>
    );
  }

  const isTranscript = evidence.type === 'hearing-transcript';
  const isCourtDoc = evidence.type === 'court-document';
  const isDocType = isTranscript || isCourtDoc;

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Bates Stamp Header */}
      <View style={styles.header}>
        <View style={styles.batesStamp}>
          <Text style={styles.batesNumber}>{evidence.bates_number}</Text>
          <Text style={styles.timestamp}>
            {new Date(evidence.timestamp).toLocaleString()}
          </Text>
        </View>
        {/* ALR Badge */}
        {evidence.badge === 'ALR' && (
          <View style={styles.alrBadge}>
            <Text style={styles.alrBadgeText}>ALR</Text>
          </View>
        )}
      </View>

      {/* Title for document types */}
      {isDocType && evidence.title && (
        <View style={styles.transcriptTitleContainer}>
          <Text style={styles.transcriptTitle}>{evidence.title}</Text>
        </View>
      )}

      {/* Image Preview - skip for document types */}
      {evidence.file_data && evidence.type !== 'audio' && !isDocType && (
        <View style={styles.imageContainer}>
          <Image
            source={{ uri: evidence.file_data }}
            style={styles.image}
            resizeMode="contain"
          />
        </View>
      )}

      {/* Type Badge */}
      <View style={styles.typeBadge}>
        <Ionicons
          name={
            evidence.type === 'photo'
              ? 'camera'
              : evidence.type === 'audio'
              ? 'mic'
              : evidence.type === 'video'
              ? 'videocam'
              : evidence.type === 'hearing-transcript'
              ? 'document-text'
              : evidence.type === 'court-document'
              ? 'document-attach'
              : 'document'
          }
          size={16}
          color="#FFFFFF"
        />
        <Text style={styles.typeText}>{evidence.type.toUpperCase()}</Text>
      </View>

      {/* Description / Quote for document types */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>
          {isDocType ? 'CLAIM' : 'DESCRIPTION'}
        </Text>
        {isDocType ? (
          <Text style={styles.quoteText}>"{evidence.description}"</Text>
        ) : (
          <Text style={styles.description}>{evidence.description}</Text>
        )}
      </View>

      {/* User Note - bottom-left gray tag */}
      {evidence.user_note && (
        <View style={styles.section}>
          <View style={styles.noteHeader}>
            <View style={styles.noteTag}>
              <Text style={styles.noteTagText}>Note</Text>
            </View>
            {evidence.note_timestamp && (
              <Text style={styles.noteTimestamp}>
                {new Date(evidence.note_timestamp).toLocaleString()}
              </Text>
            )}
          </View>
          <Text style={styles.noteText}>{evidence.user_note}</Text>
        </View>
      )}

      {/* Source Info for document types */}
      {isDocType && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>SOURCE</Text>
          <View style={styles.transcriptSourceCard}>
            <Ionicons name={isTranscript ? "document-text" : "document-attach"} size={24} color="#D4AF37" />
            <View style={styles.transcriptSourceInfo}>
              <Text style={styles.transcriptSourceFile}>
                {evidence.source_filename || 'Unknown file'}
              </Text>
              <Text style={styles.transcriptSourceMeta}>
                Page {evidence.page_number} • {evidence.person_name} • {evidence.hearing_date || evidence.doc_date || ''}
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* REBUTTAL READY - One-tap for document types */}
      {isDocType && (
        <View style={styles.section}>
          <TouchableOpacity
            style={styles.rebuttalButton}
            onPress={fetchRebuttal}
            disabled={rebuttalLoading}
            data-testid="rebuttal-ready-btn"
          >
            {rebuttalLoading ? (
              <ActivityIndicator size="small" color="#000" />
            ) : (
              <>
                <Ionicons name="shield-checkmark" size={20} color="#000" />
                <Text style={styles.rebuttalButtonText}>REBUTTAL READY</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}

      {/* Rebuttal Modal */}
      <Modal
        visible={showRebuttalModal}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowRebuttalModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.rebuttalModal}>
            <View style={styles.rebuttalModalHeader}>
              <Text style={styles.rebuttalModalTitle}>REBUTTAL READY</Text>
              <TouchableOpacity onPress={() => setShowRebuttalModal(false)}>
                <Ionicons name="close" size={24} color="#FFF" />
              </TouchableOpacity>
            </View>

            {rebuttal && (
              <ScrollView style={styles.rebuttalContent}>
                {/* Claim */}
                <View style={styles.rebuttalSection}>
                  <Text style={styles.rebuttalLabel}>CLAIM ({rebuttal.claim.bates_number})</Text>
                  <Text style={styles.rebuttalClaimText}>"{rebuttal.claim.text}"</Text>
                  <Text style={styles.rebuttalPerson}>— {rebuttal.claim.person}</Text>
                </View>

                {/* Status */}
                <View style={[styles.rebuttalStatus, rebuttal.status === 'REBUTTAL_READY' ? styles.statusReady : styles.statusNone]}>
                  <Ionicons 
                    name={rebuttal.status === 'REBUTTAL_READY' ? 'checkmark-circle' : 'alert-circle'} 
                    size={20} 
                    color={rebuttal.status === 'REBUTTAL_READY' ? '#4CAF50' : '#FF9800'} 
                  />
                  <Text style={styles.rebuttalStatusText}>
                    {rebuttal.status === 'REBUTTAL_READY' 
                      ? `Contradicted by ${rebuttal.rebuttal.evidence_count} records` 
                      : 'No contradiction found'}
                  </Text>
                </View>

                {/* Evidence Summary */}
                {rebuttal.rebuttal.evidence_count > 0 && (
                  <View style={styles.rebuttalSection}>
                    <Text style={styles.rebuttalLabel}>EVIDENCE ({rebuttal.rebuttal.evidence_range})</Text>
                    {rebuttal.rebuttal.total_amount && (
                      <Text style={styles.rebuttalAmount}>
                        Total documented: ${rebuttal.rebuttal.total_amount.toLocaleString()}
                      </Text>
                    )}
                    {rebuttal.rebuttal.evidence.slice(0, 5).map((ev, idx) => (
                      <TouchableOpacity 
                        key={idx} 
                        style={styles.rebuttalEvidenceItem}
                        onPress={() => {
                          setShowRebuttalModal(false);
                          router.push(`/evidence/${ev._id}` as any);
                        }}
                      >
                        <Text style={styles.rebuttalEvidenceBates}>{ev.bates_number}</Text>
                        <Text style={styles.rebuttalEvidenceDesc}>{ev.description}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                )}

                {/* Motion Text */}
                <View style={styles.rebuttalSection}>
                  <Text style={styles.rebuttalLabel}>MOTION DRAFT</Text>
                  <View style={styles.motionBox}>
                    <Text style={styles.motionText}>{rebuttal.motion.text}</Text>
                  </View>
                </View>

                {/* Evidence Cited */}
                <View style={styles.rebuttalSection}>
                  <Text style={styles.rebuttalLabel}>EXHIBITS CITED</Text>
                  <Text style={styles.rebuttalCited}>
                    {rebuttal.motion.evidence_cited.join(', ')}
                  </Text>
                </View>
              </ScrollView>
            )}

            <TouchableOpacity 
              style={styles.rebuttalCloseBtn}
              onPress={() => setShowRebuttalModal(false)}
            >
              <Text style={styles.rebuttalCloseBtnText}>CLOSE</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Tags */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>TAGS</Text>
        <View style={styles.tagsContainer}>
          {evidence.tags.map((tag, idx) => (
            <View key={idx} style={styles.tag}>
              <Text style={styles.tagText}>{tag}</Text>
            </View>
          ))}
        </View>
      </View>

      {/* Mississippi Law Synopsis - Ara's Law */}
      {(() => {
        const synopsis = getSynopsisForEvidence(evidence.tags, evidence.description);
        if (!synopsis) return null;
        return (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>ARA'S LAW SYNOPSIS</Text>
            <View style={styles.synopsisCard}>
              <View style={styles.synopsisHeader}>
                <Ionicons name="book" size={20} color="#D4AF37" />
                <Text style={styles.synopsisTitle}>{synopsis.title}</Text>
              </View>
              <Text style={styles.synopsisCitation}>{synopsis.citation}</Text>
              <Text style={styles.synopsisRelevance}>{synopsis.relevance}</Text>
            </View>
          </View>
        );
      })()}

      {/* Location */}
      {evidence.location && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>LOCATION</Text>
          <View style={styles.locationCard}>
            <Ionicons name="location" size={24} color="#4CAF50" />
            <View style={styles.locationInfo}>
              <Text style={styles.locationText}>
                Latitude: {evidence.location.lat.toFixed(6)}
              </Text>
              <Text style={styles.locationText}>
                Longitude: {evidence.location.lng.toFixed(6)}
              </Text>
            </View>
          </View>
        </View>
      )}

      {/* Metadata */}
      {evidence.metadata && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>METADATA</Text>
          <View style={styles.metadataCard}>
            {Object.entries(evidence.metadata).map(([key, value]) => (
              <View key={key} style={styles.metadataRow}>
                <Text style={styles.metadataKey}>{key}:</Text>
                <Text style={styles.metadataValue}>{String(value)}</Text>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* Actions */}
      <View style={styles.actions}>
        <TouchableOpacity style={styles.actionButton} onPress={handleShare}>
          <Ionicons name="share-outline" size={24} color="#DC143C" />
          <Text style={styles.actionText}>Share</Text>
        </TouchableOpacity>

        <TouchableOpacity style={styles.actionButton} onPress={handleDelete}>
          <Ionicons name="trash-outline" size={24} color="#FF4444" />
          <Text style={[styles.actionText, { color: '#FF4444' }]}>Delete</Text>
        </TouchableOpacity>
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
  loadingContainer: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    color: '#FFFFFF',
    fontSize: 16,
  },
  header: {
    padding: 16,
    alignItems: 'flex-end',
  },
  batesStamp: {
    backgroundColor: '#DC143C',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
  },
  batesNumber: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  timestamp: {
    color: '#FFFFFF',
    fontSize: 12,
    marginTop: 4,
  },
  imageContainer: {
    width: '100%',
    height: 400,
    backgroundColor: '#1A1A1A',
    marginBottom: 16,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  typeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#1A1A1A',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    marginHorizontal: 16,
    marginBottom: 16,
    gap: 6,
  },
  typeText: {
    color: '#FFFFFF',
    fontSize: 12,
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
    marginBottom: 8,
  },
  description: {
    color: '#FFFFFF',
    fontSize: 16,
    lineHeight: 24,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    backgroundColor: '#DC143C',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  tagText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  locationCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  locationInfo: {
    flex: 1,
  },
  locationText: {
    color: '#FFFFFF',
    fontSize: 14,
  },
  metadataCard: {
    backgroundColor: '#1A1A1A',
    padding: 16,
    borderRadius: 12,
  },
  metadataRow: {
    flexDirection: 'row',
    paddingVertical: 6,
  },
  metadataKey: {
    color: '#888888',
    fontSize: 14,
    width: 120,
  },
  metadataValue: {
    color: '#FFFFFF',
    fontSize: 14,
    flex: 1,
  },
  actions: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 16,
  },
  actionButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1A1A1A',
    paddingVertical: 16,
    borderRadius: 12,
    gap: 8,
  },
  actionText: {
    color: '#DC143C',
    fontSize: 16,
    fontWeight: '600',
  },
  // Synopsis styles - Ara's Law
  synopsisCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#D4AF37',
  },
  synopsisHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  synopsisTitle: {
    color: '#D4AF37',
    fontSize: 16,
    fontWeight: '700',
  },
  synopsisCitation: {
    color: '#FFFFFF',
    fontSize: 13,
    fontStyle: 'italic',
    marginBottom: 10,
    opacity: 0.9,
  },
  synopsisRelevance: {
    color: '#CCCCCC',
    fontSize: 13,
    lineHeight: 20,
  },
  // ALR Badge styles
  alrBadge: {
    backgroundColor: '#D4AF37',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 4,
  },
  alrBadgeText: {
    color: '#000000',
    fontSize: 14,
    fontWeight: '800',
  },
  // Transcript-specific styles
  transcriptTitleContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#1A1A1A',
    marginBottom: 16,
  },
  transcriptTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
    lineHeight: 22,
  },
  quoteText: {
    color: '#FFFFFF',
    fontSize: 16,
    lineHeight: 24,
    fontStyle: 'italic',
  },
  // Note styles - gray tag, bottom-left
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
  noteTimestamp: {
    color: '#666666',
    fontSize: 11,
  },
  noteText: {
    color: '#AAAAAA',
    fontSize: 14,
    lineHeight: 20,
  },
  // Transcript source card
  transcriptSourceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    padding: 16,
    borderRadius: 12,
    gap: 12,
    borderLeftWidth: 3,
    borderLeftColor: '#D4AF37',
  },
  transcriptSourceInfo: {
    flex: 1,
  },
  transcriptSourceFile: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  transcriptSourceMeta: {
    color: '#888888',
    fontSize: 12,
    marginTop: 4,
  },
  // Rebuttal Ready button
  rebuttalButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#D4AF37',
    paddingVertical: 16,
    paddingHorizontal: 24,
    borderRadius: 12,
    gap: 10,
  },
  rebuttalButtonText: {
    color: '#000000',
    fontSize: 16,
    fontWeight: '800',
  },
  // Rebuttal Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.9)',
    justifyContent: 'flex-end',
  },
  rebuttalModal: {
    backgroundColor: '#111111',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: '85%',
    paddingBottom: 30,
  },
  rebuttalModalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#2A2A2A',
  },
  rebuttalModalTitle: {
    color: '#D4AF37',
    fontSize: 18,
    fontWeight: '800',
  },
  rebuttalContent: {
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  rebuttalSection: {
    marginBottom: 20,
  },
  rebuttalLabel: {
    color: '#888888',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    marginBottom: 8,
  },
  rebuttalClaimText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontStyle: 'italic',
    lineHeight: 24,
  },
  rebuttalPerson: {
    color: '#DC143C',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 8,
  },
  rebuttalStatus: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 8,
    gap: 10,
    marginBottom: 20,
  },
  statusReady: {
    backgroundColor: 'rgba(76, 175, 80, 0.15)',
    borderWidth: 1,
    borderColor: '#4CAF50',
  },
  statusNone: {
    backgroundColor: 'rgba(255, 152, 0, 0.15)',
    borderWidth: 1,
    borderColor: '#FF9800',
  },
  rebuttalStatusText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  rebuttalAmount: {
    color: '#4CAF50',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 12,
  },
  rebuttalEvidenceItem: {
    backgroundColor: '#1A1A1A',
    padding: 12,
    borderRadius: 8,
    marginBottom: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#DC143C',
  },
  rebuttalEvidenceBates: {
    color: '#DC143C',
    fontSize: 14,
    fontWeight: '700',
  },
  rebuttalEvidenceDesc: {
    color: '#CCCCCC',
    fontSize: 13,
    marginTop: 4,
  },
  motionBox: {
    backgroundColor: '#1A1A1A',
    padding: 16,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#D4AF37',
  },
  motionText: {
    color: '#FFFFFF',
    fontSize: 14,
    lineHeight: 22,
    fontStyle: 'italic',
  },
  rebuttalCited: {
    color: '#DC143C',
    fontSize: 14,
    fontWeight: '600',
  },
  rebuttalCloseBtn: {
    backgroundColor: '#DC143C',
    marginHorizontal: 20,
    marginTop: 16,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  rebuttalCloseBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});