import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Dirs, FileSystem } from 'react-native-file-access';
import { WebView } from 'react-native-webview';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Lock,
  MapPin,
  MessageSquare,
  Phone,
  Users,
  X,
} from 'lucide-react-native';
import {
  buildIndustryApplicationDocUrl,
  getBlueJobApplicants,
  updateBlueApplicationStatus,
  verifyBlueApplicationDocument,
} from '@/api/industry.services';
import {
  BlueAllApplicantStatus,
  BlueApplicantStatus,
  BlueApplicationDocument,
  BlueCollarJob,
  BlueDocumentVerificationStatus,
  BlueJobApplicant,
} from '@/types/industry';

interface Props {
  job: BlueCollarJob | null;
  onClose: () => void;
  onOpenChat: (applicant: BlueJobApplicant) => void;
}

const FILTER_STATUSES: ReadonlyArray<'All' | BlueAllApplicantStatus> = [
  'All',
  'Applied',
  'Under Review',
  'Shortlisted',
  'Site Trial / Call',
  'Offer',
  'Hired',
  'Rejected',
  'Withdrawn',
];

function getStatusBadgeTheme(status: string) {
  switch (status) {
    case 'Hired':
      return { bg: '#ECFDF5', border: '#A7F3D0', text: '#059669' };
    case 'Shortlisted':
    case 'Site Trial / Call':
    case 'Offer':
      return { bg: '#F3E8FF', border: '#D8B4FE', text: '#7E22CE' };
    case 'Under Review':
      return { bg: '#FEF3C7', border: '#FDE68A', text: '#B45309' };
    case 'Rejected':
      return { bg: '#FEF2F2', border: '#FECACA', text: '#DC2626' };
    case 'Withdrawn':
      return { bg: '#F1F5F9', border: '#CBD5E1', text: '#64748B' };
    default:
      return { bg: '#EFF6FF', border: '#BFDBFE', text: '#1D4ED8' };
  }
}

const UPDATE_STATUSES: BlueApplicantStatus[] = [
  'Under Review',
  'Shortlisted',
  'Site Trial / Call',
  'Offer',
  'Hired',
  'Rejected',
];

const DOC_STATUSES: BlueDocumentVerificationStatus[] = [
  'Pending',
  'Under Review',
  'Verified',
  'Rejected',
];

function getFileName(path?: string | null): string {
  if (!path) return '';
  const clean = path.split('?')[0];
  return clean.split('/').pop() || clean;
}

function parseContentDispositionFileName(header: string | null): string {
  if (!header) return '';
  const match = /filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i.exec(header);
  return match?.[1]?.trim() || '';
}

function friendlyDocHttpError(status: number, serverMsg?: string): string {
  if (serverMsg) return serverMsg;
  if (status === 400) return 'Missing identifier parameter.';
  if (status === 401) return 'Unauthorized / Invalid token.';
  if (status === 403) return 'No permission to access this file / application.';
  if (status === 404) return 'Document / Application / File not found.';
  return `Unable to load document (HTTP ${status}).`;
}

function isImageKind(mime: string, pathHint?: string | null): boolean {
  if (mime.startsWith('image/')) return true;
  if (!pathHint) return false;
  return /\.(png|jpe?g|webp|gif|bmp)(\?.*)?$/i.test(pathHint.trim());
}

function isPdfKind(mime: string, pathHint?: string | null): boolean {
  if (mime.includes('pdf')) return true;
  if (!pathHint) return false;
  return /\.pdf(\?.*)?$/i.test(pathHint.trim());
}

function extractBase64(dataUri: string): string {
  const idx = dataUri.indexOf('base64,');
  return idx >= 0 ? dataUri.slice(idx + 7) : '';
}

