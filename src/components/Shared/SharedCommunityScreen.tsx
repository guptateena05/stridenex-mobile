import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, RefreshControl, Modal, BackHandler, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Users, MessageSquare, Heart, Search, ArrowLeft, Folder, Tag, Plus, Send, X, ChevronRight, Check, Clock, Trash2, ShieldCheck, AlertCircle } from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getCommunities, joinCommunity, leaveCommunity, getPosts, getPostDetail, postComment, createPost, createCategory, createTag, getCommunityDetail, deleteCommunity, api, toggleCommentLike, updateCommunityMemberStatus, removeCommunityMember } from '@/api/api.services';
import { extractCommunityDetailsPayload, extractPostDetailsPayload, extractCommunityErrorMessage } from '@/utils/communityHelpers';

const formatChannelNameStr = (name: string): string => {
  if (!name) return "";
  return name.split(/[._-]/).map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
};

const getFallbackIcon = (name: string, type: string) => {
  const lower = name.toLowerCase();
  if (lower.includes("code") || lower.includes("python") || lower.includes("dsa") || lower.includes("dev")) return "💻";
  if (lower.includes("design") || lower.includes("ux") || lower.includes("ui") || lower.includes("art")) return "🎨";
  if (lower.includes("startup") || lower.includes("founder") || lower.includes("entrepreneur")) return "🚀";
  if (lower.includes("research") || lower.includes("ml") || lower.includes("ai")) return "🧠";
  if (lower.includes("placement") || lower.includes("job") || lower.includes("career")) return "💼";
  if (type === "Private") return "🔒";
  return "🌐";
};

interface SharedCommunityScreenProps {
  userType: 'mentor' | 'college' | 'industry' | 'student' | 'entrepreneur';
}

