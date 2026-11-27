import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets, SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import {
  Sparkles,
  Check,
  ArrowRight,
  ArrowLeft,
  X,
  Grid3x3,
  Info,
  Users,
  Gift,
  Megaphone,
  HeartHandshake,
  IndianRupee,
  Boxes,
  Wrench,
  Handshake,
  Receipt,
  ChevronLeft,
  ChevronDown,
  ChevronRight,
  Plus,
} from 'lucide-react-native';
import {
  getVentures,
  getStoryChapters,
  getVentureDetails,
  updateVenture,
  createBmcCanvas,
  ApiVenture,
  ApiStoryChapter,
  StoryAnswerPayloadItem,
  CanvasPayloadItem,
  CreateBmcCanvasPayload,
} from '../../../api/venture.services';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export type BmcBlockId = 'cs' | 'vp' | 'ch' | 'cr' | 'rs' | 'kr' | 'ka' | 'kp' | 'co';

export const createEmptyBlocks = (): Record<BmcBlockId, string[]> => ({
  cs: [],
  vp: [],
  ch: [],
  cr: [],
  rs: [],
  kr: [],
  ka: [],
  kp: [],
  co: [],
});

export const BLOCK_ID_TO_FULL_NAME: Record<BmcBlockId, string> = {
  cs: 'Customer Segments',
  vp: 'Value Propositions',
  ch: 'Channels',
  cr: 'Customer Relationships',
  rs: 'Revenue Streams',
  kr: 'Key Resources',
  ka: 'Key Activities',
  kp: 'Key Partnerships',
  co: 'Cost Structure',
};

export const mapBmcBlockToQuestionKey = (blockName: string): string => {
  const lower = (blockName || '').toLowerCase();
  if (lower.includes('customer segment') || lower.includes('customer')) return 'target_customers';
  if (lower.includes('value proposition') || lower.includes('value')) return 'proposed_solution';
  if (lower.includes('channel')) return 'distribution_channels';
  if (lower.includes('relationship')) return 'customer_relationships';
  if (lower.includes('revenue')) return 'revenue_streams';
  if (lower.includes('resource')) return 'key_resources';
  if (lower.includes('activit')) return 'key_activities';
  if (lower.includes('partner')) return 'key_partnerships';
  if (lower.includes('cost')) return 'cost_structure';
  return 'general_answer';
};

export interface BmcBlockMeta {
  id: BmcBlockId;
  number: number;
  name: string;
  shortName: string;
  wizardQuestion: string;
  wizardHint: string;
  guidingQuestions: string[];
  suggestions: string[];
  placeholder: string;
}

export const BMC_STORY_ORDER: BmcBlockId[] = ['cs', 'vp', 'ch', 'cr', 'rs', 'kr', 'ka', 'kp', 'co'];

export const BMC_BLOCKS: Record<BmcBlockId, BmcBlockMeta> = {
  cs: {
    id: 'cs',
    number: 1,
    name: 'Customer Segments',
    shortName: 'Customers',
    guidingQuestions: [
      'For whom are we creating value?',
      'Who are our most important early adopters?',
      'Is this a mass market, niche, or multi-sided platform?',
    ],
    suggestions: ['College students', 'Small business owners', 'Rural households', 'Working parents', 'First-time founders'],
    wizardQuestion: 'Who would be the first people to use your product?',
    wizardHint: 'Be specific. “Everyone” is not a customer — picture one real person.',
    placeholder: 'e.g. Small dairy farmers with 5–20 cattle',
  },
  vp: {
    id: 'vp',
    number: 2,
    name: 'Value Propositions',
    shortName: 'Value',
    guidingQuestions: [
      'What problem are we solving for the customer?',
      'Which customer needs are we satisfying?',
      'Why would they choose us over the alternative they use today?',
    ],
    suggestions: ['Saves time', 'Reduces cost', 'Works offline', 'Local language support', 'Fewer manual errors'],
    wizardQuestion: 'What changes for them once they use your solution?',
    wizardHint: 'Describe the outcome, not the feature list.',
    placeholder: 'e.g. Never miss a vaccination date again',
  },
  ch: {
    id: 'ch',
    number: 3,
    name: 'Channels',
    shortName: 'Channels',
    guidingQuestions: [
      'Through which channels do our customers want to be reached?',
      'Which channels are most cost-efficient for us?',
      'How do we deliver the product after purchase?',
    ],
    suggestions: ['WhatsApp groups', 'Campus ambassadors', 'Instagram', 'Local partner shops', 'Play Store'],
    wizardQuestion: 'Where will your first customers hear about you?',
    wizardHint: 'Think about where they already spend time.',
    placeholder: 'e.g. Village dairy cooperative meetings',
  },
  cr: {
    id: 'cr',
    number: 4,
    name: 'Customer Relationships',
    shortName: 'Relationships',
    guidingQuestions: [
      'What relationship does each segment expect from us?',
      'Is it self-service, personal assistance, or a community?',
      'How do we keep customers coming back?',
    ],
    suggestions: ['Self-service app', 'Personal onboarding', 'Community forum', 'WhatsApp support', 'Monthly check-ins'],
    wizardQuestion: 'How will you keep them coming back?',
    wizardHint: 'Retention beats acquisition for an early venture.',
    placeholder: 'e.g. Weekly SMS reminders with a human helpline',
  },
  rs: {
    id: 'rs',
    number: 5,
    name: 'Revenue Streams',
    shortName: 'Revenue',
    guidingQuestions: [
      'For what value are customers really willing to pay?',
      'How do they pay today for the alternative?',
      'Subscription, one-time, commission, or freemium?',
    ],
    suggestions: ['Monthly subscription', 'Freemium upgrade', 'Commission per sale', 'One-time licence', 'Sponsorships'],
    wizardQuestion: 'How will your venture earn money?',
    wizardHint: 'Start with one stream you can test this month.',
    placeholder: 'e.g. ₹99/month per farm',
  },
  kr: {
    id: 'kr',
    number: 6,
    name: 'Key Resources',
    shortName: 'Resources',
    guidingQuestions: [
      'What assets do our value propositions require?',
      'Which are physical, intellectual, human, or financial?',
      'What do we already have vs. need to acquire?',
    ],
    suggestions: ['Mobile app', 'Domain expertise', 'Founding team', 'Seed funding', 'Customer data'],
    wizardQuestion: 'What do you absolutely need to make this work?',
    wizardHint: 'People, tech, money, data — list the essentials only.',
    placeholder: 'e.g. Offline-first Android app',
  },
  ka: {
    id: 'ka',
    number: 7,
    name: 'Key Activities',
    shortName: 'Activities',
    guidingQuestions: [
      'What key activities do our value propositions require?',
      'What must we do every week to serve customers?',
      'Is it production, problem solving, or platform management?',
    ],
    suggestions: ['Product development', 'Customer onboarding', 'Field visits', 'Content creation', 'Partner management'],
    wizardQuestion: 'What will your team spend most of its time doing?',
    wizardHint: 'These are the verbs of your business.',
    placeholder: 'e.g. Onboarding farmers in person',
  },
  kp: {
    id: 'kp',
    number: 8,
    name: 'Key Partners',
    shortName: 'Partners',
    guidingQuestions: [
      'Who are our key partners and suppliers?',
      'Which key resources do we get from partners?',
      'Which activities do partners perform for us?',
    ],
    suggestions: ['College incubator', 'NGOs', 'Government schemes', 'Cloud provider', 'Distribution partners'],
    wizardQuestion: 'Who could help you get there faster?',
    wizardHint: 'Partners reduce risk or give you access you don’t have.',
    placeholder: 'e.g. District veterinary office',
  },
  co: {
    id: 'co',
    number: 9,
    name: 'Cost Structure',
    shortName: 'Costs',
    guidingQuestions: [
      'What are the most important costs in our model?',
      'Which key resources and activities are most expensive?',
      'Are we cost-driven or value-driven?',
    ],
    suggestions: ['Cloud hosting', 'Salaries', 'Marketing spend', 'Field travel', 'Legal & compliance'],
    wizardQuestion: 'What will it cost to keep this running?',
    wizardHint: 'Rough monthly numbers are fine at this stage.',
    placeholder: 'e.g. ₹8,000/month cloud + SMS',
  },
};

export const BMC_ACCENTS: Record<BmcBlockId, { soft: string; light: string; text: string }> = {
  kp: { soft: '#4F46E5', light: '#EEF2FF', text: '#4338CA' },
  ka: { soft: '#4F46E5', light: '#EEF2FF', text: '#4338CA' },
  kr: { soft: '#4F46E5', light: '#EEF2FF', text: '#4338CA' },
  vp: { soft: '#C2410C', light: '#FFF7ED', text: '#C2410C' },
  cr: { soft: '#059669', light: '#ECFDF5', text: '#047857' },
  ch: { soft: '#059669', light: '#ECFDF5', text: '#047857' },
  cs: { soft: '#059669', light: '#ECFDF5', text: '#047857' },
  co: { soft: '#475569', light: '#F1F5F9', text: '#334155' },
  rs: { soft: '#0F0FBD', light: '#EFF6FF', text: '#0F0FBD' },
};

export const mapBmcBlockNameToId = (name: string): BmcBlockId => {
  const lower = (name || '').toLowerCase();
  if (lower.includes('customer segment') || lower.includes('customer')) return 'cs';
  if (lower.includes('value proposition') || lower.includes('value')) return 'vp';
  if (lower.includes('channel')) return 'ch';
  if (lower.includes('relationship')) return 'cr';
  if (lower.includes('revenue')) return 'rs';
  if (lower.includes('resource')) return 'kr';
  if (lower.includes('activit')) return 'ka';
  if (lower.includes('partner')) return 'kp';
  if (lower.includes('cost')) return 'co';
  return 'cs';
};

