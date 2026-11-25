import React, { useState } from 'react';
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
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Search, Star, Calendar, MessageSquare, Check, X, ShieldCheck, Users, Clock, Plus } from 'lucide-react-native';

interface Mentor {
  id: string;
  name: string;
  initials: string;
  avatarBg: string;
  avatarColor: string;
  domain: string;
  experience: string;
  rating: number;
  sessions: number;
  bio: string;
  focusAreas: string[];
}

export const VentureLabMentorsScreen = ({ route }: any) => {
  const insets = useSafeAreaInsets();
  const initialTab = route?.params?.tab || 'mentors';
  const [activeTab, setActiveTab] = useState<'mentors' | 'team' | 'sessions'>(
    initialTab === 'team' ? 'team' : initialTab === 'sessions' ? 'sessions' : 'mentors'
  );

  const [search, setSearch] = useState('');
  const [selectedDomain, setSelectedDomain] = useState('All');
  const [bookingMentor, setBookingMentor] = useState<Mentor | null>(null);
  const [bookingDate, setBookingDate] = useState('Tomorrow, 4:00 PM');
  const [bookingTopic, setBookingTopic] = useState('');

  const mentors: Mentor[] = [
    {
      id: '1',
      name: 'Dr. Sanya Kapoor',
      initials: 'SK',
      avatarBg: '#FFEDD5',
      avatarColor: '#EA580C',
      domain: 'AgriTech',
      experience: '12 years experience',
      rating: 4.9,
      sessions: 42,
      bio: 'Ex-VP of Agricultural Strategy at AgroCorp. Specializes in farmer adoption, B2B procurement networks, and rural marketplace economics.',
      focusAreas: ['Supply Chain', 'Go-To-Market', 'Unit Economics'],
    },
    {
      id: '2',
      name: 'Rohan Verma',
      initials: 'RV',
      avatarBg: '#DCFCE7',
      avatarColor: '#16A34A',
      domain: 'Product Strategy',
      experience: 'Startup mentor · Angel investor',
      rating: 4.8,
      sessions: 68,
      bio: 'Co-founder of KisanHub (acquired). Guides early-stage founders through prototype testing, customer interview synthesis, and MVP scoping.',
      focusAreas: ['Customer Discovery', 'Lean Canvas', 'Pitch Decks'],
    },
    {
      id: '3',
      name: 'Ananya Deshmukh',
      initials: 'AD',
      avatarBg: '#EFF6FF',
      avatarColor: '#2563EB',
      domain: 'Venture Capital & Finance',
      experience: 'Partner at Bharat Seed Fund',
      rating: 5.0,
      sessions: 29,
      bio: 'Active Seed & Pre-Series A lead investor in climate and rural technologies. Mentors founders on financial modeling and term sheet negotiation.',
      focusAreas: ['Fundraising', 'Valuation', 'Investor Relations'],
    },
  ];

  const teamMembers = [
    {
      name: 'Arjun Mehta',
      role: 'Founder & CEO',
      equity: '60% Equity',
      status: 'Full-time',
      initials: 'AM',
      avatarBg: '#EEF2FF',
      avatarColor: '#4F46E5',
    },
    {
      name: 'Kavita Sundaram',
      role: 'Co-Founder & Head of IoT',
      equity: '30% Equity',
      status: 'Full-time',
      initials: 'KS',
      avatarBg: '#FFF7ED',
      avatarColor: '#EA580C',
    },
    {
      name: 'Dr. Vikram Joshi',
      role: 'Scientific Advisor (Dairy Micro-biology)',
      equity: '2% Options',
      status: 'Advisory Board',
      initials: 'VJ',
      avatarBg: '#F0FDF4',
      avatarColor: '#16A34A',
    },
  ];

  const sessionHistory = [
    {
      mentor: 'Dr. Sanya Kapoor',
      topic: 'Cold chain economics & Anand cluster outreach strategy',
      date: '12 Jun 2026',
      duration: '45 mins',
      notes: 'Advised starting pilot with private dairies first before tackling Amul union bureaucracy.',
    },
    {
      mentor: 'Rohan Verma',
      topic: 'Mom Test interview framework critique',
      date: '02 Jun 2026',
      duration: '60 mins',
      notes: 'Reframed customer discovery questions to avoid false positives on price elasticity.',
    },
  ];

  const domains = ['All', 'AgriTech', 'Product Strategy', 'Venture Capital & Finance'];

  const filteredMentors = mentors.filter((m) => {
    const matchesSearch =
      m.name.toLowerCase().includes(search.toLowerCase()) ||
      m.domain.toLowerCase().includes(search.toLowerCase()) ||
      m.bio.toLowerCase().includes(search.toLowerCase());
    const matchesDomain = selectedDomain === 'All' || m.domain === selectedDomain;
    return matchesSearch && matchesDomain;
  });

  const confirmBooking = () => {
    if (!bookingTopic.trim()) {
      Alert.alert('Required', 'Please outline your question or agenda for the mentor.');
      return;
    }
    Alert.alert('Session Requested!', `Your 1-on-1 advisory session with ${bookingMentor?.name} for ${bookingDate} is booked.`);
    setBookingMentor(null);
    setBookingTopic('');
  };

  return (
    <View style={[styles.container, { paddingBottom: insets.bottom }]}>
      {/* Top Sub-tabs */}
      <View style={styles.tabBar}>
        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'mentors' && styles.tabBtnActive]}
          onPress={() => setActiveTab('mentors')}
        >
          <Star size={16} color={activeTab === 'mentors' ? '#EA580C' : '#64748B'} />
          <Text style={[styles.tabText, activeTab === 'mentors' && styles.tabTextActive]}>
            Advisory Mentors
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'team' && styles.tabBtnActive]}
          onPress={() => setActiveTab('team')}
        >
          <Users size={16} color={activeTab === 'team' ? '#EA580C' : '#64748B'} />
          <Text style={[styles.tabText, activeTab === 'team' && styles.tabTextActive]}>
            Team & Founders
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.tabBtn, activeTab === 'sessions' && styles.tabBtnActive]}
          onPress={() => setActiveTab('sessions')}
        >
          <Clock size={16} color={activeTab === 'sessions' ? '#EA580C' : '#64748B'} />
          <Text style={[styles.tabText, activeTab === 'sessions' && styles.tabTextActive]}>
            Office Hours
          </Text>
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Top Header Card */}
        <View style={styles.heroBox}>
          <Text style={styles.heroTitle}>Team & Mentors</Text>
          <Text style={styles.heroSub}>
            Connect with seasoned industry veterans, manage co-founders, and review advisory feedback.
          </Text>
        </View>

        {/* TAB 1: ADVISORY MENTORS */}
        {activeTab === 'mentors' && (
          <View>
            {/* Search Box */}
            <View style={styles.searchRow}>
              <View style={styles.searchBox}>
                <Search size={18} color="#94A3B8" />
                <TextInput
                  style={styles.searchInput}
                  placeholder="Search mentors by name, sector, focus area..."
                  placeholderTextColor="#94A3B8"
                  value={search}
                  onChangeText={setSearch}
                />
                {search ? (
                  <TouchableOpacity onPress={() => setSearch('')}>
                    <X size={16} color="#94A3B8" />
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>

            {/* Domain Filter Pills */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.domainFilterScroll}>
              {domains.map((dom) => (
                <TouchableOpacity
                  key={dom}
                  style={[
                    styles.domainChip,
                    selectedDomain === dom && styles.domainChipActive,
                  ]}
                  onPress={() => setSelectedDomain(dom)}
                >
                  <Text
                    style={[
                      styles.domainChipText,
                      selectedDomain === dom && styles.domainChipTextActive,
                    ]}
                  >
                    {dom}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <View style={styles.mentorList}>
              <Text style={styles.listSectionTitle}>Verified Startup Mentors ({filteredMentors.length})</Text>

              {filteredMentors.map((mentor) => (
                <View key={mentor.id} style={styles.mentorCard}>
                  <View style={styles.mentorTop}>
                    <View style={[styles.avatarBox, { backgroundColor: mentor.avatarBg }]}>
                      <Text style={[styles.avatarText, { color: mentor.avatarColor }]}>{mentor.initials}</Text>
                    </View>
                    <View style={styles.mentorInfo}>
                      <View style={styles.nameRow}>
                        <Text style={styles.mentorName}>{mentor.name}</Text>
                        <ShieldCheck size={16} color="#16A34A" />
                      </View>
                      <Text style={styles.mentorDomain}>{mentor.domain}</Text>
                      <Text style={styles.mentorExp}>{mentor.experience}</Text>
                    </View>
                    <View style={styles.ratingBadge}>
                      <Star size={12} color="#EA580C" fill="#EA580C" />
                      <Text style={styles.ratingText}>{mentor.rating}</Text>
                    </View>
                  </View>

                  <Text style={styles.mentorBio}>{mentor.bio}</Text>

                  <View style={styles.focusRow}>
                    {mentor.focusAreas.map((area, idx) => (
                      <View key={idx} style={styles.focusChip}>
                        <Text style={styles.focusText}>{area}</Text>
                      </View>
                    ))}
                  </View>

                  <View style={styles.cardActions}>
                    <TouchableOpacity
                      style={styles.bookBtn}
                      onPress={() => setBookingMentor(mentor)}
                    >
                      <Calendar size={14} color="#FFFFFF" />
                      <Text style={styles.bookBtnText}>Book 1-on-1 Office Hours</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}

        {/* TAB 2: TEAM & FOUNDERS */}
        {activeTab === 'team' && (
          <View>
            <View style={styles.sectionHeader}>
              <Text style={styles.listSectionTitle}>Core Team & Cap Table ({teamMembers.length})</Text>
              <Text style={styles.sectionSub}>Founders, equity breakdown, and advisory council</Text>
            </View>

            {teamMembers.map((member, idx) => (
              <View key={idx} style={styles.teamCard}>
                <View style={[styles.avatarBox, { backgroundColor: member.avatarBg }]}>
                  <Text style={[styles.avatarText, { color: member.avatarColor }]}>{member.initials}</Text>
                </View>
                <View style={styles.teamMeta}>
                  <Text style={styles.teamName}>{member.name}</Text>
                  <Text style={styles.teamRole}>{member.role}</Text>
                  <View style={styles.teamBadgeRow}>
                    <View style={styles.equityPill}>
                      <Text style={styles.equityPillText}>{member.equity}</Text>
                    </View>
                    <View style={styles.statusPill}>
                      <Text style={styles.statusPillText}>{member.status}</Text>
                    </View>
                  </View>
                </View>
              </View>
            ))}
          </View>
        )}

        {/* TAB 3: OFFICE HOURS / SESSION HISTORY */}
        {activeTab === 'sessions' && (
          <View>
            <View style={styles.sectionHeader}>
              <Text style={styles.listSectionTitle}>Advisory Session Notes ({sessionHistory.length})</Text>
              <Text style={styles.sectionSub}>Logged takeaways and action items from mentor meetings</Text>
            </View>

            {sessionHistory.map((sess, idx) => (
              <View key={idx} style={styles.sessionCard}>
                <View style={styles.sessionCardTop}>
                  <Text style={styles.sessionMentor}>{sess.mentor}</Text>
                  <Text style={styles.sessionDate}>{sess.date} · {sess.duration}</Text>
                </View>
                <Text style={styles.sessionTopic}>Agenda: {sess.topic}</Text>
                <View style={styles.sessionNotesBox}>
                  <Text style={styles.sessionNotesLabel}>Key Advice:</Text>
                  <Text style={styles.sessionNotesText}>{sess.notes}</Text>
                </View>
              </View>
            ))}
          </View>
        )}
      </ScrollView>

      {/* Booking Modal */}
      <Modal visible={!!bookingMentor} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Book 1-on-1 Office Hours</Text>
                <Text style={styles.modalSub}>with {bookingMentor?.name}</Text>
              </View>
              <TouchableOpacity onPress={() => setBookingMentor(null)}>
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <Text style={styles.formLabel}>Selected Time Slot</Text>
            <View style={styles.slotRow}>
              {['Tomorrow, 4:00 PM', 'Thursday, 6:30 PM', 'Friday, 11:00 AM'].map((slot) => (
                <TouchableOpacity
                  key={slot}
                  style={[styles.slotChip, bookingDate === slot && styles.slotChipActive]}
                  onPress={() => setBookingDate(slot)}
                >
                  <Text style={[styles.slotText, bookingDate === slot && styles.slotTextActive]}>
                    {slot}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.formLabel}>What is your core question?</Text>
            <TextInput
              style={styles.topicInput}
              placeholder="e.g. Reviewing our cold storage unit economics and farmer interview conversion results..."
              placeholderTextColor="#94A3B8"
              multiline
              value={bookingTopic}
              onChangeText={setBookingTopic}
            />

            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setBookingMentor(null)}>
                <Text style={styles.cancelBtnText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.submitBtn} onPress={confirmBooking}>
                <Text style={styles.submitBtnText}>Confirm Booking</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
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
  searchRow: {
    marginBottom: 12,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#0F172A',
  },
  domainFilterScroll: {
    flexDirection: 'row',
    marginBottom: 16,
  },
  domainChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginRight: 8,
  },
  domainChipActive: {
    backgroundColor: '#1E293B',
    borderColor: '#1E293B',
  },
  domainChipText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  domainChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  mentorList: {
    gap: 12,
  },
  listSectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 4,
  },
  sectionHeader: {
    marginBottom: 12,
  },
  sectionSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  mentorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 16,
    marginBottom: 12,
  },
  mentorTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  avatarBox: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 16,
    fontWeight: '800',
  },
  mentorInfo: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  mentorName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  mentorDomain: {
    fontSize: 12,
    color: '#EA580C',
    fontWeight: '600',
    marginTop: 1,
  },
  mentorExp: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#FFF7ED',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '800',
    color: '#EA580C',
  },
  mentorBio: {
    fontSize: 13,
    color: '#475569',
    lineHeight: 18,
    marginBottom: 10,
  },
  focusRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 14,
  },
  focusChip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  focusText: {
    fontSize: 11,
    color: '#475569',
    fontWeight: '600',
  },
  cardActions: {
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    paddingTop: 12,
  },
  bookBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#EA580C',
    paddingVertical: 10,
    borderRadius: 10,
  },
  bookBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  teamCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    marginBottom: 10,
  },
  teamMeta: {
    flex: 1,
  },
  teamName: {
    fontSize: 15,
    fontWeight: '700',
    color: '#0F172A',
  },
  teamRole: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 1,
  },
  teamBadgeRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 6,
  },
  equityPill: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  equityPillText: {
    color: '#2563EB',
    fontSize: 11,
    fontWeight: '700',
  },
  statusPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 4,
  },
  statusPillText: {
    color: '#475569',
    fontSize: 11,
    fontWeight: '600',
  },
  sessionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    padding: 14,
    marginBottom: 12,
  },
  sessionCardTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  sessionMentor: {
    fontSize: 14,
    fontWeight: '700',
    color: '#0F172A',
  },
  sessionDate: {
    fontSize: 11,
    color: '#94A3B8',
  },
  sessionTopic: {
    fontSize: 13,
    color: '#475569',
    fontWeight: '500',
    marginBottom: 8,
  },
  sessionNotesBox: {
    backgroundColor: '#F8FAFC',
    padding: 10,
    borderRadius: 8,
    borderLeftWidth: 3,
    borderLeftColor: '#EA580C',
  },
  sessionNotesLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#EA580C',
  },
  sessionNotesText: {
    fontSize: 12,
    color: '#334155',
    lineHeight: 17,
    marginTop: 2,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    width: '100%',
    maxWidth: 400,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  modalSub: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  formLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 8,
    textTransform: 'uppercase',
  },
  slotRow: {
    gap: 8,
    marginBottom: 16,
  },
  slotChip: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    padding: 10,
    backgroundColor: '#F8FAFC',
  },
  slotChipActive: {
    borderColor: '#EA580C',
    backgroundColor: '#FFF7ED',
  },
  slotText: {
    fontSize: 12,
    color: '#334155',
    fontWeight: '500',
  },
  slotTextActive: {
    color: '#EA580C',
    fontWeight: '700',
  },
  topicInput: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 8,
    padding: 10,
    fontSize: 13,
    color: '#0F172A',
    backgroundColor: '#F8FAFC',
    height: 80,
    textAlignVertical: 'top',
    marginBottom: 16,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 10,
  },
  cancelBtn: {
    paddingVertical: 8,
    paddingHorizontal: 14,
  },
  cancelBtnText: {
    color: '#64748B',
    fontWeight: '600',
    fontSize: 13,
  },
  submitBtn: {
    backgroundColor: '#EA580C',
    paddingVertical: 8,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
});