export const SharedCommunityScreen = ({ userType }: SharedCommunityScreenProps) => {
  const insets = useSafeAreaInsets();
  const [communities, setCommunities] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [joinedChannels, setJoinedChannels] = useState<string[]>([]);
  const [search, setSearch] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(0);
  const [totalCount, setTotalCount] = useState<number>(0);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const debouncedSearchRef = useRef<string>('');
  const requestIdRef = useRef<number>(0);
  const PAGE_SIZE = 20;
  const [selectedChannel, setSelectedChannel] = useState<any | null>(null);
  const [channelSearch, setChannelSearch] = useState<string>('');
  const [debouncedChannelSearch, setDebouncedChannelSearch] = useState<string>('');
  const [categoryPostSearch, setCategoryPostSearch] = useState<string>('');
  const [channelPostsCache, setChannelPostsCache] = useState<any[]>([]);
  const [searchingChannelPosts, setSearchingChannelPosts] = useState<boolean>(false);
  const loadedChannelPostsKeyRef = useRef<string>('');

  // Tabs
  const [activeSubTab, setActiveSubTab] = useState<"categories" | "members">("categories");
  const [selectedCategory, setSelectedCategory] = useState<any | null>(null);

  // Post/Thread state
  const [posts, setPosts] = useState<any[]>([]);
  const [postsLoading, setPostsLoading] = useState<boolean>(false);
  const [selectedPost, setSelectedPost] = useState<any | null>(null);
  const [postDetails, setPostDetails] = useState<any>(null);
  const [repliesLoading, setRepliesLoading] = useState<boolean>(false);

  // Modals
  const [showCreateCommunityModal, setShowCreateCommunityModal] = useState(false);
  const [showCreateCategoryModal, setShowCreateCategoryModal] = useState(false);
  const [showCreateTagModal, setShowCreateTagModal] = useState(false);
  const [isJoining, setIsJoining] = useState(false);

  // Form Data
  const [newCommName, setNewCommName] = useState("");
  const [newCommDesc, setNewCommDesc] = useState("");
  const [newCommType, setNewCommType] = useState("Public");
  const [isCreatingCommunity, setIsCreatingCommunity] = useState(false);
  const [createCommunityError, setCreateCommunityError] = useState<string | null>(null);
  
  const [newCatName, setNewCatName] = useState("");
  const [newCatDesc, setNewCatDesc] = useState("");
  
  // Suggested Categories State
  const [showCategoryOptionsModal, setShowCategoryOptionsModal] = useState(false);
  const [selectedSuggestedCategory, setSelectedSuggestedCategory] = useState<any>(null);
  
  const SUGGESTED_CATEGORIES = [
    { name: "Academics", emoji: "📚", desc: "Discuss classes, courses, exams, share lecture notes and study guides." },
    { name: "Placements", emoji: "💼", desc: "Discuss job search, internships, interview experiences, resume reviews, and advice." },
    { name: "Projects", emoji: "🚀", desc: "Find project teammates, share progress, post ideas, or collaborate on hackathons." },
    { name: "Coding", emoji: "💻", desc: "Talk programming languages, framework updates, algorithms, system design, and dev news." },
    { name: "Design", emoji: "🎨", desc: "Share layouts, logo design, receive UI/UX feedback, and show off design portfolios." },
    { name: "General", emoji: "💬", desc: "Get to know peers, discuss campus events, make general announcements, and casual chats." },
  ];

  const [newTagTitle, setNewTagTitle] = useState("");
  const [newTopicContent, setNewTopicContent] = useState("");
  const [replyText, setReplyText] = useState("");
  const [replyingToComment, setReplyingToComment] = useState<{ id: string; author: string } | null>(null);
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);

  const [userEmail, setUserEmail] = useState("");

  useEffect(() => {
    const fetchEmail = async () => {
      const email = await AsyncStorage.getItem("userEmail") || await AsyncStorage.getItem("currentUser") || await AsyncStorage.getItem("userName") || "";
      setUserEmail(email);
    };
    fetchEmail();
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const mapCommunityItem = (c: any) => ({
    ...c,
    id: c.name,
    prettyName: formatChannelNameStr(c.community_name || c.name),
    icon: getFallbackIcon(c.community_name || c.name, c.community_type),
    category: c.community_type || "Public",
  });

  const unwrapCommunitiesResponse = (res: any) => {
    const payload = res?.message && typeof res.message === 'object' && !Array.isArray(res.message) ? res.message : res;
    if (payload?.success === false) {
      throw new Error(typeof payload?.message === 'string' ? payload.message : 'Failed to load communities');
    }
    const list = payload?.data || payload?.communities || (Array.isArray(payload) ? payload : []) || [];
    const p = payload?.pagination || res?.pagination || {};
    return {
      list: Array.isArray(list) ? list : [],
      totalPages: Number(p.total_pages ?? 1) || 0,
      totalCount: Number(p.total_count ?? (Array.isArray(list) ? list.length : 0)) || 0,
    };
  };

  const loadCommunities = async (showIndicator = true) => {
    const requestId = ++requestIdRef.current;
    if (showIndicator) setLoading(true);
    try {
      const email = await AsyncStorage.getItem("userEmail") || await AsyncStorage.getItem("currentUser") || await AsyncStorage.getItem("userName") || "";
      const capitalizedUserType = userType.charAt(0).toUpperCase() + userType.slice(1);

      const res = await getCommunities({
        user: email,
        user_type: capitalizedUserType,
        page: 1,
        page_size: PAGE_SIZE,
        search: debouncedSearchRef.current || undefined,
      });
      if (requestId !== requestIdRef.current) return;

      const parsed = unwrapCommunitiesResponse(res);
      setCommunities(parsed.list.map(mapCommunityItem));
      setPage(1);
      setTotalPages(parsed.totalPages);
      setTotalCount(parsed.totalCount);
    } catch (err) {
      console.error(err);
    } finally {
      if (requestId === requestIdRef.current) {
        setLoading(false);
      }
    }
  };

  const loadMoreCommunities = async () => {
    if (isLoadingMore || loading || page >= totalPages) return;
    const requestId = requestIdRef.current;
    const nextPage = page + 1;
    setIsLoadingMore(true);
    try {
      const email = await AsyncStorage.getItem("userEmail") || await AsyncStorage.getItem("currentUser") || await AsyncStorage.getItem("userName") || "";
      const capitalizedUserType = userType.charAt(0).toUpperCase() + userType.slice(1);

      const res = await getCommunities({
        user: email,
        user_type: capitalizedUserType,
        page: nextPage,
        page_size: PAGE_SIZE,
        search: debouncedSearchRef.current || undefined,
      });
      if (requestId !== requestIdRef.current) return;

      const parsed = unwrapCommunitiesResponse(res);
      const mapped = parsed.list.map(mapCommunityItem);
      setCommunities(prev => {
        const seen = new Set(prev.map(c => c.id || c.name));
        return [...prev, ...mapped.filter((c: any) => !seen.has(c.id || c.name))];
      });
      setPage(nextPage);
      setTotalPages(parsed.totalPages);
      setTotalCount(parsed.totalCount);
    } catch (err: any) {
      Alert.alert("Error", extractCommunityErrorMessage(err, "Failed to load more communities"));
    } finally {
      setIsLoadingMore(false);
    }
  };

  useEffect(() => {
    debouncedSearchRef.current = debouncedSearch;
    loadCommunities();
  }, [userType, debouncedSearch]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadCommunities(false);
    setRefreshing(false);
  };

  useEffect(() => {
    const handleBackPress = () => {
      useEffect(() => {
    const t = setTimeout(() => setDebouncedChannelSearch(channelSearch.trim()), 250);
    return () => clearTimeout(t);
  }, [channelSearch]);

  useEffect(() => {
    loadedChannelPostsKeyRef.current = '';
    setChannelPostsCache([]);
    setChannelSearch('');
    setDebouncedChannelSearch('');
  }, [selectedChannel?.id, selectedChannel?.name]);

  useEffect(() => {
    setCategoryPostSearch('');
  }, [selectedCategory]);

  useEffect(() => {
    const q = debouncedChannelSearch.trim();
    const cats = selectedChannel?.categories || [];
    const commId = selectedChannel?.id || selectedChannel?.name;
    const cacheKey = `${commId || ''}::${cats.length}`;
    if (q.length < 2 || !commId || cats.length === 0) return;
    if (loadedChannelPostsKeyRef.current === cacheKey) return;

    let cancelled = false;
    const loadAllPosts = async () => {
      setSearchingChannelPosts(true);
      try {
        const results = await Promise.allSettled(
          cats.map(async (cat: any) => {
            const catId = cat.name || cat.category_name;
            const res = await getPosts({ community: commId, category: catId });
            const items = res?.message?.data || res?.data || [];
            return Array.isArray(items)
              ? items.map((p: any) => ({
                  ...p,
                  _categoryObj: cat,
                  _categoryLabel: cat.category_name || cat.name || cat.title || catId,
                }))
              : [];
          })
        );
        if (cancelled) return;
        const flattened = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
        setChannelPostsCache(flattened);
        loadedChannelPostsKeyRef.current = cacheKey;
      } finally {
        if (!cancelled) setSearchingChannelPosts(false);
      }
    };

    loadAllPosts();
    return () => {
      cancelled = true;
    };
  }, [debouncedChannelSearch, selectedChannel]);

  const filteredCategoryPosts = useMemo(() => {
    const q = categoryPostSearch.trim().toLowerCase();
    if (!q) return posts;
    return posts.filter((post: any) => {
      const content = String(post.content || '').toLowerCase();
      const author = String(post.author || post.user || '').toLowerCase();
      return content.includes(q) || author.includes(q);
    });
  }, [posts, categoryPostSearch]);

  if (selectedPost) {
        setSelectedPost(null);
        return true;
      }
      if (selectedCategory) {
        setSelectedCategory(null);
        return true;
      }
      if (selectedChannel) {
        setSelectedChannel(null);
        loadCommunities(false);
        return true;
      }
      return false;
    };
    const backHandler = BackHandler.addEventListener('hardwareBackPress', handleBackPress);
    return () => backHandler.remove();
  }, [selectedPost, selectedCategory, selectedChannel]);

  const [channelDetailsLoading, setChannelDetailsLoading] = useState(false);

  const fetchAndShowChannelDetails = async (channelId: string, commObj: any) => {
    try {
      setChannelDetailsLoading(true);
      const detailRes = await getCommunityDetail({ community: channelId });
      const channelDetails = extractCommunityDetailsPayload(detailRes);

      if (channelDetails) {
        setSelectedChannel({
          ...commObj,
          ...channelDetails,
          id: channelDetails.name || commObj?.id || channelId,
          categories: Array.isArray(channelDetails.categories)
            ? channelDetails.categories
            : (Array.isArray(commObj?.categories) ? commObj.categories : []),
          tags: Array.isArray(channelDetails.tags)
            ? channelDetails.tags
            : (Array.isArray(commObj?.tags) ? commObj.tags : []),
          prettyName: formatChannelNameStr(channelDetails.community_name || channelDetails.name),
          community_owner: channelDetails.community_owner || channelDetails.owner || commObj?.community_owner || commObj?.owner,
          owner: channelDetails.owner || channelDetails.community_owner || commObj?.owner || commObj?.community_owner,
        });
      } else {
        setSelectedChannel(commObj);
      }
    } catch (err) {
      Alert.alert("Error", "Could not process action");
    } finally {
      setChannelDetailsLoading(false);
    }
  };

  const handleJoinChannel = async (channelId: string) => {
    const commObj = communities.find(c => c.id === channelId);
    const isJoined = joinedChannels.includes(channelId) || Number(commObj?.is_member) === 1 || commObj?.is_member === true || commObj?.action === 'leave';
    const isPending = commObj?.action === "pending" || commObj?.action === "Pending" || commObj?.status === "Pending";

    if (isPending) return;

    if (!isJoined && userType === 'student') {
      try {
        setIsJoining(true);
        await joinCommunity({ community: channelId, student: userEmail });
        
        if (commObj?.category === 'Private') {
          Alert.alert("Request Sent", `Your request to join ${commObj?.prettyName} has been sent for approval.`);
          setCommunities(prev => prev.map(c => c.id === channelId ? { ...c, action: 'pending' } : c));
        } else {
          setJoinedChannels(prev => [...prev, channelId]);
          Alert.alert("Success", `You have successfully joined ${commObj?.prettyName || 'the community'}!`);
          loadCommunities(false);
          await fetchAndShowChannelDetails(channelId, commObj);
        }
      } catch (err) {
        Alert.alert("Error", "Could not join community");
      } finally {
        setIsJoining(false);
      }
      return;
    }
    
    await fetchAndShowChannelDetails(channelId, commObj);
  };

  const handleLeaveChannel = async () => {
    if (!selectedChannel) return;
    try {
      await leaveCommunity({ community: selectedChannel.id, student: userEmail });
      setJoinedChannels(prev => prev.filter(id => id !== selectedChannel.id));
      setSelectedChannel(null);
      loadCommunities(false);
      Alert.alert("Success", "You have left the community.");
    } catch (err) {
      Alert.alert("Error", "Could not leave community");
    }
  };

  const [removeConfirmData, setRemoveConfirmData] = useState<{ visible: boolean, memberName: string }>({ visible: false, memberName: '' });
  const [removeResultData, setRemoveResultData] = useState<{ visible: boolean, message: string, isError: boolean }>({ visible: false, message: '', isError: false });
  const [communityToDelete, setCommunityToDelete] = useState<any | null>(null);
  const [isDeletingCommunity, setIsDeletingCommunity] = useState(false);

  const userEmailLower = userEmail.trim().toLowerCase();
  const userPrefix = userEmailLower.includes("@") ? userEmailLower.split("@")[0] : userEmailLower;
  const commOwner = (selectedChannel?.community_owner || selectedChannel?.owner || "").trim().toLowerCase();
  const commOwnerPrefix = commOwner.includes("@") ? commOwner.split("@")[0] : commOwner;

  const isOwner = Boolean(
    userEmailLower && commOwner && (
      userEmailLower === commOwner ||
      (userPrefix && commOwnerPrefix && userPrefix === commOwnerPrefix)
    )
  );

  // Case-insensitive match against community_owner or owner for Delete Community visibility
  const isStrictCommunityOwner = useCallback((c: any) => {
    if (!userEmailLower || !c) return false;
    const cOwner = String(c.community_owner || "").trim().toLowerCase();
    const docOwner = String(c.owner || "").trim().toLowerCase();
    return (
      (Boolean(cOwner) && cOwner === userEmailLower) ||
      (Boolean(docOwner) && docOwner === userEmailLower)
    );
  }, [userEmailLower]);

  const isStrictChannelOwner = isStrictCommunityOwner(selectedChannel);

  const handleConfirmDeleteCommunity = async () => {
    if (!communityToDelete || isDeletingCommunity) return;
    const targetId = communityToDelete.id || communityToDelete.name;
    if (!targetId) return;

    try {
      setIsDeletingCommunity(true);
      const res = await deleteCommunity(targetId);
      setCommunityToDelete(null);
      setJoinedChannels(prev => prev.filter(id => id !== targetId));
      if (selectedChannel && (selectedChannel.id === targetId || selectedChannel.name === targetId)) {
        setSelectedPost(null);
        setSelectedCategory(null);
        setSelectedChannel(null);
      }
      await loadCommunities(false);
      Alert.alert(
        "Success",
        typeof res?.message === "string" ? res.message : "Community deleted successfully"
      );
    } catch (err: any) {
      const errMsg = extractCommunityErrorMessage(err, "Failed to delete community");
      Alert.alert("Error", errMsg);
    } finally {
      setIsDeletingCommunity(false);
    }
  };

  const renderDeleteCommunityModal = () => (
    <Modal
      visible={Boolean(communityToDelete)}
      transparent
      animationType="fade"
      onRequestClose={() => !isDeletingCommunity && setCommunityToDelete(null)}
    >
      <View style={styles.modalBg}>
        <View style={[styles.modalContent, { padding: 24, alignItems: 'center' }]}>
          <View style={styles.deleteIconCircle}>
            <Trash2 size={24} color="#DC2626" />
          </View>
          <Text style={styles.deleteModalTitle}>Delete Community?</Text>
          {Boolean(communityToDelete?.prettyName || communityToDelete?.community_name || communityToDelete?.name) && (
            <Text style={styles.deleteModalCommName} numberOfLines={2}>
              "{communityToDelete?.prettyName || communityToDelete?.community_name || communityToDelete?.name}"
            </Text>
          )}
          <Text style={styles.deleteModalDesc}>
            All posts, comments, and members in this community will be permanently removed. This action cannot be undone.
          </Text>
          <View style={{ flexDirection: 'row', gap: 12, width: '100%' }}>
            <TouchableOpacity
              style={[styles.deleteCancelBtn, isDeletingCommunity && { opacity: 0.6 }]}
              onPress={() => setCommunityToDelete(null)}
              disabled={isDeletingCommunity}
            >
              <Text style={styles.deleteCancelTxt}>Cancel</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.deleteConfirmBtn, isDeletingCommunity && { opacity: 0.7 }]}
              onPress={handleConfirmDeleteCommunity}
              disabled={isDeletingCommunity}
            >
              {isDeletingCommunity ? (
                <ActivityIndicator size="small" color="#FFFFFF" />
              ) : (
                <Text style={styles.deleteConfirmTxt}>Delete</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  const isMyComm = useCallback((c: any) => {
    if (!userEmailLower) return false;
    const owner = (c.community_owner || c.owner || "").trim().toLowerCase();
    if (!owner) return false;
    if (owner === userEmailLower) return true;
    const ownerPrefix = owner.includes("@") ? owner.split("@")[0] : owner;
    return Boolean(userPrefix && ownerPrefix && userPrefix === ownerPrefix);
  }, [userEmailLower, userPrefix]);

  const handleApproveMember = async (memberName: string) => {
    if (!isOwner) {
      Alert.alert("Permission Denied", "Only the community creator can approve members.");
      return;
    }
    try {
      await updateCommunityMemberStatus({ name: memberName, status: 'Approved' });
      setSelectedChannel((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          members: prev.members.map((m: any) => m.name === memberName ? { ...m, status: 'Approved' } : m)
        };
      });
      Alert.alert("Success", "Member approved successfully.");
    } catch (err: any) {
      Alert.alert("Error", "Could not approve member.");
    }
  };

  const executeRemoveMember = async (memberName: string) => {
    if (!isOwner) {
      Alert.alert("Permission Denied", "Only the community creator can remove members.");
      return;
    }
    try {
      const response = await removeCommunityMember({ name: memberName });
      if (response?.message?.success === false || response?.success === false) {
         throw new Error(response?.message?.message || response?.message || "Failed to remove member");
      }
      setSelectedChannel((prev: any) => {
        if (!prev) return prev;
        return {
          ...prev,
          members: prev.members.filter((m: any) => (m.name || m.id) !== memberName)
        };
      });
      setRemoveResultData({ visible: true, message: response?.message?.message || response?.message || "Member removed successfully.", isError: false });
    } catch (err: any) {
      const errMsg = err?.response?.data?.message?.message || err?.response?.data?.message || err?.response?.data || err.message || "Could not remove member.";
      setRemoveResultData({ visible: true, message: typeof errMsg === "string" ? errMsg : JSON.stringify(errMsg), isError: true });
    }
  };

  const handleRemoveMember = (memberName: string) => {
    if (!isOwner) {
      Alert.alert("Permission Denied", "Only the community creator can remove members.");
      return;
    }
    setRemoveConfirmData({ visible: true, memberName });
  };

  const loadPosts = async (categoryName: string) => {
    try {
      setPostsLoading(true);
      const res = await getPosts({ community: selectedChannel?.id, category: categoryName });
      const list = res?.message?.data || res?.data || [];
      setPosts(Array.isArray(list) ? list : []);
    } catch (err) {
      console.error(err);
    } finally {
      setPostsLoading(false);
    }
  };

  useEffect(() => {
    if (selectedCategory) {
      loadPosts(selectedCategory.name || selectedCategory.category_name);
    }
  }, [selectedCategory]);

  const handlePostClick = async (post: any) => {
    setSelectedPost(post);
    setReplyText("");
    setReplyingToComment(null);
    try {
      setRepliesLoading(true);
      const res = await getPostDetail({ post: post.name });
      const details = extractPostDetailsPayload(res);
      setPostDetails(details);
    } catch (err) {
      console.error(err);
    } finally {
      setRepliesLoading(false);
    }
  };

  const handleReply = async () => {
    if (!replyText.trim() || !selectedPost?.name || isSubmittingReply) return;
    try {
      setIsSubmittingReply(true);
      const res = await postComment({
        post: selectedPost.name,
        comment: replyText.trim(),
        parent_comment: replyingToComment?.id || "",
        student: userEmail
      });
      if (res?.message?.success === false || res?.success === false) {
        throw new Error(res?.message?.message || res?.message || "Failed to submit reply");
      }
      setReplyText("");
      setReplyingToComment(null);
      const detailRes = await getPostDetail({ post: selectedPost.name });
      setPostDetails(extractPostDetailsPayload(detailRes));
      if (selectedCategory) {
        loadPosts(selectedCategory.name || selectedCategory.category_name);
      }
    } catch (err: any) {
      Alert.alert("Error", extractCommunityErrorMessage(err, "Failed to post reply"));
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const handleCreateTopic = async () => {
    if (!newTopicContent.trim()) return;
    try {
      const categoryId = selectedCategory?.name || selectedCategory?.category_name;
      const res = await createPost({
        community: selectedChannel?.id,
        user: userEmail,
        content: newTopicContent,
        post_type: "Text",
        category: categoryId || "General"
      });
      if (res?.message?.success === false || res?.success === false) {
        throw new Error(res?.message?.message || res?.message || "Failed to create post");
      }
      setNewTopicContent("");
      loadedChannelPostsKeyRef.current = '';
      if (selectedCategory && categoryId) {
        loadPosts(categoryId);
      }
    } catch (err: any) {
      Alert.alert("Error", extractCommunityErrorMessage(err, "Failed to create post"));
    }
  };

  const handleToggleCommentLike = async (commentId: string) => {
    try {
      await toggleCommentLike({ comment: commentId });
      useEffect(() => {
    const t = setTimeout(() => setDebouncedChannelSearch(channelSearch.trim()), 250);
    return () => clearTimeout(t);
  }, [channelSearch]);

  useEffect(() => {
    loadedChannelPostsKeyRef.current = '';
    setChannelPostsCache([]);
    setChannelSearch('');
    setDebouncedChannelSearch('');
  }, [selectedChannel?.id, selectedChannel?.name]);

  useEffect(() => {
    setCategoryPostSearch('');
  }, [selectedCategory]);

  useEffect(() => {
    const q = debouncedChannelSearch.trim();
    const cats = selectedChannel?.categories || [];
    const commId = selectedChannel?.id || selectedChannel?.name;
    const cacheKey = `${commId || ''}::${cats.length}`;
    if (q.length < 2 || !commId || cats.length === 0) return;
    if (loadedChannelPostsKeyRef.current === cacheKey) return;

    let cancelled = false;
    const loadAllPosts = async () => {
      setSearchingChannelPosts(true);
      try {
        const results = await Promise.allSettled(
          cats.map(async (cat: any) => {
            const catId = cat.name || cat.category_name;
            const res = await getPosts({ community: commId, category: catId });
            const items = res?.message?.data || res?.data || [];
            return Array.isArray(items)
              ? items.map((p: any) => ({
                  ...p,
                  _categoryObj: cat,
                  _categoryLabel: cat.category_name || cat.name || cat.title || catId,
                }))
              : [];
          })
        );
        if (cancelled) return;
        const flattened = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
        setChannelPostsCache(flattened);
        loadedChannelPostsKeyRef.current = cacheKey;
      } finally {
        if (!cancelled) setSearchingChannelPosts(false);
      }
    };

    loadAllPosts();
    return () => {
      cancelled = true;
    };
  }, [debouncedChannelSearch, selectedChannel]);

  const filteredCategoryPosts = useMemo(() => {
    const q = categoryPostSearch.trim().toLowerCase();
    if (!q) return posts;
    return posts.filter((post: any) => {
      const content = String(post.content || '').toLowerCase();
      const author = String(post.author || post.user || '').toLowerCase();
      return content.includes(q) || author.includes(q);
    });
  }, [posts, categoryPostSearch]);

  if (selectedPost) {
        const res = await getPostDetail({ post: selectedPost.name });
        setPostDetails(extractPostDetailsPayload(res));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateCommunity = async () => {
    if (isCreatingCommunity) return;
    if (!newCommName.trim() || !newCommDesc.trim()) {
      const validationMsg = "Please fill all fields";
      setCreateCommunityError(validationMsg);
      Alert.alert("Error", validationMsg);
      return;
    }
    try {
      setIsCreatingCommunity(true);
      setCreateCommunityError(null);
      const capitalizedUserType = userType.charAt(0).toUpperCase() + userType.slice(1);
      const res = await api.post('method/stridenex_app.stridenex_app.doctype.community.community.create_community', {
        community_name: newCommName.trim(),
        description: newCommDesc.trim(),
        community_type: newCommType,
        user_type: capitalizedUserType,
        community_owner: userEmail
      });
      const resData = res?.data;
      const innerMsg = resData?.message;
      if (resData?.success === false || innerMsg?.success === false) {
        const backendMsg =
          (typeof innerMsg?.message === 'string' && innerMsg.message) ||
          (typeof resData?.message === 'string' && resData.message) ||
          "Failed to create community";
        throw new Error(backendMsg);
      }
      setShowCreateCommunityModal(false);
      setNewCommName("");
      setNewCommDesc("");
      setCreateCommunityError(null);
      Alert.alert("Success", "Community created successfully!");
      loadCommunities(false);
    } catch (err: any) {
      const raw = extractCommunityErrorMessage(err, "Failed to create community");
      const msg = /already exists/i.test(raw) || err?.response?.status === 409
        ? "A community with this name already exists. Please choose a different name."
        : raw;
      setCreateCommunityError(msg);
      Alert.alert("Error", msg);
    } finally {
      setIsCreatingCommunity(false);
    }
  };

  const handleCreateCategory = async () => {
    if (!isOwner) {
      Alert.alert("Permission Denied", "Only the community creator can add categories.");
      return;
    }
    if (!newCatName.trim()) return;
    const targetName = newCatName.trim();
    const exists = selectedChannel?.categories?.some((c: any) => (c.category_name || c.name)?.toLowerCase() === targetName.toLowerCase());
    if (exists) {
      Alert.alert("Already Present", "This category is already present in your community.");
      return;
    }
    
    try {
      const createRes = await createCategory({
        category_name: targetName,
        description: newCatDesc.trim(),
        parent_category: selectedChannel?.id
      });
      if (createRes?.message?.success === false || createRes?.success === false) {
        throw new Error(createRes?.message?.message || createRes?.message || "Failed to create category");
      }
      setShowCreateCategoryModal(false);
      setNewCatName("");
      setNewCatDesc("");
      
      const detailRes = await getCommunityDetail({ community: selectedChannel?.id });
      const channelDetails = extractCommunityDetailsPayload(detailRes);
      if (channelDetails) {
        setSelectedChannel((prev: any) => ({ ...prev, ...channelDetails }));
      }
    } catch (err: any) {
      Alert.alert("Error", extractCommunityErrorMessage(err, "Failed to create category"));
    }
  };

  const handleCreateSuggestedCategory = async () => {
    if (!isOwner) {
      Alert.alert("Permission Denied", "Only the community creator can add categories.");
      return;
    }
    if (!selectedSuggestedCategory) return;
    
    const exists = selectedChannel?.categories?.some((c: any) => (c.category_name || c.name)?.toLowerCase() === selectedSuggestedCategory.name.toLowerCase());
    if (exists) {
      Alert.alert("Already Present", "This category is already present in your community.");
      return;
    }
    
    try {
      const createRes = await createCategory({
        category_name: selectedSuggestedCategory.name,
        description: selectedSuggestedCategory.desc,
        parent_category: selectedChannel?.id
      });
      if (createRes?.message?.success === false || createRes?.success === false) {
        throw new Error(createRes?.message?.message || createRes?.message || "Failed to create category");
      }
      setShowCategoryOptionsModal(false);
      setSelectedSuggestedCategory(null);
      
      const detailRes = await getCommunityDetail({ community: selectedChannel?.id });
      const channelDetails = extractCommunityDetailsPayload(detailRes);
      if (channelDetails) {
        setSelectedChannel((prev: any) => ({ ...prev, ...channelDetails }));
      }
    } catch (err: any) {
      Alert.alert("Error", extractCommunityErrorMessage(err, "Failed to create category"));
    }
  };

  const handleCreateTag = async () => {
    if (!isOwner) {
      Alert.alert("Permission Denied", "Only the community creator can add tags.");
      return;
    }
    if (!newTagTitle.trim()) return;
    const exists = selectedChannel?.tags?.some((t: any) => (t.title || t.name)?.toLowerCase() === newTagTitle.trim().toLowerCase());
    if (exists) {
      Alert.alert("Already Present", "This tag is already present.");
      return;
    }
    
    try {
      await createTag({ title: newTagTitle.trim() });
      setShowCreateTagModal(false);
      setNewTagTitle("");
      
      const detailRes = await getCommunityDetail({ community: selectedChannel?.id });
      const channelDetails = extractCommunityDetailsPayload(detailRes);
      if (channelDetails) {
        setSelectedChannel((prev: any) => ({ ...prev, ...channelDetails }));
      }
    } catch (err: any) {
      const errMsg = extractCommunityErrorMessage(err, "Failed to create tag");
      const errLower = errMsg.toLowerCase();
      if (errLower.includes("duplicate") || errLower.includes("exist") || errLower.includes("present") || errLower.includes("unique")) {
        Alert.alert("Already Present", "This tag is already present.");
      } else {
        Alert.alert("Error", errMsg);
      }
    }
  };

  const displayedCommunities = communities;
  const isSearchPending = search.trim() !== debouncedSearch;
  const hasMoreCommunities = page < totalPages && communities.length > 0;

  // ============================================
  // VIEWS
  // ============================================

  useEffect(() => {
    const t = setTimeout(() => setDebouncedChannelSearch(channelSearch.trim()), 250);
    return () => clearTimeout(t);
  }, [channelSearch]);

  useEffect(() => {
    loadedChannelPostsKeyRef.current = '';
    setChannelPostsCache([]);
    setChannelSearch('');
    setDebouncedChannelSearch('');
  }, [selectedChannel?.id, selectedChannel?.name]);

  useEffect(() => {
    setCategoryPostSearch('');
  }, [selectedCategory]);

  useEffect(() => {
    const q = debouncedChannelSearch.trim();
    const cats = selectedChannel?.categories || [];
    const commId = selectedChannel?.id || selectedChannel?.name;
    const cacheKey = `${commId || ''}::${cats.length}`;
    if (q.length < 2 || !commId || cats.length === 0) return;
    if (loadedChannelPostsKeyRef.current === cacheKey) return;

    let cancelled = false;
    const loadAllPosts = async () => {
      setSearchingChannelPosts(true);
      try {
        const results = await Promise.allSettled(
          cats.map(async (cat: any) => {
            const catId = cat.name || cat.category_name;
            const res = await getPosts({ community: commId, category: catId });
            const items = res?.message?.data || res?.data || [];
            return Array.isArray(items)
              ? items.map((p: any) => ({
                  ...p,
                  _categoryObj: cat,
                  _categoryLabel: cat.category_name || cat.name || cat.title || catId,
                }))
              : [];
          })
        );
        if (cancelled) return;
        const flattened = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
        setChannelPostsCache(flattened);
        loadedChannelPostsKeyRef.current = cacheKey;
      } finally {
        if (!cancelled) setSearchingChannelPosts(false);
      }
    };

    loadAllPosts();
    return () => {
      cancelled = true;
    };
  }, [debouncedChannelSearch, selectedChannel]);

  const filteredCategoryPosts = useMemo(() => {
    const q = categoryPostSearch.trim().toLowerCase();
    if (!q) return posts;
    return posts.filter((post: any) => {
      const content = String(post.content || '').toLowerCase();
      const author = String(post.author || post.user || '').toLowerCase();
      return content.includes(q) || author.includes(q);
    });
  }, [posts, categoryPostSearch]);

  if (selectedPost) {
    const commentsList = Array.isArray(postDetails?.comments) ? postDetails.comments : [];
    return (
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={() => { setSelectedPost(null); setReplyingToComment(null); }} style={styles.headerBack}>
            <ArrowLeft size={20} color="#334155" />
            <Text style={styles.headerBackText}>Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>Discussion</Text>
        </View>
        <ScrollView style={styles.body} contentContainerStyle={{ paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          {repliesLoading ? <ActivityIndicator size="small" color="#FF6B00" style={{ marginTop: 20 }} /> : (
            <>
              <View style={styles.postDetailCard}>
                <View style={styles.postHeaderRow}>
                  <View style={[styles.postAvatar, { width: 48, height: 48, borderRadius: 24 }]}>
                    <Text style={[styles.postAvatarTxt, { fontSize: 18 }]}>{((postDetails?.author || selectedPost?.author) || '?').substring(0, 1).toUpperCase()}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.postDetailAuthor}>{postDetails?.author || selectedPost?.author}</Text>
                    <Text style={styles.postDetailTime}>{(postDetails?.posted_on || selectedPost?.posted_on)?.replace('T', ' ').substring(0, 19)}</Text>
                  </View>
                </View>
                <Text style={styles.postDetailContent}>{postDetails?.content || selectedPost?.content}</Text>
              </View>

              <Text style={styles.repliesTitle}>Comments ({commentsList.length})</Text>
              {commentsList.length > 0 ? (
                commentsList.map((comment: any, idx: number) => {
                  const commentAuthor = comment.comment_by || comment.student || comment.author || 'Anonymous';
                  const commentId = comment.name || comment.id;
                  const commentLiked = Boolean(comment.is_liked_by_user || comment.is_liked);
                  return (
                    <View key={commentId || idx} style={styles.replyCard}>
                      <View style={{ flexDirection: 'row', alignItems: 'flex-start' }}>
                        <View style={[styles.postAvatar, { width: 36, height: 36, borderRadius: 18, marginTop: 4 }]}>
                          <Text style={[styles.postAvatarTxt, { fontSize: 14 }]}>{commentAuthor.substring(0, 1).toUpperCase()}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                          <View style={styles.replyBubble}>
                            <Text style={styles.postDetailAuthor}>{commentAuthor}</Text>
                            <Text style={styles.replyContentText}>{comment.content}</Text>
                          </View>

                          <View style={styles.replyFooter}>
                            <Text style={styles.replyTime}>{(comment.posted_on || comment.creation)?.replace('T', ' ').substring(0, 19)}</Text>
                            <TouchableOpacity onPress={() => handleToggleCommentLike(commentId)} style={styles.replyLikeBtn}>
                              <Heart size={14} color={commentLiked ? "#EF4444" : "#64748B"} fill={commentLiked ? "#EF4444" : "none"} />
                              <Text style={[styles.replyLikeTxt, commentLiked && { color: "#EF4444" }]}>{comment.like_count || 0}</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() => setReplyingToComment({ id: commentId, author: commentAuthor })}
                              style={styles.replyLikeBtn}
                            >
                              <MessageSquare size={14} color="#64748B" />
                              <Text style={styles.replyLikeTxt}>Reply</Text>
                            </TouchableOpacity>
                          </View>

                          {Array.isArray(comment.replies) && comment.replies.length > 0 && (
                            <View style={styles.nestedRepliesWrap}>
                              {comment.replies.map((reply: any, rIdx: number) => {
                                const replyAuthor = reply.comment_by || reply.student || reply.author || 'Anonymous';
                                const replyId = reply.name || reply.id;
                                const replyLiked = Boolean(reply.is_liked_by_user || reply.is_liked);
                                return (
                                  <View key={replyId || rIdx} style={styles.nestedReplyItem}>
                                    <View style={[styles.replyBubble, { marginLeft: 0, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0' }]}>
                                      <Text style={[styles.postDetailAuthor, { fontSize: 13 }]}>{replyAuthor}</Text>
                                      <Text style={[styles.replyContentText, { fontSize: 13 }]}>{reply.content}</Text>
                                    </View>
                                    <View style={[styles.replyFooter, { paddingLeft: 4 }]}>
                                      <Text style={styles.replyTime}>{(reply.posted_on || reply.creation)?.replace('T', ' ').substring(0, 19)}</Text>
                                      <TouchableOpacity onPress={() => handleToggleCommentLike(replyId)} style={styles.replyLikeBtn}>
                                        <Heart size={13} color={replyLiked ? "#EF4444" : "#64748B"} fill={replyLiked ? "#EF4444" : "none"} />
                                        <Text style={[styles.replyLikeTxt, replyLiked && { color: "#EF4444" }]}>{reply.like_count || 0}</Text>
                                      </TouchableOpacity>
                                    </View>
                                  </View>
                                );
                              })}
                            </View>
                          )}
                        </View>
                      </View>
                    </View>
                  );
                })
              ) : (
                <Text style={styles.emptyText}>No comments yet. Be the first to reply!</Text>
              )}
            </>
          )}
        </ScrollView>

        {replyingToComment && (
          <View style={styles.replyingBanner}>
            <Text style={styles.replyingBannerText} numberOfLines={1}>
              Replying to {replyingToComment.author}
            </Text>
            <TouchableOpacity onPress={() => setReplyingToComment(null)}>
              <Text style={styles.replyingCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        )}

        <View style={[styles.replyInputWrapper, { paddingBottom: Math.max(insets.bottom, 14) }]}>
          <TextInput
            style={styles.replyInput}
            placeholder={replyingToComment ? `Reply to ${replyingToComment.author}...` : "Write a comment or reply..."}
            placeholderTextColor="#94A3B8"
            value={replyText}
            onChangeText={setReplyText}
            multiline
          />
          <TouchableOpacity
            style={[styles.sendButton, (!replyText.trim() || isSubmittingReply) && { opacity: 0.5 }]}
            onPress={handleReply}
            disabled={!replyText.trim() || isSubmittingReply}
          >
            {isSubmittingReply ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Send size={16} color="#FFFFFF" />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    );
  }

  if (selectedCategory) {
    return (
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={() => setSelectedCategory(null)} style={styles.headerBack}>
            <ArrowLeft size={20} color="#334155" />
            <Text style={styles.headerBackText}>Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>{selectedCategory.category_name || selectedCategory.name}</Text>
        </View>
        <View style={styles.innerSearchWrap}>
          <View style={styles.innerSearchBox}>
            <Search size={16} color="#94A3B8" />
            <TextInput
              style={styles.innerSearchInput}
              placeholder="Search posts..."
              placeholderTextColor="#94A3B8"
              value={categoryPostSearch}
              onChangeText={setCategoryPostSearch}
            />
            {categoryPostSearch ? (
              <TouchableOpacity onPress={() => setCategoryPostSearch('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <X size={16} color="#94A3B8" />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
        <ScrollView
          style={styles.body}
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 24, 32) }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={true}
        >
          {postsLoading ? <ActivityIndicator size="small" color="#FF6B00" style={{ marginTop: 20 }} /> : (
            filteredCategoryPosts.length > 0 ? filteredCategoryPosts.map((post, idx) => (
              <TouchableOpacity key={idx} style={styles.postCard} onPress={() => handlePostClick(post)}>
                <View style={styles.postCardInner}>
                  <View style={styles.postHeaderRow}>
                    <View style={styles.postAvatar}>
                      <Text style={styles.postAvatarTxt}>{(post.author || '?').substring(0, 1).toUpperCase()}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.postCardAuthor} numberOfLines={1}>{post.author}</Text>
                      <Text style={styles.postCardTime}>{post.posted_on?.replace('T', ' ').substring(0, 19)}</Text>
                    </View>
                    <ChevronRight size={20} color="#CBD5E1" />
                  </View>
                  <Text style={styles.postCardContent} numberOfLines={3}>{post.content}</Text>
                  
                  <View style={styles.postCardFooter}>
                    <View style={styles.postActionBadge}>
                      <MessageSquare size={13} color="#64748B" />
                      <Text style={styles.postActionTxt}>{post.comment_count || 0}</Text>
                    </View>
                  </View>
                </View>
              </TouchableOpacity>
            )) : <Text style={styles.emptyText}>No posts found in this category.</Text>
          )}
        </ScrollView>

        <View style={[styles.replyInputWrapper, { paddingBottom: Math.max(insets.bottom, 14) }]}>
          <TextInput
            style={styles.replyInput}
            placeholder={`Post something in ${selectedCategory.category_name || selectedCategory.name}...`}
            placeholderTextColor="#94A3B8"
            value={newTopicContent}
            onChangeText={setNewTopicContent}
            multiline
          />
          <TouchableOpacity style={styles.sendButton} onPress={handleCreateTopic}>
            <Send size={16} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    );
  }

  if (selectedChannel) {
    const categories = selectedChannel.categories || [];
    const tags = selectedChannel.tags || [];
    const normalizedChannelQuery = channelSearch.trim().toLowerCase();
    const filteredChannelCategories = normalizedChannelQuery
      ? categories.filter((cat: any) => {
          const catName = String(cat.category_name || cat.name || cat.title || '').toLowerCase();
          const catDesc = String(cat.description || '').toLowerCase();
          return catName.includes(normalizedChannelQuery) || catDesc.includes(normalizedChannelQuery);
        })
      : categories;
    const rawMembers = selectedChannel?.members || [];
    const filteredChannelMembers = normalizedChannelQuery
      ? rawMembers.filter((m: any) => {
          const memberLabel = String(m.member || m.name || m.id || '').toLowerCase();
          const memberRole = String(m.role || '').toLowerCase();
          return memberLabel.includes(normalizedChannelQuery) || memberRole.includes(normalizedChannelQuery);
        })
      : rawMembers;
    const debouncedQueryLower = debouncedChannelSearch.trim().toLowerCase();
    const matchingChannelPosts =
      debouncedQueryLower.length >= 2
        ? channelPostsCache.filter((p: any) => {
            const content = String(p.content || '').toLowerCase();
            const author = String(p.author || p.user || '').toLowerCase();
            const catLabel = String(p._categoryLabel || '').toLowerCase();
            return content.includes(debouncedQueryLower) || author.includes(debouncedQueryLower) || catLabel.includes(debouncedQueryLower);
          })
        : [];

    return (
      <View style={[styles.container]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => { setSelectedChannel(null); loadCommunities(false); }} style={styles.headerBack}>
            <ArrowLeft size={20} color="#334155" />
            <Text style={styles.headerBackText}>Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>{selectedChannel.prettyName}</Text>
          {isStrictChannelOwner ? (
            <TouchableOpacity
              style={styles.headerDeleteBtn}
              onPress={() => setCommunityToDelete(selectedChannel)}
              accessibilityLabel="Delete Community"
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Trash2 size={16} color="#DC2626" />
            </TouchableOpacity>
          ) : (
            <View style={{ width: 32 }} />
          )}
        </View>

        <View style={styles.tabsWrapper}>
          <TouchableOpacity style={[styles.tabBtn, activeSubTab === 'categories' && styles.tabBtnActive]} onPress={() => setActiveSubTab('categories')}>
            <Text style={[styles.tabBtnText, activeSubTab === 'categories' && styles.tabBtnTextActive]}>Categories</Text>
          </TouchableOpacity>
          <TouchableOpacity style={[styles.tabBtn, activeSubTab === 'members' && styles.tabBtnActive]} onPress={() => setActiveSubTab('members')}>
            <Text style={[styles.tabBtnText, activeSubTab === 'members' && styles.tabBtnTextActive]}>Members</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.innerSearchWrap}>
          <View style={styles.innerSearchBox}>
            <Search size={16} color="#94A3B8" />
            <TextInput
              style={styles.innerSearchInput}
              placeholder="Search discussions..."
              placeholderTextColor="#94A3B8"
              value={channelSearch}
              onChangeText={setChannelSearch}
            />
            {channelSearch ? (
              <TouchableOpacity onPress={() => setChannelSearch('')} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}>
                <X size={16} color="#94A3B8" />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        <ScrollView
          style={styles.body}
          contentContainerStyle={{ paddingBottom: Math.max(insets.bottom + 28, 36) }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={true}
        >
          {activeSubTab === 'categories' && (
            <View>
              {debouncedChannelSearch.trim().length >= 2 && (
                <View style={styles.matchingPostsCard}>
                  <View style={styles.matchingPostsHeader}>
                    <Text style={styles.matchingPostsTitle}>
                      Matching Discussions ({matchingChannelPosts.length})
                    </Text>
                    {searchingChannelPosts && <ActivityIndicator size="small" color="#FF6B00" />}
                  </View>
                  {matchingChannelPosts.length > 0 ? (
                    matchingChannelPosts.map((post: any, pIdx: number) => (
                      <TouchableOpacity
                        key={post.name || pIdx}
                        style={styles.matchingPostRow}
                        onPress={() => {
                          if (post._categoryObj) {
                            setSelectedCategory(post._categoryObj);
                          }
                          handlePostClick(post);
                        }}
                      >
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                          <Text style={styles.matchingPostAuthor} numberOfLines={1}>{post.author || post.user || 'User'}</Text>
                          <Text style={styles.matchingPostCat} numberOfLines={1}>{post._categoryLabel}</Text>
                        </View>
                        <Text style={styles.matchingPostSnippet} numberOfLines={2}>{post.content}</Text>
                      </TouchableOpacity>
                    ))
                  ) : !searchingChannelPosts ? (
                    <Text style={styles.matchingPostsEmpty}>No discussion posts match &ldquo;{debouncedChannelSearch}&rdquo;.</Text>
                  ) : null}
                </View>
              )}

              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Categories ({filteredChannelCategories.length})</Text>
                {isOwner && (
                  <TouchableOpacity 
                    style={styles.addBtn} 
                    onPress={() => {
                      setShowCategoryOptionsModal(true);
                    }}
                  >
                    <Plus size={14} color="#FF6B00" />
                    <Text style={styles.addBtnText}>Add</Text>
                  </TouchableOpacity>
                )}
              </View>
              {channelDetailsLoading ? (
                <ActivityIndicator size="small" color="#FF6B00" style={{ marginVertical: 20 }} />
              ) : filteredChannelCategories.length > 0 ? (
                filteredChannelCategories.map((cat: any, idx: number) => (
                  <TouchableOpacity key={cat.name || idx} style={styles.categoryCard} onPress={() => setSelectedCategory(cat)}>
                    <Folder size={20} color="#FF6B00" />
                    <View style={{ flex: 1, marginLeft: 12 }}>
                      <Text style={styles.categoryName}>{cat.category_name || cat.name || cat.title}</Text>
                      <Text style={styles.categoryDesc}>{cat.description || "Discussion category"}</Text>
                    </View>
                    <ChevronRight size={18} color="#94A3B8" />
                  </TouchableOpacity>
                ))
              ) : (
                <View style={styles.emptyCategoryBox}>
                  <Folder size={24} color="#CBD5E1" />
                  <Text style={styles.emptyCategoryTitle}>
                    {normalizedChannelQuery ? "No matching categories" : "No categories yet"}
                  </Text>
                  <Text style={styles.emptyCategorySub}>
                    {normalizedChannelQuery
                      ? `No categories match "${channelSearch.trim()}".`
                      : isOwner
                        ? "Tap Add above to create a discussion category."
                        : "No discussion categories have been added yet."}
                  </Text>
                </View>
              )}

              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Tags</Text>
                {isOwner && (
                  <TouchableOpacity style={styles.addBtn} onPress={() => setShowCreateTagModal(true)}>
                    <Plus size={14} color="#FF6B00" />
                    <Text style={styles.addBtnText}>Add</Text>
                  </TouchableOpacity>
                )}
              </View>
              <View style={styles.tagsContainer}>
                {tags.map((tag: any, idx: number) => (
                  <View key={idx} style={styles.tagBadge}>
                    <Text style={styles.tagText}>#{tag.title || tag.name}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {activeSubTab === 'members' && (
            <View>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Members ({filteredChannelMembers.length})</Text>
              </View>
              {filteredChannelMembers.map((member: any, idx: number) => {
                const memberId = member.name || member.id;
                return (
                  <View key={idx} style={[styles.memberCard, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, paddingRight: 10 }}>
                      <View style={styles.memberAvatar}>
                        <Text style={styles.memberAvatarTxt}>{(member.member || memberId || '?').substring(0, 1).toUpperCase()}</Text>
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.memberName} numberOfLines={1}>{member.member || memberId}</Text>
                        <Text style={styles.memberRole} numberOfLines={1}>{member.role || 'Member'} • Joined {member.joined_on?.substring(0, 10)}</Text>
                        
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
                          {(member.role?.toUpperCase() === 'ADMIN' || member.role?.toUpperCase() === 'MEMBER') && (
                            <View style={[styles.statusBadge, { backgroundColor: '#F1F5F9', margin: 0, paddingHorizontal: 8, paddingVertical: 2, height: 'auto' }]}>
                              <Text style={[styles.statusTxt, { color: '#475569', fontSize: 9, lineHeight: 12 }]}>{member.role?.toUpperCase()}</Text>
                            </View>
                          )}
                          <View style={[styles.statusBadge, { backgroundColor: member.status === 'Approved' ? '#ECFDF5' : '#FEF3C7', margin: 0, paddingHorizontal: 8, paddingVertical: 2, height: 'auto' }]}>
                            <Text style={[styles.statusTxt, { color: member.status === 'Approved' ? '#059669' : '#D97706', fontSize: 9, lineHeight: 12 }]}>{member.status?.toUpperCase() || 'PENDING'}</Text>
                          </View>
                        </View>
                      </View>
                    </View>
                    
                    {isOwner && (
                      <View style={{ alignItems: 'flex-end', gap: 6 }}>
                        {(member.status === 'Pending' || member.status === 'pending') && (
                          <TouchableOpacity 
                            style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#059669', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, gap: 4 }}
                            onPress={() => handleApproveMember(memberId)}
                          >
                            <Check size={14} color="#FFFFFF" strokeWidth={3} />
                            <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>Approve</Text>
                          </TouchableOpacity>
                        )}
                        
                        <TouchableOpacity 
                          style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: '#FEF2F2', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, gap: 4, borderWidth: 1, borderColor: '#FECACA' }}
                          onPress={() => handleRemoveMember(memberId)}
                          activeOpacity={0.7}
                        >
                          <Trash2 size={14} color="#DC2626" />
                          <Text style={{ color: '#DC2626', fontSize: 12, fontWeight: '600' }}>Remove</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}
        </ScrollView>

        {/* Modals */}
        <Modal visible={showCreateCategoryModal} transparent animationType="fade">
          <View style={styles.modalBg}>
            <View style={styles.modalContent}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Folder size={20} color="#0F172A" />
                  <Text style={[styles.modalTitle, { marginBottom: 0 }]}>New Custom Category</Text>
                </View>
                <TouchableOpacity onPress={() => setShowCreateCategoryModal(false)}>
                  <X size={20} color="#94A3B8" />
                </TouchableOpacity>
              </View>
              <TextInput style={styles.modalInput} placeholder="Category Name" placeholderTextColor="#94A3B8" value={newCatName} onChangeText={setNewCatName} />
              <TextInput style={[styles.modalInput, { height: 60 }]} placeholder="Description" placeholderTextColor="#94A3B8" value={newCatDesc} onChangeText={setNewCatDesc} multiline />
              <View style={styles.modalActions}>
                <TouchableOpacity onPress={() => setShowCreateCategoryModal(false)}><Text style={styles.modalCancel}>Cancel</Text></TouchableOpacity>
                <TouchableOpacity onPress={handleCreateCategory} style={styles.modalSubmit}><Text style={styles.modalSubmitText}>Create</Text></TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Suggested Categories Modal */}
        <Modal visible={showCategoryOptionsModal} transparent animationType="fade">
          <View style={styles.modalBg}>
            <View style={[styles.modalContent, { width: '100%', maxHeight: '85%' }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <Folder size={20} color="#0F172A" />
                  <Text style={[styles.modalTitle, { marginBottom: 0 }]}>Create Category</Text>
                </View>
                <TouchableOpacity onPress={() => setShowCategoryOptionsModal(false)}>
                  <X size={20} color="#94A3B8" />
                </TouchableOpacity>
              </View>
              
              <Text style={{ fontSize: 13, color: '#64748B', marginBottom: 16, lineHeight: 18 }}>
                Select a suggested category style to quickly set up your channel discussion, or create a completely custom one:
              </Text>

              <ScrollView style={{ maxHeight: 500 }} showsVerticalScrollIndicator={false}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between' }}>
                  {SUGGESTED_CATEGORIES.map((cat, idx) => {
                    const isSelected = selectedSuggestedCategory?.name === cat.name;
                    return (
                      <TouchableOpacity 
                        key={idx} 
                        style={[
                          styles.suggestedCard, 
                          isSelected && styles.suggestedCardActive
                        ]}
                        onPress={() => setSelectedSuggestedCategory(cat)}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 6, gap: 8 }}>
                          <Text style={{ fontSize: 18 }}>{cat.emoji}</Text>
                          <Text style={{ fontSize: 14, fontWeight: '700', color: '#0F172A' }}>{cat.name}</Text>
                        </View>
                        <Text style={{ fontSize: 12, color: '#64748B', lineHeight: 16 }}>{cat.desc}</Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>

              <View style={styles.modalActionRow}>
                <TouchableOpacity 
                  style={styles.customBtn}
                  activeOpacity={0.7}
                  onPress={() => {
                    setShowCategoryOptionsModal(false);
                    setShowCreateCategoryModal(true);
                  }}
                >
                  <Text style={styles.customBtnText}>Create Custom Category</Text>
                </TouchableOpacity>

                <TouchableOpacity 
                  style={[styles.suggestedBtn, !selectedSuggestedCategory && styles.suggestedBtnDisabled]}
                  activeOpacity={0.8}
                  onPress={handleCreateSuggestedCategory}
                  disabled={!selectedSuggestedCategory}
                >
                  <Text style={[styles.suggestedBtnText, !selectedSuggestedCategory && styles.suggestedBtnTextDisabled]}>
                    Create Suggested Category
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        <Modal visible={showCreateTagModal} transparent animationType="fade">
          <View style={styles.modalBg}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>New Tag</Text>
              <TextInput style={styles.modalInput} placeholder="Tag Title" placeholderTextColor="#94A3B8" value={newTagTitle} onChangeText={setNewTagTitle} />
              <View style={styles.modalActions}>
                <TouchableOpacity onPress={() => setShowCreateTagModal(false)}><Text style={styles.modalCancel}>Cancel</Text></TouchableOpacity>
                <TouchableOpacity onPress={handleCreateTag} style={styles.modalSubmit}><Text style={styles.modalSubmitText}>Create</Text></TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Remove Member Confirmation Modal */}
        <Modal visible={removeConfirmData.visible} transparent animationType="fade">
          <View style={styles.modalBg}>
            <View style={[styles.modalContent, { padding: 24, alignItems: 'center' }]}>
              <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#FEF2F2', justifyContent: 'center', alignItems: 'center', marginBottom: 16 }}>
                <Trash2 size={24} color="#DC2626" />
              </View>
              <Text style={{ fontSize: 18, fontWeight: '700', color: '#0F172A', marginBottom: 8, textAlign: 'center' }}>Remove Member?</Text>
              <Text style={{ fontSize: 14, color: '#64748B', textAlign: 'center', marginBottom: 24 }}>Are you sure you want to remove this member from the community? This action cannot be undone.</Text>
              <View style={{ flexDirection: 'row', gap: 12, width: '100%' }}>
                <TouchableOpacity 
                  style={{ flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: '#F1F5F9', alignItems: 'center' }}
                  onPress={() => setRemoveConfirmData({ visible: false, memberName: '' })}
                >
                  <Text style={{ fontSize: 14, fontWeight: '600', color: '#475569' }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={{ flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: '#DC2626', alignItems: 'center' }}
                  onPress={() => {
                    const memberName = removeConfirmData.memberName;
                    setRemoveConfirmData({ visible: false, memberName: '' });
                    executeRemoveMember(memberName);
                  }}
                >
                  <Text style={{ fontSize: 14, fontWeight: '600', color: '#FFFFFF' }}>Remove</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Remove Member Result Modal */}
        <Modal visible={removeResultData.visible} transparent animationType="fade">
          <View style={styles.modalBg}>
            <View style={[styles.modalContent, { padding: 24, alignItems: 'center' }]}>
              <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: removeResultData.isError ? '#FEF2F2' : '#ECFDF5', justifyContent: 'center', alignItems: 'center', marginBottom: 16 }}>
                {removeResultData.isError ? (
                  <X size={24} color="#DC2626" />
                ) : (
                  <Check size={24} color="#059669" />
                )}
              </View>
              <Text style={{ fontSize: 18, fontWeight: '700', color: '#0F172A', marginBottom: 8, textAlign: 'center' }}>
                {removeResultData.isError ? "Error" : "Success"}
              </Text>
              <Text style={{ fontSize: 14, color: '#64748B', textAlign: 'center', marginBottom: 24 }}>
                {removeResultData.message}
              </Text>
              <TouchableOpacity 
                style={{ width: '100%', paddingVertical: 12, borderRadius: 12, backgroundColor: '#0284C7', alignItems: 'center' }}
                onPress={() => setRemoveResultData({ visible: false, message: '', isError: false })}
              >
                <Text style={{ fontSize: 14, fontWeight: '600', color: '#FFFFFF' }}>Close</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Modal>

        {renderDeleteCommunityModal()}

      </View>
    );
  }

  // LIST VIEW
  return (
    <View style={styles.container}>
      <View style={styles.listHeader}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.listTitle}>Communities</Text>
            <Text style={styles.listSubtitle}>Join peer groups, share knowledge, and grow together</Text>
          </View>
          <TouchableOpacity
            style={styles.createCommBtn}
            onPress={() => {
              setCreateCommunityError(null);
              setShowCreateCommunityModal(true);
            }}
          >
            <Plus size={16} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>
      <View style={{ paddingHorizontal: 16, marginBottom: 12 }}>
        <View style={styles.searchBox}>
          <Search size={18} color="#94A3B8" style={{ marginLeft: 12 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search communities..."
            placeholderTextColor="#94A3B8"
            value={search}
            onChangeText={setSearch}
          />
          {(isSearchPending || (loading && communities.length > 0)) && (
            <ActivityIndicator size="small" color="#FF6B00" style={{ marginRight: 12 }} />
          )}
        </View>
        {!loading && totalCount > 0 && (
          <Text style={styles.countSummaryText}>
            Showing {displayedCommunities.length} of {totalCount} {totalCount === 1 ? 'community' : 'communities'}
            {debouncedSearch ? ` matching "${debouncedSearch}"` : ''}
          </Text>
        )}
      </View>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#FF6B00']} />} contentContainerStyle={{ padding: 16 }}>
        {loading && displayedCommunities.length === 0 ? <ActivityIndicator size="large" color="#FF6B00" style={{ marginTop: 40 }} /> : displayedCommunities.length === 0 ? (
          <View style={styles.emptyStateCard}>
            <View style={styles.emptyStateIconWrap}>
              <Users size={28} color="#94A3B8" />
            </View>
            <Text style={styles.emptyStateTitle}>
              {debouncedSearch ? 'No communities match your search' : 'No communities yet'}
            </Text>
            <Text style={styles.emptyStateSub}>
              {debouncedSearch
                ? 'Try adjusting your search keywords or clear the filter.'
                : 'There are no communities yet. Create a new community to connect and collaborate.'}
            </Text>
            {debouncedSearch ? (
              <TouchableOpacity style={styles.emptyStateSecondaryBtn} onPress={() => setSearch('')}>
                <Text style={styles.emptyStateSecondaryTxt}>Clear Search</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                style={styles.emptyStateBtn}
                onPress={() => {
                  setCreateCommunityError(null);
                  setShowCreateCommunityModal(true);
                }}
              >
                <Plus size={16} color="#FFFFFF" />
                <Text style={styles.emptyStateBtnTxt}>Create Community</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <>
          {displayedCommunities.map((community, idx) => {
            const isJoined = joinedChannels.includes(community.id) || Number(community.is_member) === 1 || community.is_member === true || community.action === 'leave';
            const isPending = community.action === "pending" || community.action === "Pending" || community.status === "Pending";
            return (
              <TouchableOpacity key={idx} style={[styles.communityCard, { flexDirection: 'column', alignItems: 'stretch' }]} onPress={() => (isJoined || userType !== 'student') && !isPending ? handleJoinChannel(community.id) : (!isJoined && !isPending && userType === 'student' ? handleJoinChannel(community.id) : null)}>
                <View style={{ flexDirection: 'row', width: '100%', marginBottom: userType === 'student' ? 16 : 0 }}>
                  <View style={styles.communityIconWrapper}>
                    <Text style={styles.communityIconTxt}>{community.icon}</Text>
                  </View>
                  <View style={styles.communityInfo}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginBottom: 4 }}>
                      <Text style={[styles.communityName, { flex: 1, marginBottom: 0 }]} numberOfLines={1}>{community.prettyName}</Text>
                      {isMyComm(community) && (
                        <View style={styles.ownerBadge}>
                          <ShieldCheck size={11} color="#B45309" />
                          <Text style={styles.ownerBadgeTxt}>Owner</Text>
                        </View>
                      )}
                      {isStrictCommunityOwner(community) && (
                        <TouchableOpacity
                          style={styles.cardDeleteBtn}
                          onPress={(e) => {
                            e.stopPropagation?.();
                            setCommunityToDelete(community);
                          }}
                          accessibilityLabel="Delete Community"
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Trash2 size={15} color="#DC2626" />
                        </TouchableOpacity>
                      )}
                    </View>
                    <Text style={styles.communityDesc} numberOfLines={2}>{community.description || "A community space to collaborate."}</Text>
                    <View style={styles.communityMeta}>
                      <View style={styles.metaBadge}><Users size={12} color="#64748B" /><Text style={styles.metaTxt}>{community.member_count || 0}</Text></View>
                      <View style={[styles.metaBadge, { backgroundColor: community.category === 'Private' ? '#F3E8FF' : '#EFF6FF' }]}>
                        <Tag size={12} color={community.category === 'Private' ? '#9333EA' : '#2563EB'} />
                        <Text style={[styles.metaTxt, { color: community.category === 'Private' ? '#9333EA' : '#2563EB' }]}>{community.category}</Text>
                      </View>
                      {Boolean(community.community_owner || community.owner) && (
                        <View style={styles.metaBadge}>
                          <Text style={styles.metaTxt}>by {(community.community_owner || community.owner).split('@')[0]}</Text>
                        </View>
                      )}
                    </View>
                  </View>
                </View>
                {userType === 'student' && (
                  isPending ? (
                    <View
                      style={[
                        { width: '100%', height: 44, borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
                        { backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A' }
                      ]}
                    >
                      <Clock size={16} color="#D97706" />
                      <Text style={{ fontSize: 14, fontWeight: '700', color: '#D97706' }}>
                        Pending Approval
                      </Text>
                    </View>
                  ) : (
                    <TouchableOpacity
                      style={[
                        { width: '100%', height: 44, borderRadius: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
                        isJoined 
                          ? { backgroundColor: '#ECFDF5', borderWidth: 1, borderColor: '#A7F3D0' }
                          : { backgroundColor: '#FFF7ED', borderWidth: 1, borderColor: '#FED7AA' }
                      ]}
                      onPress={() => handleJoinChannel(community.id)}
                    >
                      {isJoined && <Check size={16} color="#059669" strokeWidth={3} />}
                      {!isJoined && <Plus size={16} color="#EA580C" strokeWidth={2.5} />}
                      <Text style={{ 
                        fontSize: 14, 
                        fontWeight: '700', 
                        color: isJoined ? '#059669' : '#EA580C' 
                      }}>
                        {isJoined ? "Joined" : (community.category === "Private" ? "Request to Join" : "Join Community")}
                      </Text>
                    </TouchableOpacity>
                  )
                )}
              </TouchableOpacity>
            )
          })}
          {hasMoreCommunities && (
            <TouchableOpacity
              style={styles.loadMoreBtn}
              onPress={loadMoreCommunities}
              disabled={isLoadingMore || loading}
            >
              {isLoadingMore ? (
                <ActivityIndicator size="small" color="#FF6B00" />
              ) : (
                <Text style={styles.loadMoreBtnTxt}>Load More</Text>
              )}
            </TouchableOpacity>
          )}
          </>
        )}
      </ScrollView>

      {/* Create Community Modal */}
      <Modal visible={showCreateCommunityModal} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={styles.modalContent}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
              <Text style={styles.modalTitle}>Create Community</Text>
              <TouchableOpacity
                onPress={() => {
                  if (!isCreatingCommunity) {
                    setCreateCommunityError(null);
                    setShowCreateCommunityModal(false);
                  }
                }}
              >
                <X size={20} color="#94A3B8" />
              </TouchableOpacity>
            </View>
            <TextInput
              style={styles.modalInput}
              placeholder="Community Name"
              placeholderTextColor="#94A3B8"
              value={newCommName}
              onChangeText={(text) => {
                setNewCommName(text);
                if (createCommunityError) setCreateCommunityError(null);
              }}
            />
            <TextInput
              style={[styles.modalInput, { height: 80 }]}
              placeholder="Description"
              placeholderTextColor="#94A3B8"
              value={newCommDesc}
              onChangeText={(text) => {
                setNewCommDesc(text);
                if (createCommunityError) setCreateCommunityError(null);
              }}
              multiline
            />
            
            <View style={{ flexDirection: 'row', gap: 12, marginBottom: 16 }}>
              <TouchableOpacity 
                style={[styles.typeBtn, newCommType === 'Public' && styles.typeBtnActive]} 
                onPress={() => setNewCommType('Public')}
              >
                <Text style={[styles.typeBtnTxt, newCommType === 'Public' && styles.typeBtnTxtActive]}>Public</Text>
              </TouchableOpacity>
              <TouchableOpacity 
                style={[styles.typeBtn, newCommType === 'Private' && styles.typeBtnActive]} 
                onPress={() => setNewCommType('Private')}
              >
                <Text style={[styles.typeBtnTxt, newCommType === 'Private' && styles.typeBtnTxtActive]}>Private</Text>
              </TouchableOpacity>
            </View>

            {createCommunityError && (
              <View style={styles.createErrorBox}>
                <AlertCircle size={16} color="#DC2626" style={{ marginTop: 1 }} />
                <Text style={styles.createErrorTxt}>{createCommunityError}</Text>
              </View>
            )}

            <View style={styles.modalActions}>
              <TouchableOpacity
                disabled={isCreatingCommunity}
                onPress={() => {
                  setCreateCommunityError(null);
                  setShowCreateCommunityModal(false);
                }}
              >
                <Text style={styles.modalCancel}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={handleCreateCommunity}
                disabled={isCreatingCommunity}
                style={[styles.modalSubmit, isCreatingCommunity && { opacity: 0.7 }]}
              >
                {isCreatingCommunity ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text style={styles.modalSubmitText}>Create</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {renderDeleteCommunityModal()}

    </View>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  header: { flexDirection: 'row', alignItems: 'center', padding: 16, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0', justifyContent: 'space-between' },
  headerBack: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  headerBackText: { fontSize: 14, fontWeight: '600', color: '#334155' },
  headerTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A', flex: 1, textAlign: 'center', marginHorizontal: 12 },
  headerBtn: { backgroundColor: '#FF6B00', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, gap: 4 },
  headerBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  body: { flex: 1, padding: 16 },
  listHeader: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: 8, backgroundColor: '#F8FAFC' },
  listTitle: { fontSize: 24, fontWeight: '800', color: '#0F172A' },
  listSubtitle: { fontSize: 14, color: '#475569', marginTop: 4, paddingRight: 40 },
  createCommBtn: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#FF6B00', alignItems: 'center', justifyContent: 'center', shadowColor: '#FF6B00', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 4 },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', height: 48, shadowColor: '#94A3B8', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  searchInput: { flex: 1, paddingHorizontal: 12, fontSize: 15, color: '#0F172A' },
  innerSearchWrap: { backgroundColor: '#FFFFFF', paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  innerSearchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8FAFC', borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 12, height: 42, gap: 8 },
  innerSearchInput: { flex: 1, fontSize: 14, color: '#0F172A', paddingVertical: 0 },
  matchingPostsCard: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 14, borderWidth: 1, borderColor: '#E2E8F0', marginBottom: 4, gap: 8 },
  matchingPostsHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  matchingPostsTitle: { fontSize: 12, fontWeight: '800', color: '#475569', textTransform: 'uppercase', letterSpacing: 0.5 },
  matchingPostRow: { backgroundColor: '#F8FAFC', borderRadius: 10, padding: 10, borderWidth: 1, borderColor: '#E2E8F0' },
  matchingPostAuthor: { fontSize: 12.5, fontWeight: '700', color: '#0F172A', flex: 1, marginRight: 8 },
  matchingPostCat: { fontSize: 11, fontWeight: '700', color: '#2563EB', backgroundColor: '#EFF6FF', paddingHorizontal: 8, paddingVertical: 2, borderRadius: 6 },
  matchingPostSnippet: { fontSize: 12.5, color: '#475569', lineHeight: 18 },
  matchingPostsEmpty: { fontSize: 12.5, color: '#64748B' },
  communityCard: { flexDirection: 'row', backgroundColor: '#FFFFFF', borderRadius: 16, padding: 20, marginBottom: 16, shadowColor: '#94A3B8', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.08, shadowRadius: 16, elevation: 3, alignItems: 'center', borderLeftWidth: 4, borderLeftColor: '#FF6B00' },
  communityIconWrapper: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#F0F9FF', alignItems: 'center', justifyContent: 'center', marginRight: 16 },
  communityIconTxt: { fontSize: 26 },
  communityInfo: { flex: 1 },
  communityName: { fontSize: 17, fontWeight: '700', color: '#0F172A', marginBottom: 6 },
  communityDesc: { fontSize: 13, color: '#64748B', marginBottom: 10, lineHeight: 18 },
  communityMeta: { flexDirection: 'row', gap: 10 },
  metaBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8FAFC', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, gap: 6 },
  metaTxt: { fontSize: 12, color: '#475569', fontWeight: '600' },
  joinBtn: { backgroundColor: '#FF6B00', paddingHorizontal: 20, paddingVertical: 10, borderRadius: 24, marginLeft: 12, shadowColor: '#FF6B00', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 2 },
  joinBtnActive: { backgroundColor: '#F1F5F9', shadowOpacity: 0, elevation: 0 },
  joinBtnText: { color: '#FFFFFF', fontSize: 13, fontWeight: '700' },
  joinBtnTextActive: { color: '#475569' },
  tabsWrapper: { flexDirection: 'row', padding: 12, backgroundColor: '#FFFFFF', borderBottomWidth: 1, borderBottomColor: '#F1F5F9', gap: 8 },
  tabBtn: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 12 },
  tabBtnActive: { backgroundColor: '#FFF7ED' },
  tabBtnText: { fontSize: 14, fontWeight: '600', color: '#64748B' },
  tabBtnTextActive: { color: '#FF6B00' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16, marginTop: 24 },
  sectionTitle: { fontSize: 18, fontWeight: '800', color: '#0F172A' },
  addBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF7ED', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 24, gap: 4 },
  addBtnText: { fontSize: 12, fontWeight: '700', color: '#FF6B00' },
  actionText: { fontSize: 13, fontWeight: '600', color: '#FF6B00' },
  categoryCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', padding: 18, borderRadius: 16, marginBottom: 12, shadowColor: '#94A3B8', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 2, borderLeftWidth: 4, borderLeftColor: '#FF6B00' },
  categoryName: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  categoryDesc: { fontSize: 14, color: '#64748B', marginTop: 4, lineHeight: 20 },
  tagsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tagBadge: { backgroundColor: '#F0F9FF', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 24, borderWidth: 1, borderColor: '#BAE6FD' },
  tagText: { fontSize: 13, fontWeight: '700' },
  postCard: { backgroundColor: '#FFFFFF', borderRadius: 14, marginBottom: 10, borderWidth: 1, borderColor: '#E2E8F0', shadowColor: '#64748B', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 6, elevation: 2, overflow: 'hidden' },
  postCardInner: { padding: 12, borderLeftWidth: 3, borderLeftColor: '#FF6B00' },
  postHeaderRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  postAvatar: { width: 34, height: 34, borderRadius: 17, backgroundColor: '#FFF7ED', alignItems: 'center', justifyContent: 'center', marginRight: 10, borderWidth: 1, borderColor: '#FFEDD5' },
  postAvatarTxt: { fontSize: 14, fontWeight: '800', color: '#FF6B00' },
  postCardAuthor: { fontSize: 14, fontWeight: '700', color: '#0F172A' },
  postCardTime: { fontSize: 11, color: '#94A3B8', marginTop: 1, fontWeight: '500' },
  postCardContent: { fontSize: 14, color: '#334155', lineHeight: 20, marginBottom: 8 },
  postCardFooter: { flexDirection: 'row', alignItems: 'center', paddingTop: 6, borderTopWidth: 1, borderTopColor: '#F8FAFC' },
  postActionBadge: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F8FAFC', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, gap: 5, borderWidth: 1, borderColor: '#F1F5F9' },
  postActionTxt: { fontSize: 12, color: '#64748B', fontWeight: '700' },
  emptyText: { fontSize: 14, color: '#64748B', textAlign: 'center', marginTop: 20 },
  modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: { width: '100%', backgroundColor: '#FFFFFF', borderRadius: 16, padding: 20 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A', marginBottom: 16 },
  modalInput: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 12, fontSize: 15, color: '#0F172A', marginBottom: 12 },
  typeBtn: { flex: 1, paddingVertical: 12, alignItems: 'center', borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0', backgroundColor: '#FFFFFF' },
  typeBtnActive: { backgroundColor: '#FFF7ED', borderColor: '#FF6B00' },
  typeBtnTxt: { fontSize: 14, fontWeight: '600', color: '#64748B' },
  typeBtnTxtActive: { color: '#FF6B00' },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12, marginTop: 8 },
  modalCancel: { fontSize: 15, fontWeight: '600', color: '#64748B', padding: 12 },
  modalSubmit: { backgroundColor: '#FF6B00', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12 },
  modalSubmitText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  postDetailCard: { backgroundColor: '#FFFFFF', padding: 16, borderRadius: 14, marginBottom: 20, shadowColor: '#FF6B00', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 12, elevation: 3, borderLeftWidth: 3, borderLeftColor: '#FF6B00' },
  postDetailHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  postDetailAuthor: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  postDetailTime: { fontSize: 12, color: '#94A3B8', marginTop: 2 },
  postDetailContent: { fontSize: 15, color: '#334155', lineHeight: 22 },
  repliesTitle: { fontSize: 16, fontWeight: '800', color: '#0F172A', marginBottom: 12, marginLeft: 4 },
  replyCard: { marginBottom: 12 },
  replyBubble: { backgroundColor: '#F1F5F9', padding: 12, borderRadius: 14, borderTopLeftRadius: 4, marginLeft: 10 },
  replyContentText: { fontSize: 14, color: '#334155', marginTop: 4, lineHeight: 20 },
  replyFooter: { flexDirection: 'row', alignItems: 'center', marginTop: 6, paddingLeft: 14, gap: 14 },
  replyTime: { fontSize: 11, color: '#94A3B8', fontWeight: '500' },
  replyLikeBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  replyLikeTxt: { fontSize: 12, color: '#64748B', fontWeight: '700' },
  replyInputWrapper: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingTop: 10, paddingBottom: 14, backgroundColor: '#FFFFFF', borderTopWidth: 1, borderTopColor: '#F1F5F9' },
  replyingBanner: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16, paddingVertical: 8, backgroundColor: '#FFF7ED', borderTopWidth: 1, borderTopColor: '#FED7AA' },
  replyingBannerText: { fontSize: 12, fontWeight: '600', color: '#9A3412', flex: 1, marginRight: 12 },
  replyingCancelText: { fontSize: 12, fontWeight: '700', color: '#EA580C' },
  nestedRepliesWrap: { marginTop: 10, marginLeft: 12, paddingLeft: 10, borderLeftWidth: 2, borderLeftColor: '#E2E8F0', gap: 10 },
  nestedReplyItem: { marginBottom: 2 },
  emptyCategoryBox: { backgroundColor: '#FFFFFF', borderRadius: 14, padding: 20, alignItems: 'center', borderWidth: 1, borderColor: '#E2E8F0', borderStyle: 'dashed', marginBottom: 8 },
  emptyCategoryTitle: { fontSize: 14, fontWeight: '700', color: '#475569', marginTop: 8 },
  emptyCategorySub: { fontSize: 12, color: '#94A3B8', marginTop: 4, textAlign: 'center' },
  replyInput: { flex: 1, backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 20, paddingHorizontal: 14, paddingVertical: 8, minHeight: 40, maxHeight: 100, fontSize: 14, color: '#0F172A', marginRight: 10 },
  sendButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FF6B00', alignItems: 'center', justifyContent: 'center', shadowColor: '#FF6B00', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.25, shadowRadius: 4, elevation: 3 },
  memberCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', padding: 16, borderRadius: 16, marginBottom: 12, shadowColor: '#94A3B8', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 1, borderWidth: 1, borderColor: '#F8FAFC' },
  memberAvatar: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#F0F9FF', alignItems: 'center', justifyContent: 'center', marginRight: 12 },
  memberAvatarTxt: { fontSize: 16, fontWeight: '700', color: '#0369A1' },
  memberName: { fontSize: 15, fontWeight: '700', color: '#0F172A' },
  memberRole: { fontSize: 12, color: '#64748B', marginTop: 2 },
  statusBadge: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  statusTxt: { fontSize: 11, fontWeight: '700' },
  modalActionRow: {
    flexDirection: 'row',
    alignItems: 'stretch',
    justifyContent: 'space-between',
    gap: 12,
    marginTop: 18,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  suggestedCard: { width: '48%', backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 12, padding: 12, marginBottom: 12 },
  suggestedCardActive: { borderColor: '#FF6B00', backgroundColor: '#FFF7ED' },
  customBtn: {
    flex: 1,
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#FF6B00',
    backgroundColor: '#FFF7ED',
    alignItems: 'center',
    justifyContent: 'center',
  },
  customBtnText: {
    color: '#EA580C',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 18,
  },
  suggestedBtn: {
    flex: 1,
    minHeight: 48,
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderRadius: 12,
    backgroundColor: '#FF6B00',
    borderWidth: 1.5,
    borderColor: '#FF6B00',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#FF6B00',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 2,
  },
  suggestedBtnDisabled: {
    backgroundColor: '#F1F5F9',
    borderColor: '#E2E8F0',
    shadowOpacity: 0,
    elevation: 0,
  },
  suggestedBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    textAlign: 'center',
    lineHeight: 18,
  },
  suggestedBtnTextDisabled: {
    color: '#94A3B8',
  },
  ownerBadge: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: '#FEF3C7', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 6, borderWidth: 1, borderColor: '#FDE68A' },
  ownerBadgeTxt: { fontSize: 11, fontWeight: '700', color: '#B45309' },
  cardDeleteBtn: { width: 28, height: 28, borderRadius: 8, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', alignItems: 'center', justifyContent: 'center' },
  headerDeleteBtn: { width: 32, height: 32, borderRadius: 8, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', alignItems: 'center', justifyContent: 'center' },
  deleteIconCircle: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#FEF2F2', justifyContent: 'center', alignItems: 'center', marginBottom: 14 },
  deleteModalTitle: { fontSize: 18, fontWeight: '700', color: '#0F172A', marginBottom: 6, textAlign: 'center' },
  deleteModalCommName: { fontSize: 14, fontWeight: '700', color: '#1E293B', textAlign: 'center', marginBottom: 8 },
  deleteModalDesc: { fontSize: 14, color: '#64748B', textAlign: 'center', lineHeight: 20, marginBottom: 22 },
  deleteCancelBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: '#F1F5F9', alignItems: 'center', justifyContent: 'center' },
  deleteCancelTxt: { fontSize: 14, fontWeight: '600', color: '#475569' },
  deleteConfirmBtn: { flex: 1, paddingVertical: 12, borderRadius: 12, backgroundColor: '#DC2626', alignItems: 'center', justifyContent: 'center' },
  deleteConfirmTxt: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  emptyStateCard: { backgroundColor: '#FFFFFF', borderRadius: 16, padding: 28, alignItems: 'center', borderWidth: 1, borderColor: '#E2E8F0', borderStyle: 'dashed', marginTop: 12 },
  emptyStateIconWrap: { width: 56, height: 56, borderRadius: 28, backgroundColor: '#F8FAFC', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  emptyStateTitle: { fontSize: 16, fontWeight: '700', color: '#0F172A', textAlign: 'center', marginBottom: 6 },
  emptyStateSub: { fontSize: 13, color: '#64748B', textAlign: 'center', lineHeight: 19, marginBottom: 18 },
  emptyStateBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FF6B00', paddingHorizontal: 18, paddingVertical: 11, borderRadius: 12 },
  emptyStateBtnTxt: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  emptyStateSecondaryBtn: { paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0' },
  emptyStateSecondaryTxt: { fontSize: 13, fontWeight: '700', color: '#475569' },
  countSummaryText: { fontSize: 12, color: '#64748B', marginTop: 8, fontWeight: '500' },
  loadMoreBtn: { marginTop: 4, marginBottom: 16, paddingVertical: 12, paddingHorizontal: 20, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' },
  loadMoreBtnTxt: { fontSize: 14, fontWeight: '700', color: '#334155' },
  createErrorBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: '#FEF2F2', borderWidth: 1, borderColor: '#FECACA', borderRadius: 10, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 12 },
  createErrorTxt: { flex: 1, fontSize: 13, color: '#DC2626', fontWeight: '600', lineHeight: 18 },
});