export const parseChoiceChips = (chips: string | string[]): string[] => {
  if (Array.isArray(chips)) return chips;
  if (typeof chips === 'string') {
    try {
      const parsed = JSON.parse(chips);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      return chips.split(',').map((s) => s.trim().replace(/^["']|["']$/g, '')).filter(Boolean);
    }
  }
  return [];
};

const DEFAULT_STORY_CHAPTERS: ApiStoryChapter[] = [
  {
    name: 'VSC-1',
    chapter_number: 1,
    title: 'The Problem You Want to Solve',
    mapped_bmc_block: 'Customer Segments',
    is_mandatory: 1,
    mentor_prompt:
      'Who are the very first people who experience this problem most acutely, and how are they dealing with it today?',
    guidance_tip:
      "Focus on an identifiable, specific group rather than trying to appeal to 'everyone' right away.",
    default_choice_chips: [
      'College Students',
      'Small Dairy Farmers',
      'Local Retailers',
      'Freelancers',
      'First-time Car Owners',
    ],
  },
  {
    name: 'VSC-2',
    chapter_number: 2,
    title: 'Your Big Solution',
    mapped_bmc_block: 'Value Propositions',
    is_mandatory: 1,
    mentor_prompt:
      'If you could make one thing significantly easier, faster, or cheaper for these people, what would your product do?',
    guidance_tip:
      'Highlight the tangible transformation or outcome, not just a technical list of app features.',
    default_choice_chips: [
      'Automate manual records',
      'Save 5+ hours weekly',
      'Reduce operational errors',
      'Provide affordable on-demand access',
    ],
  },
  {
    name: 'VSC-3',
    chapter_number: 3,
    title: 'Meet Your First Customers',
    mapped_bmc_block: 'Channels',
    is_mandatory: 1,
    mentor_prompt:
      'How do you imagine your first 50 customers discovering you, and how will you support them when they need help?',
    guidance_tip:
      'Think about grassroots, high-touch channels (e.g. campus booths, direct outreach, WhatsApp community) before paid digital ads.',
    default_choice_chips: [
      'Campus Ambassador Network',
      'Direct Field Visits',
      'WhatsApp/Telegram Support Group',
      'Social Media Demos',
      'Industry Cooperative Partnerships',
    ],
  },
  {
    name: 'VSC-4',
    chapter_number: 4,
    title: 'How Will Your Idea Earn Money?',
    mapped_bmc_block: 'Revenue Streams',
    is_mandatory: 1,
    mentor_prompt:
      'What kind of pricing or payment model would feel convenient and fair for your customers to pay you?',
    guidance_tip:
      'Determine whether payment should be recurring (monthly subscription), per transaction, or a one-time product sale.',
    default_choice_chips: [
      'Monthly Subscription (₹199/mo)',
      'Per-Transaction Commission (2%)',
      'One-time Purchase',
      'Freemium with Pro Features',
      'Setup Fee + Maintenance',
    ],
  },
  {
    name: 'VSC-5',
    chapter_number: 5,
    title: 'What Do You Need to Make It Happen?',
    mapped_bmc_block: 'Key Activities',
    is_mandatory: 1,
    mentor_prompt:
      'What key activities must you execute behind the scenes, and what tech, tools, or physical assets are mandatory to launch?',
    guidance_tip:
      'List the non-negotiable core activities (e.g. app development, sourcing, supplier contracts) required to produce the MVP.',
    default_choice_chips: [
      'Mobile App / Web Platform',
      'Cloud Hosting Infrastructure',
      'Inventory / Raw Material Sourcing',
      'Payment Gateway Integration',
      'Field Operations',
    ],
  },
  {
    name: 'VSC-6',
    chapter_number: 6,
    title: 'Who Can Help You?',
    mapped_bmc_block: 'Key Partnerships',
    is_mandatory: 1,
    mentor_prompt:
      'Which external partners, suppliers, campus labs, or industry alliances could help you build or distribute your solution faster?',
    guidance_tip:
      'Partnerships reduce capital expenditure and help you leverage existing credibility and distribution networks.',
    default_choice_chips: [
      'Local Dairy / Farm Cooperatives',
      'College Incubation Center',
      'Software API Providers',
      'Logistics / Delivery Partners',
      'Industry Mentors',
    ],
  },
  {
    name: 'VSC-7',
    chapter_number: 7,
    title: 'What Will It Cost?',
    mapped_bmc_block: 'Cost Structure',
    is_mandatory: 1,
    mentor_prompt:
      'What will be your biggest fixed and recurring expenses while getting this startup off the ground?',
    guidance_tip:
      'Identify both one-time startup costs (domain, prototypes) and recurring monthly burn (hosting, marketing, operational tools).',
    default_choice_chips: [
      'Server & Cloud Database Costs',
      'Prototyping / Raw Materials',
      'Direct Marketing & Travel',
      'Software Tool Licenses',
      'Packaging & Delivery',
    ],
  },
];

const DISCOVERY_EXAMPLE = {
  rawIdea: 'Small dairy farmers lose money because they track livestock records, milk production, and vaccination dates manually on paper.',
  blocks: {
    cs: ['Small dairy farmers', 'Medium-scale dairy farms', 'Dairy cooperatives'],
    vp: ['Simplified dairy farm management', 'Automated vaccination reminders', 'Milk production tracking'],
    ch: ['Android mobile application', 'Dairy cooperatives', 'Farmer communities'],
    cr: ['In-app support', 'Farmer onboarding', 'WhatsApp assistance'],
    rs: ['Monthly subscription', 'Annual subscription', 'Cooperative partnerships'],
    kr: ['Mobile application', 'Cloud infrastructure', 'Veterinary knowledge base'],
    ka: ['Develop animal management software', 'Provide vaccination reminders', 'Generate milk production reports'],
    kp: ['Local dairy cooperatives', 'Veterinary clinics', 'Animal feed suppliers'],
    co: ['Application development', 'Cloud hosting', 'Customer support'],
  },
};

const RAW_STARTERS = [
  'People waste time on…',
  'It’s frustrating that…',
  'Small businesses struggle to…',
  'Students in my college can’t easily…',
];

export const MIN_RAW_CHARS = 10;

export const renderBlockIcon = (id: BmcBlockId, size = 16, color = '#64748B') => {
  switch (id) {
    case 'cs':
      return <Users size={size} color={color} />;
    case 'vp':
      return <Gift size={size} color={color} />;
    case 'ch':
      return <Megaphone size={size} color={color} />;
    case 'cr':
      return <HeartHandshake size={size} color={color} />;
    case 'rs':
      return <IndianRupee size={size} color={color} />;
    case 'kr':
      return <Boxes size={size} color={color} />;
    case 'ka':
      return <Wrench size={size} color={color} />;
    case 'kp':
      return <Handshake size={size} color={color} />;
    case 'co':
      return <Receipt size={size} color={color} />;
  }
};

const getStageTagStyles = (stage?: string) => {
  switch (stage) {
    case 'Story':
    case 'Validation':
      return { bg: '#FEF3C7', text: '#B45309' };
    case 'Ideation':
      return { bg: '#F3E8FF', text: '#6B21A8' };
    case 'Development':
    case 'Canvas':
      return { bg: '#DBEAFE', text: '#1E40AF' };
    case 'Launch':
    case 'Launch Ready':
      return { bg: '#DCFCE7', text: '#166534' };
    case 'Discovery':
    default:
      return { bg: '#F5F3FF', text: '#7C3AED' };
  }
};

export const IdeaDiscoveryScreen = ({ route }: any) => {
  const insets = useSafeAreaInsets();
  const navigation = useNavigation<any>();

  // Active venture info
  const [ventureList, setVentureList] = useState<ApiVenture[]>([]);
  const [currentVentureId, setCurrentVentureId] = useState<string>('');
  const [currentVentureName, setCurrentVentureName] = useState<string>('Test');
  const [currentVentureStage, setCurrentVentureStage] = useState<string>('Story');
  const [currentVentureTagline, setCurrentVentureTagline] = useState<string>('');
  const [currentVentureSector, setCurrentVentureSector] = useState<string>('');
  const [showVenturePicker, setShowVenturePicker] = useState<boolean>(false);
  const [submittingCanvas, setSubmittingCanvas] = useState<boolean>(false);

  // Story Chapters from API
  const [storyChapters, setStoryChapters] = useState<ApiStoryChapter[]>(DEFAULT_STORY_CHAPTERS);
  const [loadingChapters, setLoadingChapters] = useState<boolean>(false);

  // Discovery State
  const [blocksData, setBlocksData] = useState<Record<BmcBlockId, string[]>>({
    cs: [],
    vp: [],
    ch: [],
    cr: [],
    rs: [],
    kr: [],
    ka: [],
    kp: [],
    co: [],
  });

  // Selected Choice Chips tracked per block
  const [selectedChipsByBlock, setSelectedChipsByBlock] = useState<Record<BmcBlockId, string[]>>({
    cs: [],
    vp: [],
    ch: [],
    cr: [],
    rs: [],
    kr: [],
    ka: [],
    kp: [],
    co: [],
  });

  // Wizard state (1-based: Step 1 .. totalChapters, totalChapters + 1 = Finish)
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardStep, setWizardStep] = useState(1);
  const [itemDraft, setItemDraft] = useState('');

  // Storage key based on venture id
  const storageKey = useMemo(() => {
    return currentVentureId ? `@stridenex_discovery_${currentVentureId}` : '';
  }, [currentVentureId]);

  // Load venture answers from backend and sync with local storage
  const loadVentureAnswers = useCallback(async (activeId: string) => {
    if (!activeId) return;

    try {
      const details = await getVentureDetails(activeId);
      if (details) {
        if (details.venture_name) setCurrentVentureName(details.venture_name);
        if (details.tagline) setCurrentVentureTagline(details.tagline);
        if (details.industry_sector) setCurrentVentureSector(details.industry_sector);
        if (details.stage) setCurrentVentureStage(details.stage);

        if (Array.isArray(details.story_answers) && details.story_answers.length > 0) {
          const loadedBlocks: Record<BmcBlockId, string[]> = createEmptyBlocks();
          const loadedChips: Record<BmcBlockId, string[]> = createEmptyBlocks();

          details.story_answers.forEach((ans: any) => {
            const bId = mapBmcBlockNameToId(ans.mapped_bmc_block);
            if (ans.student_answer) {
              const parts = ans.student_answer.split(',').map((s: string) => s.trim()).filter(Boolean);
              loadedBlocks[bId] = [...new Set([...(loadedBlocks[bId] || []), ...parts])];
            }
            if (ans.selected_chips) {
              const chips = parseChoiceChips(ans.selected_chips);
              loadedChips[bId] = [...new Set([...(loadedChips[bId] || []), ...chips])];
              loadedBlocks[bId] = [...new Set([...(loadedBlocks[bId] || []), ...chips])];
            }
          });

          setBlocksData(loadedBlocks);
          setSelectedChipsByBlock(loadedChips);

          // Update local cache for this specific venture
          await AsyncStorage.setItem(
            `@stridenex_discovery_${activeId}`,
            JSON.stringify({ blocks: loadedBlocks, selectedChips: loadedChips })
          );
          return;
        }
      }
    } catch (detailErr) {
      console.log('Error fetching active venture details:', detailErr);
    }

    // If backend has no answers for this venture (e.g. newly created venture):
    // Check if there is local draft storage specifically for this venture
    try {
      const raw = await AsyncStorage.getItem(`@stridenex_discovery_${activeId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.blocks && Object.values(parsed.blocks).some((arr: any) => Array.isArray(arr) && arr.length > 0)) {
          setBlocksData(parsed.blocks);
          setSelectedChipsByBlock(parsed.selectedChips || createEmptyBlocks());
          return;
        }
      }
    } catch (err) {
      // ignore
    }

    // Brand new venture with no answers -> Reset to completely empty!
    setBlocksData(createEmptyBlocks());
    setSelectedChipsByBlock(createEmptyBlocks());
  }, []);

  // Load ventures and active venture
  const loadActiveVenture = useCallback(async () => {
    try {
      const storedId = (route?.params?.ventureId) || (await AsyncStorage.getItem('activeVentureId'));
      const storedName = (route?.params?.ventureName) || (await AsyncStorage.getItem('activeVentureName'));
      if (storedId) setCurrentVentureId(storedId);
      if (storedName) setCurrentVentureName(storedName);

      const resp = await getVentures();
      let matchedVenture: ApiVenture | undefined;

      if (Array.isArray(resp) && resp.length > 0) {
        setVentureList(resp);
        matchedVenture = resp.find((v: ApiVenture) => v.name === storedId);
        if (matchedVenture) {
          setCurrentVentureName(matchedVenture.venture_name || matchedVenture.name);
          setCurrentVentureStage(matchedVenture.stage || 'Story');
          if (matchedVenture.tagline) setCurrentVentureTagline(matchedVenture.tagline);
          if (matchedVenture.industry_sector) setCurrentVentureSector(matchedVenture.industry_sector);
        } else {
          const first = resp[0];
          matchedVenture = first;
          setCurrentVentureId(first.name);
          setCurrentVentureName(first.venture_name || first.name);
          setCurrentVentureStage(first.stage || 'Story');
          if (first.tagline) setCurrentVentureTagline(first.tagline);
          if (first.industry_sector) setCurrentVentureSector(first.industry_sector);
          await AsyncStorage.setItem('activeVentureId', first.name);
          await AsyncStorage.setItem('activeVentureName', first.venture_name || first.name);
        }
      }

      const activeId = matchedVenture?.name || storedId;
      if (activeId) {
        await loadVentureAnswers(activeId);
      }
    } catch (err) {
      console.warn('Error loading venture info in Idea Discovery:', err);
    }
  }, [route?.params?.ventureId, route?.params?.ventureName, loadVentureAnswers]);

  // Fetch story chapters from backend API
  const loadStoryChapters = useCallback(async () => {
    try {
      setLoadingChapters(true);
      const chapters = await getStoryChapters();
      if (Array.isArray(chapters) && chapters.length > 0) {
        setStoryChapters(chapters);
      }
    } catch (err) {
      console.warn('Error loading story chapters from API:', err);
    } finally {
      setLoadingChapters(false);
    }
  }, []);

  // Load saved discovery data for the current venture
  const loadDiscoveryData = useCallback(async () => {
    if (!storageKey) return;
    try {
      const raw = await AsyncStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed.blocks) setBlocksData(parsed.blocks);
        if (parsed.selectedChips) setSelectedChipsByBlock(parsed.selectedChips);
      } else {
        setBlocksData(createEmptyBlocks());
        setSelectedChipsByBlock(createEmptyBlocks());
      }
    } catch (err) {
      console.warn('Error loading discovery data:', err);
    }
  }, [storageKey]);

  // Save discovery data to storage
  const saveDiscoveryData = useCallback(
    async (
      updatedBlocks: Record<BmcBlockId, string[]>,
      updatedChips?: Record<BmcBlockId, string[]>
    ) => {
      if (!storageKey) return;
      try {
        await AsyncStorage.setItem(
          storageKey,
          JSON.stringify({
            blocks: updatedBlocks,
            selectedChips: updatedChips || selectedChipsByBlock,
          })
        );
      } catch (err) {
        console.warn('Error saving discovery data:', err);
      }
    },
    [storageKey, selectedChipsByBlock]
  );

  useFocusEffect(
    useCallback(() => {
      loadActiveVenture();
      loadStoryChapters();
    }, [loadActiveVenture, loadStoryChapters])
  );

  useEffect(() => {
    if (storageKey) {
      loadDiscoveryData();
    }
  }, [storageKey, loadDiscoveryData]);

  // Switch active venture
  const handleSelectVenture = async (venture: ApiVenture) => {
    setShowVenturePicker(false);
    setCurrentVentureId(venture.name);
    setCurrentVentureName(venture.venture_name || venture.name);
    setCurrentVentureStage(venture.stage || 'Story');
    if (venture.tagline) setCurrentVentureTagline(venture.tagline);
    if (venture.industry_sector) setCurrentVentureSector(venture.industry_sector);
    await AsyncStorage.setItem('activeVentureId', venture.name);
    await AsyncStorage.setItem('activeVentureName', venture.venture_name || venture.name);

    // Immediately reset answers to clean slate, then load selected venture's data
    setBlocksData(createEmptyBlocks());
    setSelectedChipsByBlock(createEmptyBlocks());
    setWizardStep(1);
    await loadVentureAnswers(venture.name);
  };

  // Steps total: 1..totalChapters = Story Chapters from API, lastStep = totalChapters + 1 = Finish · The Full Story
  const totalChapters = storyChapters.length;
  const lastStep = totalChapters + 1;

  // Helper to map step index (1-based) to chapter and BMC block
  const getChapterForStep = (s: number): ApiStoryChapter | null => {
    if (s >= 1 && s <= totalChapters) {
      return storyChapters[s - 1] || null;
    }
    return null;
  };

  const getBmcBlockForStep = (s: number): BmcBlockId | null => {
    const chapter = getChapterForStep(s);
    if (chapter) {
      return mapBmcBlockNameToId(chapter.mapped_bmc_block);
    }
    return null;
  };

  const getStepTitle = (s: number): string => {
    if (s === lastStep) return 'The Full Story';
    const ch = getChapterForStep(s);
    return ch ? ch.title : '';
  };

  // Step completion logic (1-based)
  const isStepDone = (s: number): boolean => {
    if (s === lastStep) {
      return storyChapters.every((ch) => {
        const b = mapBmcBlockNameToId(ch.mapped_bmc_block);
        return (blocksData[b]?.length || 0) > 0;
      });
    }
    const block = getBmcBlockForStep(s);
    return block ? (blocksData[block]?.length || 0) > 0 : false;
  };

  // Furthest step reachable (starts at 1)
  const reach = useMemo(() => {
    for (let s = 1; s <= totalChapters; s++) {
      if (!isStepDone(s)) return s;
    }
    return lastStep;
  }, [blocksData, storyChapters, totalChapters, lastStep]);

  // Clarity percentage based on completed story chapters
  const completedChaptersCount = useMemo(() => {
    return storyChapters.filter((ch) => {
      const b = mapBmcBlockNameToId(ch.mapped_bmc_block);
      return (blocksData[b]?.length || 0) > 0;
    }).length;
  }, [storyChapters, blocksData]);

  const clarity = useMemo(() => {
    if (totalChapters === 0) return 0;
    return Math.min(100, Math.round((completedChaptersCount / totalChapters) * 100));
  }, [completedChaptersCount, totalChapters]);

  const started = completedChaptersCount > 0;

  const openAt = (s: number) => {
    setWizardStep(Math.max(1, Math.min(s, reach)));
    setItemDraft('');
    setWizardOpen(true);
  };

  // Helper to build story_answers payload matching user's exact specification
  const buildStoryAnswers = (
    blocks = blocksData,
    chips = selectedChipsByBlock
  ): StoryAnswerPayloadItem[] => {
    const answers: StoryAnswerPayloadItem[] = [];

    storyChapters.forEach((ch) => {
      const blockId = mapBmcBlockNameToId(ch.mapped_bmc_block);
      const items = blocks[blockId] || [];
      const selChips = chips[blockId] || [];

      if (items.length > 0 || selChips.length > 0) {
        answers.push({
          chapter_number: ch.chapter_number,
          chapter_ref: ch.name,
          question_key: (ch as any).question_key || mapBmcBlockToQuestionKey(ch.mapped_bmc_block),
          mapped_bmc_block: ch.mapped_bmc_block,
          student_answer: items.join(', '),
          selected_chips: JSON.stringify(selChips),
          synced_to_canvas: 1,
        });
      }
    });

    return answers;
  };

  // Save current step answer to backend via update_venture
  const saveStepAnswerToBackend = async (
    stepNum: number,
    currentBlocks = blocksData,
    currentChips = selectedChipsByBlock
  ) => {
    if (!currentVentureId) return;
    try {
      const answers = buildStoryAnswers(currentBlocks, currentChips);
      if (answers.length === 0) return;

      const progress = Math.min(
        100,
        Math.round((completedChaptersCount / totalChapters) * 100)
      );

      await updateVenture({
        name: currentVentureId,
        venture_name: currentVentureName,
        tagline: currentVentureTagline || null,
        stage: 'Story',
        status: 'Active',
        industry_sector: currentVentureSector || null,
        overall_progress: progress,
        active_canvas: '',
        active_template: '',
        story_answers: answers,
      });
    } catch (err) {
      console.warn(`Error auto-saving step ${stepNum} answer:`, err);
    }
  };

  const handleAddCanvasItem = (blockId: BmcBlockId, text: string, isChip = false) => {
    const trimmed = text.trim();
    if (!trimmed) return;

    let nextBlocks = blocksData;
    let nextChips = selectedChipsByBlock;

    setBlocksData((prev) => {
      const cur = prev[blockId] || [];
      if (cur.includes(trimmed)) return prev;
      nextBlocks = { ...prev, [blockId]: [...cur, trimmed] };
      return nextBlocks;
    });

    if (isChip) {
      setSelectedChipsByBlock((prev) => {
        const cur = prev[blockId] || [];
        if (cur.includes(trimmed)) return prev;
        nextChips = { ...prev, [blockId]: [...cur, trimmed] };
        return nextChips;
      });
    }

    saveDiscoveryData(nextBlocks, nextChips);
    setItemDraft('');
  };

  const handleRemoveCanvasItem = (blockId: BmcBlockId, index: number) => {
    setBlocksData((prev) => {
      const cur = prev[blockId] || [];
      const itemToRemove = cur[index];
      const nextList = cur.filter((_, idx) => idx !== index);
      const next = { ...prev, [blockId]: nextList };

      if (itemToRemove) {
        setSelectedChipsByBlock((chipPrev) => {
          const chipCur = chipPrev[blockId] || [];
          const nextChips = chipCur.filter((c) => c !== itemToRemove);
          const nextChipState = { ...chipPrev, [blockId]: nextChips };
          saveDiscoveryData(next, nextChipState);
          return nextChipState;
        });
      } else {
        saveDiscoveryData(next, selectedChipsByBlock);
      }
      return next;
    });
  };

  const handleLoadExample = () => {
    setBlocksData(DISCOVERY_EXAMPLE.blocks);
    saveDiscoveryData(DISCOVERY_EXAMPLE.blocks);
    Alert.alert('Example Loaded', 'Loaded DairyConnect example. Turn the page to review each block.');
  };

  // Build canvas & finalize story answers via update_venture and create_bmc_canvas
  const handleBuildCanvas = async () => {
    if (!currentVentureId) {
      Alert.alert('No Venture', 'Please select a venture before building canvas.');
      return;
    }

    try {
      setSubmittingCanvas(true);

      // 1. Prepare all story answers
      const allStoryAnswers = buildStoryAnswers();

      // 2. Call update_venture with all story_answers on the last step
      try {
        await updateVenture({
          name: currentVentureId,
          venture_name: currentVentureName,
          tagline: currentVentureTagline || null,
          stage: 'Story',
          status: 'Active',
          industry_sector: currentVentureSector || null,
          overall_progress: 100,
          active_canvas: '',
          active_template: '',
          story_answers: allStoryAnswers,
        });
      } catch (updateErr) {
        console.warn('Update venture story answers error:', updateErr);
      }

      // 3. Build canvas items for create_bmc_canvas
      const canvasItems: CanvasPayloadItem[] = [];

      let itemIndex = 0;
      Object.entries(blocksData).forEach(([blockId, items]) => {
        const fullBlockName = BLOCK_ID_TO_FULL_NAME[blockId as BmcBlockId] || blockId;
        items.forEach((itemText) => {
          if (itemText && itemText.trim()) {
            canvasItems.push({
              block_name: fullBlockName, // Matches Frappe Venture BMC Item doctype field
              bmc_block: fullBlockName,  // Included for compatibility
              item_text: itemText.trim(),
              description: itemText.trim(),
              is_assumption: 1,
              source_type: 'Story_Builder',
              order_index: itemIndex++,
            });
          }
        });
      });

      // 4. Call create_bmc_canvas
      const canvasPayload: CreateBmcCanvasPayload = {
        venture: currentVentureId,
        is_active: 1,
        canvas_items: canvasItems,
      };

      const canvasRes = await createBmcCanvas(canvasPayload);
      console.log('BMC Canvas response:', canvasRes);

      // Extract canvas_name matching Frappe response structure
      const newCanvasName =
        canvasRes?.canvas_name ||
        canvasRes?.data?.canvas_name ||
        canvasRes?.message?.data?.canvas_name ||
        canvasRes?.name ||
        canvasRes?.data?.name ||
        `BMC-${currentVentureId}-V1`;

      if (newCanvasName) {
        try {
          await updateVenture({
            name: currentVentureId,
            active_canvas: newCanvasName,
            stage: 'Canvas',
          });
          await AsyncStorage.setItem('activeCanvasName', newCanvasName);
        } catch (linkErr) {
          console.warn('Error linking canvas to venture:', linkErr);
        }
      }

      // Persist canvas response in storage for BusinessModelCanvasScreen
      try {
        await AsyncStorage.setItem(
          `@stridenex_active_canvas_${currentVentureId}`,
          JSON.stringify(canvasRes)
        );
      } catch {}

      Alert.alert(
        'Canvas Created!',
        `Your Business Model Canvas (${newCanvasName}) has been created successfully from your story answers.`,
        [
          {
            text: 'View Canvas',
            onPress: () => {
              setWizardOpen(false);
              const parent = navigation.getParent();
              if (parent) {
                parent.navigate('ModuleTabs', {
                  screen: 'Canvas',
                  params: {
                    ventureId: currentVentureId,
                    ventureName: currentVentureName,
                    canvasName: newCanvasName,
                    canvasData: canvasRes,
                  },
                });
              } else {
                navigation.navigate('Canvas', {
                  ventureId: currentVentureId,
                  ventureName: currentVentureName,
                  canvasName: newCanvasName,
                  canvasData: canvasRes,
                });
              }
            },
          },
        ]
      );
    } catch (err: any) {
      console.error('Error creating BMC canvas:', err);
      Alert.alert(
        'Notice',
        'Story answers saved. Proceeding to Business Model Canvas.',
        [
          {
            text: 'Continue',
            onPress: () => {
              setWizardOpen(false);
              const parent = navigation.getParent();
              if (parent) {
                parent.navigate('ModuleTabs', {
                  screen: 'Canvas',
                  params: {
                    ventureId: currentVentureId,
                    ventureName: currentVentureName,
                  },
                });
              } else {
                navigation.navigate('Canvas', {
                  ventureId: currentVentureId,
                  ventureName: currentVentureName,
                });
              }
            },
          },
        ]
      );
    } finally {
      setSubmittingCanvas(false);
    }
  };

  // Active step info for the Wizard Modal
  const currentChapter = getChapterForStep(wizardStep);
  const currentBlockId = getBmcBlockForStep(wizardStep);
  const currentBlockMeta = currentBlockId ? BMC_BLOCKS[currentBlockId] : null;
  const currentBlockItems = currentBlockId ? blocksData[currentBlockId] || [] : [];
  const currentChoiceChips = currentChapter ? parseChoiceChips(currentChapter.default_choice_chips) : (currentBlockMeta?.suggestions || []);
  const canAdvance = isStepDone(wizardStep);

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 90 }]}
        showsVerticalScrollIndicator={false}
      >
        {/* Top Breadcrumb & Venture Switcher matching Web */}
        <View style={styles.breadcrumbBar}>
          <TouchableOpacity
            style={styles.backBtn}
            onPress={() => {
              const parent = navigation.getParent();
              if (parent) {
                parent.navigate('ModuleTabs', { screen: 'My Ventures' });
              } else {
                navigation.goBack();
              }
            }}
          >
            <ChevronLeft size={16} color="#0F172A" />
            <Text style={styles.backBtnText}>Back to StrideNex</Text>
          </TouchableOpacity>

          <View style={styles.breadcrumbRightRow}>
            <Text style={styles.breadcrumbPathText}>
              StrideNex / VentureLab / <Text style={styles.breadcrumbActiveText}>Idea Discovery</Text>
            </Text>

            {/* Venture Pill Selector */}
            <TouchableOpacity
              style={styles.venturePill}
              onPress={() => setShowVenturePicker(true)}
              activeOpacity={0.8}
            >
              <View style={styles.ventureAvatar}>
                <Text style={styles.ventureAvatarText}>
                  {currentVentureName.trim().charAt(0).toUpperCase() || 'V'}
                </Text>
              </View>
              <Text style={styles.venturePillName} numberOfLines={1}>
                {currentVentureName}
              </Text>
              <View style={[styles.stageTag, { backgroundColor: getStageTagStyles(currentVentureStage).bg }]}>
                <Text style={[styles.stageTagText, { color: getStageTagStyles(currentVentureStage).text }]}>
                  {currentVentureStage}
                </Text>
              </View>
              <ChevronDown size={14} color="#64748B" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Page Header matching Web */}
        <View style={styles.pageHeader}>
          <View style={styles.pageHeaderLeft}>
            <Text style={styles.pageTitle}>Discover Your Startup Idea</Text>
            <Text style={styles.pageSubtitle}>
              Turn your venture story into a Business Model Canvas — one focused question at a time.
            </Text>
          </View>

          <TouchableOpacity
            style={styles.primaryOrangeBtn}
            onPress={() => openAt(started ? reach : 1)}
            activeOpacity={0.85}
          >
            <Text style={styles.primaryOrangeBtnText}>
              {started ? 'Continue discovery' : 'Start guided discovery'}
            </Text>
            <ArrowRight size={16} color="#FFFFFF" style={{ marginLeft: 6 }} />
          </TouchableOpacity>
        </View>

        {/* 2 Main Cards: Stacked for Mobile */}
        <View style={styles.cardsContainer}>
          {/* Card 1: Your guided path */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>Your guided path</Text>
              <View style={styles.clarityPill}>
                <Text style={styles.clarityPillText}>{clarity}% clarity</Text>
              </View>
            </View>
            <Text style={styles.cardSubtitle}>
              {storyChapters.length > 0
                ? `${storyChapters.length} short chapters take you through your venture story to a complete canvas.`
                : 'Short chapters take you through your venture story to a complete canvas.'}
            </Text>

            <View style={styles.stepsList}>
              {storyChapters.map((ch, idx) => {
                const s = idx + 1;
                const done = isStepDone(s);
                const isCurrent = s === reach && !done;
                const locked = s > reach;
                const block = mapBmcBlockNameToId(ch.mapped_bmc_block);
                const count = blocksData[block]?.length || 0;

                return (
                  <TouchableOpacity
                    key={ch.name || s}
                    style={[styles.stepRow, locked && styles.stepRowDisabled]}
                    disabled={locked}
                    onPress={() => openAt(s)}
                    activeOpacity={0.7}
                  >
                    <View
                      style={[
                        styles.stepCircle,
                        done
                          ? styles.stepCircleDone
                          : isCurrent
                          ? styles.stepCircleCurrent
                          : styles.stepCircleLocked,
                      ]}
                    >
                      {done ? (
                        <Check size={14} color="#FFFFFF" strokeWidth={3} />
                      ) : (
                        <Text
                          style={[
                            styles.stepCircleNum,
                            isCurrent && styles.stepCircleNumCurrent,
                          ]}
                        >
                          {ch.chapter_number || s}
                        </Text>
                      )}
                    </View>

                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Text style={styles.stepTitleText} numberOfLines={1}>
                        <Text style={styles.stepTitleBold}>
                          Step {ch.chapter_number || s}
                        </Text>{' '}
                        · {ch.title}
                      </Text>
                    </View>

                    <Text style={styles.stepCountText}>{count}</Text>
                  </TouchableOpacity>
                );
              })}

              {/* Finish · The Full Story */}
              {(() => {
                const finishStep = totalChapters + 1;
                const allDone = completedChaptersCount === totalChapters && totalChapters > 0;
                const isCurrent = reach === finishStep;
                const locked = reach < finishStep;

                return (
                  <TouchableOpacity
                    key="finish"
                    style={[styles.stepRow, locked && styles.stepRowDisabled]}
                    disabled={locked}
                    onPress={() => openAt(finishStep)}
                    activeOpacity={0.7}
                  >
                    <View
                      style={[
                        styles.stepCircle,
                        allDone
                          ? styles.stepCircleDone
                          : isCurrent
                          ? styles.stepCircleCurrent
                          : styles.stepCircleLocked,
                      ]}
                    >
                      {allDone ? (
                        <Check size={14} color="#FFFFFF" strokeWidth={3} />
                      ) : (
                        <Text
                          style={[
                            styles.stepCircleNum,
                            isCurrent && styles.stepCircleNumCurrent,
                          ]}
                        >
                          {finishStep}
                        </Text>
                      )}
                    </View>

                    <View style={{ flex: 1, marginRight: 8 }}>
                      <Text style={styles.stepTitleText} numberOfLines={1}>
                        <Text style={styles.stepTitleBold}>Finish</Text> · The Full Story
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })()}
            </View>
          </View>

          {/* Card 2: Your canvas is unfolding */}
          <View style={styles.card}>
            <View style={styles.cardHeaderRow}>
              <View style={styles.titleWithIconRow}>
                <Sparkles size={18} color="#FF6B00" />
                <Text style={styles.cardTitle}>Your canvas is unfolding</Text>
              </View>
            </View>
            <Text style={styles.cardSubtitle}>
              Each answer lights up a block of your business model.
            </Text>

            {/* Osterwalder Mini Grid (10-column layout) */}
            <View style={styles.miniBmcGridContainer}>
              {/* Top 5 columns */}
              <View style={styles.miniBmcTopRow}>
                {/* Col 1: Key Partners (kp) */}
                <TouchableOpacity
                  style={[
                    styles.miniBmcCell,
                    blocksData.kp.length > 0
                      ? { backgroundColor: BMC_ACCENTS.kp.soft }
                      : styles.miniBmcCellUnlit,
                  ]}
                  onPress={() => {
                    const idx = storyChapters.findIndex(
                      (ch) => mapBmcBlockNameToId(ch.mapped_bmc_block) === 'kp'
                    );
                    openAt(idx >= 0 ? idx + 1 : 1);
                  }}
                  activeOpacity={0.8}
                >
                  <Handshake
                    size={14}
                    color={blocksData.kp.length > 0 ? '#FFFFFF' : '#64748B'}
                    opacity={blocksData.kp.length > 0 ? 1 : 0.6}
                  />
                  <View style={styles.miniBmcCellBottom}>
                    <Text
                      style={[
                        styles.miniBmcCellName,
                        blocksData.kp.length > 0 && styles.miniBmcCellNameLit,
                      ]}
                      numberOfLines={1}
                    >
                      Partners
                    </Text>
                    {blocksData.kp.length > 0 && (
                      <Text style={styles.miniBmcCellCount}>{blocksData.kp.length}</Text>
                    )}
                  </View>
                </TouchableOpacity>

                {/* Col 2: Activities (ka) top, Resources (kr) bottom */}
                <View style={styles.miniBmcColSplit}>
                  <TouchableOpacity
                    style={[
                      styles.miniBmcCell,
                      blocksData.ka.length > 0
                        ? { backgroundColor: BMC_ACCENTS.ka.soft }
                        : styles.miniBmcCellUnlit,
                    ]}
                    onPress={() => {
                      const idx = storyChapters.findIndex(
                        (ch) => mapBmcBlockNameToId(ch.mapped_bmc_block) === 'ka'
                      );
                      openAt(idx >= 0 ? idx + 1 : 1);
                    }}
                    activeOpacity={0.8}
                  >
                    <Wrench
                      size={14}
                      color={blocksData.ka.length > 0 ? '#FFFFFF' : '#64748B'}
                      opacity={blocksData.ka.length > 0 ? 1 : 0.6}
                    />
                    <View style={styles.miniBmcCellBottom}>
                      <Text
                        style={[
                          styles.miniBmcCellName,
                          blocksData.ka.length > 0 && styles.miniBmcCellNameLit,
                        ]}
                        numberOfLines={1}
                      >
                        Activities
                      </Text>
                      {blocksData.ka.length > 0 && (
                        <Text style={styles.miniBmcCellCount}>{blocksData.ka.length}</Text>
                      )}
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.miniBmcCell,
                      blocksData.kr.length > 0
                        ? { backgroundColor: BMC_ACCENTS.kr.soft }
                        : styles.miniBmcCellUnlit,
                    ]}
                    onPress={() => {
                      const idx = storyChapters.findIndex(
                        (ch) => mapBmcBlockNameToId(ch.mapped_bmc_block) === 'kr'
                      );
                      openAt(idx >= 0 ? idx + 1 : 1);
                    }}
                    activeOpacity={0.8}
                  >
                    <Boxes
                      size={14}
                      color={blocksData.kr.length > 0 ? '#FFFFFF' : '#64748B'}
                      opacity={blocksData.kr.length > 0 ? 1 : 0.6}
                    />
                    <View style={styles.miniBmcCellBottom}>
                      <Text
                        style={[
                          styles.miniBmcCellName,
                          blocksData.kr.length > 0 && styles.miniBmcCellNameLit,
                        ]}
                        numberOfLines={1}
                      >
                        Resources
                      </Text>
                      {blocksData.kr.length > 0 && (
                        <Text style={styles.miniBmcCellCount}>{blocksData.kr.length}</Text>
                      )}
                    </View>
                  </TouchableOpacity>
                </View>

                {/* Col 3: Value Propositions (vp) */}
                <TouchableOpacity
                  style={[
                    styles.miniBmcCell,
                    blocksData.vp.length > 0
                      ? { backgroundColor: BMC_ACCENTS.vp.soft }
                      : styles.miniBmcCellUnlit,
                  ]}
                  onPress={() => {
                    const idx = storyChapters.findIndex(
                      (ch) => mapBmcBlockNameToId(ch.mapped_bmc_block) === 'vp'
                    );
                    openAt(idx >= 0 ? idx + 1 : 1);
                  }}
                  activeOpacity={0.8}
                >
                  <Gift
                    size={14}
                    color={blocksData.vp.length > 0 ? '#FFFFFF' : '#64748B'}
                    opacity={blocksData.vp.length > 0 ? 1 : 0.6}
                  />
                  <View style={styles.miniBmcCellBottom}>
                    <Text
                      style={[
                        styles.miniBmcCellName,
                        blocksData.vp.length > 0 && styles.miniBmcCellNameLit,
                      ]}
                      numberOfLines={1}
                    >
                      Value
                    </Text>
                    {blocksData.vp.length > 0 && (
                      <Text style={styles.miniBmcCellCount}>{blocksData.vp.length}</Text>
                    )}
                  </View>
                </TouchableOpacity>

                {/* Col 4: Relationships (cr) top, Channels (ch) bottom */}
                <View style={styles.miniBmcColSplit}>
                  <TouchableOpacity
                    style={[
                      styles.miniBmcCell,
                      blocksData.cr.length > 0
                        ? { backgroundColor: BMC_ACCENTS.cr.soft }
                        : styles.miniBmcCellUnlit,
                    ]}
                    onPress={() => {
                      const idx = storyChapters.findIndex(
                        (ch) => mapBmcBlockNameToId(ch.mapped_bmc_block) === 'cr'
                      );
                      openAt(idx >= 0 ? idx + 1 : 1);
                    }}
                    activeOpacity={0.8}
                  >
                    <HeartHandshake
                      size={14}
                      color={blocksData.cr.length > 0 ? '#FFFFFF' : '#64748B'}
                      opacity={blocksData.cr.length > 0 ? 1 : 0.6}
                    />
                    <View style={styles.miniBmcCellBottom}>
                      <Text
                        style={[
                          styles.miniBmcCellName,
                          blocksData.cr.length > 0 && styles.miniBmcCellNameLit,
                        ]}
                        numberOfLines={1}
                      >
                        Relationships
                      </Text>
                      {blocksData.cr.length > 0 && (
                        <Text style={styles.miniBmcCellCount}>{blocksData.cr.length}</Text>
                      )}
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.miniBmcCell,
                      blocksData.ch.length > 0
                        ? { backgroundColor: BMC_ACCENTS.ch.soft }
                        : styles.miniBmcCellUnlit,
                    ]}
                    onPress={() => {
                      const idx = storyChapters.findIndex(
                        (ch) => mapBmcBlockNameToId(ch.mapped_bmc_block) === 'ch'
                      );
                      openAt(idx >= 0 ? idx + 1 : 1);
                    }}
                    activeOpacity={0.8}
                  >
                    <Megaphone
                      size={14}
                      color={blocksData.ch.length > 0 ? '#FFFFFF' : '#64748B'}
                      opacity={blocksData.ch.length > 0 ? 1 : 0.6}
                    />
                    <View style={styles.miniBmcCellBottom}>
                      <Text
                        style={[
                          styles.miniBmcCellName,
                          blocksData.ch.length > 0 && styles.miniBmcCellNameLit,
                        ]}
                        numberOfLines={1}
                      >
                        Channels
                      </Text>
                      {blocksData.ch.length > 0 && (
                        <Text style={styles.miniBmcCellCount}>{blocksData.ch.length}</Text>
                      )}
                    </View>
                  </TouchableOpacity>
                </View>

                {/* Col 5: Customer Segments (cs) */}
                <TouchableOpacity
                  style={[
                    styles.miniBmcCell,
                    blocksData.cs.length > 0
                      ? { backgroundColor: BMC_ACCENTS.cs.soft }
                      : styles.miniBmcCellUnlit,
                  ]}
                  onPress={() => {
                    const idx = storyChapters.findIndex(
                      (ch) => mapBmcBlockNameToId(ch.mapped_bmc_block) === 'cs'
                    );
                    openAt(idx >= 0 ? idx + 1 : 1);
                  }}
                  activeOpacity={0.8}
                >
                  <Users
                    size={14}
                    color={blocksData.cs.length > 0 ? '#FFFFFF' : '#64748B'}
                    opacity={blocksData.cs.length > 0 ? 1 : 0.6}
                  />
                  <View style={styles.miniBmcCellBottom}>
                    <Text
                      style={[
                        styles.miniBmcCellName,
                        blocksData.cs.length > 0 && styles.miniBmcCellNameLit,
                      ]}
                      numberOfLines={1}
                    >
                      Customers
                    </Text>
                    {blocksData.cs.length > 0 && (
                      <Text style={styles.miniBmcCellCount}>{blocksData.cs.length}</Text>
                    )}
                  </View>
                </TouchableOpacity>
              </View>

              {/* Bottom Row: Costs (co) & Revenue (rs) */}
              <View style={styles.miniBmcBottomRow}>
                <TouchableOpacity
                  style={[
                    styles.miniBmcBottomCell,
                    blocksData.co.length > 0
                      ? { backgroundColor: BMC_ACCENTS.co.soft }
                      : styles.miniBmcCellUnlit,
                  ]}
                  onPress={() => {
                    const idx = storyChapters.findIndex(
                      (ch) => mapBmcBlockNameToId(ch.mapped_bmc_block) === 'co'
                    );
                    openAt(idx >= 0 ? idx + 1 : 1);
                  }}
                  activeOpacity={0.8}
                >
                  <Receipt
                    size={14}
                    color={blocksData.co.length > 0 ? '#FFFFFF' : '#64748B'}
                    opacity={blocksData.co.length > 0 ? 1 : 0.6}
                  />
                  <View style={styles.miniBmcBottomCellTextRow}>
                    <Text
                      style={[
                        styles.miniBmcCellName,
                        blocksData.co.length > 0 && styles.miniBmcCellNameLit,
                      ]}
                    >
                      Costs
                    </Text>
                    {blocksData.co.length > 0 && (
                      <Text style={styles.miniBmcCellCount}>{blocksData.co.length}</Text>
                    )}
                  </View>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.miniBmcBottomCell,
                    blocksData.rs.length > 0
                      ? { backgroundColor: BMC_ACCENTS.rs.soft }
                      : styles.miniBmcCellUnlit,
                  ]}
                  onPress={() => {
                    const idx = storyChapters.findIndex(
                      (ch) => mapBmcBlockNameToId(ch.mapped_bmc_block) === 'rs'
                    );
                    openAt(idx >= 0 ? idx + 1 : 1);
                  }}
                  activeOpacity={0.8}
                >
                  <IndianRupee
                    size={14}
                    color={blocksData.rs.length > 0 ? '#FFFFFF' : '#64748B'}
                    opacity={blocksData.rs.length > 0 ? 1 : 0.6}
                  />
                  <View style={styles.miniBmcBottomCellTextRow}>
                    <Text
                      style={[
                        styles.miniBmcCellName,
                        blocksData.rs.length > 0 && styles.miniBmcCellNameLit,
                      ]}
                    >
                      Revenue
                    </Text>
                    {blocksData.rs.length > 0 && (
                      <Text style={styles.miniBmcCellCount}>{blocksData.rs.length}</Text>
                    )}
                  </View>
                </TouchableOpacity>
              </View>
            </View>

            {/* Clarity Progress Section */}
            <View style={styles.claritySection}>
              <View style={styles.clarityRow}>
                <Text style={styles.clarityLabel}>Idea clarity</Text>
                <Text style={styles.clarityValue}>{clarity}% Clarity</Text>
              </View>
              <View style={styles.progressBarTrack}>
                <View
                  style={[
                    styles.progressBarFill,
                    {
                      width: `${clarity}%`,
                      backgroundColor: clarity === 100 ? '#10B981' : '#FF6B00',
                    },
                  ]}
                />
              </View>
              <Text style={styles.clarityFooterText}>
                {clarity === 100
                  ? 'Every block has a first answer. Time to pressure-test it on the canvas.'
                  : 'Clarity grows as you answer each chapter of your story.'}
              </Text>
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Discovery Wizard Modal matching Web */}
      <Modal
        visible={wizardOpen}
        animationType="fade"
        transparent
        onRequestClose={() => setWizardOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.wizardModalCard}>
            {/* Step Dots & Close Button */}
            <View style={styles.wizardTopBar}>
              <View style={styles.wizardDotsContainer}>
                {Array.from({ length: lastStep }, (_, idx) => {
                  const s = idx + 1;
                  const done = isStepDone(s);
                  const active = s === wizardStep;
                  const canJump = s <= reach;
                  return (
                    <TouchableOpacity
                      key={s}
                      disabled={!canJump}
                      onPress={() => {
                        setWizardStep(s);
                        setItemDraft('');
                      }}
                      hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
                    >
                      <View
                        style={[
                          styles.wizardDot,
                          active
                            ? styles.wizardDotActive
                            : done
                            ? styles.wizardDotDone
                            : canJump
                            ? styles.wizardDotCanJump
                            : styles.wizardDotLocked,
                        ]}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                style={styles.wizardCloseBtn}
                onPress={() => setWizardOpen(false)}
              >
                <X size={18} color="#64748B" />
              </TouchableOpacity>
            </View>

            {/* Scrollable Wizard Body */}
            <ScrollView
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.wizardBodyScroll}
            >
              {/* Step Pill & Icon */}
              <View style={styles.wizardStepHeaderRow}>
                <View style={styles.wizardStepBadge}>
                  <Text style={styles.wizardStepBadgeText}>
                    {wizardStep === lastStep
                      ? 'Finish · Your story'
                      : `Step ${wizardStep} of ${totalChapters} · ${currentChapter?.mapped_bmc_block || currentBlockMeta?.name}`}
                  </Text>
                </View>
                {currentBlockId && (
                  <View
                    style={[
                      styles.wizardBlockIconBox,
                      { backgroundColor: BMC_ACCENTS[currentBlockId].light },
                    ]}
                  >
                    {renderBlockIcon(currentBlockId, 14, BMC_ACCENTS[currentBlockId].text)}
                  </View>
                )}
              </View>

              {/* Question & Hint from Story Chapters API */}
              <Text style={styles.wizardQuestionText}>
                {wizardStep === lastStep
                  ? `${currentVentureName}: the story so far`
                  : currentChapter?.mentor_prompt || currentBlockMeta?.wizardQuestion}
              </Text>

              <Text style={styles.wizardHintText}>
                {wizardStep === lastStep
                  ? 'Read it out loud. If a sentence feels weak, jump back and sharpen that block.'
                  : currentChapter?.guidance_tip || currentBlockMeta?.wizardHint}
              </Text>

              {/* Guiding Questions */}
              {currentBlockMeta && wizardStep >= 1 && wizardStep <= totalChapters && (
                <View style={styles.guidingQuestionsContainer}>
                  {currentBlockMeta.guidingQuestions.slice(0, 2).map((q, idx) => (
                    <View key={idx} style={styles.guidingQuestionRow}>
                      <View style={styles.guidingQuestionIconCircle}>
                        <Text style={styles.guidingQuestionIconText}>?</Text>
                      </View>
                      <Text style={styles.guidingQuestionText}>{q}</Text>
                    </View>
                  ))}
                </View>
              )}

              {/* Steps 1 to N: Story Chapters */}
              {wizardStep >= 1 && wizardStep <= totalChapters && currentBlockId && (
                <View style={styles.stepBlockContainer}>
                  {/* Input Row */}
                  <View style={styles.addInputRow}>
                    <TextInput
                      style={styles.answerTextInput}
                      value={itemDraft}
                      onChangeText={setItemDraft}
                      placeholder={currentBlockMeta?.placeholder || 'Type an answer…'}
                      placeholderTextColor="#94A3B8"
                      maxLength={120}
                      onSubmitEditing={() => handleAddCanvasItem(currentBlockId, itemDraft)}
                    />
                    <TouchableOpacity
                      style={[
                        styles.addBtn,
                        !itemDraft.trim() && styles.addBtnDisabled,
                      ]}
                      disabled={!itemDraft.trim()}
                      onPress={() => handleAddCanvasItem(currentBlockId, itemDraft)}
                    >
                      <Text style={styles.addBtnText}>+ Add</Text>
                    </TouchableOpacity>
                  </View>

                  {/* Added items list */}
                  <View style={styles.itemsWrap}>
                    {currentBlockItems.length === 0 ? (
                      <Text style={styles.noItemsText}>
                        No answers yet — add at least one to continue.
                      </Text>
                    ) : (
                      currentBlockItems.map((item, idx) => (
                        <View key={idx} style={styles.itemChip}>
                          <Text style={styles.itemChipText}>{item}</Text>
                          <TouchableOpacity
                            onPress={() => handleRemoveCanvasItem(currentBlockId, idx)}
                            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                          >
                            <X size={14} color="#0F0FBD" />
                          </TouchableOpacity>
                        </View>
                      ))
                    )}
                  </View>

                  {/* Suggestions Chips from default_choice_chips */}
                  {currentChoiceChips.length > 0 && (
                    <View style={styles.suggestionsContainer}>
                      <Text style={styles.suggestionsLabel}>Suggestions — tap to add</Text>
                      <View style={styles.suggestionsWrap}>
                        {currentChoiceChips.map((s, idx) => {
                          const isAdded = currentBlockItems.includes(s);
                          return (
                            <TouchableOpacity
                              key={idx}
                              style={[
                                styles.suggestionChip,
                                isAdded && styles.suggestionChipAdded,
                              ]}
                              disabled={isAdded}
                              onPress={() => handleAddCanvasItem(currentBlockId, s, true)}
                            >
                              <Text
                                style={[
                                  styles.suggestionChipText,
                                  isAdded && styles.suggestionChipTextAdded,
                                ]}
                              >
                                {s} {isAdded ? '✓' : '+'}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </View>
                  )}

                  {/* Amber info callout */}
                  <View style={styles.amberCalloutBox}>
                    <Info size={16} color="#C2410C" style={{ marginTop: 1 }} />
                    <Text style={styles.amberCalloutText}>
                      Suggestions are starting points. Replace them with what you actually know, then validate with real customers.
                    </Text>
                  </View>
                </View>
              )}

              {/* Step N+1: Finish · The Full Story */}
              {wizardStep === lastStep && (
                <View style={styles.step10Container}>
                  <View style={styles.storyCard}>
                    <Text style={styles.storyParagraph}>
                      <Text style={styles.storyVentureName}>{currentVentureName}</Text> serves{' '}
                      {blocksData.cs.length > 0 ? (
                        <Text style={styles.storyFilled}>{blocksData.cs.join(', ')}</Text>
                      ) : (
                        <Text style={styles.storyGap}>[Customers?]</Text>
                      )}{' '}
                      by offering{' '}
                      {blocksData.vp.length > 0 ? (
                        <Text style={styles.storyFilled}>{blocksData.vp.join(', ')}</Text>
                      ) : (
                        <Text style={styles.storyGap}>[Value?]</Text>
                      )}
                      . Customers find it through{' '}
                      {blocksData.ch.length > 0 ? (
                        <Text style={styles.storyFilled}>{blocksData.ch.join(', ')}</Text>
                      ) : (
                        <Text style={styles.storyGap}>[Channels?]</Text>
                      )}{' '}
                      and stay through{' '}
                      {blocksData.cr.length > 0 ? (
                        <Text style={styles.storyFilled}>{blocksData.cr.join(', ')}</Text>
                      ) : (
                        <Text style={styles.storyGap}>[Relationships?]</Text>
                      )}
                      .
                    </Text>

                    <Text style={styles.storyParagraph}>
                      It earns via{' '}
                      {blocksData.rs.length > 0 ? (
                        <Text style={styles.storyFilled}>{blocksData.rs.join(', ')}</Text>
                      ) : (
                        <Text style={styles.storyGap}>[Revenue?]</Text>
                      )}
                      . To deliver, the team relies on{' '}
                      {blocksData.kr.length > 0 ? (
                        <Text style={styles.storyFilled}>{blocksData.kr.join(', ')}</Text>
                      ) : (
                        <Text style={styles.storyGap}>[Resources?]</Text>
                      )}
                      , spends its time on{' '}
                      {blocksData.ka.length > 0 ? (
                        <Text style={styles.storyFilled}>{blocksData.ka.join(', ')}</Text>
                      ) : (
                        <Text style={styles.storyGap}>[Activities?]</Text>
                      )}
                      , and partners with{' '}
                      {blocksData.kp.length > 0 ? (
                        <Text style={styles.storyFilled}>{blocksData.kp.join(', ')}</Text>
                      ) : (
                        <Text style={styles.storyGap}>[Partners?]</Text>
                      )}
                      . The biggest costs:{' '}
                      {blocksData.co.length > 0 ? (
                        <Text style={styles.storyFilled}>{blocksData.co.join(', ')}</Text>
                      ) : (
                        <Text style={styles.storyGap}>[Costs?]</Text>
                      )}
                      .
                    </Text>
                  </View>

                  {/* Missing Blocks Alert or Ready banner */}
                  {storyChapters.some((ch) => (blocksData[mapBmcBlockNameToId(ch.mapped_bmc_block)]?.length || 0) === 0) ? (
                    <View style={styles.amberGapsBox}>
                      <Text style={styles.amberGapsTitle}>Fill the gaps to complete your story:</Text>
                      <View style={styles.gapsChipsRow}>
                        {storyChapters
                          .map((ch, idx) => ({ ch, step: idx + 1, blockId: mapBmcBlockNameToId(ch.mapped_bmc_block) }))
                          .filter(({ blockId }) => (blocksData[blockId]?.length || 0) === 0)
                          .map(({ ch, step }) => (
                            <TouchableOpacity
                              key={ch.name || step}
                              style={styles.gapChipBtn}
                              onPress={() => {
                                setWizardStep(step);
                                setItemDraft('');
                              }}
                            >
                              <Text style={styles.gapChipBtnText}>{ch.title}</Text>
                            </TouchableOpacity>
                          ))}
                      </View>
                    </View>
                  ) : (
                    <View style={styles.greenCompleteBox}>
                      <Text style={styles.greenCompleteText}>
                        Every block has a first answer. Each one is still an assumption until customers confirm it — the canvas will flag what to test first.
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </ScrollView>

            {/* Wizard Navigation Footer */}
            <View style={styles.wizardFooter}>
              <TouchableOpacity
                style={[styles.wizardFooterBackBtn, wizardStep === 1 && styles.wizardFooterBackDisabled]}
                disabled={wizardStep === 1}
                onPress={() => {
                  setWizardStep((prev) => Math.max(1, prev - 1));
                  setItemDraft('');
                }}
              >
                <ArrowLeft size={16} color={wizardStep === 1 ? '#94A3B8' : '#334155'} />
                <Text
                  style={[
                    styles.wizardFooterBackText,
                    wizardStep === 1 && { color: '#94A3B8' },
                  ]}
                >
                  Back
                </Text>
              </TouchableOpacity>

              <Text style={styles.wizardPageIndicator}>
                {wizardStep <= totalChapters
                  ? `Chapter ${wizardStep} of ${totalChapters}`
                  : `Finish · The Full Story`}
              </Text>

              {wizardStep < lastStep ? (
                <TouchableOpacity
                  style={[
                    styles.wizardFooterNextBtn,
                    !canAdvance && styles.wizardFooterNextDisabled,
                  ]}
                  disabled={!canAdvance}
                  onPress={() => {
                    saveStepAnswerToBackend(wizardStep);
                    setWizardStep((prev) => Math.min(lastStep, prev + 1));
                    setItemDraft('');
                  }}
                >
                  <Text style={styles.wizardFooterNextText}>
                    {wizardStep === totalChapters ? 'See my story' : 'Next'}
                  </Text>
                  <ArrowRight size={16} color="#FFFFFF" />
                </TouchableOpacity>
              ) : (
                <TouchableOpacity
                  style={[styles.wizardBuildBtn, submittingCanvas && { opacity: 0.7 }]}
                  disabled={submittingCanvas}
                  onPress={handleBuildCanvas}
                >
                  {submittingCanvas ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Grid3x3 size={16} color="#FFFFFF" />
                      <Text style={styles.wizardBuildBtnText}>Build canvas</Text>
                    </>
                  )}
                </TouchableOpacity>
              )}
            </View>
          </View>
        </View>
      </Modal>

      {/* Venture Switcher Modal */}
      <Modal
        visible={showVenturePicker}
        transparent
        animationType="fade"
        onRequestClose={() => setShowVenturePicker(false)}
      >
        <TouchableOpacity
          style={styles.pickerModalOverlay}
          activeOpacity={1}
          onPress={() => setShowVenturePicker(false)}
        >
          <View style={styles.pickerModalContent}>
            <View style={styles.pickerModalHeader}>
              <Text style={styles.pickerModalTitle}>Switch Venture</Text>
              <TouchableOpacity onPress={() => setShowVenturePicker(false)}>
                <X size={18} color="#64748B" />
              </TouchableOpacity>
            </View>
            <ScrollView style={{ maxHeight: 280 }}>
              {ventureList.map((v) => (
                <TouchableOpacity
                  key={v.name}
                  style={[
                    styles.pickerVentureItem,
                    v.name === currentVentureId && styles.pickerVentureItemActive,
                  ]}
                  onPress={() => handleSelectVenture(v)}
                >
                  <View style={styles.ventureAvatar}>
                    <Text style={styles.ventureAvatarText}>
                      {(v.venture_name || v.name).charAt(0).toUpperCase()}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pickerItemName}>{v.venture_name || v.name}</Text>
                    <Text style={styles.pickerItemStage}>{v.stage || 'Discovery'}</Text>
                  </View>
                  {v.name === currentVentureId && (
                    <Check size={16} color="#0F0FBD" strokeWidth={2.5} />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  scrollContent: {
    padding: 16,
  },

  /* Top Breadcrumb Bar */
  breadcrumbBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  backBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 10,
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
    marginLeft: 4,
  },
  breadcrumbRightRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flexWrap: 'wrap',
  },
  breadcrumbPathText: {
    fontSize: 12,
    color: '#64748B',
  },
  breadcrumbActiveText: {
    fontWeight: '700',
    color: '#0F172A',
  },
  venturePill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 20,
    paddingVertical: 4,
    paddingHorizontal: 8,
    gap: 6,
  },
  ventureAvatar: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#0F0FBD',
    alignItems: 'center',
    justifyContent: 'center',
  },
  ventureAvatarText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  venturePillName: {
    fontSize: 12,
    fontWeight: '700',
    color: '#0F172A',
    maxWidth: 90,
  },
  stageTag: {
    backgroundColor: '#FEF3C7',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  stageTagText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#D97706',
  },

  /* Page Header */
  pageHeader: {
    marginBottom: 20,
    gap: 12,
  },
  pageHeaderLeft: {
    gap: 4,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    letterSpacing: -0.4,
  },
  pageSubtitle: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 18,
  },
  primaryOrangeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FF6B00',
    paddingVertical: 11,
    paddingHorizontal: 18,
    borderRadius: 10,
    alignSelf: 'flex-start',
  },
  primaryOrangeBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  /* Cards Container */
  cardsContainer: {
    gap: 16,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  titleWithIconRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
  },
  cardSubtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 4,
    marginBottom: 14,
  },
  clarityPill: {
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  clarityPillText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#C2410C',
  },

  /* Card 1: Your Guided Path */
  stepsList: {
    gap: 2,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 42,
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  stepRowDisabled: {
    opacity: 0.5,
  },
  stepCircle: {
    width: 26,
    height: 26,
    borderRadius: 13,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
  },
  stepCircleDone: {
    backgroundColor: '#059669',
  },
  stepCircleCurrent: {
    backgroundColor: '#FF6B00',
  },
  stepCircleLocked: {
    backgroundColor: '#E2E8F0',
  },
  stepCircleNum: {
    fontSize: 11,
    fontWeight: '800',
    color: '#475569',
  },
  stepCircleNumCurrent: {
    color: '#FFFFFF',
  },
  stepTitleText: {
    fontSize: 13,
    color: '#1E293B',
    flex: 1,
  },
  stepTitleBold: {
    fontWeight: '700',
  },
  stepCountText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
    marginLeft: 8,
  },

  /* Card 2: Osterwalder Mini Grid */
  miniBmcGridContainer: {
    marginTop: 4,
    gap: 6,
  },
  miniBmcTopRow: {
    flexDirection: 'row',
    height: 180,
    gap: 6,
  },
  miniBmcColSplit: {
    flex: 1,
    gap: 6,
  },
  miniBmcCell: {
    flex: 1,
    borderRadius: 8,
    padding: 6,
    justifyContent: 'space-between',
  },
  miniBmcCellUnlit: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#CBD5E1',
  },
  miniBmcCellBottom: {
    width: '100%',
  },
  miniBmcCellName: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    lineHeight: 12,
  },
  miniBmcCellNameLit: {
    color: '#FFFFFF',
  },
  miniBmcCellCount: {
    fontSize: 10,
    fontWeight: '800',
    color: '#FFFFFF',
    marginTop: 2,
  },
  miniBmcBottomRow: {
    flexDirection: 'row',
    height: 52,
    gap: 6,
  },
  miniBmcBottomCell: {
    flex: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 6,
    justifyContent: 'space-between',
  },
  miniBmcBottomCellTextRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    width: '100%',
  },

  /* Clarity Bar */
  claritySection: {
    marginTop: 18,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 14,
  },
  clarityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  clarityLabel: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  clarityValue: {
    fontSize: 13,
    fontWeight: '800',
    color: '#0F172A',
  },
  progressBarTrack: {
    height: 8,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    overflow: 'hidden',
    marginBottom: 8,
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  clarityFooterText: {
    fontSize: 12,
    color: '#64748B',
    lineHeight: 16,
  },

  /* Wizard Modal */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 16,
  },
  wizardModalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    width: '100%',
    maxWidth: 480,
    maxHeight: '90%',
    padding: 18,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 10,
  },
  wizardTopBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  wizardDotsContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    flex: 1,
  },
  wizardDot: {
    height: 6,
    borderRadius: 3,
  },
  wizardDotActive: {
    width: 24,
    backgroundColor: '#FF6B00',
  },
  wizardDotDone: {
    width: 12,
    backgroundColor: '#10B981',
  },
  wizardDotCanJump: {
    width: 12,
    backgroundColor: '#CBD5E1',
  },
  wizardDotLocked: {
    width: 12,
    backgroundColor: '#E2E8F0',
    opacity: 0.4,
  },
  wizardCloseBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: '#F1F5F9',
  },
  wizardBodyScroll: {
    paddingBottom: 16,
  },
  wizardStepHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  wizardStepBadge: {
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  wizardStepBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#C2410C',
  },
  wizardBlockIconBox: {
    width: 24,
    height: 24,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wizardQuestionText: {
    fontSize: 18,
    fontWeight: '800',
    color: '#0F172A',
    lineHeight: 24,
    marginBottom: 4,
  },
  wizardHintText: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 18,
    marginBottom: 12,
  },
  guidingQuestionsContainer: {
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    gap: 8,
    marginBottom: 14,
  },
  guidingQuestionRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  guidingQuestionIconCircle: {
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  guidingQuestionIconText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#0F0FBD',
  },
  guidingQuestionText: {
    fontSize: 12,
    color: '#475569',
    flex: 1,
    lineHeight: 16,
  },

  /* Step 0 Content */
  step0Container: {
    marginTop: 4,
  },
  inputLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#475569',
    marginBottom: 6,
  },
  workingTitleInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  rawThoughtInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    padding: 12,
    fontSize: 13,
    color: '#0F172A',
    minHeight: 100,
  },
  startersContainer: {
    marginTop: 12,
  },
  startersTitle: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 6,
  },
  startersChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  starterChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  starterChipText: {
    fontSize: 12,
    color: '#334155',
  },
  loadExampleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#FED7AA',
    backgroundColor: '#FFF7ED',
    paddingVertical: 9,
    borderRadius: 10,
  },
  loadExampleBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#C2410C',
  },

  /* Step 1-N Content */
  stepBlockContainer: {
    marginTop: 4,
  },
  addInputRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 12,
  },
  answerTextInput: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: '#0F172A',
  },
  addBtn: {
    backgroundColor: '#0F0FBD',
    paddingHorizontal: 14,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  addBtnDisabled: {
    opacity: 0.5,
  },
  addBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  itemsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    minHeight: 36,
    marginBottom: 14,
  },
  noItemsText: {
    fontSize: 12,
    color: '#94A3B8',
    fontStyle: 'italic',
  },
  itemChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#EFF6FF',
    borderRadius: 20,
    paddingVertical: 5,
    paddingLeft: 10,
    paddingRight: 8,
  },
  itemChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#0F0FBD',
    maxWidth: SCREEN_WIDTH - 120,
  },
  suggestionsContainer: {
    marginBottom: 12,
  },
  suggestionsLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 6,
  },
  suggestionsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  suggestionChip: {
    backgroundColor: '#F1F5F9',
    borderRadius: 16,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  suggestionChipAdded: {
    backgroundColor: '#E2E8F0',
    opacity: 0.6,
  },
  suggestionChipText: {
    fontSize: 12,
    color: '#334155',
  },
  suggestionChipTextAdded: {
    color: '#64748B',
  },
  amberCalloutBox: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    borderRadius: 10,
    padding: 10,
  },
  amberCalloutText: {
    fontSize: 11,
    color: '#9A3412',
    flex: 1,
    lineHeight: 15,
  },

  /* Step N+1: The Full Story */
  step10Container: {
    marginTop: 4,
    gap: 12,
  },
  storyCard: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    gap: 10,
  },
  storyParagraph: {
    fontSize: 13,
    lineHeight: 22,
    color: '#334155',
  },
  storyVentureName: {
    fontWeight: '800',
    color: '#0F172A',
  },
  storyRawIdea: {
    fontStyle: 'italic',
    color: '#0F172A',
  },
  storyFilled: {
    backgroundColor: '#EFF6FF',
    color: '#0F0FBD',
    fontWeight: '700',
  },
  storyGap: {
    backgroundColor: '#FEF3C7',
    color: '#92400E',
    fontWeight: '600',
  },
  amberGapsBox: {
    backgroundColor: '#FFF7ED',
    borderWidth: 1,
    borderColor: '#FED7AA',
    borderRadius: 10,
    padding: 12,
    gap: 8,
  },
  amberGapsTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#9A3412',
  },
  gapsChipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  gapChipBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#FDBA74',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  gapChipBtnText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#C2410C',
  },
  greenCompleteBox: {
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 10,
    padding: 12,
  },
  greenCompleteText: {
    fontSize: 12,
    color: '#065F46',
    lineHeight: 17,
  },

  /* Wizard Navigation Footer */
  wizardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 12,
    marginTop: 4,
  },
  wizardFooterBackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  wizardFooterBackDisabled: {
    opacity: 0.5,
  },
  wizardFooterBackText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#334155',
  },
  wizardPageIndicator: {
    fontSize: 11,
    color: '#64748B',
  },
  wizardFooterNextBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#0F0FBD',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  wizardFooterNextDisabled: {
    opacity: 0.5,
  },
  wizardFooterNextText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  wizardBuildBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FF6B00',
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: 8,
  },
  wizardBuildBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  /* Venture Picker Modal */
  pickerModalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  pickerModalContent: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    width: '100%',
    maxWidth: 360,
    padding: 16,
  },
  pickerModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  pickerModalTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#0F172A',
  },
  pickerVentureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 8,
  },
  pickerVentureItemActive: {
    backgroundColor: '#EEF2FF',
  },
  pickerItemName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#0F172A',
  },
  pickerItemStage: {
    fontSize: 11,
    color: '#64748B',
  },
});
