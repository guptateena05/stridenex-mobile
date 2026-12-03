import React, { useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { Check, ChevronDown, X } from 'lucide-react-native';
import { useVentureArchetypes } from './useVentureArchetypes';

/**
 * Optional Solution Type (Venture Archetype) picker field matching Web `ArchetypeField`
 * in `VentureFormModals.tsx`. Loads archetypes lazily when opened.
 */
export const ArchetypeSelectField = ({
  value,
  onChange,
  label = 'Solution type (optional)',
}: {
  value: string;
  onChange: (v: string) => void;
  label?: string;
}) => {
  const a = useVentureArchetypes();
  const [modalOpen, setModalOpen] = useState(false);

  // Keep the venture's saved choice visible even before the full list has loaded.
  const options =
    value && !a.list.some((x) => x.name === value)
      ? [{ name: value, title: a.titleOf(value), description: null }, ...a.list]
      : a.list;
  const hint = a.list.find((x) => x.name === value)?.description;
  const displayLabel = value
    ? a.titleOf(value)
    : a.loading
      ? 'Loading solution types…'
      : 'Not sure yet';

  const openPicker = () => {
    a.ensureLoaded();
    setModalOpen(true);
  };

  return (
    <View style={styles.container}>
      <Text style={styles.label}>{label}</Text>
      <TouchableOpacity style={styles.triggerBtn} onPress={openPicker} activeOpacity={0.75}>
        <Text style={[styles.triggerText, !value && { color: '#64748B' }]} numberOfLines={1}>
          {displayLabel}
        </Text>
        <ChevronDown size={16} color="#64748B" />
      </TouchableOpacity>

      {a.error ? (
        <View style={styles.errorRow}>
          <Text style={styles.errorText}>{a.error} </Text>
          <TouchableOpacity onPress={a.retry}>
            <Text style={styles.retryLink}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <Text style={styles.hintText}>
          {hint || 'Used with your sector to build a tailored execution roadmap.'}
        </Text>
      )}

      <Modal
        visible={modalOpen}
        transparent
        statusBarTranslucent
        animationType="fade"
        onRequestClose={() => setModalOpen(false)}
      >
        <View style={styles.overlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setModalOpen(false)} />
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select Solution Type</Text>
              <TouchableOpacity
                onPress={() => setModalOpen(false)}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            {a.loading && options.length === 0 ? (
              <View style={styles.loadingBox}>
                <ActivityIndicator size="small" color="#0F0FBD" />
                <Text style={styles.loadingText}>Loading solution types…</Text>
              </View>
            ) : (
              <ScrollView style={{ maxHeight: 340 }} showsVerticalScrollIndicator>
                <TouchableOpacity
                  style={[styles.optionRow, !value && styles.optionRowSelected]}
                  onPress={() => {
                    onChange('');
                    setModalOpen(false);
                  }}
                >
                  <View style={{ flex: 1, marginRight: 8 }}>
                    <Text style={[styles.optionTitle, !value && styles.optionTitleSelected]}>
                      Not sure yet
                    </Text>
                    <Text style={styles.optionDesc}>
                      Choose later when starting Execution Hub
                    </Text>
                  </View>
                  {!value && <Check size={16} color="#0F0FBD" strokeWidth={2.5} />}
                </TouchableOpacity>

                {options.map((item) => {
                  const selected = item.name === value;
                  return (
                    <TouchableOpacity
                      key={item.name}
                      style={[styles.optionRow, selected && styles.optionRowSelected]}
                      onPress={() => {
                        onChange(item.name);
                        setModalOpen(false);
                      }}
                    >
                      <View style={{ flex: 1, marginRight: 8 }}>
                        <Text style={[styles.optionTitle, selected && styles.optionTitleSelected]}>
                          {item.title}
                        </Text>
                        {item.description ? (
                          <Text style={styles.optionDesc} numberOfLines={2}>
                            {item.description}
                          </Text>
                        ) : null}
                      </View>
                      {selected && <Check size={16} color="#0F0FBD" strokeWidth={2.5} />}
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginTop: 12,
  },
  label: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 5,
  },
  triggerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: '#FFFFFF',
  },
  triggerText: {
    fontSize: 13.5,
    color: '#0F172A',
    flex: 1,
    marginRight: 8,
  },
  hintText: {
    fontSize: 11.5,
    color: '#64748B',
    marginTop: 4,
    lineHeight: 16,
  },
  errorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    marginTop: 4,
  },
  errorText: {
    fontSize: 11.5,
    color: '#DC2626',
  },
  retryLink: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#DC2626',
    textDecorationLine: 'underline',
  },
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.48)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    maxHeight: '78%',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.16,
    shadowRadius: 16,
    elevation: 12,
  },
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#0F172A',
  },
  loadingBox: {
    paddingVertical: 28,
    alignItems: 'center',
    gap: 8,
  },
  loadingText: {
    fontSize: 13,
    color: '#64748B',
    fontWeight: '600',
  },
  optionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 11,
    paddingHorizontal: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    borderRadius: 8,
  },
  optionRowSelected: {
    backgroundColor: '#EEF2FF',
  },
  optionTitle: {
    fontSize: 13.5,
    fontWeight: '600',
    color: '#0F172A',
  },
  optionTitleSelected: {
    fontWeight: '700',
    color: '#0F0FBD',
  },
  optionDesc: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
    lineHeight: 16,
  },
});