function buildPdfViewerHtml(base64Pdf: string): string {
  const safeB64 = base64Pdf.replace(/[^A-Za-z0-9+/=]/g, '');
  return `<!DOCTYPE html>
<html>
<head>
<meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=3.0, user-scalable=yes" />
<script src="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.min.js"></script>
<style>
  body { margin: 0; padding: 12px; background-color: #0F172A; text-align: center; }
  canvas { width: 100%; height: auto; margin: 0 auto 12px auto; display: block; background: #FFFFFF; border-radius: 8px; }
  #msg { color: #E2E8F0; font-family: sans-serif; font-size: 13px; margin-top: 32px; }
</style>
</head>
<body>
<div id="msg">Rendering PDF...</div>
<div id="pdf-container"></div>
<script>
  try {
    var raw = atob("${safeB64}");
    var bytes = new Uint8Array(raw.length);
    for (var i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
    pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.16.105/pdf.worker.min.js';
    pdfjsLib.getDocument({ data: bytes }).promise.then(function(pdf) {
      document.getElementById('msg').style.display = 'none';
      var container = document.getElementById('pdf-container');
      var renderPage = function(num) {
        pdf.getPage(num).then(function(page) {
          var scale = Math.min(window.devicePixelRatio || 1.5, 2.5);
          var viewport = page.getViewport({ scale: 1.5 });
          var canvas = document.createElement('canvas');
          var ctx = canvas.getContext('2d');
          canvas.height = viewport.height * scale;
          canvas.width = viewport.width * scale;
          ctx.scale(scale, scale);
          page.render({ canvasContext: ctx, viewport: viewport }).promise.then(function() {
            container.appendChild(canvas);
            if (num < pdf.numPages) renderPage(num + 1);
          });
        });
      };
      if (pdf.numPages > 0) renderPage(1);
    }).catch(function(err) {
      document.getElementById('msg').innerText = err && err.message ? err.message : 'Unable to render PDF';
    });
  } catch (e) {
    document.getElementById('msg').innerText = e && e.message ? e.message : 'Invalid PDF data';
  }
</script>
</body>
</html>`;
}

function inferImageMime(uri: string): string {
  const lower = uri.toLowerCase();
  if (lower.includes('.png')) return 'image/png';
  if (lower.includes('.webp')) return 'image/webp';
  return 'image/jpeg';
}

function blobToDataUri(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Failed reading image'));
      }
    };
    reader.onerror = () => reject(new Error('Failed reading image blob'));
    reader.readAsDataURL(blob);
  });
}

async function getIndustryAuthHeader(): Promise<string | null> {
  const [apiKey, apiSecret, token] = await Promise.all([
    AsyncStorage.getItem('apiKey').then(v => v || AsyncStorage.getItem('api_key')),
    AsyncStorage.getItem('apiSecret').then(v => v || AsyncStorage.getItem('api_secret')),
    AsyncStorage.getItem('token').then(
      v => v || AsyncStorage.getItem('authToken') || AsyncStorage.getItem('access_token'),
    ),
  ]);
  if (apiKey && apiSecret) {
    return `token ${apiKey.trim()}:${apiSecret.trim()}`;
  }
  if (token?.trim()) {
    const clean = token.trim();
    return clean.startsWith('token ') || clean.startsWith('Bearer ')
      ? clean
      : `token ${clean}`;
  }
  return null;
}

