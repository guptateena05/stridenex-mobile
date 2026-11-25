import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  KeyboardAvoidingView,
  Platform
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Sparkles,
  Send,
  Bot,
  User,
  Lightbulb,
  FileText,
  CheckCircle2,
  Copy,
  ThumbsUp,
  MessageSquare
} from 'lucide-react-native';

interface Message {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  timestamp: string;
}

export const AICopilotScreen = ({ route }: any) => {
  const insets = useSafeAreaInsets();
  const initialTab = route?.params?.tab || 'chat';
  const [activeTab, setActiveTab] = useState<'coach' | 'deck' | 'chat'>(
    initialTab === 'coach' ? 'coach' : initialTab === 'deck' ? 'deck' : 'chat'
  );

  const [inputMessage, setInputMessage] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    {
      id: '1',
      sender: 'ai',
      text: 'Hello Arjun! I am your VentureLab AI Co-pilot. I have analyzed DairyConnect (Validation stage, 68/100 readiness score). What would you like to explore today?',
      timestamp: 'Just now',
    },
  ]);

  const promptSuggestions = [
    'How do I conduct a Mom-Test interview with a farmer?',
    'Review my Unique Value Proposition for DairyConnect',
    'Calculate unit economics: CAC vs Chiller lifetime',
    'Draft a 60-second elevator pitch for Seed investors',
  ];

  const handleSend = (textToSend?: string) => {
    const query = textToSend || inputMessage;
    if (!query.trim()) return;

    const userMsg: Message = {
      id: Date.now().toString(),
      sender: 'user',
      text: query.trim(),
      timestamp: 'Now',
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputMessage('');

    // Simulated Smart Founder AI response
    setTimeout(() => {
      let aiReply = "That's a vital strategic question for DairyConnect. Based on your current 18 interviews, farmers' primary friction is evening milk spoilage latency. I recommend formulating a specific test: offering 5 pilot farmers a guaranteed 4-hour chiller trial with automated fat-reading SMS alerts.";
      if (query.toLowerCase().includes('pitch') || query.toLowerCase().includes('elevator')) {
        aiReply = `"In rural South Asia, 80 million smallholder dairy farmers lose 18% of their milk yield to transit heat before it reaches processing plants—costing them Rs. 15,000 annually. DairyConnect provides solar-powered IoT micro-chillers at village collection points, chilling milk to under 4°C within 15 minutes of milking and automating instant direct bank payments. With 18 validated interviews and 14 paid pre-order deposits in Gujarat, we are building the decentralized cold-chain network for India's $355B dairy market."`;
      } else if (query.toLowerCase().includes('interview') || query.toLowerCase().includes('mom')) {
        aiReply = `Here are 3 Mom Test rules for your farmer interviews:\n1. Never ask "Would you buy a smart solar chiller?" (They will say yes to be polite).\n2. Instead ask: "When was the last time a batch of your milk was rejected? What happened and how much did it cost you?"\n3. Ask: "What did you do to try to solve it?" (If they didn't try to solve it, it's not a hair-on-fire problem).`;
      }

      const aiMsg: Message = {
        id: (Date.now() + 1).toString(),
        sender: 'ai',
        text: aiReply,
        timestamp: 'Just now',
      };
      setMessages((prev) => [...prev, aiMsg]);
    }, 600);
  };

  return (
    <KeyboardAvoidingView
      style={[styles.container, { paddingBottom: insets.bottom }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
    >
      {/* Top Sub-tabs */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'chat' && styles.tabBtnActive]}
          onPress={() => setActiveTab('chat')}
        >
          <Sparkles size={16} color={activeTab === 'chat' ? '#EA580C' : '#64748B'} />
          <Text style={[styles.tabText, activeTab === 'chat' && styles.tabTextActive]}>
            Chat Assistant
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'coach' && styles.tabBtnActive]}
          onPress={() => setActiveTab('coach')}
        >
          <Lightbulb size={16} color={activeTab === 'coach' ? '#EA580C' : '#64748B'} />
          <Text style={[styles.tabText, activeTab === 'coach' && styles.tabTextActive]}>
            Venture Coach
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'deck' && styles.tabBtnActive]}
          onPress={() => setActiveTab('deck')}
        >
          <FileText size={16} color={activeTab === 'deck' ? '#EA580C' : '#64748B'} />
          <Text style={[styles.tabText, activeTab === 'deck' && styles.tabTextActive]}>
            Pitch Deck AI
          </Text>
        </TouchableOpacity>
      </View>

      {/* TAB 1: INTERACTIVE CHAT */}
      {activeTab === 'chat' && (
        <View style={{ flex: 1 }}>
          <ScrollView
            style={styles.chatScroll}
            contentContainerStyle={styles.chatScrollContent}
            showsVerticalScrollIndicator={false}
          >
            {messages.map((m) => (
              <View
                key={m.id}
                style={[
                  styles.msgRow,
                  m.sender === 'user' ? styles.msgRowUser : styles.msgRowAi,
                ]}
              >
                {m.sender === 'ai' && (
                  <View style={styles.aiAvatar}>
                    <Sparkles size={16} color="#FFFFFF" />
                  </View>
                )}
                <View
                  style={[
                    styles.msgBubble,
                    m.sender === 'user' ? styles.msgBubbleUser : styles.msgBubbleAi,
                  ]}
                >
                  <Text
                    style={[
                      styles.msgText,
                      m.sender === 'user' ? styles.msgTextUser : styles.msgTextAi,
                    ]}
                  >
                    {m.text}
                  </Text>
                </View>
              </View>
            ))}

            {/* Prompt Chips */}
            <View style={styles.chipsSection}>
              <Text style={styles.chipsLabel}>Suggested Prompts:</Text>
              <View style={styles.chipsRow}>
                {promptSuggestions.map((p, idx) => (
                  <TouchableOpacity
                    key={idx}
                    style={styles.chip}
                    onPress={() => handleSend(p)}
                  >
                    <Text style={styles.chipText}>{p}</Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </ScrollView>

          {/* Bottom Chat Input */}
          <View style={styles.inputBar}>
            <TextInput
              style={styles.textInput}
              placeholder="Ask VentureLab AI anything about your venture..."
              placeholderTextColor="#94A3B8"
              value={inputMessage}
              onChangeText={setInputMessage}
              onSubmitEditing={() => handleSend()}
            />
            <TouchableOpacity style={styles.sendBtn} onPress={() => handleSend()}>
              <Send size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* TAB 2: VENTURE COACH GUIDES */}
      {activeTab === 'coach' && (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.heroBox}>
            <Text style={styles.heroTitle}>Strategic Startup Frameworks</Text>
            <Text style={styles.heroSub}>Curated founder modules tailored to your DairyConnect validation phase.</Text>
          </View>

          <View style={styles.coachCard}>
            <View style={styles.coachHeader}>
              <Lightbulb size={20} color="#EA580C" />
              <Text style={styles.coachTitle}>Falsifiable Hypothesis Generation</Text>
            </View>
            <Text style={styles.coachDesc}>
              A hypothesis is only useful if it can be proven false. Ensure every experiment defines: (1) Target persona, (2) Expected behavior, (3) Measurable threshold.
            </Text>
            <TouchableOpacity style={styles.coachBtn} onPress={() => { setActiveTab('chat'); handleSend('Help me generate 3 falsifiable hypotheses for DairyConnect'); }}>
              <Text style={styles.coachBtnText}>Generate with AI →</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.coachCard}>
            <View style={styles.coachHeader}>
              <CheckCircle2 size={20} color="#16A34A" />
              <Text style={styles.coachTitle}>Customer Interview Synthesis</Text>
            </View>
            <Text style={styles.coachDesc}>
              Convert raw farmer quotes into prioritized backlog items. Identify recurring emotional anchors (e.g. fear of income loss, pride in cattle health).
            </Text>
            <TouchableOpacity style={styles.coachBtn} onPress={() => { setActiveTab('chat'); handleSend('Analyze our customer interview findings'); }}>
              <Text style={styles.coachBtnText}>Synthesize Insights →</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      )}

      {/* TAB 3: PITCH DECK AI */}
      {activeTab === 'deck' && (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          <View style={styles.heroBox}>
            <Text style={styles.heroTitle}>10-Slide Seed Pitch Deck Generator</Text>
            <Text style={styles.heroSub}>Investor-ready narrative generated from your Lean Canvas & assessment data.</Text>
          </View>

          <View style={styles.deckSlideCard}>
            <Text style={styles.slideNumber}>SLIDE 1: PROBLEM</Text>
            <Text style={styles.slideTitle}>The $6.8B Rural Milk Heat Degradation Crisis</Text>
            <Text style={styles.slidePoints}>
              • 80M smallholder farmers lack decentralized cold storage within 30 minutes of milking.{'\n'}
              • 18% of morning/evening milk suffers spoilage or grade downgrade before reaching bulk collection hubs.{'\n'}
              • Annual income loss: Rs. 14,000 to Rs. 22,000 per farming household.
            </Text>
          </View>

          <View style={styles.deckSlideCard}>
            <Text style={styles.slideNumber}>SLIDE 2: SOLUTION</Text>
            <Text style={styles.slideTitle}>DairyConnect Decentralized Solar Chilling</Text>
            <Text style={styles.slidePoints}>
              • Solar-assisted IoT micro-chillers at village collection points.{'\n'}
              • Real-time temperature & fat telemetry with instant SMS pass-through.{'\n'}
              • Guaranteed Grade-A purity with direct escrow payment payout.
            </Text>
          </View>

          <TouchableOpacity
            style={styles.deckGenerateBtn}
            onPress={() => {
              setActiveTab('chat');
              handleSend('Generate full 10-slide Seed pitch deck for DairyConnect');
            }}
          >
            <Sparkles size={18} color="#FFFFFF" />
            <Text style={styles.deckGenerateBtnText}>Generate Full Deck Narrative</Text>
          </TouchableOpacity>
        </ScrollView>
      )}
    </KeyboardAvoidingView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 14,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabBtnActive: {
    borderBottomColor: '#EA580C',
    backgroundColor: '#FFF7ED',
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#64748B',
  },
  tabTextActive: {
    color: '#EA580C',
    fontWeight: '700',
  },
  chatScroll: {
    flex: 1,
  },
  chatScrollContent: {
    padding: 16,
    paddingBottom: 20,
  },
  msgRow: {
    flexDirection: 'row',
    marginBottom: 14,
    alignItems: 'flex-start',
    gap: 8,
  },
  msgRowAi: {
    justifyContent: 'flex-start',
  },
  msgRowUser: {
    justifyContent: 'flex-end',
  },
  aiAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#EA580C',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  msgBubble: {
    maxWidth: '82%',
    padding: 14,
    borderRadius: 16,
  },
  msgBubbleAi: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderTopLeftRadius: 4,
  },
  msgBubbleUser: {
    backgroundColor: '#EA580C',
    borderTopRightRadius: 4,
  },
  msgText: {
    fontSize: 13,
    lineHeight: 19,
  },
  msgTextAi: {
    color: '#0F172A',
  },
  msgTextUser: {
    color: '#FFFFFF',
    fontWeight: '500',
  },
  chipsSection: {
    marginTop: 16,
  },
  chipsLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 8,
  },
  chipsRow: {
    gap: 8,
  },
  chip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  chipText: {
    fontSize: 12,
    color: '#334155',
    fontWeight: '500',
  },
  inputBar: {
    flexDirection: 'row',
    padding: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    alignItems: 'center',
    gap: 8,
  },
  textInput: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 13,
    color: '#0F172A',
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EA580C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  heroBox: {
    backgroundColor: '#FFFFFF',
    padding: 16,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
  },
  heroTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
  },
  heroSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 3,
    lineHeight: 17,
  },
  coachCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 14,
  },
  coachHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  coachTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  coachDesc: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 19,
    marginBottom: 12,
  },
  coachBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFF7ED',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  coachBtnText: {
    color: '#EA580C',
    fontSize: 12,
    fontWeight: '700',
  },
  deckSlideCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 12,
  },
  slideNumber: {
    fontSize: 11,
    fontWeight: '800',
    color: '#EA580C',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  slideTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 8,
  },
  slidePoints: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 20,
  },
  deckGenerateBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#EA580C',
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 8,
  },
  deckGenerateBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 14,
  },
});
