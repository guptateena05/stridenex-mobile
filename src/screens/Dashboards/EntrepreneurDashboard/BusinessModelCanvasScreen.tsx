import React, { useState, useMemo, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets, SafeAreaView } from 'react-native-safe-area-context';
import { typography } from '@/theme/typography';
import { useRoute, useFocusEffect } from '@react-navigation/native';
import {
  Folder,
  ChevronDown,
  Sparkles,
  Save,
  Copy,
  ArrowRight,
  Users,
  Lightbulb,
  Heart,
  Wallet,
  CheckCircle2,
  Layers,
  Link,
  BarChart2,
  X,
  Plus,
  Edit2,
  Check,
  Info
} from 'lucide-react-native';

// Blocks in story order matching HTML
interface BlockConfig {
  id: string;
  n: string;
  icon: any;
  ph: string;
  num: number;
  ex: string;
  q: string[];
  ex2: string;
  sg: string[];
}

const BLOCKS_CONFIG: BlockConfig[] = [
  {
    id: 'cs',
    n: 'Customer Segments',
    icon: Users,
    ph: 'Who & why',
    num: 1,
    ex: 'Who exactly has this problem — and who do you serve first?',
    q: ['Who feels this problem most often or most painfully?', 'Can you split them into groups (e.g. small vs. large)?'],
    ex2: 'The different groups of people or organisations you aim to serve.',
    sg: ['Early adopters in my city', 'Small business owners', 'College students', 'Local cooperatives'],
  },
  {
    id: 'vp',
    n: 'Value Propositions',
    icon: Lightbulb,
    ph: 'Who & why',
    num: 2,
    ex: 'What pain do you remove, or what gain do you create for them?',
    q: ['What do they struggle with today?', 'Why would they switch from what they use now?'],
    ex2: 'The bundle of products and services that creates value for a segment.',
    sg: ['Saves time on manual work', 'Simple mobile-first experience', 'Lower cost than alternatives', 'Clearer visibility of operations'],
  },
  {
    id: 'ch',
    n: 'Channels',
    icon: ArrowRight,
    ph: 'Reach & relate',
    num: 3,
    ex: 'How will these customers discover you, try you and buy from you?',
    q: ['Where do your customers already spend time?', 'Who do they trust for recommendations?'],
    ex2: 'How you communicate with and reach customers to deliver your value.',
    sg: ['Android mobile application', 'Community events', 'WhatsApp groups', 'Digital marketing'],
  },
  {
    id: 'cr',
    n: 'Customer Relationships',
    icon: Heart,
    ph: 'Reach & relate',
    num: 4,
    ex: 'How will you win, keep and grow these customers?',
    q: ['Do they need hand-holding or self-service?', 'How will you handle support and feedback?'],
    ex2: 'The type of relationship you set up with each segment.',
    sg: ['In-app support', 'Onboarding sessions', 'WhatsApp assistance', 'Educational content'],
  },
  {
    id: 'rs',
    n: 'Revenue Streams',
    icon: Wallet,
    ph: 'Earn',
    num: 5,
    ex: 'What will customers genuinely pay for — and how?',
    q: ['What do they already spend money on today?', 'Subscription, one-time fee, commission or partnership?'],
    ex2: 'The cash you generate from each customer segment.',
    sg: ['Monthly subscription', 'Annual subscription', 'Premium analytics', 'Partnership fees'],
  },
  {
    id: 'ka',
    n: 'Key Activities',
    icon: CheckCircle2,
    ph: 'Deliver',
    num: 6,
    ex: 'What must you do every day to deliver the promise?',
    q: ['What are the 3–4 things that keep the value flowing?', 'Which would break the business if skipped?'],
    ex2: 'The most important things you must do to make the model work.',
    sg: ['Build and improve the product', 'Customer onboarding', 'Content creation', 'Data collection and reports'],
  },
  {
    id: 'kr',
    n: 'Key Resources',
    icon: Layers,
    ph: 'Deliver',
    num: 7,
    ex: 'What assets do you need to perform those activities?',
    q: ['Which people, technology or data are essential?', 'What can you not do without?'],
    ex2: 'The assets required to offer and deliver your value proposition.',
    sg: ['Mobile application', 'Cloud infrastructure', 'Development team', 'Domain knowledge base'],
  },
  {
    id: 'kp',
    n: 'Key Partnerships',
    icon: Link,
    ph: 'Deliver',
    num: 8,
    ex: 'Who can help you deliver faster, cheaper or with more trust?',
    q: ['Which activities should someone else do?', 'Who already has your customers’ trust?'],
    ex2: 'The network of suppliers and partners that make the model work.',
    sg: ['Local cooperatives', 'Service providers', 'Equipment suppliers', 'Colleges and incubators'],
  },
  {
    id: 'co',
    n: 'Cost Structure',
    icon: BarChart2,
    ph: 'Sustain',
    num: 9,
    ex: 'What will it cost to run all of this?',
    q: ['Which costs are fixed and which grow with customers?', 'What are the most expensive activities or resources?'],
    ex2: 'All costs incurred to operate the business model.',
    sg: ['Application development', 'Cloud hosting', 'Customer support', 'Marketing', 'Team salaries'],
  },
];

