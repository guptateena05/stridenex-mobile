import React, { useCallback, useEffect, useState } from 'react';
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
import { RefreshCw, Send, X } from 'lucide-react-native';
import {
  getBlueRequestMessages,
  sendBlueRequestMessage,
} from '@/api/industry.services';
import {
  BlueMessageReferenceDoctype,
  BlueRequestMessage,
} from '@/types/industry';

interface Props {
  visible: boolean;
  onClose: () => void;
  referenceDoctype: BlueMessageReferenceDoctype;
  referenceName: string;
  title: string;
  subtitle?: string;
}

export const BlueRequestMessagesModal: React.FC<Props> = ({
  visible,
  onClose,
  referenceDoctype,
  referenceName,
  title,
  subtitle,
}) => {
  const [messages, setMessages] = useState<BlueRequestMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [draft, setDraft] = useState('');

  const loadMessages = useCallback(async () => {
    if (!referenceName) return;
    setLoading(true);
    try {
      const list = await getBlueRequestMessages({
        reference_doctype: referenceDoctype,
        reference_name: referenceName,
        limit: 100,
        offset: 0,
      });
      setMessages(list);
    } catch (err) {
      Alert.alert(
        'Messages',
        err instanceof Error ? err.message : 'Failed loading messages',
      );
    } finally {
      setLoading(false);
    }
  }, [referenceDoctype, referenceName]);

  useEffect(() => {
    if (visible && referenceName) {
      loadMessages().catch(() => {});
    } else if (!visible) {
      setDraft('');
    }
  }, [visible, referenceName, loadMessages]);

  const handleSend = async () => {
    const text = draft.trim();
    if (!text || sending || !referenceName) return;
    setSending(true);
    try {
      const created = await sendBlueRequestMessage({
        reference_doctype: referenceDoctype,
        reference_name: referenceName,
        message_text: text,
      });
      setMessages(prev => [...prev, created]);
      setDraft('');
    } catch (err) {
      Alert.alert(
        'Messages',
        err instanceof Error ? err.message : 'Failed sending message',
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <Modal
      visible={visible}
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
            <View style={styles.headerTextCol}>
              <Text style={styles.title} numberOfLines={1}>
                {title}
              </Text>
              {subtitle ? (
                <Text style={styles.subtitle} numberOfLines={1}>
                  {subtitle}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity
              onPress={loadMessages}
              disabled={loading}
              style={styles.iconBtn}
            >
              <RefreshCw size={16} color="#1769E0" />
            </TouchableOpacity>
            <TouchableOpacity onPress={onClose} style={styles.iconBtn}>
              <X size={18} color="#475569" />
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.threadScroll}
            contentContainerStyle={styles.threadContent}
            showsVerticalScrollIndicator={false}
          >
            {loading && messages.length === 0 ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color="#1769E0" />
              </View>
            ) : messages.length === 0 ? (
              <View style={styles.centerBox}>
                <Text style={styles.emptyText}>
                  No messages yet. Send a message to coordinate with the worker.
                </Text>
              </View>
            ) : (
              messages.map(msg => {
                const isIndustry = msg.sender_type === 'Industry';
                return (
                  <View
                    key={msg.name}
                    style={[
                      styles.bubbleWrap,
                      isIndustry ? styles.bubbleWrapRight : styles.bubbleWrapLeft,
                    ]}
                  >
                    <View
                      style={[
                        styles.bubble,
                        isIndustry ? styles.bubbleIndustry : styles.bubbleWorker,
                      ]}
                    >
                      <Text
                        style={[
                          styles.senderLabel,
                          isIndustry && styles.senderLabelLight,
                        ]}
                      >
                        {isIndustry ? 'You (Industry)' : 'Worker'}
                      </Text>
                      <Text
                        style={[
                          styles.msgText,
                          isIndustry && styles.msgTextLight,
                        ]}
                      >
                        {msg.message_text}
                      </Text>
                      <Text
                        style={[
                          styles.timeText,
                          isIndustry && styles.timeTextLight,
                        ]}
                      >
                        {msg.sent_at}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </ScrollView>

          <View style={styles.composerRow}>
            <TextInput
              value={draft}
              onChangeText={setDraft}
              placeholder="Write a message to worker..."
              placeholderTextColor="#94A3B8"
              multiline
              style={styles.input}
            />
            <TouchableOpacity
              onPress={handleSend}
              disabled={!draft.trim() || sending}
              style={[
                styles.sendBtn,
                (!draft.trim() || sending) && styles.sendBtnDisabled,
              ]}
            >
              {sending ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Send size={18} color="#FFFFFF" />
              )}
            </TouchableOpacity>
          </View>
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
    height: '82%',
    backgroundColor: '#F8FAFC',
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
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  headerTextCol: { flex: 1 },
  title: { fontSize: 16, fontWeight: '800', color: '#0F172A' },
  subtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
    justifyContent: 'center',
  },
  threadScroll: { flex: 1 },
  threadContent: { padding: 16, gap: 10, flexGrow: 1 },
  centerBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
  },
  emptyText: { fontSize: 13, color: '#64748B', textAlign: 'center' },
  bubbleWrap: { flexDirection: 'row' },
  bubbleWrapRight: { justifyContent: 'flex-end' },
  bubbleWrapLeft: { justifyContent: 'flex-start' },
  bubble: {
    maxWidth: '82%',
    borderRadius: 16,
    paddingHorizontal: 13,
    paddingVertical: 10,
    borderWidth: 1,
  },
  bubbleIndustry: {
    backgroundColor: '#1769E0',
    borderColor: '#1769E0',
    borderBottomRightRadius: 4,
  },
  bubbleWorker: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E2E8F0',
    borderBottomLeftRadius: 4,
  },
  senderLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#1769E0',
    marginBottom: 3,
  },
  senderLabelLight: { color: 'rgba(255,255,255,0.85)' },
  msgText: { fontSize: 13.5, color: '#0F172A', lineHeight: 19 },
  msgTextLight: { color: '#FFFFFF' },
  timeText: { fontSize: 10, color: '#94A3B8', marginTop: 4, alignSelf: 'flex-end' },
  timeTextLight: { color: 'rgba(255,255,255,0.75)' },
  composerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  input: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
    maxHeight: 96,
  },
  sendBtn: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: '#1769E0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: { opacity: 0.45 },
});
