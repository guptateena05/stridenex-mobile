import React, { useState, useEffect, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, ActivityIndicator, RefreshControl, Modal, BackHandler, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Users, MessageSquare, Heart, Search, ArrowLeft, Folder, Tag, Plus, Send, X, ChevronRight, Check, Clock, Lock, Shield, CheckCircle } from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getCommunities, joinCommunity, leaveCommunity, getPosts, getPostDetail, postComment, createPost, createCategory, createTag, getCommunityDetail, toggleCommentLike } from '@/api/api.services';
import { extractCommunityDetailsPayload, extractPostDetailsPayload, extractCommunityErrorMessage } from '@/utils/communityHelpers';
import * as DocumentPicker from '@react-native-documents/picker';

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

export const StudentCommunityScreen = ({ navigation }: any) => {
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

  // Tabs
  const [activeSubTab, setActiveSubTab] = useState<"categories" | "discussions">("categories");
  const [selectedCategory, setSelectedCategory] = useState<any | null>(null);

  // Post/Thread state
  const [posts, setPosts] = useState<any[]>([]);
  const [postsLoading, setPostsLoading] = useState<boolean>(false);
  const [selectedPost, setSelectedPost] = useState<any | null>(null);
  const [postDetails, setPostDetails] = useState<any>(null);
  const [repliesLoading, setRepliesLoading] = useState<boolean>(false);

  // Modals
  const [showCreateCategoryModal, setShowCreateCategoryModal] = useState(false);
  const [showCreateTagModal, setShowCreateTagModal] = useState(false);
  const [showCreateTopicModal, setShowCreateTopicModal] = useState(false);

  // Form Data
  const [newCatName, setNewCatName] = useState("");
  const [newCatDesc, setNewCatDesc] = useState("");
  const [newTagTitle, setNewTagTitle] = useState("");
  const [newTopicTitle, setNewTopicTitle] = useState("");
  const [newTopicContent, setNewTopicContent] = useState("");
  const [replyText, setReplyText] = useState("");
  const [replyingToComment, setReplyingToComment] = useState<{ id: string; author: string } | null>(null);
  const [isSubmittingReply, setIsSubmittingReply] = useState(false);

  const [studentEmail, setStudentEmail] = useState("");

  const getErrorMessage = (err: any, defaultMsg: string) => {
    const data = err?.response?.data;
    if (data) {
      if (typeof data.message === 'string') return data.message;
      if (typeof data.message === 'object' && data.message?.message) return data.message.message;
      if (typeof data.message === 'object' && data.message?.error) return data.message.error;
      if (typeof data.error === 'string') return data.error;
    }
    if (typeof err?.message === 'string') return err.message;
    return defaultMsg;
  };

  const [showTermsModal, setShowTermsModal] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [joiningChannelId, setJoiningChannelId] = useState<string | null>(null);
  const [isJoining, setIsJoining] = useState(false);
  const [successModal, setSuccessModal] = useState<{ visible: boolean, title: string, message: string, isPrivate: boolean, onOk?: () => void }>({ visible: false, title: "", message: "", isPrivate: false });

  useEffect(() => {
    navigation?.setOptions({ headerShown: !selectedChannel });
  }, [selectedChannel, navigation]);

  useEffect(() => {
    const fetchEmail = async () => {
      const email = await AsyncStorage.getItem("userEmail") || await AsyncStorage.getItem("currentUser") || "";
      setStudentEmail(email);
    };
    fetchEmail();
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search.trim()), 350);
    return () => clearTimeout(t);
  }, [search]);

  const mapStudentCommunity = (c: any) => ({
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
      const res = await getCommunities({
        user: email,
        page: 1,
        page_size: PAGE_SIZE,
        search: debouncedSearchRef.current || undefined,
      });
      if (requestId !== requestIdRef.current) return;

      const parsed = unwrapCommunitiesResponse(res);
      setCommunities(parsed.list.map(mapStudentCommunity));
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
      const res = await getCommunities({
        user: email,
        page: nextPage,
        page_size: PAGE_SIZE,
        search: debouncedSearchRef.current || undefined,
      });
      if (requestId !== requestIdRef.current) return;

      const parsed = unwrapCommunitiesResponse(res);
      const mapped = parsed.list.map(mapStudentCommunity);
      setCommunities(prev => {
        const seen = new Set(prev.map(c => c.id || c.name));
        return [...prev, ...mapped.filter((c: any) => !seen.has(c.id || c.name))];
      });
      setPage(nextPage);
      setTotalPages(parsed.totalPages);
      setTotalCount(parsed.totalCount);
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  useEffect(() => {
    debouncedSearchRef.current = debouncedSearch;
    loadCommunities();
  }, [debouncedSearch]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadCommunities(false);
    setRefreshing(false);
  };

  useEffect(() => {
    const handleBackPress = () => {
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
        return true;
      }
      return false;
    };
    const backHandler = BackHandler.addEventListener('hardwareBackPress', handleBackPress);
    return () => backHandler.remove();
  }, [selectedPost, selectedCategory, selectedChannel]);

  const [channelDetailsLoading, setChannelDetailsLoading] = useState(false);

  const handleJoinChannel = async (channelId: string) => {
    const commObj = communities.find(c => c.id === channelId);
    const isJoined = joinedChannels.includes(channelId) || Number(commObj?.is_member) === 1 || commObj?.is_member === true || commObj?.action === 'leave';
    const isPending = commObj?.action === "pending" || commObj?.action === "Pending" || commObj?.status === "Pending";

    if (isPending) return;

    if (!isJoined) {
      setJoiningChannelId(channelId);
      setTermsAccepted(false);
      setShowTermsModal(true);
      return;
    }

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
          community_owner: channelDetails.community_owner || channelDetails.owner || commObj?.community_owner || commObj?.owner,
          owner: channelDetails.owner || channelDetails.community_owner || commObj?.owner || commObj?.community_owner,
          prettyName: formatChannelNameStr(channelDetails.community_name || channelDetails.name),
        });
      } else {
        setSelectedChannel(commObj);
      }
    } catch (err: any) {
      Alert.alert("Error", getErrorMessage(err, "Could not process action"));
    } finally {
      setChannelDetailsLoading(false);
    }
  };

  const confirmJoinChannel = async () => {
    if (!joiningChannelId || !studentEmail) return;
    const commObj = communities.find(c => c.id === joiningChannelId);
    try {
      setIsJoining(true);
      const res = await joinCommunity({ community: joiningChannelId, student: studentEmail });

      const resMessageObj = res?.message;
      const resSuccess = resMessageObj?.success ?? res?.success;
      const responseText =
        typeof resMessageObj?.message === "string"
          ? resMessageObj.message
          : typeof resMessageObj === "string"
            ? resMessageObj
            : typeof res?.message === "string"
              ? res.message
              : "";

      if (resSuccess === false || responseText.toLowerCase().includes("already pending")) {
        if (responseText.toLowerCase().includes("already pending")) {
          setCommunities(prev => prev.map(c => c.id === joiningChannelId ? { ...c, action: 'pending' } : c));
          setShowTermsModal(false);
          loadCommunities(false);
          Alert.alert(
            "Request Already Pending",
            responseText || "Your membership request is already pending owner approval."
          );
          return;
        }
        Alert.alert("Error", responseText || "Failed to join community");
        return;
      }

      if (commObj?.category === 'Private' || commObj?.community_type === 'Private') {
        setCommunities(prev => prev.map(c => c.id === joiningChannelId ? { ...c, action: 'pending' } : c));
        setShowTermsModal(false);
        setTimeout(() => {
          setSuccessModal({
            visible: true,
            title: "Request Sent",
            message: `Your request to join ${commObj?.prettyName} has been sent for approval.`,
            isPrivate: true,
            onOk: () => setSuccessModal(prev => ({ ...prev, visible: false }))
          });
        }, 300);
      } else {
        setJoinedChannels(prev => [...prev, joiningChannelId]);
        loadCommunities(false);
        setShowTermsModal(false);
        setTimeout(() => {
          setSuccessModal({
            visible: true,
            title: "Success",
            message: `You have successfully joined ${commObj?.prettyName || 'the community'}!`,
            isPrivate: false,
            onOk: async () => {
              setSuccessModal(prev => ({ ...prev, visible: false }));
              try {
                setChannelDetailsLoading(true);
                const detailRes = await getCommunityDetail({ community: joiningChannelId });
                const channelDetails = extractCommunityDetailsPayload(detailRes);

                if (channelDetails) {
                  setSelectedChannel({
                    ...commObj,
                    ...channelDetails,
                    id: channelDetails.name || commObj?.id || joiningChannelId,
                    categories: Array.isArray(channelDetails.categories)
                      ? channelDetails.categories
                      : (Array.isArray(commObj?.categories) ? commObj.categories : []),
                    tags: Array.isArray(channelDetails.tags)
                      ? channelDetails.tags
                      : (Array.isArray(commObj?.tags) ? commObj.tags : []),
                    community_owner: channelDetails.community_owner || channelDetails.owner || commObj?.community_owner || commObj?.owner,
                    owner: channelDetails.owner || channelDetails.community_owner || commObj?.owner || commObj?.community_owner,
                    prettyName: formatChannelNameStr(channelDetails.community_name || channelDetails.name),
                  });
                } else {
                  setSelectedChannel(commObj as any);
                }
              } catch (err: any) {
                Alert.alert("Error", getErrorMessage(err, "Could not process action"));
              } finally {
                setChannelDetailsLoading(false);
              }
            }
          });
        }, 300);
      }
    } catch (err: any) {
      const errMsg = getErrorMessage(err, "Could not join community");
      if (errMsg.toLowerCase().includes("already pending")) {
        setCommunities(prev => prev.map(c => c.id === joiningChannelId ? { ...c, action: 'pending' } : c));
        setShowTermsModal(false);
        Alert.alert("Request Already Pending", errMsg);
      } else {
        Alert.alert("Error", errMsg);
      }
    } finally {
      setIsJoining(false);
    }
  };

  const handleLeaveChannel = async () => {
    if (!selectedChannel) return;
    try {
      await leaveCommunity({ community: selectedChannel.id, student: studentEmail });
      setJoinedChannels(prev => prev.filter(id => id !== selectedChannel.id));
      setSelectedChannel(null);
      loadCommunities(false);
    } catch (err) {
      Alert.alert("Error", "Could not leave community");
    }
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
        student: studentEmail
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
      Alert.alert("Error", extractCommunityErrorMessage(err, "Failed to post comment"));
    } finally {
      setIsSubmittingReply(false);
    }
  };

  const handleToggleCommentLike = async (commentId: string) => {
    try {
      await toggleCommentLike({ comment: commentId });
      if (selectedPost) {
        const res = await getPostDetail({ post: selectedPost.name });
        setPostDetails(extractPostDetailsPayload(res));
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateTopic = async () => {
    if (!newTopicContent.trim()) return;
    try {
      const categoryId = selectedCategory?.name || selectedCategory?.category_name;
      const res = await createPost({
        community: selectedChannel?.id,
        user: studentEmail,
        content: newTopicContent,
        post_type: "Text",
        category: categoryId || "General"
      });
      if (res?.message?.success === false || res?.success === false) {
        throw new Error(res?.message?.message || res?.message || "Failed to create post");
      }
      setNewTopicContent("");
      if (selectedCategory && categoryId) {
        loadPosts(categoryId);
      }
    } catch (err: any) {
      Alert.alert("Error", extractCommunityErrorMessage(err, "Failed to create post"));
    }
  };

  const studentEmailLower = (studentEmail || "").trim().toLowerCase();
  const studentPrefix = studentEmailLower.includes("@") ? studentEmailLower.split("@")[0] : studentEmailLower;
  const selectedCommOwner = (selectedChannel?.community_owner || selectedChannel?.owner || "").trim().toLowerCase();
  const selectedCommOwnerPrefix = selectedCommOwner.includes("@") ? selectedCommOwner.split("@")[0] : selectedCommOwner;
  const isOwner = Boolean(
    studentEmailLower &&
    selectedCommOwner &&
    (studentEmailLower === selectedCommOwner ||
      (studentPrefix && selectedCommOwnerPrefix && studentPrefix === selectedCommOwnerPrefix))
  );

  const handleCreateCategory = async () => {
    if (!isOwner) {
      Alert.alert("Permission Denied", "Only the community creator can add categories.");
      return;
    }
    const targetName = newCatName.trim();
    if (!targetName) return;

    const exists = selectedChannel?.categories?.some(
      (c: any) => (c.category_name || c.name)?.toLowerCase() === targetName.toLowerCase()
    );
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
      loadCommunities(false);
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
    try {
      await createTag({ title: newTagTitle.trim() });
      setShowCreateTagModal(false);
      setNewTagTitle("");
      const detailRes = await getCommunityDetail({ community: selectedChannel?.id });
      const channelDetails = extractCommunityDetailsPayload(detailRes);
      if (channelDetails) {
        setSelectedChannel((prev: any) => ({ ...prev, ...channelDetails }));
      }
      loadCommunities(false);
    } catch (err: any) {
      Alert.alert("Error", extractCommunityErrorMessage(err, "Failed to create tag"));
    }
  };

  const displayedCommunities = communities;
  const isSearchPending = search.trim() !== debouncedSearch;
  const hasMoreCommunities = page < totalPages && communities.length > 0;

  // ============================================
  // VIEWS
  // ============================================

  if (selectedPost) {
    const commentsList = Array.isArray(postDetails?.comments) ? postDetails.comments : [];
    return (
      <KeyboardAvoidingView
        style={[styles.container, { paddingTop: insets.top }]}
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
        style={[styles.container, { paddingTop: insets.top }]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.header}>
          <TouchableOpacity onPress={() => setSelectedCategory(null)} style={styles.headerBack}>
            <ArrowLeft size={20} color="#334155" />
            <Text style={styles.headerBackText}>Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>{selectedCategory.category_name || selectedCategory.name}</Text>
        </View>
        <ScrollView style={styles.body} keyboardShouldPersistTaps="handled">
          {postsLoading ? <ActivityIndicator size="small" color="#FF6B00" style={{ marginTop: 20 }} /> : (
            posts.length > 0 ? posts.map((post, idx) => (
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

    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => setSelectedChannel(null)} style={styles.headerBack}>
            <ArrowLeft size={20} color="#334155" />
            <Text style={styles.headerBackText}>Back</Text>
          </TouchableOpacity>
          <Text style={styles.headerTitle} numberOfLines={1}>{selectedChannel.prettyName}</Text>
          <TouchableOpacity onPress={handleLeaveChannel} style={[styles.headerBtn, { backgroundColor: '#EF4444' }]}>
            <Text style={styles.headerBtnText}>Leave</Text>
          </TouchableOpacity>
        </View>

        <ScrollView style={styles.body}>
          <View>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Categories</Text>
            </View>
            {categories.length > 0 ? (
              categories.map((cat: any, idx: number) => (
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
                <Text style={styles.emptyCategoryTitle}>No categories yet</Text>
                <Text style={styles.emptyCategorySub}>No discussion categories have been added yet.</Text>
              </View>
            )}

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Tags</Text>
            </View>
            <View style={styles.tagsContainer}>
              {tags.map((tag: any, idx: number) => (
                <View key={idx} style={styles.tagBadge}>
                  <Text style={styles.tagText}>#{tag.title || tag.name}</Text>
                </View>
              ))}
            </View>
          </View>
        </ScrollView>

        {/* Modals */}
        <Modal visible={isOwner && showCreateCategoryModal} transparent animationType="fade">
          <View style={styles.modalBg}>
            <View style={styles.modalContent}>
              <Text style={styles.modalTitle}>New Category</Text>
              <TextInput style={styles.modalInput} placeholder="Category Name" placeholderTextColor="#94A3B8" value={newCatName} onChangeText={setNewCatName} />
              <TextInput style={[styles.modalInput, { height: 60 }]} placeholder="Description" placeholderTextColor="#94A3B8" value={newCatDesc} onChangeText={setNewCatDesc} multiline />
              <View style={styles.modalActions}>
                <TouchableOpacity onPress={() => setShowCreateCategoryModal(false)}><Text style={styles.modalCancel}>Cancel</Text></TouchableOpacity>
                <TouchableOpacity onPress={handleCreateCategory} style={styles.modalSubmit}><Text style={styles.modalSubmitText}>Create</Text></TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        <Modal visible={isOwner && showCreateTagModal} transparent animationType="fade">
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

      </View>
    );
  }

  // LIST VIEW
  const joiningCommObj = communities.find(c => c.id === joiningChannelId);
  const isJoiningPrivate = joiningCommObj?.category === 'Private' || joiningCommObj?.community_type === 'Private';

  return (
    <View style={styles.container}>
      <View style={styles.listHeader}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <View style={{ flex: 1 }}>
            <Text style={styles.listTitle}>Communities</Text>
            <Text style={styles.listSubtitle}>Join peer groups, share knowledge, and grow together</Text>
          </View>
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
          <Text style={{ fontSize: 12, color: '#64748B', marginTop: 8, fontWeight: '500' }}>
            Showing {displayedCommunities.length} of {totalCount} {totalCount === 1 ? 'community' : 'communities'}
            {debouncedSearch ? ` matching "${debouncedSearch}"` : ''}
          </Text>
        )}
      </View>
      <ScrollView refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={['#FF6B00']} />} contentContainerStyle={{ padding: 16 }}>
        {loading && displayedCommunities.length === 0 ? <ActivityIndicator size="large" color="#FF6B00" style={{ marginTop: 40 }} /> : displayedCommunities.length === 0 ? (
          <View style={[styles.emptyCategoryBox, { paddingVertical: 28, marginTop: 12 }]}>
            <Users size={28} color="#94A3B8" />
            <Text style={[styles.emptyCategoryTitle, { fontSize: 16, marginTop: 12 }]}>
              {debouncedSearch ? 'No communities match your search' : 'No communities yet'}
            </Text>
            <Text style={[styles.emptyCategorySub, { fontSize: 13, marginTop: 6 }]}>
              {debouncedSearch
                ? 'Try adjusting your search keywords or clear the filter.'
                : 'No communities are available right now. Check back soon!'}
            </Text>
            {debouncedSearch.length > 0 && (
              <TouchableOpacity
                style={{ marginTop: 14, paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12, backgroundColor: '#F1F5F9', borderWidth: 1, borderColor: '#E2E8F0' }}
                onPress={() => setSearch('')}
              >
                <Text style={{ fontSize: 13, fontWeight: '700', color: '#475569' }}>Clear Search</Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          <>
          {displayedCommunities.map((community, idx) => {
            const isJoined = joinedChannels.includes(community.id) || Number(community.is_member) === 1 || community.is_member === true || community.action === 'leave';
            const isPending = community.action === "pending" || community.action === "Pending" || community.status === "Pending";
            
            return (
              <TouchableOpacity key={idx} style={styles.communityCard} onPress={() => (isJoined && !isPending) ? handleJoinChannel(community.id) : null}>
                <View style={styles.communityIconWrapper}>
                  <Text style={styles.communityIconTxt}>{community.icon}</Text>
                </View>
                <View style={styles.communityInfo}>
                  <Text style={styles.communityName} numberOfLines={1}>{community.prettyName}</Text>
                  <Text style={styles.communityDesc} numberOfLines={2}>{community.description || "A community space to collaborate."}</Text>
                  <View style={styles.communityMeta}>
                    <View style={styles.metaBadge}><Users size={12} color="#64748B" /><Text style={styles.metaTxt}>{community.member_count || 0}</Text></View>
                    <View style={styles.metaBadge}><Tag size={12} color="#64748B" /><Text style={styles.metaTxt}>{community.category}</Text></View>
                  </View>
                </View>
                {isPending ? (
                  <View style={[styles.joinBtn, { backgroundColor: '#FFFBEB', borderWidth: 1, borderColor: '#FDE68A', flexDirection: 'row', gap: 4, width: 'auto', paddingHorizontal: 8 }]}>
                    <Clock size={12} color="#D97706" />
                    <Text style={[styles.joinBtnText, { color: '#D97706' }]}>Pending</Text>
                  </View>
                ) : (
                  <TouchableOpacity
                    style={[styles.joinBtn, isJoined && styles.joinBtnActive]}
                    onPress={() => handleJoinChannel(community.id)}
                  >
                    <Text style={[styles.joinBtnText, isJoined && styles.joinBtnTextActive]}>{isJoined ? "View" : "Join"}</Text>
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
            )
          })}
          {hasMoreCommunities && (
            <TouchableOpacity
              style={{ marginTop: 4, marginBottom: 16, paddingVertical: 12, paddingHorizontal: 20, borderRadius: 12, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' }}
              onPress={loadMoreCommunities}
              disabled={isLoadingMore || loading}
            >
              {isLoadingMore ? (
                <ActivityIndicator size="small" color="#FF6B00" />
              ) : (
                <Text style={{ fontSize: 14, fontWeight: '700', color: '#334155' }}>Load More</Text>
              )}
            </TouchableOpacity>
          )}
          </>
        )}
      </ScrollView>

      {/* Terms and Conditions Modal */}
      <Modal visible={showTermsModal} transparent animationType="slide">
        <View style={styles.modalBg}>
          <View style={[styles.modalContent, { padding: 0, overflow: 'hidden' }]}>
            {/* Header */}
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 20, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1 }}>
                <View style={{ width: 40, height: 40, borderRadius: 10, backgroundColor: isJoiningPrivate ? '#9333EA' : '#2563EB', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                  {isJoiningPrivate ? <Lock size={20} color="#FFFFFF" /> : <Shield size={20} color="#FFFFFF" />}
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: 18, fontWeight: '700', color: '#0F172A' }}>
                    {isJoiningPrivate ? 'Request to Join Private Space' : 'Community Guidelines'}
                  </Text>
                  <Text style={{ fontSize: 13, color: '#64748B', marginTop: 2 }}>
                    {isJoiningPrivate ? 'Requires owner approval to access' : 'Please read before joining'}
                  </Text>
                </View>
              </View>
              <TouchableOpacity 
                style={{ width: 32, height: 32, borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', alignItems: 'center', justifyContent: 'center' }}
                onPress={() => setShowTermsModal(false)}
              >
                <X size={16} color="#64748B" />
              </TouchableOpacity>
            </View>

            <ScrollView style={{ maxHeight: 400 }} contentContainerStyle={{ padding: 20 }}>
              {/* Banner */}
              {isJoiningPrivate && (
                <View style={{ backgroundColor: '#FAF5FF', borderWidth: 1, borderColor: '#E9D5FF', borderRadius: 12, padding: 16, marginBottom: 20, flexDirection: 'row', alignItems: 'flex-start' }}>
                  <Lock size={16} color="#9333EA" style={{ marginTop: 2, marginRight: 8 }} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '700', color: '#6B21A8', marginBottom: 4 }}>Private Community Approval</Text>
                    <Text style={{ fontSize: 13, color: '#7E22CE', lineHeight: 18 }}>This is a private community. Submitting this request will send your profile for approval to the community owner.</Text>
                  </View>
                </View>
              )}

              <Text style={{ fontSize: 14, color: '#334155', lineHeight: 22, marginBottom: 16 }}>
                Welcome to our community! To ensure a safe, collaborative, and professional environment, we ask all members to adhere to the following guidelines:
              </Text>
              
              <View style={{ marginBottom: 12, flexDirection: 'row' }}>
                <Text style={{ fontSize: 14, color: '#0F172A', marginRight: 6 }}>•</Text>
                <Text style={{ fontSize: 14, color: '#334155', lineHeight: 22, flex: 1 }}>
                  <Text style={{ fontWeight: '700', color: '#0F172A' }}>Respect Everyone: </Text>
                  Treat all members with respect. Harassment, discrimination, or abusive language will not be tolerated.
                </Text>
              </View>
              
              <View style={{ marginBottom: 12, flexDirection: 'row' }}>
                <Text style={{ fontSize: 14, color: '#0F172A', marginRight: 6 }}>•</Text>
                <Text style={{ fontSize: 14, color: '#334155', lineHeight: 22, flex: 1 }}>
                  <Text style={{ fontWeight: '700', color: '#0F172A' }}>No Spam or Self-Promotion: </Text>
                  Keep discussions relevant to the community topic. Do not post spam or unsolicited promotional material.
                </Text>
              </View>
              
              <View style={{ marginBottom: 12, flexDirection: 'row' }}>
                <Text style={{ fontSize: 14, color: '#0F172A', marginRight: 6 }}>•</Text>
                <Text style={{ fontSize: 14, color: '#334155', lineHeight: 22, flex: 1 }}>
                  <Text style={{ fontWeight: '700', color: '#0F172A' }}>Protect Privacy: </Text>
                  Do not share personal information of others or sensitive data without explicit permission.
                </Text>
              </View>
              
              <View style={{ marginBottom: 12, flexDirection: 'row' }}>
                <Text style={{ fontSize: 14, color: '#0F172A', marginRight: 6 }}>•</Text>
                <Text style={{ fontSize: 14, color: '#334155', lineHeight: 22, flex: 1 }}>
                  <Text style={{ fontWeight: '700', color: '#0F172A' }}>Constructive Feedback: </Text>
                  When reviewing others' work or answering questions, be constructive, helpful, and kind.
                </Text>
              </View>
              
              <View style={{ marginBottom: 4, flexDirection: 'row' }}>
                <Text style={{ fontSize: 14, color: '#0F172A', marginRight: 6 }}>•</Text>
                <Text style={{ fontSize: 14, color: '#334155', lineHeight: 22, flex: 1 }}>
                  <Text style={{ fontWeight: '700', color: '#0F172A' }}>Compliance: </Text>
                  {isJoiningPrivate ? 
                    'By joining this community, you agree to comply with all platform rules.' :
                    "By joining this community, you agree to comply with StrideNex's overarching Terms of Use and Privacy Policy."
                  }
                </Text>
              </View>

              {!isJoiningPrivate && (
                <Text style={{ fontSize: 14, color: '#334155', lineHeight: 22, marginTop: 12, marginBottom: 4 }}>
                  Failure to follow these rules may result in temporary suspension or permanent removal from the community.
                </Text>
              )}
            </ScrollView>

            {/* Footer */}
            <View style={{ padding: 20, borderTopWidth: 1, borderTopColor: '#F1F5F9' }}>
              <TouchableOpacity 
                style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 20 }}
                onPress={() => setTermsAccepted(!termsAccepted)}
              >
                <View style={{ width: 20, height: 20, borderRadius: 4, borderWidth: 1, borderColor: termsAccepted ? (isJoiningPrivate ? '#C084FC' : '#3B82F6') : '#CBD5E1', backgroundColor: termsAccepted ? (isJoiningPrivate ? '#C084FC' : '#3B82F6') : '#FFFFFF', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                  {termsAccepted && <Check size={14} color="#FFFFFF" strokeWidth={3} />}
                </View>
                <Text style={{ fontSize: 14, color: '#334155', flex: 1, lineHeight: 20 }}>
                  I have read and agree to follow the community guidelines and terms of use.
                </Text>
              </TouchableOpacity>

              <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 16 }}>
                <TouchableOpacity 
                  style={{ paddingVertical: 12, paddingHorizontal: 24, borderRadius: 12 }}
                  onPress={() => setShowTermsModal(false)}
                >
                  <Text style={{ fontSize: 15, fontWeight: '700', color: '#334155' }}>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={{ paddingVertical: 12, paddingHorizontal: 24, borderRadius: 12, backgroundColor: termsAccepted ? (isJoiningPrivate ? '#C084FC' : '#3B82F6') : (isJoiningPrivate ? '#E9D5FF' : '#DBEAFE'), alignItems: 'center', justifyContent: 'center' }}
                  disabled={!termsAccepted || isJoining}
                  onPress={confirmJoinChannel}
                >
                  {isJoining ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={{ fontSize: 15, fontWeight: '700', color: termsAccepted ? '#FFFFFF' : (isJoiningPrivate ? '#9333EA' : '#2563EB') }}>
                      {isJoiningPrivate ? 'Accept & Request to Join' : 'Accept & Join'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </View>
      </Modal>

      {/* Success Modal */}
      <Modal visible={successModal.visible} transparent animationType="fade">
        <View style={styles.modalBg}>
          <View style={[styles.modalContent, { padding: 0, overflow: 'hidden', alignItems: 'center' }]}>
            <View style={{ padding: 24, alignItems: 'center', width: '100%' }}>
              <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: successModal.isPrivate ? '#FAF5FF' : '#EFF6FF', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                {successModal.isPrivate ? (
                  <CheckCircle size={32} color="#9333EA" strokeWidth={2.5} />
                ) : (
                  <CheckCircle size={32} color="#2563EB" strokeWidth={2.5} />
                )}
              </View>
              <Text style={{ fontSize: 20, fontWeight: '700', color: '#0F172A', marginBottom: 8, textAlign: 'center' }}>
                {successModal.title}
              </Text>
              <Text style={{ fontSize: 14, color: '#64748B', textAlign: 'center', lineHeight: 22, marginBottom: 24 }}>
                {successModal.message}
              </Text>
              
              <TouchableOpacity 
                style={{ width: '100%', paddingVertical: 14, borderRadius: 12, backgroundColor: successModal.isPrivate ? '#9333EA' : '#2563EB', alignItems: 'center', justifyContent: 'center' }}
                onPress={() => successModal.onOk && successModal.onOk()}
              >
                <Text style={{ fontSize: 15, fontWeight: '700', color: '#FFFFFF' }}>Okay</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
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
  listSubtitle: { fontSize: 14, color: '#475569', marginTop: 4 },
  searchBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', borderRadius: 16, borderWidth: 1, borderColor: '#E2E8F0', height: 48, shadowColor: '#94A3B8', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 },
  searchInput: { flex: 1, paddingHorizontal: 12, fontSize: 15, color: '#0F172A' },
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
  actionText: { fontSize: 13, fontWeight: '600', color: '#FF6B00' },
  categoryCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFFFFF', padding: 18, borderRadius: 16, marginBottom: 12, shadowColor: '#94A3B8', shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.08, shadowRadius: 12, elevation: 2, borderLeftWidth: 4, borderLeftColor: '#FF6B00' },
  categoryName: { fontSize: 17, fontWeight: '700', color: '#0F172A' },
  categoryDesc: { fontSize: 14, color: '#64748B', marginTop: 4, lineHeight: 20 },
  tagsContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  tagBadge: { backgroundColor: '#F0F9FF', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 24, borderWidth: 1, borderColor: '#BAE6FD' },
  tagText: { fontSize: 13, fontWeight: '700', color: '#0369A1' },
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
  modalInput: { backgroundColor: '#F8FAFC', borderWidth: 1, borderColor: '#E2E8F0', borderRadius: 8, padding: 12, fontSize: 14, color: '#0F172A', marginBottom: 12 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 12, marginTop: 8 },
  modalCancel: { fontSize: 14, fontWeight: '600', color: '#64748B', padding: 10 },
  modalSubmit: { backgroundColor: '#FF6B00', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8 },
  modalSubmitText: { fontSize: 14, fontWeight: '600', color: '#FFFFFF' },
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
  sendButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#FF6B00', alignItems: 'center', justifyContent: 'center', shadowColor: '#FF6B00', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.25, shadowRadius: 4, elevation: 3 }
});