export const BlueJobApplicantsModal: React.FC<Props> = ({
  job,
  onClose,
  onOpenChat,
}) => {
  const [statusFilter, setStatusFilter] =
    useState<'All' | BlueAllApplicantStatus>('All');
  const [applicants, setApplicants] = useState<BlueJobApplicant[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const applicantsCountRef = useRef(0);
  const loadSeqRef = useRef(0);
  const APPLICANTS_PAGE_SIZE = 50;

  const [editingApplicant, setEditingApplicant] =
    useState<BlueJobApplicant | null>(null);
  const [nextStatus, setNextStatus] =
    useState<BlueApplicantStatus>('Under Review');
  const [remarks, setRemarks] = useState('');
  const [savingStatus, setSavingStatus] = useState(false);

  const [verifyingDoc, setVerifyingDoc] = useState<{
    applicantId: string;
    doc: BlueApplicationDocument;
  } | null>(null);
  const [docStatus, setDocStatus] =
    useState<BlueDocumentVerificationStatus>('Verified');
  const [docRemarks, setDocRemarks] = useState('');
  const [savingDoc, setSavingDoc] = useState(false);

  const [previewDoc, setPreviewDoc] = useState<{
    applicationId: string;
    documentId?: string;
    fileType?: 'resume';
    title: string;
    filePath: string;
  } | null>(null);
  const [previewAuthHeader, setPreviewAuthHeader] = useState<string | null>(
    null,
  );
  const [previewKind, setPreviewKind] = useState<'image' | 'pdf' | 'other'>(
    'other',
  );
  const [previewDataUri, setPreviewDataUri] = useState<string | null>(null);
  const [previewPdfHtml, setPreviewPdfHtml] = useState<string | null>(null);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewFileName, setPreviewFileName] = useState<string>('');
  const [previewLoading, setPreviewLoading] = useState(false);
  const [downloadingDoc, setDownloadingDoc] = useState(false);

  useEffect(() => {
    applicantsCountRef.current = applicants.length;
  }, [applicants.length]);

  const loadApplicants = useCallback(
    async (append = false) => {
      if (!job?.name) return;
      const seq = ++loadSeqRef.current;
      const nextOffset = append ? applicantsCountRef.current : 0;
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      try {
        const list = await getBlueJobApplicants({
          job_profile: job.name,
          status: statusFilter === 'All' ? undefined : statusFilter,
          limit: APPLICANTS_PAGE_SIZE,
          offset: nextOffset,
        });
        if (loadSeqRef.current !== seq) return;
        setHasMore(list.length >= APPLICANTS_PAGE_SIZE);
        setApplicants(prev => {
          if (!append) return list;
          const seen = new Set(prev.map(a => a.name));
          return [...prev, ...list.filter(a => !seen.has(a.name))];
        });
      } catch (err) {
        if (loadSeqRef.current !== seq) return;
        Alert.alert(
          'Applicants',
          err instanceof Error ? err.message : 'Could not fetch applicants',
        );
      } finally {
        if (loadSeqRef.current === seq) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [job?.name, statusFilter],
  );

  useEffect(() => {
    if (job?.name) {
      loadApplicants(false).catch(() => {});
    } else {
      loadSeqRef.current += 1;
      setApplicants([]);
      setHasMore(false);
      setEditingApplicant(null);
      setVerifyingDoc(null);
      setPreviewDoc(null);
    }
  }, [job?.name, loadApplicants]);

  useEffect(() => {
    let cancelled = false;
    if (!previewDoc) {
      setPreviewDataUri(null);
      setPreviewPdfHtml(null);
      setPreviewError(null);
      setPreviewLoading(false);
      return;
    }

    const inlineUrl = buildIndustryApplicationDocUrl({
      application_id: previewDoc.applicationId,
      document_id: previewDoc.documentId,
      file_type: previewDoc.fileType,
      download: 0,
    });

    const preparePreview = async () => {
      setPreviewLoading(true);
      setPreviewError(null);
      setPreviewDataUri(null);
      setPreviewPdfHtml(null);
      try {
        const auth = await getIndustryAuthHeader();
        if (cancelled) return;
        setPreviewAuthHeader(auth);

        const res = await fetch(inlineUrl, {
          method: 'GET',
          headers: auth ? { Authorization: auth } : undefined,
        });
        const contentType = (res.headers.get('content-type') || '').toLowerCase();

        if (!res.ok) {
          let serverMsg: string | undefined;
          if (contentType.includes('application/json')) {
            try {
              const json = await res.json();
              serverMsg = json?.message?.message || json?.message;
            } catch {
              // ignore JSON parse failure
            }
          }
          throw new Error(friendlyDocHttpError(res.status, serverMsg));
        }

        if (contentType.includes('application/json')) {
          const json = await res.json();
          throw new Error(
            json?.message?.message ||
              json?.message ||
              'Unexpected server response instead of file',
          );
        }

        const dispName = parseContentDispositionFileName(
          res.headers.get('content-disposition'),
        );
        const fileHint =
          dispName ||
          getFileName(previewDoc.filePath) ||
          (previewDoc.fileType === 'resume' ? 'resume.pdf' : 'document');
        if (!cancelled) setPreviewFileName(fileHint);

        const blob = await res.blob();
        if (!blob || blob.size === 0) {
          throw new Error('File is empty.');
        }

        const rawUri = await blobToDataUri(blob);
        const effectiveMime = (contentType || blob.type || '').toLowerCase();

        if (isImageKind(effectiveMime, fileHint)) {
          let dataUri = rawUri;
          if (dataUri.startsWith('data:application/octet-stream;')) {
            dataUri = dataUri.replace(
              'data:application/octet-stream;',
              `data:${inferImageMime(fileHint)};`,
            );
          } else if (dataUri.startsWith('data:;base64,')) {
            dataUri = dataUri.replace(
              'data:;base64,',
              `data:${inferImageMime(fileHint)};base64,`,
            );
          }
          if (!cancelled) {
            setPreviewKind('image');
            setPreviewDataUri(dataUri);
          }
        } else if (isPdfKind(effectiveMime, fileHint)) {
          const b64 = extractBase64(rawUri);
          if (!cancelled) {
            setPreviewKind('pdf');
            setPreviewPdfHtml(buildPdfViewerHtml(b64));
          }
        } else if (!cancelled) {
          setPreviewKind('other');
          setPreviewDataUri(rawUri);
        }
      } catch (err) {
        if (!cancelled) {
          setPreviewError(
            err instanceof Error ? err.message : 'Unable to load document.',
          );
        }
      } finally {
        if (!cancelled) setPreviewLoading(false);
      }
    };

    preparePreview();
    return () => {
      cancelled = true;
    };
  }, [previewDoc]);

  const handleDownloadPreviewDoc = async () => {
    if (!previewDoc || downloadingDoc) return;
    setDownloadingDoc(true);
    try {
      const auth = previewAuthHeader || (await getIndustryAuthHeader());
      const dlUrl = buildIndustryApplicationDocUrl({
        application_id: previewDoc.applicationId,
        document_id: previewDoc.documentId,
        file_type: previewDoc.fileType,
        download: 1,
      });
      const safeName =
        (
          previewFileName ||
          getFileName(previewDoc.filePath) ||
          (previewDoc.fileType === 'resume' ? 'resume.pdf' : 'document')
        ).replace(/[^A-Za-z0-9._-]/g, '_') || 'document';
      const localPath = `${Dirs.CacheDir}/${Date.now()}_${safeName}`;
      const res = await FileSystem.fetch(dlUrl, {
        method: 'GET',
        headers: auth ? { Authorization: auth } : undefined,
        path: localPath,
      });

      if (!res.ok) {
        throw new Error(friendlyDocHttpError(res.status));
      }

      if (Platform.OS === 'android') {
        await FileSystem.cpExternal(localPath, safeName, 'downloads');
        Alert.alert('Downloaded', `Saved ${safeName} to Downloads.`);
      } else {
        await Share.share({ url: `file://${localPath}`, title: safeName });
      }
    } catch (err) {
      Alert.alert(
        'Download Failed',
        err instanceof Error ? err.message : 'Unable to download document.',
      );
    } finally {
      setDownloadingDoc(false);
    }
  };

  const handleOpenStatusEdit = (app: BlueJobApplicant) => {
    if (app.status === 'Withdrawn') return;
    setEditingApplicant(app);
    const matched = UPDATE_STATUSES.includes(app.status as BlueApplicantStatus)
      ? (app.status as BlueApplicantStatus)
      : 'Under Review';
    setNextStatus(matched);
    setRemarks(app.industry_remarks || '');
  };

  const handleSaveStatus = async () => {
    if (!editingApplicant || savingStatus) return;
    setSavingStatus(true);
    try {
      const res = await updateBlueApplicationStatus({
        application_id: editingApplicant.name,
        status: nextStatus,
        industry_remarks: remarks.trim() || undefined,
      });
      setApplicants(prev =>
        prev.map(a =>
          a.name === editingApplicant.name
            ? {
                ...a,
                status: res.status || nextStatus,
                industry_remarks: res.industry_remarks ?? remarks.trim(),
              }
            : a,
        ),
      );
      setEditingApplicant(null);
    } catch (err) {
      Alert.alert(
        'Update Status',
        err instanceof Error ? err.message : 'Failed updating status',
      );
    } finally {
      setSavingStatus(false);
    }
  };

  const handleOpenVerifyDoc = (
    app: BlueJobApplicant,
    doc: BlueApplicationDocument,
  ) => {
    if (app.status === 'Withdrawn') return;
    setVerifyingDoc({ applicantId: app.name, doc });
    setDocStatus(
      DOC_STATUSES.includes(doc.verification_status as BlueDocumentVerificationStatus)
        ? (doc.verification_status as BlueDocumentVerificationStatus)
        : 'Verified',
    );
    setDocRemarks(doc.verification_remarks || '');
  };

  const handleSaveDocVerification = async () => {
    if (!verifyingDoc || savingDoc) return;
    setSavingDoc(true);
    try {
      const res = await verifyBlueApplicationDocument({
        application_id: verifyingDoc.applicantId,
        document_id: verifyingDoc.doc.name,
        verification_status: docStatus,
        verification_remarks: docRemarks.trim() || undefined,
      });
      setApplicants(prev =>
        prev.map(app =>
          app.name === verifyingDoc.applicantId
            ? {
                ...app,
                application_documents: app.application_documents.map(d =>
                  d.name === verifyingDoc.doc.name
                    ? {
                        ...d,
                        verification_status: res.verification_status || docStatus,
                        verification_remarks:
                          res.verification_remarks ?? docRemarks.trim(),
                        verified_by_user: res.verified_by_user,
                        verified_on: res.verified_on,
                      }
                    : d,
                ),
              }
            : app,
        ),
      );
      setVerifyingDoc(null);
    } catch (err) {
      Alert.alert(
        'Verify Document',
        err instanceof Error ? err.message : 'Failed verifying document',
      );
    } finally {
      setSavingDoc(false);
    }
  };

  return (
    <Modal
      visible={Boolean(job)}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.sheet}>
          <View style={styles.dragHandle} />
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.iconBadge}>
                <Users size={20} color="#FFFFFF" />
              </View>
              <View style={styles.flexOne}>
                <Text style={styles.title} numberOfLines={1}>
                  Applicants: {job?.job_title}
                </Text>
                <Text style={styles.subtitle} numberOfLines={1}>
                  {job?.trade_category} • {applicants.length} loaded
                </Text>
              </View>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={18} color="#475569" />
            </TouchableOpacity>
          </View>

          {/* Status Filter Strip */}
          <View style={styles.filterBar}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterScroll}
            >
              {FILTER_STATUSES.map(st => {
                const active = statusFilter === st;
                return (
                  <TouchableOpacity
                    key={st}
                    onPress={() => setStatusFilter(st)}
                    style={[styles.filterPill, active && styles.filterPillActive]}
                  >
                    <Text
                      style={[
                        styles.filterText,
                        active && styles.filterTextActive,
                      ]}
                    >
                      {st}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>

          <ScrollView
            style={styles.flexOne}
            contentContainerStyle={styles.listContent}
            refreshControl={
              <RefreshControl
                refreshing={loading && !loadingMore}
                onRefresh={() => loadApplicants(false)}
                colors={['#1769E0']}
              />
            }
          >
            {loading && applicants.length === 0 ? (
              <View style={styles.centerBox}>
                <ActivityIndicator size="large" color="#1769E0" />
              </View>
            ) : applicants.length === 0 ? (
              <View style={styles.centerBox}>
                <Users size={38} color="#CBD5E1" />
                <Text style={styles.emptyTitle}>No applicants yet</Text>
                <Text style={styles.emptySub}>
                  Workers applying to this job will appear here with shared
                  documents.
                </Text>
              </View>
            ) : (
              applicants.map(app => {
                const isWithdrawn = app.status === 'Withdrawn';
                const statusTheme = getStatusBadgeTheme(app.status);
                return (
                  <View
                    key={app.name}
                    style={[styles.card, isWithdrawn && styles.cardWithdrawn]}
                  >
                    <View style={styles.cardTop}>
                      <View style={styles.flexOne}>
                        <Text
                          style={[
                            styles.workerName,
                            isWithdrawn && styles.mutedText,
                          ]}
                        >
                          {app.worker_name}
                        </Text>
                        <Text style={styles.workerSub}>
                          {app.primary_trade || 'Worker'} •{' '}
                          {app.years_of_experience ?? 0} yrs exp
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.statusPill,
                          {
                            backgroundColor: statusTheme.bg,
                            borderColor: statusTheme.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusPillText,
                            { color: statusTheme.text },
                          ]}
                        >
                          {app.status}
                        </Text>
                      </View>
                    </View>

                    {isWithdrawn ? (
                      <View style={styles.withdrawnBanner}>
                        <Lock size={13} color="#64748B" />
                        <Text style={styles.withdrawnBannerText}>
                          Withdrawn by worker — status cannot be changed
                        </Text>
                      </View>
                    ) : null}

                    <View style={styles.metaRow}>
                      {app.city ? (
                        <View style={styles.metaItem}>
                          <MapPin
                            size={13}
                            color={isWithdrawn ? '#94A3B8' : '#1769E0'}
                          />
                          <Text style={styles.metaText}>{app.city}</Text>
                        </View>
                      ) : null}
                      {app.mobile_no ? (
                        <View style={styles.metaItem}>
                          <Phone size={13} color="#64748B" />
                          <Text style={styles.metaText}>{app.mobile_no}</Text>
                        </View>
                      ) : null}
                      {app.expected_pay ? (
                        <Text
                          style={[
                            styles.payText,
                            isWithdrawn && styles.mutedPayText,
                          ]}
                        >
                          ₹
                          {Math.round(app.expected_pay).toLocaleString('en-IN')}
                        </Text>
                      ) : null}
                    </View>

                    {app.industry_remarks ? (
                      <Text style={styles.remarksLine}>
                        Remarks: {app.industry_remarks}
                      </Text>
                    ) : null}

                    {app.resume ? (
                      <View style={styles.docsBox}>
                        <View style={styles.docItem}>
                          <FileText size={15} color="#1769E0" />
                          <View style={styles.flexOne}>
                            <Text style={styles.docType}>Applicant Resume</Text>
                            <Text style={styles.docFileName} numberOfLines={1}>
                              {getFileName(app.resume)}
                            </Text>
                          </View>
                          <TouchableOpacity
                            onPress={() =>
                              setPreviewDoc({
                                applicationId: app.name,
                                fileType: 'resume',
                                title: `${app.worker_name} — Resume`,
                                filePath: app.resume || '',
                              })
                            }
                            style={styles.docViewBtn}
                          >
                            <Eye size={12} color="#1769E0" />
                            <Text style={styles.docViewText}>View</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ) : null}

                    {/* Shared Documents with View & Per-Doc Verify Trigger (4.3) */}
                    {app.application_documents &&
                    app.application_documents.length > 0 ? (
                      <View style={styles.docsBox}>
                        <Text style={styles.docsHeading}>Shared Documents</Text>
                        {app.application_documents.map(doc => {
                          const fileUrl = doc.document_file || '';
                          const fileName = getFileName(fileUrl);
                          return (
                            <View key={doc.name} style={styles.docItem}>
                              <FileText
                                size={15}
                                color={isWithdrawn ? '#94A3B8' : '#1769E0'}
                              />
                              <View style={styles.flexOne}>
                                <Text style={styles.docType}>
                                  {doc.document_type}
                                  {doc.masked_number
                                    ? ` (${doc.masked_number})`
                                    : ''}
                                </Text>
                                {fileName ? (
                                  <Text
                                    style={styles.docFileName}
                                    numberOfLines={1}
                                  >
                                    {fileName}
                                  </Text>
                                ) : null}
                                {doc.verification_remarks ? (
                                  <Text
                                    style={styles.docRemark}
                                    numberOfLines={1}
                                  >
                                    {doc.verification_remarks}
                                  </Text>
                                ) : null}
                              </View>
                              <View style={styles.docRightCol}>
                                {fileUrl || doc.name ? (
                                  <TouchableOpacity
                                    onPress={() =>
                                      setPreviewDoc({
                                        applicationId: app.name,
                                        documentId: doc.name,
                                        title: doc.document_type,
                                        filePath: fileUrl,
                                      })
                                    }
                                    style={styles.docViewBtn}
                                  >
                                    <Eye size={12} color="#1769E0" />
                                    <Text style={styles.docViewText}>View</Text>
                                  </TouchableOpacity>
                                ) : null}
                                {isWithdrawn ? (
                                  <View style={styles.docVerifyBadgeLocked}>
                                    <Text style={styles.docVerifyTextLocked}>
                                      {doc.verification_status}
                                    </Text>
                                  </View>
                                ) : (
                                  <TouchableOpacity
                                    onPress={() => handleOpenVerifyDoc(app, doc)}
                                    style={styles.docVerifyBadge}
                                  >
                                    <Text style={styles.docVerifyText}>
                                      {doc.verification_status}
                                    </Text>
                                  </TouchableOpacity>
                                )}
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    ) : null}

                    {!isWithdrawn ? (
                      <View style={styles.actionsRow}>
                        <TouchableOpacity
                          onPress={() => handleOpenStatusEdit(app)}
                          style={styles.primaryActionBtn}
                        >
                          <CheckCircle2 size={15} color="#FFFFFF" />
                          <Text style={styles.primaryActionText}>
                            Update Status
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => onOpenChat(app)}
                          style={styles.secondaryActionBtn}
                        >
                          <MessageSquare size={15} color="#1769E0" />
                          <Text style={styles.secondaryActionText}>
                            Message
                          </Text>
                        </TouchableOpacity>
                      </View>
                    ) : null}
                  </View>
                );
              })
            )}
            {hasMore ? (
              <TouchableOpacity
                onPress={() => loadApplicants(true)}
                disabled={loadingMore || loading}
                style={styles.loadMoreBtn}
              >
                {loadingMore ? (
                  <ActivityIndicator size="small" color="#1769E0" />
                ) : (
                  <Text style={styles.loadMoreBtnText}>Load More Applicants</Text>
                )}
              </TouchableOpacity>
            ) : null}
          </ScrollView>

          {/* Inline Overlay: Update Application Status (4.2) */}
          {editingApplicant ? (
            <View style={styles.innerModalBackdrop}>
              <View style={styles.innerCard}>
                <Text style={styles.innerTitle}>
                  Update Status: {editingApplicant.worker_name}
                </Text>
                <View style={styles.chipsWrap}>
                  {UPDATE_STATUSES.map(st => {
                    const active = nextStatus === st;
                    return (
                      <TouchableOpacity
                        key={st}
                        onPress={() => setNextStatus(st)}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            active && styles.chipTextActive,
                          ]}
                        >
                          {st}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <TextInput
                  value={remarks}
                  onChangeText={setRemarks}
                  placeholder="Industry remarks shown to worker (optional)"
                  placeholderTextColor="#94A3B8"
                  multiline
                  style={styles.innerInput}
                />
                <View style={styles.innerBtns}>
                  <TouchableOpacity
                    onPress={() => setEditingApplicant(null)}
                    style={styles.cancelBtn}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSaveStatus}
                    disabled={savingStatus}
                    style={styles.saveBtn}
                  >
                    {savingStatus ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.saveBtnText}>Save Status</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ) : null}

          {/* Inline Overlay: Verify Document (4.3) */}
          {verifyingDoc ? (
            <View style={styles.innerModalBackdrop}>
              <View style={styles.innerCard}>
                <Text style={styles.innerTitle}>
                  Verify {verifyingDoc.doc.document_type}
                </Text>
                <View style={styles.chipsWrap}>
                  {DOC_STATUSES.map(st => {
                    const active = docStatus === st;
                    return (
                      <TouchableOpacity
                        key={st}
                        onPress={() => setDocStatus(st)}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            active && styles.chipTextActive,
                          ]}
                        >
                          {st}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
                <TextInput
                  value={docRemarks}
                  onChangeText={setDocRemarks}
                  placeholder="Reviewer remarks (e.g. ID matches worker details)"
                  placeholderTextColor="#94A3B8"
                  multiline
                  style={styles.innerInput}
                />
                <View style={styles.innerBtns}>
                  <TouchableOpacity
                    onPress={() => setVerifyingDoc(null)}
                    style={styles.cancelBtn}
                  >
                    <Text style={styles.cancelBtnText}>Cancel</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleSaveDocVerification}
                    disabled={savingDoc}
                    style={styles.saveBtn}
                  >
                    {savingDoc ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.saveBtnText}>Save Verification</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          ) : null}

          {/* Inline Document Preview Overlay (uses download_application_document API) */}
          {previewDoc ? (
            <View style={styles.previewOverlay}>
              <View style={styles.previewHeader}>
                <View style={styles.flexOne}>
                  <Text style={styles.innerTitle} numberOfLines={1}>
                    {previewDoc.title}
                  </Text>
                  <Text style={styles.docRemark} numberOfLines={1}>
                    {previewFileName || getFileName(previewDoc.filePath)}
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={() => setPreviewDoc(null)}
                  style={styles.closeBtn}
                >
                  <X size={18} color="#475569" />
                </TouchableOpacity>
              </View>
              <View style={styles.previewBody}>
                {previewLoading ? (
                  <ActivityIndicator size="large" color="#FFFFFF" />
                ) : previewError ? (
                  <View style={styles.previewErrorBox}>
                    <AlertCircle size={36} color="#F87171" />
                    <Text style={styles.previewErrorText}>{previewError}</Text>
                  </View>
                ) : previewKind === 'image' && previewDataUri ? (
                  <Image
                    source={{ uri: previewDataUri }}
                    style={styles.previewImage}
                    resizeMode="contain"
                  />
                ) : previewKind === 'pdf' && previewPdfHtml ? (
                  <WebView
                    originWhitelist={['*']}
                    source={{ html: previewPdfHtml }}
                    style={styles.previewWebView}
                  />
                ) : (
                  <WebView
                    source={{
                      uri: buildIndustryApplicationDocUrl({
                        application_id: previewDoc.applicationId,
                        document_id: previewDoc.documentId,
                        file_type: previewDoc.fileType,
                        download: 0,
                      }),
                      headers: previewAuthHeader
                        ? { Authorization: previewAuthHeader }
                        : undefined,
                    }}
                    style={styles.previewWebView}
                    startInLoadingState
                  />
                )}
              </View>
              <View style={styles.previewFooter}>
                <TouchableOpacity
                  onPress={handleDownloadPreviewDoc}
                  disabled={previewLoading || downloadingDoc || Boolean(previewError)}
                  style={[
                    styles.downloadBtn,
                    (previewLoading || downloadingDoc || Boolean(previewError)) &&
                      styles.btnDisabled,
                  ]}
                >
                  {downloadingDoc ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Download size={16} color="#FFFFFF" />
                  )}
                  <Text style={styles.saveBtnText}>
                    {downloadingDoc ? 'Downloading...' : 'Download'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
        </View>
      </View>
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
    justifyContent: 'space-between',
    padding: 16,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 10,
  },
  headerLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBadge: {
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
  filterBar: {
    backgroundColor: '#FFFFFF',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  filterScroll: { paddingHorizontal: 16, gap: 8 },
  filterPill: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  filterPillActive: { backgroundColor: '#1769E0' },
  filterText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  filterTextActive: { color: '#FFFFFF' },
  listContent: { padding: 16, paddingBottom: 40, gap: 12 },
  centerBox: { alignItems: 'center', justifyContent: 'center', paddingVertical: 48 },
  emptyTitle: { fontSize: 16, fontWeight: '800', color: '#1E293B', marginTop: 10 },
  emptySub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
    paddingHorizontal: 20,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardWithdrawn: {
    backgroundColor: '#F8FAFC',
    borderColor: '#CBD5E1',
    borderLeftWidth: 4,
    borderLeftColor: '#94A3B8',
  },
  mutedText: { color: '#64748B' },
  mutedPayText: { color: '#64748B' },
  withdrawnBanner: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  withdrawnBannerText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#64748B',
    flex: 1,
  },
  cardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
  },
  workerName: { fontSize: 15, fontWeight: '800', color: '#0F172A' },
  workerSub: { fontSize: 12, color: '#64748B', marginTop: 2 },
  statusPill: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  statusPillText: { fontSize: 11, fontWeight: '800', color: '#1D4ED8' },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    marginTop: 10,
  },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  metaText: { fontSize: 12, color: '#475569', fontWeight: '600' },
  payText: { fontSize: 12, color: '#15803D', fontWeight: '800' },
  remarksLine: {
    marginTop: 8,
    fontSize: 12,
    color: '#334155',
    backgroundColor: '#F8FAFC',
    padding: 8,
    borderRadius: 8,
  },
  docsBox: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    gap: 6,
  },
  docsHeading: { fontSize: 11, fontWeight: '800', color: '#475569' },
  docItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 9,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  docType: { fontSize: 12, fontWeight: '700', color: '#0F172A' },
  docRemark: { fontSize: 11, color: '#64748B', marginTop: 2 },
  docVerifyBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  docVerifyText: { fontSize: 10, fontWeight: '800', color: '#1D4ED8' },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 12,
  },
  primaryActionBtn: {
    flex: 1,
    backgroundColor: '#1769E0',
    borderRadius: 10,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  primaryActionText: { fontSize: 12, fontWeight: '800', color: '#FFFFFF' },
  secondaryActionBtn: {
    flex: 1,
    backgroundColor: '#EFF6FF',
    borderRadius: 10,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  secondaryActionText: { fontSize: 12, fontWeight: '800', color: '#1769E0' },
  innerModalBackdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  innerCard: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 18,
  },
  innerTitle: { fontSize: 15, fontWeight: '800', color: '#0F172A', marginBottom: 12 },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  chip: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  chipActive: { backgroundColor: '#1769E0', borderColor: '#1769E0' },
  chipText: { fontSize: 11, fontWeight: '700', color: '#475569' },
  chipTextActive: { color: '#FFFFFF' },
  innerInput: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 12,
    fontSize: 13,
    color: '#0F172A',
    minHeight: 74,
    textAlignVertical: 'top',
  },
  innerBtns: { flexDirection: 'row', gap: 10, marginTop: 14 },
  cancelBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#F1F5F9',
    alignItems: 'center',
  },
  cancelBtnText: { fontSize: 13, fontWeight: '700', color: '#475569' },
  saveBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#1769E0',
    alignItems: 'center',
  },
  saveBtnText: { fontSize: 13, fontWeight: '800', color: '#FFFFFF' },
  docFileName: { fontSize: 11, fontWeight: '600', color: '#475569', marginTop: 2 },
  docRightCol: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  docViewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  docViewText: { fontSize: 10, fontWeight: '800', color: '#1769E0' },
  docVerifyBadgeLocked: {
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
  },
  docVerifyTextLocked: { fontSize: 10, fontWeight: '800', color: '#64748B' },
  previewOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#FFFFFF',
    zIndex: 30,
  },
  previewHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
    gap: 10,
  },
  previewBody: {
    flex: 1,
    backgroundColor: '#0F172A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  previewImage: { width: '100%', height: '100%' },
  previewWebView: { flex: 1, width: '100%' },
  previewErrorBox: { alignItems: 'center', padding: 24, gap: 10 },
  previewErrorText: { color: '#FCA5A5', fontSize: 13, textAlign: 'center' },
  previewFooter: {
    padding: 14,
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    backgroundColor: '#FFFFFF',
  },
  downloadBtn: {
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: '#1769E0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  btnDisabled: { opacity: 0.5 },
  loadMoreBtn: {
    marginTop: 8,
    marginBottom: 12,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1.2,
    borderColor: '#1769E0',
    backgroundColor: '#FFFFFF',
  },
  loadMoreBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#1769E0',
  },
});
