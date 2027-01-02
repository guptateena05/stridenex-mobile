import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import DateTimePickerModal from 'react-native-modal-datetime-picker';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { useFocusEffect, useNavigation, useRoute } from '@react-navigation/native';
import {
  Banknote,
  Calendar,
  CheckCircle2,
  Clock,
  Edit3,
  HardHat,
  Lock,
  MapPin,
  MessageSquare,
  Plus,
  Search,
  Send,
  ShieldAlert,
  Sparkles,
  Users,
  X,
} from 'lucide-react-native';
import { typography } from '@/theme/typography';
import { useIndustry } from '@/context/IndustryContext';
import {
  closeBlueCollarJob,
  getBlueCollarCities,
  getBlueCollarTradeCategories,
  getIndustryBlueCollarJobs,
  getSentBlueDirectRequests,
  publishBlueCollarJob,
  searchBlueWorkers,
  updateJobProfile,
} from '@/api/industry.services';
import {
  BlueCollarCityOption,
  BlueCollarJob,
  BlueCollarJobStatus,
  BlueCollarPayUnit,
  BlueCollarShiftType,
  BlueCollarTargetPlatform,
  BlueCollarTradeCategory,
  BlueCollarWorkType,
  BlueDirectRequestStatus,
  BlueJobApplicant,
  BlueMessageReferenceDoctype,
  BlueSentDirectRequest,
  BlueWorkerSearchItem,
  PublishBlueCollarJobPayload,
} from '@/types/industry';
import { SkeletonLoader } from '@/components/Shared/SkeletonLoader';
import { SwipeableRow, SwipeAction } from '@/components/Shared/SwipeableRow';
import { BlueJobApplicantsModal } from './blueCollar/BlueJobApplicantsModal';
import { BlueRequestMessagesModal } from './blueCollar/BlueRequestMessagesModal';
import { SendDirectRequestModal } from './blueCollar/SendDirectRequestModal';

type SectionTab = 'jobs' | 'workers' | 'requests';
type StatusFilter = 'All' | 'Open' | 'Closed';

const STATUS_FILTERS: StatusFilter[] = ['All', 'Open', 'Closed'];
const REQUEST_FILTERS: ReadonlyArray<'All' | BlueDirectRequestStatus> = [
  'All',
  'Pending',
  'Accepted',
  'Declined',
  'Expired',
];
const TARGET_PLATFORMS: BlueCollarTargetPlatform[] = ['Blue-Collar Portal', 'Both'];
const WORK_TYPES: BlueCollarWorkType[] = ['Full-Time', 'Contract', 'Daily Wage'];
const SHIFT_TYPES: BlueCollarShiftType[] = ['Day Shift', 'Night Shift', 'Rotational'];
const PAY_UNITS: BlueCollarPayUnit[] = ['Per Month', 'Per Day'];
const EDIT_STATUSES: BlueCollarJobStatus[] = ['Open', 'Closed', 'Draft', 'Expired'];

interface FormState {
  job_title: string;
  job_description: string;
  trade_category: string;
  target_platform: BlueCollarTargetPlatform;
  work_type: BlueCollarWorkType;
  shift_type: BlueCollarShiftType;
  pay_unit: BlueCollarPayUnit;
  shift_timing: string;
  duration_label: string;
  experience: string;
  location: string;
  site_city: string;
  site_latitude: string;
  site_longitude: string;
  salary_from: string;
  salary_to: string;
  openings: string;
  last_date: string;
  facilities_provided: string;
  safety_requirements: string;
  contact_person: string;
  contact_email: string;
  contact_phone: string;
  status: BlueCollarJobStatus;
}

const createInitialForm = (
  defaultTrade = '',
  defaultCity = '',
  defaultLocation = '',
): FormState => ({
  job_title: '',
  job_description: '',
  trade_category: defaultTrade,
  target_platform: 'Blue-Collar Portal',
  work_type: 'Full-Time',
  shift_type: 'Day Shift',
  pay_unit: 'Per Month',
  shift_timing: '',
  duration_label: '',
  experience: '',
  location: defaultLocation,
  site_city: defaultCity,
  site_latitude: '',
  site_longitude: '',
  salary_from: '',
  salary_to: '',
  openings: '',
  last_date: '',
  facilities_provided: '',
  safety_requirements: '',
  contact_person: '',
  contact_email: '',
  contact_phone: '',
  status: 'Open',
});

const formatSalaryRange = (job: BlueCollarJob): string => {
  const from = job.salary_from ? Number(job.salary_from) : 0;
  const to = job.salary_to ? Number(job.salary_to) : 0;
  const unit = job.pay_unit ? ` / ${job.pay_unit}` : '';
  if (from > 0 && to > 0) {
    return `₹${from.toLocaleString('en-IN')} - ₹${to.toLocaleString('en-IN')}${unit}`;
  }
  if (from > 0) {
    return `₹${from.toLocaleString('en-IN')}+${unit}`;
  }
  if (to > 0) {
    return `Up to ₹${to.toLocaleString('en-IN')}${unit}`;
  }
  return 'Salary Not Specified';
};

const formatDisplayDate = (dateStr?: string | null): string => {
  if (!dateStr) return 'No Deadline';
  const clean = dateStr.split(' ')[0];
  const parts = clean.split('-');
  if (parts.length === 3) {
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  }
  return dateStr;
};

