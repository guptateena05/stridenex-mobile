import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Send, Sparkles, X } from 'lucide-react-native';
import { sendBlueDirectRequest } from '@/api/industry.services';
import {
  BlueCollarJob,
  BlueCollarPayUnit,
  BlueDirectRequestKind,
  BlueWorkerSearchItem,
} from '@/types/industry';

interface Props {
  worker: BlueWorkerSearchItem | null;
  openJobs: BlueCollarJob[];
  defaultWorkSite?: string;
  onClose: () => void;
  onSuccess: () => void;
}

function defaultStartDateIso(): string {
  const date = new Date();
  date.setDate(date.getDate() + 3);
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const SendDirectRequestModal: React.FC<Props> = ({
  worker,
  openJobs,
  defaultWorkSite = '',
  onClose,
  onSuccess,
}) => {
  const [requestKind, setRequestKind] =
    useState<BlueDirectRequestKind>('Direct Request');
  const [jobProfile, setJobProfile] = useState<string>('');
  const [roleTitle, setRoleTitle] = useState('');
  const [offeredPayDisplay, setOfferedPayDisplay] = useState('');
  const [offeredPayAmount, setOfferedPayAmount] = useState('');
  const [payUnit, setPayUnit] = useState<BlueCollarPayUnit>('Per Month');
  const [startDate, setStartDate] = useState(defaultStartDateIso);
  const [durationText, setDurationText] = useState('');
  const [workSite, setWorkSite] = useState(defaultWorkSite);
  const [expiresOn, setExpiresOn] = useState('');
  const [supervisorNote, setSupervisorNote] = useState('');
  const [reportingInstructions, setReportingInstructions] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (worker) {
      setRoleTitle(worker.primary_trade || 'Site Technician');
      const amt = worker.expected_pay_amount
        ? String(Math.round(worker.expected_pay_amount))
        : '';
      const unit: BlueCollarPayUnit =
        worker.expected_pay_unit === 'Per Day' ? 'Per Day' : 'Per Month';
      setPayUnit(unit);
      setOfferedPayAmount(amt);
      setOfferedPayDisplay(
        amt
          ? `₹${Number(amt).toLocaleString('en-IN')} / ${
              unit === 'Per Day' ? 'day' : 'month'
            }`
          : '',
      );
      setWorkSite(defaultWorkSite || worker.city || '');
      setStartDate(defaultStartDateIso());
      setJobProfile('');
      setDurationText('');
      setExpiresOn('');
      setSupervisorNote('');
      setReportingInstructions('');
    }
  }, [worker, defaultWorkSite]);

  const handleSelectJob = (selectedJob: BlueCollarJob) => {
    if (jobProfile === selectedJob.name) {
      setJobProfile('');
      return;
    }
    setJobProfile(selectedJob.name);
    if (selectedJob.job_title) setRoleTitle(selectedJob.job_title);
    if (selectedJob.location || selectedJob.site_city) {
      setWorkSite(selectedJob.location || selectedJob.site_city || '');
    }
  };

  const handleSubmit = async () => {
    if (!worker || submitting) return;
    if (
      !roleTitle.trim() ||
      !offeredPayDisplay.trim() ||
      !startDate.trim() ||
      !workSite.trim()
    ) {
      Alert.alert(
        'Required Fields',
        'Please enter role title, offered pay display, start date (YYYY-MM-DD), and work site.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const numericPay = Number(offeredPayAmount.replace(/[^0-9.]/g, ''));
      await sendBlueDirectRequest({
        worker: worker.name,
        request_kind: requestKind,
        job_profile: jobProfile || undefined,
        role_title: roleTitle.trim(),
        offered_pay_display: offeredPayDisplay.trim(),
        offered_pay_amount:
          Number.isFinite(numericPay) && numericPay > 0
            ? numericPay
            : undefined,
        pay_unit: payUnit,
        start_date: startDate.trim(),
        duration_text: durationText.trim() || undefined,
        work_site: workSite.trim(),
        expires_on: expiresOn.trim() || undefined,
        supervisor_note: supervisorNote.trim() || undefined,
        reporting_instructions: reportingInstructions.trim() || undefined,
      });
      onSuccess();
    } catch (err) {
      Alert.alert(
        'Send Request',
        err instanceof Error ? err.message : 'Failed sending request',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={Boolean(worker)}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <View style={styles.sheet}>
          <View style={styles.dragHandle} />
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.iconBox}>
                <Sparkles size={20} color="#FFFFFF" />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.title} numberOfLines={1}>
                  Send Request / Offer
                </Text>
                <Text style={styles.subtitle} numberOfLines={1}>
                  To {worker?.full_name} ({worker?.primary_trade || 'Worker'})
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color="#475569" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.flexOne}
            contentContainerStyle={styles.scrollContent}
            keyboardShouldPersistTaps="handled"
          >
            <Text style={styles.label}>Request Type</Text>
            <View style={styles.chipRow}>
              {(['Direct Request', 'Formal Job Offer'] as const).map(kind => (
                <TouchableOpacity
                  key={kind}
                  onPress={() => setRequestKind(kind)}
                  style={[styles.chip, requestKind === kind && styles.chipActive]}
                >
                  <Text
                    style={[
                      styles.chipText,
                      requestKind === kind && styles.chipTextActive,
                    ]}
                  >
                    {kind}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {openJobs.length > 0 ? (
              <>
                <Text style={styles.label}>Link Open Blue-Collar Job (Optional)</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.chipScroll}
                >
                  {openJobs.map(j => (
                    <TouchableOpacity
                      key={j.name}
                      onPress={() => handleSelectJob(j)}
                      style={[
                        styles.chip,
                        jobProfile === j.name && styles.chipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          jobProfile === j.name && styles.chipTextActive,
                        ]}
                      >
                        {j.job_title}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </>
            ) : null}

            <Text style={styles.label}>Role Offered *</Text>
            <TextInput
              value={roleTitle}
              onChangeText={setRoleTitle}
              placeholder="e.g. Senior VMC Operator"
              placeholderTextColor="#94A3B8"
              style={styles.input}
            />

            <Text style={styles.label}>Offered Pay Display *</Text>
            <TextInput
              value={offeredPayDisplay}
              onChangeText={setOfferedPayDisplay}
              placeholder="e.g. ₹32,000 / month"
              placeholderTextColor="#94A3B8"
              style={styles.input}
            />

            <View style={styles.row2}>
              <View style={styles.flexOne}>
                <Text style={styles.label}>Numeric Pay</Text>
                <TextInput
                  value={offeredPayAmount}
                  onChangeText={setOfferedPayAmount}
                  placeholder="32000"
                  keyboardType="numeric"
                  placeholderTextColor="#94A3B8"
                  style={styles.input}
                />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.label}>Pay Unit</Text>
                <View style={styles.chipRow}>
                  {(['Per Month', 'Per Day'] as const).map(unit => (
                    <TouchableOpacity
                      key={unit}
                      onPress={() => setPayUnit(unit)}
                      style={[styles.chip, payUnit === unit && styles.chipActive]}
                    >
                      <Text
                        style={[
                          styles.chipText,
                          payUnit === unit && styles.chipTextActive,
                        ]}
                      >
                        {unit}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </View>

            <View style={styles.row2}>
              <View style={styles.flexOne}>
                <Text style={styles.label}>Start Date (YYYY-MM-DD) *</Text>
                <TextInput
                  value={startDate}
                  onChangeText={setStartDate}
                  placeholder="2026-12-20"
                  placeholderTextColor="#94A3B8"
                  style={styles.input}
                />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.label}>Duration</Text>
                <TextInput
                  value={durationText}
                  onChangeText={setDurationText}
                  placeholder="e.g. 6 Months"
                  placeholderTextColor="#94A3B8"
                  style={styles.input}
                />
              </View>
            </View>

            <Text style={styles.label}>Work Site *</Text>
            <TextInput
              value={workSite}
              onChangeText={setWorkSite}
              placeholder="e.g. Chakan MIDC, Pune"
              placeholderTextColor="#94A3B8"
              style={styles.input}
            />

            <Text style={styles.label}>Expires On (YYYY-MM-DD, Optional)</Text>
            <TextInput
              value={expiresOn}
              onChangeText={setExpiresOn}
              placeholder="2026-12-25"
              placeholderTextColor="#94A3B8"
              style={styles.input}
            />

            <Text style={styles.label}>Supervisor Note (Optional)</Text>
            <TextInput
              value={supervisorNote}
              onChangeText={setSupervisorNote}
              placeholder="e.g. Urgent requirement for Day Shift"
              placeholderTextColor="#94A3B8"
              multiline
              style={[styles.input, styles.textArea]}
            />

            <Text style={styles.label}>Reporting Instructions (Optional)</Text>
            <TextInput
              value={reportingInstructions}
              onChangeText={setReportingInstructions}
              placeholder="e.g. Report to Gate 2 Security with Aadhaar ID"
              placeholderTextColor="#94A3B8"
              multiline
              style={[styles.input, styles.textArea]}
            />

            <TouchableOpacity
              onPress={handleSubmit}
              disabled={submitting}
              style={[styles.submitBtn, submitting && styles.btnDisabled]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Send size={17} color="#FFFFFF" />
              )}
              <Text style={styles.submitBtnText}>
                {submitting ? 'Sending...' : 'Send Direct Request'}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.5)',
    justifyContent: 'flex-end',
  },
  sheet: {
    height: '90%',
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  dragHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#CBD5E1',
    alignSelf: 'center',
    marginTop: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 10,
  },
  headerLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#1769E0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  flexOne: { flex: 1 },
  title: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: { padding: 16, paddingBottom: 36 },
  label: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 12,
    marginBottom: 6,
  },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipScroll: { gap: 8, paddingVertical: 2 },
  chip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  chipActive: { backgroundColor: '#1769E0', borderColor: '#1769E0' },
  chipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  chipTextActive: { color: '#FFFFFF' },
  row2: { flexDirection: 'row', gap: 10 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  textArea: { minHeight: 72, textAlignVertical: 'top' },
  submitBtn: {
    marginTop: 20,
    backgroundColor: '#1769E0',
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnDisabled: { opacity: 0.6 },
  submitBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },
});