const INITIAL_DAIRY_DATA: Record<string, string[]> = {
  cs: ['Small dairy farmers', 'Medium-scale dairy farms', 'Dairy cooperatives', 'Livestock management service providers'],
  vp: ['Simplified dairy farm management', 'Automated vaccination reminders', 'Better livestock record management', 'Milk production tracking', 'Improved operational visibility'],
  ch: ['Android mobile application', 'Dairy cooperatives', 'Local agricultural events', 'Farmer communities', 'Digital marketing'],
  cr: ['In-app support', 'Farmer onboarding', 'WhatsApp assistance', 'Educational content', 'Subscription-based support'],
  rs: ['Monthly subscription', 'Annual subscription', 'Premium analytics', 'Cooperative partnerships'],
  ka: ['Develop animal management software', 'Maintain farmer records', 'Provide vaccination reminders', 'Generate milk production reports'],
  kr: ['Mobile application', 'Cloud infrastructure', 'Veterinary knowledge base', 'Development team', 'Farmer data'],
  kp: ['Local dairy cooperatives', 'Veterinary clinics', 'Animal feed suppliers', 'Dairy equipment providers'],
  co: ['Application development', 'Cloud hosting', 'Maintenance', 'Customer support', 'Marketing', 'Team salaries'],
};

export const BusinessModelCanvasScreen = () => {
  const insets = useSafeAreaInsets();
  const route = useRoute<any>();

  // Available ventures for selector
  const [ventures, setVentures] = useState(['DairyConnect', 'SkillBridge AI', 'EcoPack Solutions']);
  const [selectedVenture, setSelectedVenture] = useState(route?.params?.ventureName || 'DairyConnect');
  const [showVentureMenu, setShowVentureMenu] = useState(false);

  // Canvas data per venture
  const [canvasData, setCanvasData] = useState<Record<string, string[]>>(INITIAL_DAIRY_DATA);

  // Version and dirty status matching HTML
  const [versions, setVersions] = useState<[string, string, string][]>([
    ['1.0', 'Today, 10:42 AM', 'Initial canvas'],
  ]);
  const [isDirty, setIsDirty] = useState(false);
  const [savedStatus, setSavedStatus] = useState('Saved 2 hours ago');

  // Modals & panels
  const [activePanelBlockId, setActivePanelBlockId] = useState<string | null>(null);
  const [draftEntries, setDraftEntries] = useState<string[]>([]);
  const [newEntryText, setNewEntryText] = useState('');
  const [showExportModal, setShowExportModal] = useState(false);

  // Highlighted block for "Replay story" animation
  const [replayHighlightedId, setReplayHighlightedId] = useState<string | null>(null);

  // Toast state
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const loadCanvasDataFromParamsOrStorage = useCallback(async () => {
    try {
      const storedId = (route?.params?.ventureId) || (await AsyncStorage.getItem('activeVentureId'));
      const storedName = (route?.params?.ventureName) || (await AsyncStorage.getItem('activeVentureName'));
      if (storedName) setSelectedVenture(storedName);

      let rawCanvas = route?.params?.canvasData;
      if (!rawCanvas && storedId) {
        const cached = await AsyncStorage.getItem(`@stridenex_active_canvas_${storedId}`);
        if (cached) {
          rawCanvas = JSON.parse(cached);
        }
      }

      if (rawCanvas) {
        const items = rawCanvas.canvas_items || rawCanvas.data?.canvas_items;
        if (Array.isArray(items) && items.length > 0) {
          const newMap: Record<string, string[]> = {
            cs: [], vp: [], ch: [], cr: [], rs: [], ka: [], kr: [], kp: [], co: []
          };

          items.forEach((item: any) => {
            const blockName = (item.block_name || item.bmc_block || '').toLowerCase();
            const text = item.item_text || item.description;
            if (!text) return;

            let bId: string | null = null;
            if (blockName.includes('customer segment') || blockName.includes('customer')) bId = 'cs';
            else if (blockName.includes('value proposition') || blockName.includes('value')) bId = 'vp';
            else if (blockName.includes('channel')) bId = 'ch';
            else if (blockName.includes('relationship')) bId = 'cr';
            else if (blockName.includes('revenue')) bId = 'rs';
            else if (blockName.includes('activit')) bId = 'ka';
            else if (blockName.includes('resource')) bId = 'kr';
            else if (blockName.includes('partner')) bId = 'kp';
            else if (blockName.includes('cost')) bId = 'co';

            if (bId) {
              if (!newMap[bId].includes(text)) {
                newMap[bId].push(text);
              }
            }
          });

          const totalItems = Object.values(newMap).reduce((acc, arr) => acc + arr.length, 0);
          if (totalItems > 0) {
            setCanvasData(newMap);
            const canvasName = rawCanvas.canvas_name || rawCanvas.data?.canvas_name;
            if (canvasName) {
              setSavedStatus(`Synced from ${canvasName}`);
            }
          }
        }
      }
    } catch (e) {
      console.warn('Error loading canvas items into BusinessModelCanvasScreen:', e);
    }
  }, [route?.params?.ventureId, route?.params?.ventureName, route?.params?.canvasData]);

  useFocusEffect(
    useCallback(() => {
      loadCanvasDataFromParamsOrStorage();
    }, [loadCanvasDataFromParamsOrStorage])
  );

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 2500);
  };

  // Canvas completeness % matching HTML: Math.round(B.reduce((a,b)=>a+Math.min(d[b.id].length,3)/3,0)/9*100)
  const completeness = useMemo(() => {
    const sum = BLOCKS_CONFIG.reduce((acc, b) => {
      const items = canvasData[b.id] || [];
      return acc + Math.min(items.length, 3) / 3;
    }, 0);
    return Math.round((sum / 9) * 100);
  }, [canvasData]);

  // Missing detail blocks
  const missingDetail = useMemo(() => {
    return BLOCKS_CONFIG.filter((b) => (canvasData[b.id] || []).length < 2);
  }, [canvasData]);

  // AI review summary text matching HTML logic
  const reviewSummary = useMemo(() => {
    const cs = canvasData.cs || [];
    if (cs.length >= 3) {
      return 'Your value proposition is clear, but your customer segment is still broad. Consider separating small operators from medium-scale ones and validating each with its own interviews.';
    }
    return 'Your canvas is taking shape. Add more detail to the thinnest blocks, then test your customer segment and value proposition with real people.';
  }, [canvasData]);

  // Assumptions dynamically generated from actual entries matching HTML
  const assumptions = useMemo(() => {
    const list: string[] = [];
    const rs = canvasData.rs || [];
    const cs = canvasData.cs || [];
    const ch = canvasData.ch || [];
    const vp = canvasData.vp || [];
    const co = canvasData.co || [];

    if (rs[0]) list.push(`Customers will pay for “${rs[0]}”.`);
    if (cs[0] && ch[0]) list.push(`“${cs[0]}” can be reached through “${ch[0]}”.`);
    if (vp[0]) list.push(`“${vp[0]}” solves a problem painful enough to switch.`);
    if (co[0]) list.push(`Costs such as “${co[0]}” stay below revenue.`);

    return list;
  }, [canvasData]);

  // Save Canvas Action matching HTML
  const handleSaveCanvas = () => {
    const currentVerNum = versions[0] ? parseFloat(versions[0][0]) : 1.0;
    const nextVerNum = (currentVerNum + (isDirty ? 0.1 : 0)).toFixed(1);
    const newVer: [string, string, string] = [
      nextVerNum,
      'Just now',
      `Canvas saved · ${completeness}% complete`,
    ];

    setVersions([newVer, ...versions]);
    setIsDirty(false);
    setSavedStatus('Saved just now');
    showToast('Canvas saved');
  };

  // AI Suggestions Button Action: Opens the block with fewest entries (< 3)
  const handleAISuggestions = () => {
    const sparseBlock = BLOCKS_CONFIG.find((b) => (canvasData[b.id] || []).length < 3);
    if (sparseBlock) {
      openBlockPanel(sparseBlock.id);
      showToast(`Suggestions ready for ${sparseBlock.n}`);
    } else {
      showToast('All blocks look well filled — validate them with customers next');
    }
  };

  // Replay Story Action matching HTML: highlight blocks 1 to 9 in sequence
  const handleReplayStory = () => {
    showToast('Replaying story order 1 → 9');
    let idx = 0;
    const interval = setInterval(() => {
      if (idx < BLOCKS_CONFIG.length) {
        setReplayHighlightedId(BLOCKS_CONFIG[idx].id);
        idx++;
      } else {
        clearInterval(interval);
        setReplayHighlightedId(null);
      }
    }, 450);
  };

  // Open Block Edit Panel (Slide-over Modal)
  const openBlockPanel = (blockId: string) => {
    setActivePanelBlockId(blockId);
    setDraftEntries([...(canvasData[blockId] || [])]);
    setNewEntryText('');
  };

  // Save Block Changes
  const handleSaveBlockPanel = () => {
    if (!activePanelBlockId) return;
    const cleaned = draftEntries.map((x) => x.trim()).filter(Boolean);
    setCanvasData((prev) => ({
      ...prev,
      [activePanelBlockId]: cleaned,
    }));
    setActivePanelBlockId(null);
    setIsDirty(true);
    showToast('Block updated');
  };

  // Add Item inside Block Panel
  const handleAddDraftItem = () => {
    const text = newEntryText.trim();
    if (!text) return;
    if (!draftEntries.includes(text)) {
      setDraftEntries([...draftEntries, text]);
    }
    setNewEntryText('');
  };

  // Delete Item inside Block Panel
  const handleDeleteDraftItem = (index: number) => {
    setDraftEntries(draftEntries.filter((_, i) => i !== index));
  };

  // Add AI Suggestion Chip
  const handleAddSuggestion = (sug: string) => {
    if (!draftEntries.includes(sug)) {
      setDraftEntries([...draftEntries, sug]);
    }
  };

  // Export full plain text canvas matching HTML exportTxt()
  const exportText = useMemo(() => {
    let out = `${selectedVenture} — Business Model Canvas\n\n`;
    BLOCKS_CONFIG.forEach((b) => {
      out += `${b.num}. ${b.n}\n`;
      const items = canvasData[b.id] || [];
      if (items.length === 0) {
        out += ' - (No entries yet)\n';
      } else {
        items.forEach((item) => {
          out += ` - ${item}\n`;
        });
      }
      out += '\n';
    });
    return out;
  }, [selectedVenture, canvasData]);

  const activeBlockConfig = activePanelBlockId
    ? BLOCKS_CONFIG.find((b) => b.id === activePanelBlockId)
    : null;

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 100 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Header Section */}
        <View style={styles.header}>
          <Text style={styles.title}>Business Model Canvas</Text>
          <Text style={styles.subtitle}>
            Design and refine the business model behind your startup.
          </Text>

          {/* Top Controls Bar: Venture selector dropdown, Version tag, Save status */}
          <View style={styles.topControlsRow}>
            {/* Venture Dropdown */}
            <TouchableOpacity
              style={styles.ventureSelectorBtn}
              onPress={() => setShowVentureMenu(!showVentureMenu)}
              activeOpacity={0.7}
            >
              <Folder size={15} color="#0F0FBD" style={{ marginRight: 6 }} />
              <Text style={styles.ventureSelectorText}>{selectedVenture}</Text>
              <ChevronDown size={14} color="#64748B" style={{ marginLeft: 4 }} />
            </TouchableOpacity>

            <View style={styles.tag}>
              <Text style={styles.tagText}>Version {versions[0] ? versions[0][0] : '1.0'}</Text>
            </View>

            <Text style={[styles.saveStatusText, isDirty && styles.saveStatusDirty]}>
              {isDirty ? 'Unsaved changes' : savedStatus}
            </Text>
          </View>

          {/* Venture Selection Dropdown Menu */}
          {showVentureMenu && (
            <View style={styles.ventureDropdownMenu}>
              {ventures.map((ven) => (
                <TouchableOpacity
                  key={ven}
                  style={[
                    styles.ventureDropdownItem,
                    selectedVenture === ven && styles.ventureDropdownItemSelected,
                  ]}
                  onPress={() => {
                    setSelectedVenture(ven);
                    setShowVentureMenu(false);
                  }}
                >
                  <Text
                    style={[
                      styles.ventureDropdownText,
                      selectedVenture === ven && styles.ventureDropdownTextSelected,
                    ]}
                  >
                    {ven}
                  </Text>
                  {selectedVenture === ven && <Check size={14} color="#0F0FBD" />}
                </TouchableOpacity>
              ))}
            </View>
          )}

          {/* Action Buttons Bar: Save Canvas, Export, AI Suggestions, Replay story */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.actionButtonsRow}
          >
            <TouchableOpacity
              style={styles.primaryActionBtn}
              onPress={handleSaveCanvas}
              activeOpacity={0.8}
            >
              <Save size={15} color="#FFFFFF" strokeWidth={2.5} style={{ marginRight: 6 }} />
              <Text style={styles.primaryActionBtnText}>Save Canvas</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryActionBtn}
              onPress={() => setShowExportModal(true)}
              activeOpacity={0.7}
            >
              <Copy size={14} color="#0F172A" style={{ marginRight: 6 }} />
              <Text style={styles.secondaryActionBtnText}>Export</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryActionBtn}
              onPress={handleAISuggestions}
              activeOpacity={0.7}
            >
              <Sparkles size={14} color="#0F0FBD" style={{ marginRight: 6 }} />
              <Text style={styles.secondaryActionBtnText}>AI Suggestions</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryActionBtn}
              onPress={handleReplayStory}
              activeOpacity={0.7}
            >
              <ArrowRight size={14} color="#0F172A" style={{ marginRight: 6 }} />
              <Text style={styles.secondaryActionBtnText}>Replay story</Text>
            </TouchableOpacity>
          </ScrollView>

          {/* Guidance Note matching HTML */}
          <View style={styles.guidanceBox}>
            <Info size={15} color="#64748B" style={{ marginRight: 8, marginTop: 2, flexShrink: 0 }} />
            <Text style={styles.guidanceText}>
              Numbers show the story order from Discovery: 1→2 who & why · 3→4 reach & relate · 5 earn · 6→8 deliver · 9 sustain. Tap a block to edit.
            </Text>
          </View>
        </View>

        {/* 9 Canvas Blocks in Story Order */}
        <View style={styles.blocksList}>
          {BLOCKS_CONFIG.map((b) => {
            const items = canvasData[b.id] || [];
            const isHighlighted = replayHighlightedId === b.id;
            const IconComponent = b.icon;

            return (
              <TouchableOpacity
                key={b.id}
                style={[
                  styles.blockCard,
                  items.length > 0 && styles.blockCardFilled,
                  isHighlighted && styles.blockCardHighlighted,
                ]}
                onPress={() => openBlockPanel(b.id)}
                activeOpacity={0.85}
              >
                {/* Block Header */}
                <View style={styles.blockCardHeader}>
                  <View style={styles.blockHeaderLeft}>
                    <View style={[styles.blockNumBadge, isHighlighted && styles.blockNumBadgeHighlight]}>
                      <Text style={[styles.blockNumText, isHighlighted && styles.blockNumTextHighlight]}>
                        {b.num}
                      </Text>
                    </View>
                    <IconComponent size={16} color="#0F0FBD" style={{ marginRight: 6 }} />
                    <Text style={styles.blockTitle}>{b.n}</Text>
                  </View>

                  <View style={styles.blockHeaderRight}>
                    <View style={styles.countBadge}>
                      <Text style={styles.countBadgeText}>{items.length}</Text>
                    </View>
                    <Edit2 size={13} color="#94A3B8" style={{ marginLeft: 6 }} />
                  </View>
                </View>

                {/* Subtitle / Definition */}
                <Text style={styles.blockSubtitle}>{b.ex2}</Text>

                {/* Entries List */}
                <View style={styles.itemsContainer}>
                  {items.map((item, idx) => (
                    <View key={idx} style={styles.entryRow}>
                      <Text style={styles.entryText}>{item}</Text>
                    </View>
                  ))}
                </View>

                {/* AI suggestion pill if items < 3 */}
                {items.length < 3 && (
                  <View style={styles.aiSuggestionBadge}>
                    <Sparkles size={11} color="#C2410C" style={{ marginRight: 4 }} />
                    <Text style={styles.aiSuggestionBadgeText}>AI suggestion available</Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Stats & Review Cards Section Below Canvas */}
        <View style={styles.statsSection}>
          {/* 1. Canvas Completeness */}
          <View style={styles.statCard}>
            <Text style={styles.statCardTitle}>Canvas completeness</Text>
            <Text style={styles.statLargeNumber}>{completeness}%</Text>
            <View style={styles.progressBarBg}>
              <View style={[styles.progressBarFill, { width: `${completeness}%` }]} />
            </View>
            <Text style={styles.statSubtitle}>
              {missingDetail.length
                ? `Missing detail: ${missingDetail.map((b) => b.n).join(', ')}`
                : 'All blocks have at least two entries.'}
            </Text>
          </View>

          {/* 2. AI Review Summary */}
          <View style={styles.statCard}>
            <View style={styles.statCardTitleRow}>
              <Sparkles size={16} color="#0F0FBD" style={{ marginRight: 6 }} />
              <Text style={styles.statCardTitle}>AI review summary</Text>
            </View>
            <Text style={styles.statBodyText}>{reviewSummary}</Text>
          </View>

          {/* 3. Assumptions to Validate */}
          <View style={styles.statCard}>
            <Text style={styles.statCardTitle}>Assumptions to validate</Text>
            <View style={styles.assumptionsList}>
              {assumptions.map((ass, i) => (
                <View key={i} style={styles.assumptionItem}>
                  <Text style={styles.bulletDot}>•</Text>
                  <Text style={styles.assumptionText}>{ass}</Text>
                </View>
              ))}
            </View>
          </View>

          {/* 4. Version History */}
          <View style={styles.statCard}>
            <Text style={styles.statCardTitle}>Version history</Text>
            <View style={styles.versionsList}>
              {versions.map((ver, i) => (
                <View
                  key={i}
                  style={[
                    styles.versionRow,
                    i === versions.length - 1 && { borderBottomWidth: 0 },
                  ]}
                >
                  <View style={styles.versionTop}>
                    <Text style={styles.versionBold}>v{ver[0]}</Text>
                    <Text style={styles.versionTime}> · {ver[1]}</Text>
                  </View>
                  <Text style={styles.versionNote}>{ver[2]}</Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Floating Toast */}
      {toastMessage && (
        <View style={styles.toastContainer}>
          <Check size={16} color="#FFFFFF" strokeWidth={2.5} style={{ marginRight: 6 }} />
          <Text style={styles.toastText}>{toastMessage}</Text>
        </View>
      )}

      {/* Block Edit Panel (Slide-over Modal matching HTML) */}
      <Modal
        visible={!!activePanelBlockId}
        animationType="slide"
        transparent
        onRequestClose={() => setActivePanelBlockId(null)}
      >
        <TouchableOpacity
          style={styles.panelOverlay}
          activeOpacity={1}
          onPress={() => setActivePanelBlockId(null)}
        >
          <View style={styles.panelCard} onStartShouldSetResponder={() => true}>
            {activeBlockConfig && (
              <>
                {/* Panel Header */}
                <View style={styles.panelHeader}>
                  <View style={styles.panelHeaderBadge}>
                    <Text style={styles.panelHeaderBadgeText}>
                      Block {activeBlockConfig.num} of 9
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setActivePanelBlockId(null)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <X size={20} color="#64748B" />
                  </TouchableOpacity>
                </View>

                <Text style={styles.panelTitle}>{activeBlockConfig.n}</Text>
                <Text style={styles.panelSubtitle}>{activeBlockConfig.ex2}</Text>

                <ScrollView showsVerticalScrollIndicator={false} style={{ marginVertical: 12 }}>
                  {/* Entries Section */}
                  <Text style={styles.sectionHeading}>Entries</Text>
                  {draftEntries.length === 0 ? (
                    <Text style={styles.emptyEntriesText}>Nothing here yet.</Text>
                  ) : (
                    draftEntries.map((entry, idx) => (
                      <View key={idx} style={styles.draftItemRow}>
                        <TextInput
                          style={styles.draftItemInput}
                          value={entry}
                          onChangeText={(val) => {
                            const copy = [...draftEntries];
                            copy[idx] = val;
                            setDraftEntries(copy);
                          }}
                        />
                        <TouchableOpacity
                          style={styles.deleteDraftBtn}
                          onPress={() => handleDeleteDraftItem(idx)}
                        >
                          <X size={16} color="#EF4444" />
                        </TouchableOpacity>
                      </View>
                    ))
                  )}

                  {/* Add New Item Row */}
                  <View style={styles.addEntryRow}>
                    <TextInput
                      style={styles.addEntryInput}
                      placeholder="Add an item and press Enter"
                      placeholderTextColor="#94A3B8"
                      value={newEntryText}
                      onChangeText={setNewEntryText}
                      onSubmitEditing={handleAddDraftItem}
                    />
                    <TouchableOpacity
                      style={styles.addEntryBtn}
                      onPress={handleAddDraftItem}
                      activeOpacity={0.8}
                    >
                      <Plus size={15} color="#FFFFFF" strokeWidth={2.5} style={{ marginRight: 4 }} />
                      <Text style={styles.addEntryBtnText}>Add</Text>
                    </TouchableOpacity>
                  </View>

                  {/* Questions to think about */}
                  <Text style={[styles.sectionHeading, { marginTop: 16 }]}>
                    Questions to think about
                  </Text>
                  <View style={styles.questionsContainer}>
                    {activeBlockConfig.q.map((question, qi) => (
                      <View key={qi} style={styles.questionRow}>
                        <View style={styles.questionCircle}>
                          <Text style={styles.questionCircleText}>?</Text>
                        </View>
                        <Text style={styles.questionText}>{question}</Text>
                      </View>
                    ))}
                  </View>

                  {/* AI Suggestions Chips */}
                  <View style={[styles.sectionHeadingRow, { marginTop: 16 }]}>
                    <Sparkles size={14} color="#0F0FBD" style={{ marginRight: 6 }} />
                    <Text style={styles.sectionHeading}>AI suggestions</Text>
                  </View>

                  <View style={styles.chipsRow}>
                    {activeBlockConfig.sg
                      .filter((s) => !draftEntries.includes(s))
                      .map((sug, si) => (
                        <TouchableOpacity
                          key={si}
                          style={styles.suggestionChip}
                          onPress={() => handleAddSuggestion(sug)}
                          activeOpacity={0.7}
                        >
                          <Text style={styles.suggestionChipText}>+ {sug}</Text>
                        </TouchableOpacity>
                      ))}
                    {activeBlockConfig.sg.filter((s) => !draftEntries.includes(s)).length === 0 && (
                      <Text style={styles.allSuggestionsAddedText}>All suggestions added.</Text>
                    )}
                  </View>
                </ScrollView>

                {/* Panel Footer Actions */}
                <View style={styles.panelActions}>
                  <TouchableOpacity
                    style={styles.panelSaveBtn}
                    onPress={handleSaveBlockPanel}
                    activeOpacity={0.8}
                  >
                    <Text style={styles.panelSaveBtnText}>Save changes</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={styles.panelCancelBtn}
                    onPress={() => setActivePanelBlockId(null)}
                  >
                    <Text style={styles.panelCancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Export Canvas Modal matching HTML */}
      <Modal
        visible={showExportModal}
        animationType="fade"
        transparent
        onRequestClose={() => setShowExportModal(false)}
      >
        <TouchableOpacity
          style={styles.panelOverlay}
          activeOpacity={1}
          onPress={() => setShowExportModal(false)}
        >
          <View style={styles.exportCard} onStartShouldSetResponder={() => true}>
            <View style={styles.panelHeader}>
              <Text style={styles.panelTitle}>Export Canvas</Text>
              <TouchableOpacity onPress={() => setShowExportModal(false)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <TextInput
              style={styles.exportTextArea}
              multiline
              editable={false}
              value={exportText}
              textAlignVertical="top"
            />

            <View style={[styles.panelActions, { marginTop: 16 }]}>
              <TouchableOpacity
                style={styles.panelSaveBtn}
                onPress={() => {
                  setShowExportModal(false);
                  showToast('Canvas text ready to share');
                }}
                activeOpacity={0.8}
              >
                <Text style={styles.panelSaveBtnText}>Done</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.panelCancelBtn}
                onPress={() => setShowExportModal(false)}
              >
                <Text style={styles.panelCancelBtnText}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F6F6F8', // var(--bg) from HTML
  },
  container: {
    flex: 1,
    backgroundColor: '#F6F6F8',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 18,
  },
  header: {
    marginBottom: 14,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#0F172A', // var(--t)
    fontFamily: typography.fontFamily.display,
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B', // var(--t2)
    fontWeight: '500',
    marginTop: 4,
    lineHeight: 18,
  },
  topControlsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    flexWrap: 'wrap',
  },
  ventureSelectorBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 6,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  ventureSelectorText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  tag: {
    backgroundColor: '#EEF2FF', // var(--b) tag
    paddingVertical: 4,
    paddingHorizontal: 9,
    borderRadius: 99,
  },
  tagText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#0F0FBD',
  },
  saveStatusText: {
    fontSize: 12,
    color: '#64748B',
  },
  saveStatusDirty: {
    color: '#B45309', // amber for dirty
    fontWeight: '600',
  },
  ventureDropdownMenu: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    marginTop: 6,
    paddingVertical: 4,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  ventureDropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#F8FAFC',
  },
  ventureDropdownItemSelected: {
    backgroundColor: '#EEF2FF',
  },
  ventureDropdownText: {
    fontSize: 13,
    color: '#334155',
  },
  ventureDropdownTextSelected: {
    color: '#0F0FBD',
    fontWeight: '600',
  },
  actionButtonsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
    paddingBottom: 4,
  },
  primaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F0FBD', // var(--b)
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  primaryActionBtnText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 12,
  },
  secondaryActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  secondaryActionBtnText: {
    color: '#0F172A',
    fontWeight: '500',
    fontSize: 12,
  },
  guidanceBox: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    marginTop: 12,
  },
  guidanceText: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 18,
    flex: 1,
  },
  blocksList: {
    gap: 12,
  },
  blockCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    padding: 14,
    position: 'relative',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 3,
    elevation: 1,
  },
  blockCardFilled: {
    backgroundColor: '#FAFAFF', // .cell.fill from HTML
    borderColor: '#C7D2FE',
  },
  blockCardHighlighted: {
    borderColor: '#FF6B00',
    borderWidth: 2,
    shadowColor: '#FF6B00',
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  blockCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  blockHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  blockNumBadge: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#2E2ED9', // var(--b2)
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  blockNumBadgeHighlight: {
    backgroundColor: '#FF6B00',
  },
  blockNumText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  blockNumTextHighlight: {
    color: '#FFFFFF',
  },
  blockTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  blockHeaderRight: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  countBadge: {
    backgroundColor: '#F1F5F9',
    borderRadius: 99,
    paddingVertical: 1,
    paddingHorizontal: 7,
  },
  countBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#475569',
  },
  blockSubtitle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 4,
    marginBottom: 8,
  },
  itemsContainer: {
    marginTop: 4,
    gap: 5,
  },
  entryRow: {
    backgroundColor: '#F8FAFC',
    borderLeftWidth: 3,
    borderLeftColor: '#2E2ED9', // var(--b2) left border from HTML
    borderRadius: 7,
    paddingVertical: 6,
    paddingHorizontal: 9,
  },
  entryText: {
    fontSize: 12.5,
    color: '#0F172A',
    lineHeight: 18,
  },
  aiSuggestionBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    backgroundColor: '#FFF7ED', // .spk from HTML
    borderRadius: 99,
    paddingVertical: 3,
    paddingHorizontal: 8,
    marginTop: 8,
  },
  aiSuggestionBadgeText: {
    fontSize: 10.5,
    fontWeight: '600',
    color: '#C2410C',
  },
  statsSection: {
    marginTop: 20,
    gap: 14,
  },
  statCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 16,
    padding: 16,
  },
  statCardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  statCardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 6,
  },
  statLargeNumber: {
    fontSize: 30,
    fontWeight: '700',
    color: '#0F172A',
    marginVertical: 4,
  },
  progressBarBg: {
    height: 7,
    backgroundColor: '#F1F5F9',
    borderRadius: 99,
    overflow: 'hidden',
    marginVertical: 6,
  },
  progressBarFill: {
    height: '100%',
    backgroundColor: '#FF6B00',
    borderRadius: 99,
  },
  statSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  statBodyText: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 19,
  },
  assumptionsList: {
    gap: 6,
    marginTop: 4,
  },
  assumptionItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  bulletDot: {
    fontSize: 14,
    color: '#64748B',
    marginRight: 6,
    lineHeight: 19,
  },
  assumptionText: {
    fontSize: 12.5,
    color: '#475569',
    lineHeight: 19,
    flex: 1,
  },
  versionsList: {
    marginTop: 4,
  },
  versionRow: {
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  versionTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  versionBold: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  versionTime: {
    fontSize: 12,
    color: '#64748B',
  },
  versionNote: {
    fontSize: 12,
    color: '#475569',
    marginTop: 2,
  },
  toastContainer: {
    position: 'absolute',
    bottom: 24,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 12,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 8,
    zIndex: 100,
  },
  toastText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 13,
  },
  panelOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  panelCard: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    maxHeight: '85%',
  },
  exportCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    margin: 16,
    padding: 20,
    maxHeight: '80%',
    alignSelf: 'center',
    width: '92%',
  },
  panelHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  panelHeaderBadge: {
    backgroundColor: '#FFF7ED',
    paddingVertical: 3,
    paddingHorizontal: 8,
    borderRadius: 99,
  },
  panelHeaderBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#C2410C',
  },
  panelTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0F172A',
  },
  panelSubtitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  sectionHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 6,
  },
  sectionHeadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  emptyEntriesText: {
    fontSize: 13,
    color: '#94A3B8',
    marginVertical: 4,
  },
  draftItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  draftItemInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 7,
    fontSize: 13,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  deleteDraftBtn: {
    padding: 8,
    marginLeft: 4,
  },
  addEntryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 6,
  },
  addEntryInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },
  addEntryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F0FBD',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  addEntryBtnText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 12,
  },
  questionsContainer: {
    gap: 6,
  },
  questionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  questionCircle: {
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#EEF2FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 6,
    marginTop: 2,
  },
  questionCircleText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#0F0FBD',
  },
  questionText: {
    fontSize: 12,
    color: '#475569',
    flex: 1,
    lineHeight: 18,
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 4,
  },
  suggestionChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FDBA74',
    borderStyle: 'dashed',
    borderRadius: 99,
    paddingVertical: 5,
    paddingHorizontal: 10,
  },
  suggestionChipText: {
    fontSize: 11.5,
    fontWeight: '500',
    color: '#C2410C',
  },
  allSuggestionsAddedText: {
    fontSize: 12,
    color: '#64748B',
  },
  panelActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  panelSaveBtn: {
    flex: 1,
    backgroundColor: '#0F0FBD',
    paddingVertical: 10,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelSaveBtnText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 13,
  },
  panelCancelBtn: {
    paddingVertical: 10,
    paddingHorizontal: 18,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
  },
  panelCancelBtnText: {
    color: '#475569',
    fontWeight: '600',
    fontSize: 13,
  },
  exportTextArea: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 12,
    fontSize: 12,
    fontFamily: 'Courier',
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
    minHeight: 240,
    marginVertical: 12,
  },
});