export const IndustryBlueCollarJobsScreen = () => {
  const navigation = useNavigation<any>();
  const route = useRoute<any>();
  const { industryData } = useIndustry();

  const companyName = industryData?.company_name || industryData?.name || '';
  const defaultCity = industryData?.location?.city || '';
  const defaultAddress = industryData?.location?.address_line_1 || defaultCity;

  const [activeSection, setActiveSection] = useState<SectionTab>('jobs');
  const [jobs, setJobs] = useState<BlueCollarJob[]>([]);
  const [jobsHasMore, setJobsHasMore] = useState(false);
  const [jobsLoadingMore, setJobsLoadingMore] = useState(false);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('All');
  const [loading, setLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [closingJobName, setClosingJobName] = useState<string | null>(null);

  const [applicantsJob, setApplicantsJob] = useState<BlueCollarJob | null>(null);

  // Phase 3 - 5.1 Search Workers
  const [workers, setWorkers] = useState<BlueWorkerSearchItem[]>([]);
  const [workersTotal, setWorkersTotal] = useState(0);
  const [workersLoading, setWorkersLoading] = useState(false);
  const [workersLoadingMore, setWorkersLoadingMore] = useState(false);
  const [workerSearch, setWorkerSearch] = useState('');
  const [workerTradeFilter, setWorkerTradeFilter] = useState('');
  const [workerCityFilter, setWorkerCityFilter] = useState('');
  const [workerCityDropdownOpen, setWorkerCityDropdownOpen] = useState(false);
  const [workerCityOptions, setWorkerCityOptions] = useState<
    BlueCollarCityOption[]
  >([]);
  const [workerCitiesLoading, setWorkerCitiesLoading] = useState(false);
  const [workerAvailability, setWorkerAvailability] = useState<
    'All' | 'Available for Work' | 'Busy / On Assignment'
  >('All');
  const [workerMinExp, setWorkerMinExp] = useState('');
  const [workerMaxExp, setWorkerMaxExp] = useState('');
  const [workerMaxPay, setWorkerMaxPay] = useState('');
  const [debouncedWorkerFilters, setDebouncedWorkerFilters] = useState({
    search: '',
    city: '',
    minExp: '',
    maxExp: '',
    maxPay: '',
  });
  const workersSeqRef = useRef(0);
  const workersCountRef = useRef(0);
  const jobsCountRef = useRef(0);
  const sentReqCountRef = useRef(0);
  const [requestWorker, setRequestWorker] =
    useState<BlueWorkerSearchItem | null>(null);

  // Phase 3 - 5.3 Sent Direct Requests
  const [sentRequests, setSentRequests] = useState<BlueSentDirectRequest[]>([]);
  const [sentReqHasMore, setSentReqHasMore] = useState(false);
  const [sentReqLoadingMore, setSentReqLoadingMore] = useState(false);
  const [sentReqFilter, setSentReqFilter] =
    useState<'All' | BlueDirectRequestStatus>('All');
  const [sentReqLoading, setSentReqLoading] = useState(false);

  // Phase 3 - 6.3/6.4 2-Way Messaging Modal
  const [chatState, setChatState] = useState<{
    doctype: BlueMessageReferenceDoctype;
    name: string;
    title: string;
    subtitle?: string;
  } | null>(null);

  const [tradeCategories, setTradeCategories] = useState<BlueCollarTradeCategory[]>([]);
  const [tradesLoading, setTradesLoading] = useState(false);

  const [cityQuery, setCityQuery] = useState('');
  const [cityOptions, setCityOptions] = useState<BlueCollarCityOption[]>([]);
  const [citiesLoading, setCitiesLoading] = useState(false);

  const [isModalVisible, setIsModalVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [editingJob, setEditingJob] = useState<BlueCollarJob | null>(null);
  const [form, setForm] = useState<FormState>(() =>
    createInitialForm('', defaultCity, defaultAddress),
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const fetchTrades = useCallback(async () => {
    try {
      setTradesLoading(true);
      const list = await getBlueCollarTradeCategories();
      setTradeCategories(list);
      if (list.length > 0) {
        setForm(prev =>
          prev.trade_category ? prev : { ...prev, trade_category: list[0].name },
        );
      }
    } catch (err) {
      console.warn('Failed fetching trade categories:', err);
    } finally {
      setTradesLoading(false);
    }
  }, []);

  const JOBS_PAGE_SIZE = 50;
  const WORKERS_PAGE_SIZE = 30;
  const REQUESTS_PAGE_SIZE = 30;

  useEffect(() => {
    jobsCountRef.current = jobs.length;
  }, [jobs.length]);

  useEffect(() => {
    workersCountRef.current = workers.length;
  }, [workers.length]);

  useEffect(() => {
    sentReqCountRef.current = sentRequests.length;
  }, [sentRequests.length]);

  const fetchJobs = useCallback(
    async (append = false) => {
      const nextOffset = append ? jobsCountRef.current : 0;
      try {
        if (append) {
          setJobsLoadingMore(true);
        } else {
          setLoading(true);
        }
        const list = await getIndustryBlueCollarJobs({
          status: statusFilter === 'All' ? undefined : statusFilter,
          limit: JOBS_PAGE_SIZE,
          offset: nextOffset,
        });
        setJobsHasMore(list.length >= JOBS_PAGE_SIZE);
        setJobs(prev => {
          if (!append) return list;
          const seen = new Set(prev.map(j => j.name));
          return [...prev, ...list.filter(j => !seen.has(j.name))];
        });
      } catch (err: any) {
        Alert.alert('Error', err?.message || 'Failed to load blue-collar jobs');
      } finally {
        setLoading(false);
        setJobsLoadingMore(false);
        setRefreshing(false);
      }
    },
    [statusFilter],
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedWorkerFilters({
        search: workerSearch,
        city: workerCityFilter,
        minExp: workerMinExp,
        maxExp: workerMaxExp,
        maxPay: workerMaxPay,
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [
    workerSearch,
    workerCityFilter,
    workerMinExp,
    workerMaxExp,
    workerMaxPay,
  ]);

  useEffect(() => {
    if (activeSection !== 'workers' || !workerCityDropdownOpen) return;
    let active = true;
    const timer = setTimeout(() => {
      setWorkerCitiesLoading(true);
      getBlueCollarCities(workerCityFilter, 20)
        .then(list => {
          if (active) setWorkerCityOptions(list);
        })
        .catch(() => {
          if (active) setWorkerCityOptions([]);
        })
        .finally(() => {
          if (active) setWorkerCitiesLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [activeSection, workerCityDropdownOpen, workerCityFilter]);

  const fetchWorkers = useCallback(
    async (append = false) => {
      const seq = ++workersSeqRef.current;
      const nextOffset = append ? workersCountRef.current : 0;
      try {
        if (append) {
          setWorkersLoadingMore(true);
        } else {
          setWorkersLoading(true);
        }
        const minExpNum = Number(debouncedWorkerFilters.minExp);
        const maxExpNum = Number(debouncedWorkerFilters.maxExp);
        const maxPayNum = Number(debouncedWorkerFilters.maxPay);
        const res = await searchBlueWorkers({
          trade: workerTradeFilter || undefined,
          city: debouncedWorkerFilters.city.trim() || undefined,
          availability:
            workerAvailability === 'All' ? undefined : workerAvailability,
          min_exp:
            debouncedWorkerFilters.minExp.trim() && Number.isFinite(minExpNum)
              ? minExpNum
              : undefined,
          max_exp:
            debouncedWorkerFilters.maxExp.trim() && Number.isFinite(maxExpNum)
              ? maxExpNum
              : undefined,
          max_pay:
            debouncedWorkerFilters.maxPay.trim() && Number.isFinite(maxPayNum)
              ? maxPayNum
              : undefined,
          search: debouncedWorkerFilters.search.trim() || undefined,
          limit: WORKERS_PAGE_SIZE,
          offset: nextOffset,
        });
        if (workersSeqRef.current !== seq) return;
        setWorkers(prev => {
          if (!append) return res.items;
          const seen = new Set(prev.map(w => w.name));
          return [...prev, ...res.items.filter(w => !seen.has(w.name))];
        });
        setWorkersTotal(res.total);
      } catch (err: any) {
        if (workersSeqRef.current !== seq) return;
        Alert.alert('Search Workers', err?.message || 'Could not search workers');
      } finally {
        if (workersSeqRef.current === seq) {
          setWorkersLoading(false);
          setWorkersLoadingMore(false);
          setRefreshing(false);
        }
      }
    },
    [
      workerTradeFilter,
      workerAvailability,
      debouncedWorkerFilters,
    ],
  );

  const fetchSentRequests = useCallback(
    async (append = false) => {
      const nextOffset = append ? sentReqCountRef.current : 0;
      try {
        if (append) {
          setSentReqLoadingMore(true);
        } else {
          setSentReqLoading(true);
        }
        const list = await getSentBlueDirectRequests({
          status: sentReqFilter === 'All' ? undefined : sentReqFilter,
          limit: REQUESTS_PAGE_SIZE,
          offset: nextOffset,
        });
        setSentReqHasMore(list.length >= REQUESTS_PAGE_SIZE);
        setSentRequests(prev => {
          if (!append) return list;
          const seen = new Set(prev.map(r => r.name));
          return [...prev, ...list.filter(r => !seen.has(r.name))];
        });
      } catch (err: any) {
        Alert.alert(
          'Sent Requests',
          err?.message || 'Could not load sent requests',
        );
      } finally {
        setSentReqLoading(false);
        setSentReqLoadingMore(false);
        setRefreshing(false);
      }
    },
    [sentReqFilter],
  );

  useEffect(() => {
    if (activeSection === 'workers') {
      fetchWorkers(false);
    } else if (activeSection === 'requests') {
      fetchSentRequests(false);
    }
  }, [activeSection, fetchWorkers, fetchSentRequests]);

  useEffect(() => {
    fetchTrades();
  }, [fetchTrades]);

  useEffect(() => {
    if (!isModalVisible) return;
    let active = true;
    const timer = setTimeout(() => {
      setCitiesLoading(true);
      getBlueCollarCities(cityQuery, 20)
        .then(list => {
          if (active) setCityOptions(list);
        })
        .catch(() => {
          if (active) setCityOptions([]);
        })
        .finally(() => {
          if (active) setCitiesLoading(false);
        });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [cityQuery, isModalVisible]);

  const openPostModal = useCallback(() => {
    setEditingJob(null);
    setFormError(null);
    setCityQuery('');
    const firstTrade = tradeCategories[0]?.name || '';
    setForm(createInitialForm(firstTrade, defaultCity, defaultAddress));
    setIsModalVisible(true);
    if (tradeCategories.length === 0) {
      fetchTrades();
    }
  }, [tradeCategories, defaultCity, defaultAddress, fetchTrades]);

  useFocusEffect(
    useCallback(() => {
      fetchJobs();

      if (route.params?.openForm) {
        openPostModal();
        navigation.setParams({ openForm: undefined });
      }
    }, [fetchJobs, route.params?.openForm, openPostModal, navigation]),
  );

  const openEditModal = (job: BlueCollarJob) => {
    setEditingJob(job);
    setFormError(null);
    setCityQuery('');
    setForm({
      job_title: job.job_title || '',
      job_description: job.job_description || '',
      trade_category: job.trade_category || tradeCategories[0]?.name || '',
      target_platform:
        job.target_platform === 'Both' ? 'Both' : 'Blue-Collar Portal',
      work_type:
        job.work_type === 'Contract' || job.work_type === 'Daily Wage'
          ? job.work_type
          : 'Full-Time',
      shift_type:
        job.shift_type === 'Night Shift' || job.shift_type === 'Rotational'
          ? job.shift_type
          : 'Day Shift',
      pay_unit: job.pay_unit === 'Per Day' ? 'Per Day' : 'Per Month',
      shift_timing: job.shift_timing || '',
      duration_label: job.duration_label || '',
      experience: job.experience || '',
      location: job.location || '',
      site_city: job.site_city || '',
      site_latitude:
        job.site_latitude !== null && job.site_latitude !== undefined
          ? String(job.site_latitude)
          : '',
      site_longitude:
        job.site_longitude !== null && job.site_longitude !== undefined
          ? String(job.site_longitude)
          : '',
      salary_from: job.salary_from ? String(job.salary_from) : '',
      salary_to: job.salary_to ? String(job.salary_to) : '',
      openings: job.openings ? String(job.openings) : '',
      last_date: job.last_date ? String(job.last_date).split(' ')[0] : '',
      facilities_provided: job.facilities_provided || '',
      safety_requirements: job.safety_requirements || '',
      contact_person: job.contact_person || '',
      contact_email: job.contact_email || '',
      contact_phone: job.contact_phone || '',
      status:
        job.status === 'Closed' ||
        job.status === 'Draft' ||
        job.status === 'Expired'
          ? job.status
          : 'Open',
    });
    setIsModalVisible(true);
    if (tradeCategories.length === 0) {
      fetchTrades();
    }
  };

  const handleCloseJob = (job: BlueCollarJob) => {
    Alert.alert(
      'Close Blue-Collar Job?',
      `Mark "${job.job_title}" as Closed and stop accepting new applicants?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Close Job',
          style: 'destructive',
          onPress: async () => {
            try {
              setClosingJobName(job.name);
              await closeBlueCollarJob(job.name);
              Alert.alert('Success', 'Blue-collar job closed successfully.');
              fetchJobs();
            } catch (err: any) {
              Alert.alert('Error', err?.message || 'Failed to close job');
            } finally {
              setClosingJobName(null);
            }
          },
        },
      ],
    );
  };

  const updateField = <K extends keyof FormState>(key: K, value: FormState[K]) => {
    setForm(prev => ({ ...prev, [key]: value }));
    if (formError) setFormError(null);
  };

  const handleSubmit = async () => {
    const cleanTitle = form.job_title.trim();
    const cleanDesc = form.job_description.trim();
    const cleanTrade = form.trade_category.trim();

    if (!cleanTitle) {
      setFormError('Job title is required.');
      return;
    }
    if (!cleanTrade) {
      setFormError('Please select a trade category.');
      return;
    }
    if (!cleanDesc) {
      setFormError('Job description is required.');
      return;
    }

    const minSalary = form.salary_from.trim() ? Number(form.salary_from) : undefined;
    const maxSalary = form.salary_to.trim() ? Number(form.salary_to) : undefined;
    if (
      (minSalary !== undefined && Number.isNaN(minSalary)) ||
      (maxSalary !== undefined && Number.isNaN(maxSalary))
    ) {
      setFormError('Salary fields must be valid numbers.');
      return;
    }
    if (
      minSalary !== undefined &&
      maxSalary !== undefined &&
      minSalary > maxSalary
    ) {
      setFormError('Minimum salary cannot be greater than maximum salary.');
      return;
    }

    const openingsNum = form.openings.trim() ? Number(form.openings) : undefined;
    if (openingsNum !== undefined && (Number.isNaN(openingsNum) || openingsNum < 1)) {
      setFormError('Openings must be a positive number.');
      return;
    }

    const latNum = form.site_latitude.trim()
      ? Number(form.site_latitude)
      : undefined;
    const lngNum = form.site_longitude.trim()
      ? Number(form.site_longitude)
      : undefined;
    if (
      (latNum !== undefined && Number.isNaN(latNum)) ||
      (lngNum !== undefined && Number.isNaN(lngNum))
    ) {
      setFormError('Latitude and Longitude must be valid decimal numbers.');
      return;
    }

    const payload: PublishBlueCollarJobPayload = {
      job_title: cleanTitle,
      job_description: cleanDesc,
      trade_category: cleanTrade,
      target_platform: form.target_platform,
      work_type: form.work_type,
      shift_type: form.shift_type,
      pay_unit: form.pay_unit,
    };

    if (form.shift_timing.trim()) payload.shift_timing = form.shift_timing.trim();
    if (form.duration_label.trim()) payload.duration_label = form.duration_label.trim();
    if (form.experience.trim()) payload.experience = form.experience.trim();
    if (form.location.trim()) payload.location = form.location.trim();
    if (form.site_city.trim()) payload.site_city = form.site_city.trim();
    if (latNum !== undefined) payload.site_latitude = latNum;
    if (lngNum !== undefined) payload.site_longitude = lngNum;
    if (minSalary !== undefined) payload.salary_from = minSalary;
    if (maxSalary !== undefined) payload.salary_to = maxSalary;
    if (openingsNum !== undefined) payload.openings = openingsNum;
    if (form.last_date.trim()) payload.last_date = form.last_date.trim();
    if (form.facilities_provided.trim()) {
      payload.facilities_provided = form.facilities_provided.trim();
    }
    if (form.safety_requirements.trim()) {
      payload.safety_requirements = form.safety_requirements.trim();
    }
    if (form.contact_person.trim()) payload.contact_person = form.contact_person.trim();
    if (form.contact_email.trim()) payload.contact_email = form.contact_email.trim();
    if (form.contact_phone.trim()) payload.contact_phone = form.contact_phone.trim();

    try {
      setSubmitting(true);
      if (editingJob) {
        await updateJobProfile({
          name: editingJob.name,
          industry: editingJob.industry || companyName || undefined,
          ...payload,
          status: form.status,
          is_active: form.status === 'Closed' ? 0 : 1,
        });
        if (form.status === 'Closed' && editingJob.status !== 'Closed') {
          await closeBlueCollarJob(editingJob.name);
        }
        Alert.alert('Success', 'Blue-collar job updated successfully.');
      } else {
        await publishBlueCollarJob(payload);
        Alert.alert(
          'Success',
          'Blue-collar job published! Matching workers are being notified.',
        );
      }
      setIsModalVisible(false);
      setEditingJob(null);
      fetchJobs();
    } catch (err: any) {
      setFormError(err?.message || 'Failed to save blue-collar job.');
    } finally {
      setSubmitting(false);
    }
  };

  const summaryStats = useMemo(() => {
    const openCount = jobs.filter(j => j.status === 'Open').length;
    const openingsSum = jobs.reduce((acc, j) => acc + (Number(j.openings) || 0), 0);
    const applicantsSum = jobs.reduce(
      (acc, j) => acc + (Number(j.applicant_count) || 0),
      0,
    );
    return { openCount, openingsSum, applicantsSum };
  }, [jobs]);

  const statusBadgeStyle = (status: string) => {
    switch (status) {
      case 'Open':
        return { bg: '#ECFDF5', border: '#A7F3D0', text: '#059669' };
      case 'Closed':
        return { bg: '#FEF2F2', border: '#FECACA', text: '#DC2626' };
      case 'Draft':
        return { bg: '#FEF3C7', border: '#FDE68A', text: '#B45309' };
      default:
        return { bg: '#F1F5F9', border: '#E2E8F0', text: '#64748B' };
    }
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              if (activeSection === 'workers') {
                fetchWorkers();
              } else if (activeSection === 'requests') {
                fetchSentRequests();
              } else {
                fetchJobs();
              }
            }}
          />
        }
      >
        <Animated.View entering={FadeInUp.delay(50)} style={styles.header}>
          <View style={styles.headerRow}>
            <Text style={styles.title}>Blue-Collar Jobs</Text>
            <View style={styles.headerBadge}>
              <HardHat size={11} color="#1769E0" />
              <Text style={styles.headerBadgeText}>STRIDENEX BLUE</Text>
            </View>
          </View>
          <Text style={styles.subtitle}>
            Publish trades, manage shifts & close openings for blue-collar workers
          </Text>
        </Animated.View>

        {/* Summary Row */}
        <Animated.View entering={FadeInUp.delay(90)} style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{summaryStats.openCount}</Text>
            <Text style={styles.statLabel}>Open Jobs</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{summaryStats.openingsSum}</Text>
            <Text style={styles.statLabel}>Total Openings</Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statValue}>{summaryStats.applicantsSum}</Text>
            <Text style={styles.statLabel}>Applicants</Text>
          </View>
        </Animated.View>

        {/* Phase 3 Section Tabs: Job Postings | Find Workers | Sent Requests */}
        <View style={styles.sectionTabsWrap}>
          {(
            [
              { id: 'jobs' as const, label: 'Job Postings' },
              { id: 'workers' as const, label: 'Find Workers' },
              { id: 'requests' as const, label: 'Sent Requests' },
            ] as const
          ).map(tab => {
            const active = activeSection === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                onPress={() => setActiveSection(tab.id)}
                style={[styles.sectionTabBtn, active && styles.sectionTabBtnActive]}
              >
                <Text
                  style={[
                    styles.sectionTabText,
                    active && styles.sectionTabTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {activeSection === 'jobs' ? (
          <>
            {/* Primary CTA */}
            <Animated.View entering={FadeInUp.delay(130)} style={styles.ctaWrap}>
              <TouchableOpacity style={styles.postBtn} onPress={openPostModal}>
                <Plus size={17} color="#FFFFFF" />
                <Text style={styles.postBtnText}>Post Blue-Collar Job</Text>
              </TouchableOpacity>
            </Animated.View>

            {/* Status Filter Chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterChipsRow}
            >
              {STATUS_FILTERS.map(st => {
                const active = statusFilter === st;
                return (
                  <TouchableOpacity
                    key={st}
                    onPress={() => setStatusFilter(st)}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.filterChipTextActive,
                      ]}
                    >
                      {st}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </>
        ) : null}

        {activeSection === 'workers' ? (
          <View style={styles.listGap}>
            <View style={styles.workerFilterCard}>
              <View style={styles.searchWrap}>
                <Search size={16} color="#64748B" />
                <TextInput
                  value={workerSearch}
                  onChangeText={setWorkerSearch}
                  placeholder="Search name, skill, or keyword..."
                  placeholderTextColor="#94A3B8"
                  style={styles.searchInput}
                />
              </View>

              <View style={styles.cityDropdownWrap}>
                <View style={styles.cityInputRow}>
                  <MapPin size={15} color="#64748B" />
                  <TextInput
                    value={workerCityFilter}
                    onFocus={() => setWorkerCityDropdownOpen(true)}
                    onChangeText={val => {
                      setWorkerCityFilter(val);
                      if (!workerCityDropdownOpen) {
                        setWorkerCityDropdownOpen(true);
                      }
                    }}
                    placeholder="City (type or pick, e.g. Ahilyanagar)"
                    placeholderTextColor="#94A3B8"
                    style={styles.searchInput}
                  />
                  {workerCityFilter ? (
                    <TouchableOpacity
                      onPress={() => {
                        setWorkerCityFilter('');
                        setWorkerCityDropdownOpen(false);
                      }}
                      hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                    >
                      <X size={15} color="#64748B" />
                    </TouchableOpacity>
                  ) : null}
                  <TouchableOpacity
                    onPress={() => setWorkerCityDropdownOpen(v => !v)}
                    style={styles.cityToggleBtn}
                  >
                    <Text style={styles.cityToggleText}>
                      {workerCityDropdownOpen ? 'Hide' : 'Cities'}
                    </Text>
                  </TouchableOpacity>
                </View>

                {workerCityDropdownOpen ? (
                  <View style={styles.cityDropdownMenu}>
                    {workerCitiesLoading ? (
                      <ActivityIndicator
                        size="small"
                        color="#1769E0"
                        style={styles.inlineLoaderSm}
                      />
                    ) : workerCityOptions.length > 0 ? (
                      <View style={styles.cityChipsList}>
                        {workerCityOptions.map(c => {
                          const active =
                            workerCityFilter.trim().toLowerCase() ===
                            c.name.trim().toLowerCase();
                          return (
                            <TouchableOpacity
                              key={c.name}
                              onPress={() => {
                                setWorkerCityFilter(c.name);
                                setWorkerCityDropdownOpen(false);
                              }}
                              style={[styles.chip, active && styles.chipActive]}
                            >
                              <Text
                                style={[
                                  styles.chipText,
                                  active && styles.chipTextActive,
                                ]}
                              >
                                {c.name}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    ) : (
                      <Text style={styles.cityNoMatchText}>
                        No city suggestions found — partial match will still apply
                      </Text>
                    )}
                  </View>
                ) : null}
              </View>

              <View style={styles.row2}>
                <TextInput
                  value={workerMinExp}
                  onChangeText={setWorkerMinExp}
                  placeholder="Min Exp (yrs)"
                  keyboardType="numeric"
                  placeholderTextColor="#94A3B8"
                  style={[styles.input, styles.col]}
                />
                <TextInput
                  value={workerMaxExp}
                  onChangeText={setWorkerMaxExp}
                  placeholder="Max Exp (yrs)"
                  keyboardType="numeric"
                  placeholderTextColor="#94A3B8"
                  style={[styles.input, styles.col]}
                />
                <TextInput
                  value={workerMaxPay}
                  onChangeText={setWorkerMaxPay}
                  placeholder="Max Pay (₹)"
                  keyboardType="numeric"
                  placeholderTextColor="#94A3B8"
                  style={[styles.input, styles.col]}
                />
              </View>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterChipsRowCompact}
              >
                <TouchableOpacity
                  onPress={() => setWorkerTradeFilter('')}
                  style={[
                    styles.filterChip,
                    !workerTradeFilter && styles.filterChipActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.filterChipText,
                      !workerTradeFilter && styles.filterChipTextActive,
                    ]}
                  >
                    All Trades
                  </Text>
                </TouchableOpacity>
                {tradeCategories.map(tr => {
                  const active = workerTradeFilter === tr.name;
                  return (
                    <TouchableOpacity
                      key={tr.name}
                      onPress={() =>
                        setWorkerTradeFilter(active ? '' : tr.name)
                      }
                      style={[
                        styles.filterChip,
                        active && styles.filterChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          active && styles.filterChipTextActive,
                        ]}
                      >
                        {tr.trade_name}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.filterChipsRowCompact}
              >
                {(
                  [
                    'All',
                    'Available for Work',
                    'Busy / On Assignment',
                  ] as const
                ).map(av => {
                  const active = workerAvailability === av;
                  return (
                    <TouchableOpacity
                      key={av}
                      onPress={() => setWorkerAvailability(av)}
                      style={[
                        styles.filterChip,
                        active && styles.filterChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          active && styles.filterChipTextActive,
                        ]}
                      >
                        {av}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>

              <Text style={styles.resultCountText}>
                {workersTotal} workers matching
              </Text>
            </View>

            {workersLoading && !workersLoadingMore && !refreshing ? (
              <View style={styles.emptyContainer}>
                <ActivityIndicator size="large" color="#1769E0" />
              </View>
            ) : workers.length > 0 ? (
              <>
                {workers.map(w => (
                  <View key={w.name} style={styles.card}>
                    <View style={styles.cardHeader}>
                      <View style={styles.titleArea}>
                        <View style={styles.iconBox}>
                          <Users size={18} color="#1769E0" />
                        </View>
                        <View style={styles.titleInfo}>
                          <Text style={styles.jobTitle}>{w.full_name}</Text>
                          <Text style={styles.jobSub}>
                            {w.primary_trade || 'Worker'} •{' '}
                            {w.years_of_experience ?? 0} yrs exp
                          </Text>
                        </View>
                      </View>
                      <View style={styles.availBadge}>
                        <Text style={styles.availBadgeText}>
                          {w.availability_status || 'Available'}
                        </Text>
                      </View>
                    </View>

                    {w.headline ? (
                      <Text style={styles.workerHeadline}>{w.headline}</Text>
                    ) : null}

                    <View style={styles.infoGrid}>
                      <View style={styles.infoItem}>
                        <MapPin size={14} color="#1769E0" />
                        <Text style={styles.infoText}>
                          {[w.area_locality, w.city].filter(Boolean).join(', ') ||
                            '—'}
                        </Text>
                      </View>
                      {w.expected_pay_amount ? (
                        <View style={styles.infoItem}>
                          <Banknote size={14} color="#16A34A" />
                          <Text style={styles.infoText}>
                            ₹{Math.round(w.expected_pay_amount).toLocaleString('en-IN')}{' '}
                            {w.expected_pay_unit || ''}
                          </Text>
                        </View>
                      ) : null}
                      {w.preferred_shift ? (
                        <View style={styles.infoItem}>
                          <Clock size={14} color="#475569" />
                          <Text style={styles.infoText}>{w.preferred_shift}</Text>
                        </View>
                      ) : null}
                    </View>

                    <TouchableOpacity
                      onPress={() => setRequestWorker(w)}
                      style={styles.sendReqBtn}
                    >
                      <Send size={15} color="#FFFFFF" />
                      <Text style={styles.sendReqBtnText}>
                        Send Direct Request / Offer
                      </Text>
                    </TouchableOpacity>
                  </View>
                ))}
                {workers.length < workersTotal ? (
                  <TouchableOpacity
                    onPress={() => fetchWorkers(true)}
                    disabled={workersLoadingMore || workersLoading}
                    style={styles.loadMoreBtn}
                  >
                    {workersLoadingMore ? (
                      <ActivityIndicator size="small" color="#1769E0" />
                    ) : (
                      <Text style={styles.loadMoreBtnText}>
                        Load More Workers ({workers.length}/{workersTotal})
                      </Text>
                    )}
                  </TouchableOpacity>
                ) : null}
              </>
            ) : (
              <View style={styles.emptyContainer}>
                <Users size={44} color="#CBD5E1" />
                <Text style={styles.emptyTitle}>No matching workers</Text>
                <Text style={styles.emptySub}>
                  Try clearing trade, city, or pay filters to discover more
                  workers.
                </Text>
              </View>
            )}
          </View>
        ) : activeSection === 'requests' ? (
          <View style={styles.listGap}>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filterChipsRowCompact}
            >
              {REQUEST_FILTERS.map(st => {
                const active = sentReqFilter === st;
                return (
                  <TouchableOpacity
                    key={st}
                    onPress={() => setSentReqFilter(st)}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        active && styles.filterChipTextActive,
                      ]}
                    >
                      {st}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {sentReqLoading && !sentReqLoadingMore && !refreshing ? (
              <View style={styles.emptyContainer}>
                <ActivityIndicator size="large" color="#1769E0" />
              </View>
            ) : sentRequests.length > 0 ? (
              <>
                {sentRequests.map(req => (
                  <View key={req.name} style={styles.card}>
                    <View style={styles.cardHeader}>
                      <View style={styles.titleArea}>
                        <View style={styles.iconBox}>
                          <Sparkles size={18} color="#1769E0" />
                        </View>
                        <View style={styles.titleInfo}>
                          <Text style={styles.jobTitle}>{req.role_title}</Text>
                          <Text style={styles.jobSub}>
                            {req.worker_name || req.worker} •{' '}
                            {req.primary_trade || 'Worker'}
                          </Text>
                        </View>
                      </View>
                      <View style={styles.platformPill}>
                        <Text style={styles.platformPillText}>{req.status}</Text>
                      </View>
                    </View>

                    <View style={styles.infoGrid}>
                      {req.offered_pay_display ? (
                        <View style={styles.infoItem}>
                          <Banknote size={14} color="#16A34A" />
                          <Text style={styles.infoText}>
                            {req.offered_pay_display}
                          </Text>
                        </View>
                      ) : null}
                      {req.work_site || req.worker_city ? (
                        <View style={styles.infoItem}>
                          <MapPin size={14} color="#1769E0" />
                          <Text style={styles.infoText}>
                            {req.work_site || req.worker_city}
                          </Text>
                        </View>
                      ) : null}
                      {req.start_date ? (
                        <View style={styles.infoItem}>
                          <Calendar size={14} color="#F59E0B" />
                          <Text style={styles.infoText}>
                            Start: {req.start_date}
                          </Text>
                        </View>
                      ) : null}
                    </View>

                    <TouchableOpacity
                      onPress={() =>
                        setChatState({
                          doctype: 'Industry Direct Request',
                          name: req.name,
                          title: req.role_title,
                          subtitle: `${req.worker_name || req.worker} • ${req.name}`,
                        })
                      }
                      style={styles.msgWorkerBtn}
                    >
                      <MessageSquare size={15} color="#1769E0" />
                      <Text style={styles.msgWorkerBtnText}>Message Worker</Text>
                    </TouchableOpacity>
                  </View>
                ))}
                {sentReqHasMore ? (
                  <TouchableOpacity
                    onPress={() => fetchSentRequests(true)}
                    disabled={sentReqLoadingMore || sentReqLoading}
                    style={styles.loadMoreBtn}
                  >
                    {sentReqLoadingMore ? (
                      <ActivityIndicator size="small" color="#1769E0" />
                    ) : (
                      <Text style={styles.loadMoreBtnText}>
                        Load More Requests
                      </Text>
                    )}
                  </TouchableOpacity>
                ) : null}
              </>
            ) : (
              <View style={styles.emptyContainer}>
                <Sparkles size={44} color="#CBD5E1" />
                <Text style={styles.emptyTitle}>No direct requests sent</Text>
                <Text style={styles.emptySub}>
                  Switch to Find Workers to send direct requests or formal job
                  offers.
                </Text>
              </View>
            )}
          </View>
        ) : null}

        {activeSection === 'jobs' ? (
          <>
            {/* Jobs List */}
            {loading && !refreshing ? (
          <View style={styles.listGap}>
            {[1, 2, 3].map(k => (
              <View key={k} style={styles.card}>
                <SkeletonLoader width={170} height={16} />
                <View style={styles.skeletonGapSm} />
                <SkeletonLoader width={120} height={12} />
                <View style={styles.skeletonGapMd} />
                <SkeletonLoader width="100%" height={12} />
              </View>
            ))}
          </View>
        ) : jobs.length > 0 ? (
          <View style={styles.listGap}>
            {jobs.map((job, idx) => {
              const badge = statusBadgeStyle(job.status);
              const isOpen = job.status === 'Open';
              const accentColor = isOpen ? '#1769E0' : '#94A3B8';
              const swipeActions: SwipeAction[] = [
                {
                  label: 'Applicants',
                  icon: Users,
                  color: '#0F766E',
                  bgColor: '#CCFBF1',
                  onPress: () => setApplicantsJob(job),
                },
                {
                  label: 'Update',
                  icon: Edit3,
                  color: '#1769E0',
                  bgColor: '#EFF6FF',
                  onPress: () => openEditModal(job),
                },
                ...(isOpen
                  ? [
                      {
                        label: 'Close Job',
                        icon: Lock,
                        color: '#DC2626',
                        bgColor: '#FEF2F2',
                        onPress: () => handleCloseJob(job),
                      },
                    ]
                  : []),
              ];

              return (
                <Animated.View
                  key={job.name || idx}
                  entering={FadeInUp.delay(160 + idx * 40)}
                >
                  <SwipeableRow actions={swipeActions} disableSwipe={false}>
                    <View
                      style={[
                        styles.card,
                        styles.cardAccentLeft,
                        { borderLeftColor: accentColor },
                      ]}
                    >
                      <View style={styles.cardHeader}>
                        <View style={styles.titleArea}>
                          <View style={styles.iconBox}>
                            <HardHat size={18} color="#1769E0" />
                          </View>
                          <View style={styles.titleInfo}>
                            <Text style={styles.jobTitle} numberOfLines={1}>
                              {job.job_title}
                            </Text>
                            <Text style={styles.jobSub} numberOfLines={1}>
                              {job.trade_category}
                              {job.work_type ? ` • ${job.work_type}` : ''}
                            </Text>
                          </View>
                        </View>
                        <View
                          style={[
                            styles.statusBadge,
                            { backgroundColor: badge.bg, borderColor: badge.border },
                          ]}
                        >
                          <Text style={[styles.statusText, { color: badge.text }]}>
                            {job.status}
                          </Text>
                        </View>
                      </View>

                      <View style={styles.tagsRow}>
                        {job.target_platform ? (
                          <View style={styles.platformPill}>
                            <Text style={styles.platformPillText}>
                              {job.target_platform}
                            </Text>
                          </View>
                        ) : null}
                        {job.shift_type ? (
                          <View style={styles.metaPill}>
                            <Clock size={11} color="#475569" />
                            <Text style={styles.metaPillText}>
                              {job.shift_type}
                              {job.shift_timing ? ` (${job.shift_timing})` : ''}
                            </Text>
                          </View>
                        ) : null}
                      </View>

                      <View style={styles.infoGrid}>
                        <View style={styles.infoItem}>
                          <Banknote size={14} color="#16A34A" />
                          <Text style={styles.infoText}>
                            {formatSalaryRange(job)}
                          </Text>
                        </View>
                        <View style={styles.infoItem}>
                          <MapPin size={14} color="#1769E0" />
                          <Text style={styles.infoText} numberOfLines={1}>
                            {job.location || job.site_city || 'Company Site'}
                          </Text>
                        </View>
                        {job.openings ? (
                          <View style={styles.infoItem}>
                            <Users size={14} color="#0A8099" />
                            <Text style={styles.infoText}>
                              {job.openings} Openings
                            </Text>
                          </View>
                        ) : null}
                        <View style={styles.infoItem}>
                          <Calendar size={14} color="#F59E0B" />
                          <Text style={styles.infoText}>
                            Last Date: {formatDisplayDate(job.last_date)}
                          </Text>
                        </View>
                      </View>

                      {job.facilities_provided ? (
                        <Text style={styles.extraMeta} numberOfLines={1}>
                          Facilities: {job.facilities_provided}
                        </Text>
                      ) : null}
                      {job.safety_requirements ? (
                        <Text style={styles.extraMeta} numberOfLines={1}>
                          Safety: {job.safety_requirements}
                        </Text>
                      ) : null}

                      <View style={styles.divider} />

                      <View style={styles.footerRow}>
                        <TouchableOpacity
                          onPress={() => setApplicantsJob(job)}
                          style={styles.appCountBox}
                          activeOpacity={0.75}
                        >
                          <Text style={styles.appCountNum}>
                            {job.applicant_count ?? 0}
                          </Text>
                          <Text style={styles.appCountLabel}>
                            APPLICANTS • VIEW
                          </Text>
                        </TouchableOpacity>
                        {closingJobName === job.name ? (
                          <ActivityIndicator size="small" color="#DC2626" />
                        ) : null}
                      </View>
                    </View>
                  </SwipeableRow>
                </Animated.View>
              );
            })}
            {jobsHasMore ? (
              <TouchableOpacity
                onPress={() => fetchJobs(true)}
                disabled={jobsLoadingMore || loading}
                style={styles.loadMoreBtn}
              >
                {jobsLoadingMore ? (
                  <ActivityIndicator size="small" color="#1769E0" />
                ) : (
                  <Text style={styles.loadMoreBtnText}>Load More Jobs</Text>
                )}
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <View style={styles.emptyContainer}>
            <HardHat size={48} color="#CBD5E1" />
            <Text style={styles.emptyTitle}>No blue-collar jobs yet</Text>
            <Text style={styles.emptySub}>
              Tap "Post Blue-Collar Job" to hire skilled workers for your site.
            </Text>
          </View>
        )}
          </>
        ) : null}

        <View style={styles.bottomSpacer} />
      </ScrollView>

      {activeSection === 'jobs' ? (
        <TouchableOpacity
          style={styles.floatingPostBtn}
          onPress={openPostModal}
          activeOpacity={0.9}
        >
          <Plus size={14} color="#FFFFFF" />
          <Text style={styles.floatingPostBtnText}>Post Job</Text>
        </TouchableOpacity>
      ) : null}

      {/* Post / Update Blue-Collar Job Modal */}
      <Modal
        visible={isModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => {
          setIsModalVisible(false);
          setEditingJob(null);
        }}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.modalOverlay}
        >
          <View style={styles.modalContent}>
            <View style={styles.dragHandle} />

            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderLeft}>
                <View style={styles.modalIconBox}>
                  <HardHat size={22} color="#FFFFFF" />
                </View>
                <View style={styles.flexOne}>
                  <Text style={styles.modalTitle}>
                    {editingJob ? 'Update Blue-Collar Job' : 'Publish Blue-Collar Job'}
                  </Text>
                  <Text style={styles.modalSubtitle}>
                    {editingJob
                      ? `Editing ${editingJob.job_title}`
                      : 'Appears on StrideNex Blue worker portal'}
                  </Text>
                </View>
              </View>
              <TouchableOpacity
                onPress={() => {
                  setIsModalVisible(false);
                  setEditingJob(null);
                }}
                style={styles.closeModalBtn}
              >
                <X size={20} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView
              style={styles.flexOne}
              contentContainerStyle={styles.modalScrollContent}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {formError ? (
                <View style={styles.errorBanner}>
                  <ShieldAlert size={16} color="#DC2626" />
                  <Text style={styles.errorBannerText}>{formError}</Text>
                </View>
              ) : null}

              {/* 1. Basic Required Details */}
              <Text style={styles.fieldLabel}>
                Job Title <Text style={styles.req}>*</Text>
              </Text>
              <TextInput
                value={form.job_title}
                onChangeText={v => updateField('job_title', v)}
                placeholder="e.g. CNC Milling Operator"
                placeholderTextColor="#94A3B8"
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>
                Trade Category <Text style={styles.req}>*</Text>
              </Text>
              {tradesLoading && tradeCategories.length === 0 ? (
                <ActivityIndicator
                  size="small"
                  color="#1769E0"
                  style={styles.inlineLoaderLg}
                />
              ) : (
                <View style={styles.chipsWrap}>
                  {tradeCategories.map(item => {
                    const active = form.trade_category === item.name;
                    return (
                      <TouchableOpacity
                        key={item.name}
                        onPress={() => updateField('trade_category', item.name)}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            active && styles.chipTextActive,
                          ]}
                        >
                          {item.trade_name || item.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              <Text style={styles.fieldLabel}>
                Job Description <Text style={styles.req}>*</Text>
              </Text>
              <TextInput
                value={form.job_description}
                onChangeText={v => updateField('job_description', v)}
                placeholder="Describe machine skills, daily duties, and site expectations..."
                placeholderTextColor="#94A3B8"
                multiline
                numberOfLines={4}
                textAlignVertical="top"
                style={[styles.input, styles.textArea]}
              />

              {/* 2. Target Platform & Work Type */}
              <Text style={styles.fieldLabel}>Target Platform</Text>
              <View style={styles.chipsWrap}>
                {TARGET_PLATFORMS.map(tp => {
                  const active = form.target_platform === tp;
                  return (
                    <TouchableOpacity
                      key={tp}
                      onPress={() => updateField('target_platform', tp)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text
                        style={[styles.chipText, active && styles.chipTextActive]}
                      >
                        {tp}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Work Type</Text>
              <View style={styles.chipsWrap}>
                {WORK_TYPES.map(wt => {
                  const active = form.work_type === wt;
                  return (
                    <TouchableOpacity
                      key={wt}
                      onPress={() => updateField('work_type', wt)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text
                        style={[styles.chipText, active && styles.chipTextActive]}
                      >
                        {wt}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Text style={styles.fieldLabel}>Shift Type</Text>
              <View style={styles.chipsWrap}>
                {SHIFT_TYPES.map(st => {
                  const active = form.shift_type === st;
                  return (
                    <TouchableOpacity
                      key={st}
                      onPress={() => updateField('shift_type', st)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text
                        style={[styles.chipText, active && styles.chipTextActive]}
                      >
                        {st}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.row2}>
                <View style={styles.col}>
                  <Text style={styles.fieldLabel}>Shift Timing</Text>
                  <TextInput
                    value={form.shift_timing}
                    onChangeText={v => updateField('shift_timing', v)}
                    placeholder="e.g. 8 AM - 5 PM"
                    placeholderTextColor="#94A3B8"
                    style={styles.input}
                  />
                </View>
                <View style={styles.col}>
                  <Text style={styles.fieldLabel}>Duration Label</Text>
                  <TextInput
                    value={form.duration_label}
                    onChangeText={v => updateField('duration_label', v)}
                    placeholder="e.g. 6-Month Contract"
                    placeholderTextColor="#94A3B8"
                    style={styles.input}
                  />
                </View>
              </View>

              {/* 3. Pay & Openings */}
              <Text style={styles.fieldLabel}>Pay Unit</Text>
              <View style={styles.chipsWrap}>
                {PAY_UNITS.map(pu => {
                  const active = form.pay_unit === pu;
                  return (
                    <TouchableOpacity
                      key={pu}
                      onPress={() => updateField('pay_unit', pu)}
                      style={[styles.chip, active && styles.chipActive]}
                    >
                      <Text
                        style={[styles.chipText, active && styles.chipTextActive]}
                      >
                        {pu}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.row2}>
                <View style={styles.col}>
                  <Text style={styles.fieldLabel}>Salary From (₹)</Text>
                  <TextInput
                    value={form.salary_from}
                    onChangeText={v =>
                      updateField('salary_from', v.replace(/\D/g, ''))
                    }
                    placeholder="e.g. 28000"
                    placeholderTextColor="#94A3B8"
                    keyboardType="number-pad"
                    style={styles.input}
                  />
                </View>
                <View style={styles.col}>
                  <Text style={styles.fieldLabel}>Salary To (₹)</Text>
                  <TextInput
                    value={form.salary_to}
                    onChangeText={v =>
                      updateField('salary_to', v.replace(/\D/g, ''))
                    }
                    placeholder="e.g. 34000"
                    placeholderTextColor="#94A3B8"
                    keyboardType="number-pad"
                    style={styles.input}
                  />
                </View>
              </View>

              <View style={styles.row2}>
                <View style={styles.col}>
                  <Text style={styles.fieldLabel}>Openings</Text>
                  <TextInput
                    value={form.openings}
                    onChangeText={v =>
                      updateField('openings', v.replace(/\D/g, ''))
                    }
                    placeholder="e.g. 3"
                    placeholderTextColor="#94A3B8"
                    keyboardType="number-pad"
                    style={styles.input}
                  />
                </View>
                <View style={styles.col}>
                  <Text style={styles.fieldLabel}>Experience</Text>
                  <TextInput
                    value={form.experience}
                    onChangeText={v => updateField('experience', v)}
                    placeholder="e.g. 1-3 Years"
                    placeholderTextColor="#94A3B8"
                    style={styles.input}
                  />
                </View>
              </View>

              <Text style={styles.fieldLabel}>Last Date to Apply</Text>
              <TouchableOpacity
                onPress={() => setShowDatePicker(true)}
                style={styles.datePickerBtn}
              >
                <Calendar size={16} color="#1769E0" />
                <Text
                  style={[
                    styles.datePickerText,
                    !form.last_date && styles.placeholderMuted,
                  ]}
                >
                  {form.last_date || 'Select deadline (Optional)'}
                </Text>
                {form.last_date ? (
                  <TouchableOpacity onPress={() => updateField('last_date', '')}>
                    <X size={15} color="#64748B" />
                  </TouchableOpacity>
                ) : null}
              </TouchableOpacity>

              {/* 4. Work Location */}
              <Text style={styles.fieldLabel}>
                Site City {form.site_city ? `(${form.site_city})` : '(Optional)'}
              </Text>
              <View style={styles.searchWrap}>
                <Search size={16} color="#1769E0" />
                <TextInput
                  value={cityQuery}
                  onChangeText={setCityQuery}
                  placeholder="Search city (e.g. Pune)"
                  placeholderTextColor="#94A3B8"
                  style={styles.searchInput}
                />
              </View>
              {citiesLoading ? (
                <ActivityIndicator
                  size="small"
                  color="#1769E0"
                  style={styles.inlineLoaderSm}
                />
              ) : (
                <View style={styles.chipsWrap}>
                  {cityOptions.map(c => {
                    const active = form.site_city === c.name;
                    return (
                      <TouchableOpacity
                        key={c.name}
                        onPress={() => updateField('site_city', c.name)}
                        style={[styles.chip, active && styles.chipActive]}
                      >
                        <Text
                          style={[
                            styles.chipText,
                            active && styles.chipTextActive,
                          ]}
                        >
                          {c.name}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}

              <Text style={styles.fieldLabel}>Site Location / Area</Text>
              <TextInput
                value={form.location}
                onChangeText={v => updateField('location', v)}
                placeholder="e.g. Chakan MIDC, Pune"
                placeholderTextColor="#94A3B8"
                style={styles.input}
              />

              <View style={styles.row2}>
                <View style={styles.col}>
                  <Text style={styles.fieldLabel}>Site Latitude</Text>
                  <TextInput
                    value={form.site_latitude}
                    onChangeText={v => updateField('site_latitude', v)}
                    placeholder="e.g. 18.7606"
                    placeholderTextColor="#94A3B8"
                    keyboardType="decimal-pad"
                    style={styles.input}
                  />
                </View>
                <View style={styles.col}>
                  <Text style={styles.fieldLabel}>Site Longitude</Text>
                  <TextInput
                    value={form.site_longitude}
                    onChangeText={v => updateField('site_longitude', v)}
                    placeholder="e.g. 73.8636"
                    placeholderTextColor="#94A3B8"
                    keyboardType="decimal-pad"
                    style={styles.input}
                  />
                </View>
              </View>

              {/* 5. Facilities, Safety & Contact */}
              <Text style={styles.fieldLabel}>Facilities Provided</Text>
              <TextInput
                value={form.facilities_provided}
                onChangeText={v => updateField('facilities_provided', v)}
                placeholder="e.g. Free Transport, Canteen, PPE Provided"
                placeholderTextColor="#94A3B8"
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>Safety Requirements</Text>
              <TextInput
                value={form.safety_requirements}
                onChangeText={v => updateField('safety_requirements', v)}
                placeholder="e.g. Safety shoes and goggles mandatory"
                placeholderTextColor="#94A3B8"
                style={styles.input}
              />

              <Text style={styles.fieldLabel}>Contact Person</Text>
              <TextInput
                value={form.contact_person}
                onChangeText={v => updateField('contact_person', v)}
                placeholder="e.g. Rajesh Kulkarni"
                placeholderTextColor="#94A3B8"
                style={styles.input}
              />

              <View style={styles.row2}>
                <View style={styles.col}>
                  <Text style={styles.fieldLabel}>Contact Phone</Text>
                  <TextInput
                    value={form.contact_phone}
                    onChangeText={v => updateField('contact_phone', v)}
                    placeholder="10-digit phone"
                    placeholderTextColor="#94A3B8"
                    keyboardType="phone-pad"
                    style={styles.input}
                  />
                </View>
                <View style={styles.col}>
                  <Text style={styles.fieldLabel}>Contact Email</Text>
                  <TextInput
                    value={form.contact_email}
                    onChangeText={v => updateField('contact_email', v)}
                    placeholder="hr@company.com"
                    placeholderTextColor="#94A3B8"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    style={styles.input}
                  />
                </View>
              </View>

              {editingJob ? (
                <>
                  <Text style={styles.fieldLabel}>Job Status</Text>
                  <View style={styles.chipsWrap}>
                    {EDIT_STATUSES.map(st => {
                      const active = form.status === st;
                      return (
                        <TouchableOpacity
                          key={st}
                          onPress={() => updateField('status', st)}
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
                </>
              ) : null}

              <TouchableOpacity
                onPress={handleSubmit}
                disabled={submitting}
                style={[styles.submitBtn, submitting && styles.btnDisabled]}
              >
                {submitting ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <>
                    <CheckCircle2 size={18} color="#FFFFFF" />
                    <Text style={styles.submitBtnText}>
                      {editingJob ? 'Save Job Updates' : 'Publish Blue-Collar Job'}
                    </Text>
                  </>
                )}
              </TouchableOpacity>

              <View style={styles.modalBottomSpacer} />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>

        <DateTimePickerModal
          isVisible={showDatePicker}
          mode="date"
          minimumDate={new Date()}
          onConfirm={date => {
            const iso = date.toISOString().split('T')[0];
            updateField('last_date', iso);
            setShowDatePicker(false);
          }}
          onCancel={() => setShowDatePicker(false)}
        />
      </Modal>

      {/* Phase 3 - 4.1, 4.2, 4.3 Job Applicants & Document Verification Modal */}
      <BlueJobApplicantsModal
        job={applicantsJob}
        onClose={() => setApplicantsJob(null)}
        onOpenChat={(applicant: BlueJobApplicant) => {
          setApplicantsJob(null);
          setChatState({
            doctype: 'Worker Job Application',
            name: applicant.name,
            title: applicant.worker_name,
            subtitle: `${applicant.primary_trade || 'Applicant'} • ${applicant.name}`,
          });
        }}
      />

      {/* Phase 3 - 5.2 Send Direct Request / Formal Job Offer Modal */}
      <SendDirectRequestModal
        worker={requestWorker}
        openJobs={jobs.filter(j => j.status === 'Open')}
        defaultWorkSite={defaultAddress || defaultCity}
        onClose={() => setRequestWorker(null)}
        onSuccess={() => {
          setRequestWorker(null);
          setActiveSection('requests');
          fetchSentRequests();
        }}
      />

      {/* Phase 3 - 6.3, 6.4 2-Way Messages Modal */}
      <BlueRequestMessagesModal
        visible={Boolean(chatState)}
        onClose={() => setChatState(null)}
        referenceDoctype={chatState?.doctype || 'Industry Direct Request'}
        referenceName={chatState?.name || ''}
        title={chatState?.title || 'Messages'}
        subtitle={chatState?.subtitle}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F8FAFC' },
  container: { flex: 1 },
  content: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 40 },

  header: { marginBottom: 12, paddingHorizontal: 4 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  headerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#EFF6FF',
    borderWidth: 1,
    borderColor: '#BFDBFE',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
  },
  headerBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#1769E0',
    letterSpacing: 0.5,
  },
  title: {
    fontSize: 22,
    fontWeight: '800',
    color: '#0F172A',
    fontFamily: typography.fontFamily.display,
    letterSpacing: -0.4,
  },
  subtitle: { fontSize: 12, color: '#64748B', fontWeight: '500' },

  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },
  statCard: {
    flex: 1,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    alignItems: 'center',
  },
  statValue: { fontSize: 18, fontWeight: '900', color: '#0F172A' },
  statLabel: { fontSize: 10, fontWeight: '700', color: '#64748B', marginTop: 2 },

  postBtn: {
    backgroundColor: '#1769E0',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
    shadowColor: '#1769E0',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  postBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '800' },

  filterChipsRow: { gap: 8, paddingBottom: 14 },
  filterChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
  },
  filterChipActive: { backgroundColor: '#1769E0', borderColor: '#1769E0' },
  filterChipText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  filterChipTextActive: { color: '#FFFFFF' },

  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#64748B',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
    gap: 8,
  },
  titleArea: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  iconBox: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#EFF6FF',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#DBEAFE',
  },
  titleInfo: { flex: 1 },
  jobTitle: { fontSize: 15, fontWeight: '800', color: '#1E293B' },
  jobSub: { fontSize: 11, fontWeight: '600', color: '#64748B', marginTop: 2 },

  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  statusText: { fontSize: 10, fontWeight: '800', textTransform: 'uppercase' },

  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 10 },
  platformPill: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  platformPillText: { fontSize: 10, fontWeight: '700', color: '#1D4ED8' },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#F1F5F9',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  metaPillText: { fontSize: 10, fontWeight: '600', color: '#475569' },

  infoGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 8 },
  infoItem: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  infoText: { fontSize: 12, fontWeight: '600', color: '#475569' },

  extraMeta: { fontSize: 11, color: '#64748B', marginTop: 2 },

  divider: { height: 1, backgroundColor: '#F1F5F9', marginVertical: 12 },

  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  appCountBox: { flexDirection: 'row', alignItems: 'baseline', gap: 5 },
  appCountNum: { fontSize: 16, fontWeight: '900', color: '#1E293B' },
  appCountLabel: { fontSize: 9, fontWeight: '800', color: '#94A3B8' },

  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    paddingHorizontal: 20,
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  emptyTitle: { marginTop: 12, fontSize: 16, fontWeight: '800', color: '#1E293B' },
  emptySub: {
    marginTop: 6,
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
  },

  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.45)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    height: '92%',
  },
  dragHandle: {
    width: 40,
    height: 4,
    backgroundColor: '#E2E8F0',
    borderRadius: 2,
    alignSelf: 'center',
    marginTop: 10,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  modalHeaderLeft: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
  modalIconBox: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#1769E0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  modalSubtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
  closeModalBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#F8FAFC',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  modalScrollContent: { padding: 20 },

  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 10,
    padding: 10,
    marginBottom: 12,
  },
  errorBannerText: { flex: 1, fontSize: 12, fontWeight: '700', color: '#DC2626' },

  fieldLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 12,
    marginBottom: 6,
  },
  req: { color: '#DC2626' },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 10,
    fontSize: 14,
    color: '#0F172A',
  },
  textArea: { minHeight: 90, paddingTop: 10 },
  row2: { flexDirection: 'row', gap: 10 },
  col: { flex: 1 },

  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderRadius: 20,
  },
  chipActive: { backgroundColor: '#1769E0', borderColor: '#1769E0' },
  chipText: { fontSize: 12, fontWeight: '600', color: '#334155' },
  chipTextActive: { color: '#FFFFFF' },

  searchWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    marginBottom: 8,
  },
  searchInput: { flex: 1, paddingVertical: 10, fontSize: 13, color: '#0F172A' },

  datePickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#F8FAFC',
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 12,
  },
  datePickerText: { flex: 1, fontSize: 14, color: '#0F172A' },

  submitBtn: {
    marginTop: 22,
    backgroundColor: '#1769E0',
    borderRadius: 12,
    paddingVertical: 15,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitBtnText: { color: '#FFFFFF', fontSize: 15, fontWeight: '800' },
  ctaWrap: { marginBottom: 16 },
  listGap: { gap: 14 },
  skeletonGapSm: { height: 8 },
  skeletonGapMd: { height: 12 },
  cardAccentLeft: { borderLeftWidth: 4 },
  bottomSpacer: { height: 48 },
  flexOne: { flex: 1 },
  inlineLoaderLg: { alignSelf: 'flex-start', marginVertical: 8 },
  inlineLoaderSm: { alignSelf: 'flex-start', marginVertical: 6 },
  placeholderMuted: { color: '#94A3B8' },
  btnDisabled: { opacity: 0.65 },
  modalBottomSpacer: { height: 40 },
  sectionTabsWrap: {
    flexDirection: 'row',
    backgroundColor: '#E2E8F0',
    borderRadius: 12,
    padding: 4,
    marginBottom: 14,
    gap: 4,
  },
  sectionTabBtn: {
    flex: 1,
    paddingVertical: 9,
    borderRadius: 9,
    alignItems: 'center',
  },
  sectionTabBtnActive: { backgroundColor: '#1769E0' },
  sectionTabText: { fontSize: 12, fontWeight: '700', color: '#475569' },
  sectionTabTextActive: { color: '#FFFFFF' },
  workerFilterCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 10,
  },
  filterChipsRowCompact: { gap: 8, paddingVertical: 2 },
  resultCountText: { fontSize: 11, fontWeight: '700', color: '#64748B' },
  availBadge: {
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#A7F3D0',
  },
  availBadgeText: { fontSize: 10, fontWeight: '800', color: '#059669' },
  workerHeadline: {
    fontSize: 12.5,
    color: '#334155',
    marginBottom: 8,
    fontWeight: '500',
  },
  sendReqBtn: {
    marginTop: 8,
    backgroundColor: '#1769E0',
    borderRadius: 10,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  sendReqBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '800' },
  msgWorkerBtn: {
    marginTop: 8,
    backgroundColor: '#EFF6FF',
    borderRadius: 10,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  msgWorkerBtnText: { color: '#1769E0', fontSize: 12.5, fontWeight: '800' },
  cityDropdownWrap: {
    gap: 8,
  },
  cityInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    borderWidth: 1.2,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingHorizontal: 12,
    gap: 8,
  },
  cityToggleBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: '#EFF6FF',
  },
  cityToggleText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1769E0',
  },
  cityDropdownMenu: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    padding: 10,
  },
  cityChipsList: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  cityNoMatchText: {
    fontSize: 11.5,
    color: '#64748B',
  },
  loadMoreBtn: {
    marginTop: 4,
    alignSelf: 'center',
    paddingHorizontal: 20,
    paddingVertical: 11,
    borderRadius: 12,
    borderWidth: 1.2,
    borderColor: '#1769E0',
    backgroundColor: '#FFFFFF',
  },
  loadMoreBtnText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#1769E0',
  },
  floatingPostBtn: {
    position: 'absolute',
    right: 16,
    bottom: 18,
    backgroundColor: '#1769E0',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: 999,
    shadowColor: '#1769E0',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  floatingPostBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
});
