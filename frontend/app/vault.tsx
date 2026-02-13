import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Image,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

interface EvidenceItem {
  _id: string;
  bates_number: string;
  timestamp: string;
  type: string;
  tags: string[];
  description: string;
  file_data: string;
}

export default function VaultScreen() {
  const router = useRouter();
  const [evidence, setEvidence] = useState<EvidenceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [analyzing, setAnalyzing] = useState(false);

  const fetchEvidence = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/evidence?limit=50`);
      const data = await response.json();
      setEvidence(data.items || []);
    } catch (error) {
      console.error('Error fetching evidence:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchEvidence();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchEvidence();
  };

  const analyzeForCourt = async () => {
    setAnalyzing(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/analyze/court/report`, {
        method: 'POST',
      });
      
      if (response.ok) {
        // Download the PDF
        const blob = await response.blob();
        const url = URL.createObjectURL(blob);
        
        Alert.alert(
          'Analysis Complete',
          'Court Risk Report generated successfully. Report shows:\n\n' +
          '• Alienation patterns\n' +
          '• Threat analysis\n' +
          '• Evidence strength ratings\n' +
          '• Exhibit readiness\n\n' +
          'Download ready for sharing.',
          [
            { text: 'OK', style: 'default' }
          ]
        );
      } else {
        throw new Error('Analysis failed');
      }
    } catch (error) {
      console.error('Error analyzing:', error);
      Alert.alert('Error', 'Failed to generate Court Risk Report. Please try again.');
    } finally {
      setAnalyzing(false);
    }
  };

  const filteredEvidence = evidence.filter(item => {
    const matchesSearch = 
      item.bates_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.tags.some(tag => tag.toLowerCase().includes(searchQuery.toLowerCase()));
    
    const matchesTags = selectedTags.length === 0 || 
      selectedTags.some(tag => item.tags.includes(tag));
    
    return matchesSearch && matchesTags;
  });

  const renderItem = ({ item }: { item: EvidenceItem }) => (
    <TouchableOpacity
      style={styles.card}
      onPress={() => router.push(`/evidence/${item._id}`)}
    >
      {/* Bates Stamp */}
      <View style={styles.batesStamp}>
        <Text style={styles.batesText}>{item.bates_number}</Text>
        <Text style={styles.dateText}>
          {new Date(item.timestamp).toLocaleDateString()}
        </Text>
      </View>

      {/* Thumbnail */}
      <View style={styles.thumbnailContainer}>
        {item.file_data && (
          <Image
            source={{ uri: item.file_data }}
            style={styles.thumbnail}
            resizeMode="cover"
          />
        )}
      </View>

      {/* Info */}
      <View style={styles.info}>
        <Text style={styles.description} numberOfLines={2}>
          {item.description}
        </Text>
        <View style={styles.tagsContainer}>
          {item.tags.slice(0, 3).map((tag, idx) => (
            <View key={idx} style={styles.tag}>
              <Text style={styles.tagText}>{tag}</Text>
            </View>
          ))}
        </View>
      </View>

      <Ionicons name="chevron-forward" size={20} color="#666666" />
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color="#DC143C" />
        <Text style={styles.loadingText}>Loading evidence vault...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <Ionicons name="search" size={20} color="#666666" />
        <TextInput
          style={styles.searchInput}
          placeholder="Search by Bates, tags, or description..."
          placeholderTextColor="#666666"
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
        {searchQuery.length > 0 && (
          <TouchableOpacity onPress={() => setSearchQuery('')}>
            <Ionicons name="close-circle" size={20} color="#666666" />
          </TouchableOpacity>
        )}
      </View>

      {/* Stats */}
      <View style={styles.statsBar}>
        <Text style={styles.statsText}>
          Showing {filteredEvidence.length} of {evidence.length} items
        </Text>
        <TouchableOpacity 
          style={styles.analyzeButton}
          onPress={analyzeForCourt}
          disabled={analyzing || evidence.length === 0}
        >
          <Ionicons name="analytics" size={18} color="#FFFFFF" />
          <Text style={styles.analyzeText}>
            {analyzing ? 'Analyzing...' : 'Analyze for Court'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Quick Actions */}
      <View style={styles.quickActions}>
        <TouchableOpacity 
          style={styles.quickButton}
          onPress={() => router.push('/opponent-discovery')}
          data-testid="opponent-discovery-btn"
        >
          <Ionicons name="person-circle" size={20} color="#FF6B6B" />
          <Text style={styles.quickButtonText}>Opponent Discovery</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={styles.quickButton}
          onPress={() => router.push('/burton-vault')}
          data-testid="burton-vault-btn"
        >
          <Ionicons name="shield-checkmark" size={20} color="#FFD700" />
          <Text style={styles.quickButtonText}>Burton Vault</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.quickButton, styles.exportQuickButton]}
          onPress={() => router.push('/export')}
          data-testid="export-btn"
        >
          <Ionicons name="download" size={20} color="#FFFFFF" />
          <Text style={[styles.quickButtonText, { color: '#FFFFFF' }]}>Export</Text>
        </TouchableOpacity>
      </View>

      {/* Evidence List */}
      <FlatList
        data={filteredEvidence}
        renderItem={renderItem}
        keyExtractor={(item) => item._id}
        contentContainerStyle={styles.list}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor="#DC143C"
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="folder-open-outline" size={64} color="#666666" />
            <Text style={styles.emptyText}>No evidence found</Text>
            <Text style={styles.emptySubtext}>Try adjusting your search</Text>
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  centerContainer: {
    flex: 1,
    backgroundColor: '#000000',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    color: '#FFFFFF',
    marginTop: 16,
    fontSize: 16,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1A1A1A',
    marginHorizontal: 16,
    marginTop: 16,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    gap: 12,
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 16,
  },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  statsText: {
    color: '#888888',
    fontSize: 14,
  },
  filterButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  filterText: {
    color: '#DC143C',
    fontSize: 14,
    fontWeight: '600',
  },
  analyzeButton: {
    backgroundColor: '#DC143C',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 8,
    gap: 6,
  },
  analyzeText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  quickActions: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
  },
  quickButton: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0A0A0A',
    paddingVertical: 10,
    borderRadius: 8,
    gap: 6,
    borderWidth: 1,
    borderColor: '#333333',
  },
  quickButtonText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  exportQuickButton: {
    backgroundColor: '#FF0000',
    borderColor: '#FF0000',
  },
  list: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  card: {
    backgroundColor: '#1A1A1A',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  batesStamp: {
    backgroundColor: '#DC143C',
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
    minWidth: 80,
  },
  batesText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  dateText: {
    color: '#FFFFFF',
    fontSize: 10,
    marginTop: 2,
  },
  thumbnailContainer: {
    width: 60,
    height: 60,
    borderRadius: 8,
    backgroundColor: '#2A2A2A',
    overflow: 'hidden',
  },
  thumbnail: {
    width: '100%',
    height: '100%',
  },
  info: {
    flex: 1,
    gap: 6,
  },
  description: {
    color: '#FFFFFF',
    fontSize: 14,
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tag: {
    backgroundColor: '#2A2A2A',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
  },
  tagText: {
    color: '#888888',
    fontSize: 11,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingTop: 60,
  },
  emptyText: {
    color: '#FFFFFF',
    fontSize: 18,
    marginTop: 16,
  },
  emptySubtext: {
    color: '#666666',
    fontSize: 14,
    marginTop: 8,
  },
});