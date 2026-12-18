import React, { useState, useEffect } from 'react';
import {
  View,
  Image,
  StyleSheet,
  ActivityIndicator,
  Clipboard,
  TouchableOpacity,
  Text,
} from 'react-native';
import { SvgUri } from 'react-native-svg';
import { Copy, Check } from 'lucide-react-native';
import { getReferenceCard } from '@/api/api.services';
import { API_DOMAIN } from '@/config/env';

function resolveAssetUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `${API_DOMAIN}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

export const ReferralCardWidget = ({
  referalCode,
  role = 'student',
}: {
  referalCode?: string;
  role?: string;
}) => {
  const [refCardUrl, setRefCardUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    let active = true;
    if (referalCode) {
      setLoading(true);
      setImageError(false);
      setRefCardUrl(null);
      getReferenceCard({ reference_code: referalCode, module: role })
        .then((res: any) => {
          if (!active) return;
          const rawUrl =
            res?.message?.data?.image_url ||
            res?.data?.image_url ||
            res?.data?.data?.image_url ||
            res?.image_url ||
            '';
          if (typeof rawUrl === 'string' && rawUrl.trim()) {
            setRefCardUrl(resolveAssetUrl(rawUrl));
          }
        })
        .catch(err => console.error('Failed to load reference card', err))
        .finally(() => {
          if (active) setLoading(false);
        });
    } else {
      setRefCardUrl(null);
    }
    return () => {
      active = false;
    };
  }, [referalCode, role]);

  const handleCopyCode = () => {
    try {
      Clipboard.setString(referalCode || '');
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error('Failed to copy code', err);
    }
  };

  if (!referalCode) return null;

  const isSvg = Boolean(refCardUrl && /\.svg(\?.*)?$/i.test(refCardUrl));

  return (
    <View style={styles.container}>
      {loading ? (
        <ActivityIndicator
          size="small"
          color="#10B981"
          style={styles.loaderPad}
        />
      ) : refCardUrl && !imageError ? (
        <View style={styles.imageWrapper}>
          {isSvg ? (
            <View style={styles.svgFrame}>
              <SvgUri
                uri={refCardUrl}
                width="100%"
                height={180}
                onError={() => setImageError(true)}
              />
            </View>
          ) : (
            <Image
              source={{ uri: refCardUrl }}
              style={styles.image}
              resizeMode="contain"
              onError={() => setImageError(true)}
            />
          )}
          <TouchableOpacity
            style={styles.copyBtn}
            onPress={handleCopyCode}
            activeOpacity={0.75}
          >
            <Text style={styles.copyBtnText}>
              {copied ? 'Copied!' : 'Copy Code'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.fallbackRow}>
          <View style={styles.codeInfo}>
            <Text style={styles.codeLabel}>REFERRAL CODE</Text>
            <Text style={styles.codeValue} selectable>
              {referalCode}
            </Text>
          </View>
          <TouchableOpacity
            style={[styles.fallbackCopyBtn, copied && styles.fallbackCopiedBtn]}
            onPress={handleCopyCode}
            activeOpacity={0.75}
          >
            {copied ? (
              <Check size={14} color="#FFFFFF" />
            ) : (
              <Copy size={14} color="#059669" />
            )}
            <Text
              style={[
                styles.fallbackCopyText,
                copied && styles.fallbackCopiedText,
              ]}
            >
              {copied ? 'Copied!' : 'Copy Code'}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  loaderPad: {
    padding: 20,
  },
  imageWrapper: {
    width: '100%',
    position: 'relative',
  },
  svgFrame: {
    width: '100%',
    borderRadius: 12,
    overflow: 'hidden',
  },
  image: {
    width: '100%',
    height: undefined,
    aspectRatio: 16 / 9,
    borderRadius: 12,
  },
  copyBtn: {
    position: 'absolute',
    top: 12,
    right: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.92)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  copyBtnText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#334155',
  },
  fallbackRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  codeInfo: {
    flex: 1,
  },
  codeLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.6,
  },
  codeValue: {
    fontSize: 16,
    fontWeight: '800',
    color: '#0F172A',
    marginTop: 2,
  },
  fallbackCopyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  fallbackCopiedBtn: {
    backgroundColor: '#059669',
    borderColor: '#059669',
  },
  fallbackCopyText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#059669',
  },
  fallbackCopiedText: {
    color: '#FFFFFF',
  },
});
