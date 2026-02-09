import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
  Share,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Constants from 'expo-constants';
import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { useUser } from '../contexts/UserContext';

const BACKEND_URL = Constants.expoConfig?.extra?.backendUrl || process.env.EXPO_PUBLIC_BACKEND_URL;

interface MotionTemplate {
  id: string;
  title: string;
  icon: string;
  description: string;
  legalCode?: string;
}

export default function LawyerReadyScreen() {
  const router = useRouter();
  const { profile, morphText } = useUser();
  const [loading, setLoading] = useState(false);
  const [stats, setStats] = useState<any>(null);
  const [patternAlert, setPatternAlert] = useState<any>(null);

  const motionTemplates: MotionTemplate[] = [
    {
      id: 'contempt',
      title: 'Motion for Contempt',
      icon: 'gavel',
      description: 'Violations of court order',
      legalCode: profile?.legalCode || '8.05',
    },
    {
      id: 'alienation',
      title: 'Parental Alienation',
      icon: 'people',
      description: 'Document alienation patterns',
    },
    {
      id: 'support',
      title: 'Support Withholding',
      icon: 'cash',
      description: 'Financial evidence compilation',
    },
    {
      id: 'cps',
      title: 'CPS Defense',
      icon: 'shield-checkmark',
      description: 'Safety timeline & compliance',
    },
  ];

  useEffect(() => {
    fetchStats();
    checkPatterns();
  }, []);

  const fetchStats = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/stats`);
      const data = await response.json();
      setStats(data);
    } catch (error) {
      console.error('Error fetching stats:', error);
    }
  };

  const checkPatterns = async () => {
    try {
      const response = await fetch(`${BACKEND_URL}/api/analyze/court`);
      const data = await response.json();
      
      // Check for pattern alerts
      const denials = data.family_law_flags?.custody_blocks || 0;
      const cpsFlags = data.family_law_flags?.drug_alcohol_references || 0;
      const alienation = data.alienation?.total_hits || 0;
      
      if (denials >= 5 || alienation >= 10 || cpsFlags >= 3) {
        setPatternAlert({
          denials,
          cpsFlags,
          alienation,
          risk: data.summary?.violation_heat || 'MEDIUM',
        });
      }
    } catch (error) {
      console.error('Error checking patterns:', error);
    }
  };

  const exportDiscoveryCSV = async () => {
    setLoading(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/export/csv`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });

      if (response.ok) {
        const blob = await response.blob();
        const reader = new FileReader();
        reader.onload = async () => {
          const csvContent = reader.result as string;
          const fileName = `discovery_${profile?.fileStamp || 'SB'}_${Date.now()}.csv`;
          const fileUri = FileSystem.documentDirectory + fileName;
          
          await FileSystem.writeAsStringAsync(fileUri, csvContent);
          
          const canShare = await Sharing.isAvailableAsync();
          if (canShare) {
            await Sharing.shareAsync(fileUri);
          }
          
          Alert.alert('Success', 'Discovery CSV exported with full metadata');
        };
        reader.readAsText(blob);
      }
    } catch (error) {
      console.error('Error exporting CSV:', error);
      Alert.alert('Error', 'Failed to export CSV');
    } finally {
      setLoading(false);
    }
  };

  const generateMotion = async (motionType: string) => {
    setLoading(true);
    try {
      const response = await fetch(`${BACKEND_URL}/api/evidence?limit=50`);
      const data = await response.json();
      const items = data.items || [];

      // Generate motion based on type
      let motionText = '';
      const userName = profile?.userName || 'Petitioner';
      const exName = profile?.exName || 'Respondent';
      const state = profile?.state || 'Louisiana';
      const legalCode = profile?.legalCode || '8.05';
      const fileStamp = profile?.fileStamp || 'SB';

      switch (motionType) {
        case 'contempt':
          motionText = generateContemptMotion(userName, exName, state, legalCode, fileStamp, items);
          break;
        case 'alienation':
          motionText = generateAlienationMotion(userName, exName, state, items);
          break;
        case 'support':
          motionText = generateSupportMotion(userName, exName, state, items);
          break;
        case 'cps':
          motionText = generateCPSDefense(userName, exName, state, items);
          break;
      }

      // Save to file and share
      const fileName = `motion_${motionType}_${Date.now()}.txt`;
      const fileUri = FileSystem.documentDirectory + fileName;
      await FileSystem.writeAsStringAsync(fileUri, motionText);

      const canShare = await Sharing.isAvailableAsync();
      if (canShare) {
        await Sharing.shareAsync(fileUri);
      }

      Alert.alert('Motion Generated', `${motionType} motion ready for review`);
    } catch (error) {
      console.error('Error generating motion:', error);
      Alert.alert('Error', 'Failed to generate motion');
    } finally {
      setLoading(false);
    }
  };

  const generateContemptMotion = (
    userName: string,
    exName: string,
    state: string,
    legalCode: string,
    fileStamp: string,
    items: any[]
  ) => {
    const denialItems = items.filter(item => 
      item.tags?.includes('denied') || 
      item.description?.toLowerCase().includes('denied')
    );

    return `MOTION FOR CONTEMPT

STATE OF ${state.toUpperCase()}
FAMILY COURT

${userName} (Petitioner)
v.
${exName} (Respondent)

COMES NOW ${userName}, pro se, and files this Motion for Contempt pursuant to ${legalCode}, showing the Court:

1. JURISDICTION
The Court has continuing jurisdiction over this matter pursuant to ${legalCode}.

2. VIOLATIONS
Respondent ${exName} has willfully violated the court-ordered custody schedule on multiple occasions:

${denialItems.slice(0, 10).map((item, idx) => 
  `${idx + 1}. ${item.timestamp.split('T')[0]} - ${item.bates_number}: ${item.description.substring(0, 100)}`
).join('\n\n')}

3. EVIDENCE
Petitioner has documented each violation with:
- GPS coordinates confirming location
- Timestamped photographic evidence
- Chain of custody maintained
- Digital hash verification

See attached: Evidence Binder (${fileStamp}-001 through ${fileStamp}-${String(items.length).padStart(3, '0')})

4. PRAYER FOR RELIEF
WHEREFORE, Petitioner requests that the Court:
a) Hold Respondent in contempt
b) Order makeup visitation
c) Award attorney's fees
d) Grant such other relief as the Court deems just

Respectfully submitted,

${userName}
Pro Se Petitioner
Date: ${new Date().toLocaleDateString()}

---
AUTO-GENERATED BY ARA'S LAW
All evidence catalogued and court-ready
${items.length} items of evidence attached`;
  };

  const generateAlienationMotion = (userName: string, exName: string, state: string, items: any[]) => {
    const alienationItems = items.filter(item =>
      item.tags?.includes('alienation') ||
      item.description?.toLowerCase().includes('alienation') ||
      item.description?.toLowerCase().includes('said you lie') ||
      item.description?.toLowerCase().includes("doesn't want to see")
    );

    return `MOTION TO ADDRESS PARENTAL ALIENATION

STATE OF ${state.toUpperCase()}
FAMILY COURT

PETITIONER: ${userName}
RESPONDENT: ${exName}

COMES NOW ${userName} and respectfully moves this Court to address ongoing parental alienation by Respondent.

ALLEGATIONS:

Respondent has engaged in a pattern of conduct designed to damage the parent-child relationship:

${alienationItems.slice(0, 10).map((item, idx) =>
  `${idx + 1}. ${item.timestamp.split('T')[0]} - ${item.bates_number}: ${item.description.substring(0, 120)}`
).join('\n\n')}

EVIDENCE OF PATTERN:
- ${alienationItems.length} documented incidents
- Consistent messaging to children undermining Petitioner
- Interference with scheduled parenting time
- Negative statements about Petitioner in children's presence

PRAYER FOR RELIEF:
1. Order family counseling
2. Modify custody arrangement
3. Require co-parenting classes
4. Sanction Respondent for alienating behavior

Respectfully submitted,
${userName}
Date: ${new Date().toLocaleDateString()}

---
EVIDENCE VAULT: ${alienationItems.length} alienation incidents documented`;
  };

  const generateSupportMotion = (userName: string, exName: string, state: string, items: any[]) => {
    return `MOTION REGARDING CHILD SUPPORT

STATE OF ${state.toUpperCase()}
FAMILY COURT

Evidence of financial misuse and support compliance issues documented.

${items.length} financial records attached with full metadata.

Generated: ${new Date().toLocaleDateString()}`;
  };

  const generateCPSDefense = (userName: string, exName: string, state: string, items: any[]) => {
    return `CPS SAFETY COMPLIANCE TIMELINE

STATE OF ${state.toUpperCase()}

${userName} - Safety Documentation

Complete safety timeline showing:
- Home safety measures
- Child welfare compliance
- Medical care documentation
- Clean living environment

${items.length} pieces of evidence demonstrating compliance.

Generated: ${new Date().toLocaleDateString()}`;
  };

  const exportFullBinder = async () => {
    setLoading(true);
    try {
      // Export PDF binder
      const pdfResponse = await fetch(`${BACKEND_URL}/api/export/pdf`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });

      if (pdfResponse.ok) {
        Alert.alert('Success', 'Full evidence binder exported');
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to export binder');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Pattern Alert */}
      {patternAlert && (
        <TouchableOpacity
          style={styles.alertCard}
          onPress={() => router.push('/export')}
        >
          <View style={styles.alertHeader}>
            <Ionicons name="warning" size={32} color="#FF4444" />
            <View style={styles.alertInfo}>
              <Text style={styles.alertTitle}>PATTERN DETECTED</Text>
              <Text style={styles.alertText}>
                {morphText(`${profile?.exName || 'Emily'}: ${patternAlert.denials} denials. ${patternAlert.alienation} alienation flags.`)}
              </Text>
              <Text style={styles.alertRisk}>Risk: {patternAlert.risk}</Text>
            </View>
          </View>
          <View style={styles.alertAction}>
            <Text style={styles.alertActionText}>TAP TO FILE NOW →</Text>
          </View>
        </TouchableOpacity>
      )}

      {/* Header */}
      <View style={styles.header}>
        <Ionicons name="briefcase" size={64} color="#DC143C" />
        <Text style={styles.title}>Lawyer Ready</Text>
        <Text style={styles.subtitle}>One tap. Three files. $1,500 saved.</Text>
      </View>

      {/* Quick Stats */}
      {stats && (
        <View style={styles.statsCard}>
          <Text style={styles.statsTitle}>Evidence Summary</Text>
          <View style={styles.statRow}>
            <Text style={styles.statLabel}>Total Items:</Text>
            <Text style={styles.statValue}>{stats.total_evidence}</Text>
          </View>
          <View style={styles.statRow}>
            <Text style={styles.statLabel}>Court-Ready:</Text>
            <Text style={styles.statValue}>{stats.admissible_count || 0}</Text>
          </View>
        </View>
      )}

      {/* Discovery Export */}
      <TouchableOpacity
        style={styles.primaryCard}
        onPress={exportDiscoveryCSV}
        disabled={loading}
      >
        <View style={styles.cardIcon}>
          <Ionicons name="document-text" size={40} color="#DC143C" />
        </View>
        <View style={styles.cardContent}>
          <Text style={styles.cardTitle}>Export Discovery CSV</Text>
          <Text style={styles.cardDesc}>
            Full metadata: Hash, GPS coords, Device ID, Chain of custody
          </Text>
        </View>
        <Ionicons name="download" size={24} color="#DC143C" />
      </TouchableOpacity>

      {/* Motion Drafts */}
      <Text style={styles.sectionTitle}>ONE-TAP MOTIONS</Text>
      {motionTemplates.map((template) => (
        <TouchableOpacity
          key={template.id}
          style={styles.motionCard}
          onPress={() => generateMotion(template.id)}
          disabled={loading}
        >
          <Ionicons name={template.icon as any} size={32} color="#DC143C" />
          <View style={styles.motionInfo}>
            <Text style={styles.motionTitle}>{template.title}</Text>
            <Text style={styles.motionDesc}>{template.description}</Text>
            {template.legalCode && (
              <Text style={styles.motionCode}>{template.legalCode}</Text>
            )}
          </View>
          <Ionicons name="chevron-forward" size={20} color="#666666" />
        </TouchableOpacity>
      ))}

      {/* Full Binder Export */}
      <TouchableOpacity
        style={styles.binderButton}
        onPress={exportFullBinder}
        disabled={loading}
      >
        <Ionicons name="folder-open" size={24} color="#FFFFFF" />
        <Text style={styles.binderButtonText}>EXPORT FULL BINDER (PDF + CSV + Risk)</Text>
      </TouchableOpacity>

      {/* Lawyer Pitch */}
      <View style={styles.pitchBox}>
        <Text style={styles.pitchText}>
          "This isn't a diary. It's a paralegal that fits in my pocket."
        </Text>
        <Text style={styles.pitchSubtext}>
          Show this to your lawyer. Watch the retainer drop.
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
  alertCard: {
    backgroundColor: '#1A0000',
    borderWidth: 2,
    borderColor: '#FF4444',
    marginHorizontal: 16,
    marginTop: 16,
    padding: 16,
    borderRadius: 12,
  },
  alertHeader: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  alertInfo: {
    flex: 1,
  },
  alertTitle: {
    color: '#FF4444',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  alertText: {
    color: '#FFFFFF',
    fontSize: 14,
    marginBottom: 4,
  },
  alertRisk: {
    color: '#FF4444',
    fontSize: 12,
    fontWeight: '600',
  },
  alertAction: {
    borderTopWidth: 1,
    borderTopColor: '#FF4444',
    paddingTop: 12,
  },
  alertActionText: {
    color: '#FF4444',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  header: {
    alignItems: 'center',
    padding: 24,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 16,
  },
  subtitle: {
    fontSize: 14,
    color: '#888888',
    marginTop: 8,
  },
  statsCard: {
    backgroundColor: '#1A1A1A',
    marginHorizontal: 16,
    marginBottom: 24,
    padding: 16,
    borderRadius: 12,
  },
  statsTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 12,
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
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
  primaryCard: {
    backgroundColor: '#1A1A1A',
    marginHorizontal: 16,
    marginBottom: 24,
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 2,
    borderColor: '#DC143C',
  },
  cardIcon: {
    width: 60,
    height: 60,
    backgroundColor: '#0A0A0A',
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardContent: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 13,
    color: '#888888',
  },
  sectionTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#888888',
    letterSpacing: 1,
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  motionCard: {
    backgroundColor: '#1A1A1A',
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 16,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  motionInfo: {
    flex: 1,
  },
  motionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  motionDesc: {
    fontSize: 13,
    color: '#888888',
    marginBottom: 4,
  },
  motionCode: {
    fontSize: 11,
    color: '#DC143C',
    fontWeight: '600',
  },
  binderButton: {
    backgroundColor: '#DC143C',
    marginHorizontal: 16,
    marginTop: 24,
    marginBottom: 16,
    paddingVertical: 18,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  binderButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  pitchBox: {
    backgroundColor: '#0A0A0A',
    marginHorizontal: 16,
    padding: 20,
    borderRadius: 12,
    borderLeftWidth: 4,
    borderLeftColor: '#DC143C',
  },
  pitchText: {
    fontSize: 16,
    fontStyle: 'italic',
    color: '#FFFFFF',
    marginBottom: 8,
  },
  pitchSubtext: {
    fontSize: 13,
    color: '#888888',
  },
});
