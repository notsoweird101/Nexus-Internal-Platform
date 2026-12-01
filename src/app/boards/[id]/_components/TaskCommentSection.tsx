'use client';

import React, { useState, useRef, useEffect, useCallback, useMemo } from 'react';
import { Timestamp } from 'firebase/firestore';
import DOMPurify from 'dompurify';
import { 
  useTaskCommentsQuery, 
  useCreateCommentMutation, 
  useUpdateCommentMutation, 
  useDeleteCommentMutation 
} from '../../_queries/single-board-queries';
import { TaskComment, CreateCommentData, UpdateCommentData } from '../../_types/board.types';
import { formatDistanceToNow } from 'date-fns';
import { 
  HiReply, 
  HiUserCircle, 
  HiPencil, 
  HiTrash, 
  HiChatAlt2,
  HiPaperClip,
  HiPhotograph,
  HiDocument,
  HiDownload
} from 'react-icons/hi';
import { useGlobalUserData } from '@/app/hooks/useGlobalUserData';
import { GlobalUserAvatar } from '@/app/components/GlobalUserAvatar';
import { useIsAdmin, useIsTeamLead } from '@/app/hooks/usePermissions';
import { useServerSession } from '@/app/_providers/SessionClientProvider';
import CommentEditor from './CommentEditor';

// Helper function to convert Date | Timestamp to Date
function toDate(date: Date | Timestamp): Date {
  if (date instanceof Timestamp) {
    return date.toDate();
  }
  return date;
}

// Comment skeleton component
function CommentSkeleton({ isReply = false }: { isReply?: boolean }) {
  return (
    <div className={`animate-pulse ${isReply ? 'ml-4 pl-2 border-l border-zinc-700' : ''}`}>
      <div className="flex space-x-2">
        <div className="w-6 h-6 bg-zinc-700 rounded-full flex-shrink-0 mt-1" />
        <div className="flex-1 min-w-0">
          <div className="flex items-center space-x-2 mb-2">
            <div className="h-3 bg-zinc-700 rounded w-20" />
            <div className="h-2 bg-zinc-800 rounded w-12" />
            <div className="h-2 bg-zinc-800 rounded w-16" />
          </div>
          <div className="bg-zinc-800/20 rounded p-2">
            <div className="h-3 bg-zinc-700 rounded w-full mb-2" />
            <div className="h-3 bg-zinc-700 rounded w-3/4" />
          </div>
        </div>
      </div>
    </div>
  );
}

// Empty state component
function EmptyCommentsState() {
  return (
    <div className="text-center text-zinc-400 py-8">
      <HiChatAlt2 className="w-12 h-12 mx-auto mb-3 opacity-50" />
      <p className="text-sm font-medium">No comments yet</p>
      <p className="text-xs mt-1 opacity-75">Be the first to share your thoughts</p>
    </div>
  );
}

interface TaskCommentSectionProps {
  boardId: string;
  taskId: string;
  className?: string;
}

export function TaskCommentSection({ boardId, taskId, className = '' }: TaskCommentSectionProps) {
  const isAdmin = useIsAdmin();
  const isLead = useIsTeamLead();
  const { session, isAuthenticated } = useServerSession();
  const { getUser, getAllUsers } = useGlobalUserData();

  // Stable user data with proper memoization
  const userDisplayData = useMemo(() => {
    if (session && isAuthenticated) {
      return {
        id: session.userId || '',
        displayName: session.name || 'User',
        email: session.email || '',
        photoURL: session.photoURL || '',
        type: session.userType || 'USER',
      };
    }
    
    return {
      id: '',
      displayName: 'User',
      email: '',
      photoURL: '',
      type: 'USER'
    };
  }, [session?.userId, session?.name, session?.email, session?.photoURL, session?.userType, isAuthenticated]);

  // Query and mutations
  const { data: allComments = [], isLoading, error, refetch } = useTaskCommentsQuery(boardId, taskId);
  const createCommentMutation = useCreateCommentMutation(boardId, taskId);
  const updateCommentMutation = useUpdateCommentMutation(boardId, taskId);
  const deleteCommentMutation = useDeleteCommentMutation(boardId, taskId);

  // Batch loading constants and state
  const COMMENTS_PER_BATCH = 10;
  const [displayedComments, setDisplayedComments] = useState<TaskComment[]>([]);
  const [totalCommentCount, setTotalCommentCount] = useState<number>(0);
  const [hasMore, setHasMore] = useState(false);
  const [isLoadingMore, setLoadingMore] = useState(false);
  const [initialLoad, setInitialLoad] = useState(true);
  const [shouldScrollToBottom, setShouldScrollToBottom] = useState(true);

  // Other state
  const [newComment, setNewComment] = useState('');
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editingContent, setEditingContent] = useState('');
  const [replyingToId, setReplyingToId] = useState<string | null>(null);
  const [replyContent, setReplyContent] = useState('');
  const [attachments, setAttachments] = useState<File[]>([]);
  const [replyAttachments, setReplyAttachments] = useState<File[]>([]);
  const [editAttachments, setEditAttachments] = useState<File[]>([]);

  // Error states for CommentEditor
  const [commentError, setCommentError] = useState('');
  const [replyError, setReplyError] = useState('');
  const [editError, setEditError] = useState('');

  // Refs
  const commentsEndRef = useRef<HTMLDivElement>(null);
  const commentsStartRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Memoize sorted comments to prevent re-sorting on every render
  const sortedComments = useMemo(() => {
    return [...allComments].sort((a, b) => toDate(a.createdAt).getTime() - toDate(b.createdAt).getTime());
  }, [allComments]);

  // Initialize with latest 10 comments - STABLE DEPENDENCIES
  useEffect(() => {
    if (sortedComments.length === 0) {
      setTotalCommentCount(0);
      setDisplayedComments([]);
      setHasMore(false);
      return;
    }

    setTotalCommentCount(sortedComments.length);
    const latestComments = sortedComments.slice(-COMMENTS_PER_BATCH);
    setDisplayedComments(latestComments);
    setHasMore(sortedComments.length > COMMENTS_PER_BATCH);
    
    if (initialLoad && sortedComments.length > 0) {
      setShouldScrollToBottom(true);
      setInitialLoad(false);
    }
  }, [sortedComments.length, initialLoad]);

  // Scroll to bottom logic - separate effect with stable triggers
  useEffect(() => {
    if (shouldScrollToBottom && commentsEndRef.current && !isLoading) {
      setTimeout(() => {
        commentsEndRef.current?.scrollIntoView({ 
          behavior: initialLoad ? 'instant' : 'smooth',
          block: 'end'
        });
        setShouldScrollToBottom(false);
      }, 100);
    }
  }, [shouldScrollToBottom, isLoading, initialLoad]);

  // Load more comments function with proper cursor-based pagination
  const loadMoreComments = useCallback(() => {
    if (!hasMore || isLoadingMore || sortedComments.length === 0) return;
    
    setLoadingMore(true);
    
    setTimeout(() => {
      const oldestDisplayedComment = displayedComments[0];
      const oldestDisplayedIndex = sortedComments.findIndex(c => c.id === oldestDisplayedComment.id);
      
      if (oldestDisplayedIndex <= 0) {
        setHasMore(false);
        setLoadingMore(false);
        return;
      }
      
      const startIndex = Math.max(0, oldestDisplayedIndex - COMMENTS_PER_BATCH);
      const olderComments = sortedComments.slice(startIndex, oldestDisplayedIndex);
      
      if (olderComments.length > 0) {
        setDisplayedComments(prev => [...olderComments, ...prev]);
        setHasMore(startIndex > 0);
      } else {
        setHasMore(false);
      }
      
      setLoadingMore(false);
    }, 300);
  }, [hasMore, isLoadingMore, sortedComments, displayedComments]);

  // Intersection Observer for scroll-up loading
  useEffect(() => {
    if (!commentsStartRef.current || !hasMore || isLoadingMore || isLoading) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry.isIntersecting && hasMore && !isLoadingMore) {
          loadMoreComments();
        }
      },
      { 
        rootMargin: '100px 0px 0px 0px',
        threshold: 0
      }
    );

    observer.observe(commentsStartRef.current);
    return () => observer.disconnect();
  }, [hasMore, isLoadingMore, isLoading, loadMoreComments]);

  // User data functions
  const getUserData = useCallback((uid: string) => {
    const user = getUser(uid);
    return user || {
      id: uid,
      name: 'Unknown User',
      type: 'USER',
      profileImage: null
    };
  }, [getUser]);

  // File attachment handlers
  const handleFileUpload = useCallback((files: FileList | null, type: 'new' | 'reply' | 'edit') => {
    if (!files) return;
    
    const fileArray = Array.from(files);
    const validFiles = fileArray.filter(file => file.size <= 10 * 1024 * 1024);
    
    if (type === 'new') {
      setAttachments(prev => [...prev, ...validFiles].slice(0, 5));
    } else if (type === 'reply') {
      setReplyAttachments(prev => [...prev, ...validFiles].slice(0, 5));
    } else if (type === 'edit') {
      setEditAttachments(prev => [...prev, ...validFiles].slice(0, 5));
    }
  }, []);

  const removeAttachment = useCallback((index: number, type: 'new' | 'reply' | 'edit') => {
    if (type === 'new') {
      setAttachments(prev => prev.filter((_, i) => i !== index));
    } else if (type === 'reply') {
      setReplyAttachments(prev => prev.filter((_, i) => i !== index));
    } else if (type === 'edit') {
      setEditAttachments(prev => prev.filter((_, i) => i !== index));
    }
  }, []);

  // ✅ FIXED: Comment CRUD operations
  const handleCreateComment = useCallback(async () => {
    if (!newComment.trim() || !userDisplayData.id) return;

    try {
      const mentionMatches = newComment.match(/@(\w+)/g) || [];
      const mentions = mentionMatches
        .map(match => match.substring(1))
        .filter(mention => mention !== 'all');

      const commentData: CreateCommentData = {
        content: newComment.trim(),
        mentions,
        authorId: userDisplayData.id,
        authorName: userDisplayData.displayName,
        authorType: userDisplayData.type,
        authorProfileImage: userDisplayData.photoURL || null,
        attachments: attachments.length > 0 ? attachments.map(file => ({
          name: file.name,
          size: file.size,
          type: file.type,
          url: "",
          uploadedAt: new Date(),
        })) : [],
      };

      await createCommentMutation.mutateAsync(commentData);
      
      setNewComment('');
      setAttachments([]);
      setShouldScrollToBottom(true);
      
    } catch (error) {
      console.error('❌ Failed to create comment:', error);
    }
  }, [userDisplayData, newComment, attachments, createCommentMutation]);

  const handleUpdateComment = useCallback(async (commentId: string) => {
    if (!editingContent.trim()) return;
    
    try {
      const mentionMatches = editingContent.match(/@(\w+)/g) || [];
      const mentions = mentionMatches
        .map(match => match.substring(1))
        .filter(mention => mention !== 'all');

      const updates: UpdateCommentData = {
        content: editingContent.trim(),
        mentions,
        attachments: editAttachments.length > 0 ? editAttachments.map(file => ({
          name: file.name,
          size: file.size,
          type: file.type,
          url: "",
          uploadedAt: new Date(),
        })) : [],
      };

      await updateCommentMutation.mutateAsync({ commentId, updates });
      
      setEditingCommentId(null);
      setEditingContent('');
      setEditAttachments([]);
    } catch (error) {
      console.error('❌ Failed to update comment:', error);
    }
  }, [editingContent, editAttachments, updateCommentMutation]);

  const handleDeleteComment = useCallback(async (commentId: string) => {
    if (!window.confirm('Delete this comment?')) return;
    
    try {
      await deleteCommentMutation.mutateAsync(commentId);
    } catch (error) {
      console.error('❌ Failed to delete comment:', error);
    }
  }, [deleteCommentMutation]);

  const handleReply = useCallback(async (parentCommentId: string) => {
    if (!replyContent.trim() || !userDisplayData.id) return;
    
    try {
      const mentionMatches = replyContent.match(/@(\w+)/g) || [];
      const mentions = mentionMatches
        .map(match => match.substring(1))
        .filter(mention => mention !== 'all');

      const commentData: CreateCommentData = {
        content: replyContent.trim(),
        mentions,
        replyTo: parentCommentId,
        authorId: userDisplayData.id,
        authorName: userDisplayData.displayName,
        authorType: userDisplayData.type,
        authorProfileImage: userDisplayData.photoURL || null,
        attachments: replyAttachments.length > 0 ? replyAttachments.map(file => ({
          name: file.name,
          size: file.size,
          type: file.type,
          url: "",
          uploadedAt: new Date(),
        })) : [],
      };

      await createCommentMutation.mutateAsync(commentData);
      
      setReplyingToId(null);
      setReplyContent('');
      setReplyAttachments([]);
      setShouldScrollToBottom(true);
      
    } catch (error) {
      console.error('❌ Failed to reply to comment:', error);
    }
  }, [userDisplayData, replyContent, replyAttachments, createCommentMutation]);

  // Permission checks
  const canEditComment = useCallback((comment: TaskComment) => 
    comment.authorId === userDisplayData.id || isAdmin || isLead
  , [userDisplayData.id, isAdmin, isLead]);
  
  const canDeleteComment = useCallback((comment: TaskComment) => 
    comment.authorId === userDisplayData.id || isAdmin || isLead
  , [userDisplayData.id, isAdmin, isLead]);

  // Render attachment component
  const renderAttachment = useCallback((attachment: any) => {
    const isImage = attachment.type?.startsWith('image/');
    const isDocument = attachment.type?.includes('pdf') || attachment.type?.includes('document');
    
    return (
      <div key={attachment.name} className="flex items-center gap-2 p-2 bg-zinc-800/30 rounded border border-zinc-700/50">
        {isImage ? (
          <HiPhotograph className="w-4 h-4 text-blue-400" />
        ) : isDocument ? (
          <HiDocument className="w-4 h-4 text-green-400" />
        ) : (
          <HiPaperClip className="w-4 h-4 text-zinc-400" />
        )}
        <span className="text-xs text-zinc-300 truncate flex-1">{attachment.name}</span>
        {attachment.url && (
          <button
            onClick={() => window.open(attachment.url, '_blank')}
            className="p-1 text-zinc-400 hover:text-zinc-200 rounded"
            title="Download"
          >
            <HiDownload className="w-3 h-3" />
          </button>
        )}
      </div>
    );
  }, []);

  // Error state
  if (error) {
    return (
      <div className={`${className} text-red-500 text-sm py-4 px-3`}>
        <p>Failed to load comments</p>
        <button 
          onClick={() => refetch()}
          className="mt-1 px-2 py-1 bg-red-600 text-white text-xs rounded hover:bg-red-700"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className={`${className} flex flex-col h-full max-h-[60vh]`}>
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-zinc-700/50 flex-shrink-0">
        <h3 className="font-medium text-zinc-100 flex items-center gap-2 text-sm">
          <HiChatAlt2 className="w-4 h-4" />
          Comments ({totalCommentCount})
        </h3>
        {displayedComments.length > 0 && hasMore && (
          <span className="text-xs text-zinc-500">
            Showing {displayedComments.length} of {totalCommentCount}
          </span>
        )}
      </div>

      {/* Comments List */}
      <div 
        ref={scrollContainerRef}
        className="flex-1 overflow-y-auto p-3 space-y-3 min-h-0 max-h-[45vh]"
      >
        <div ref={commentsStartRef} className="h-1" />
        
        {isLoadingMore && (
          <div className="flex items-center justify-center py-3">
            <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-500"></div>
            <span className="ml-2 text-zinc-400 text-xs">Loading older comments...</span>
          </div>
        )}

        {isLoading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => (
              <CommentSkeleton key={`skeleton-${i}`} isReply={i === 2} />
            ))}
          </div>
        ) : displayedComments.length === 0 ? (
          <EmptyCommentsState />
        ) : (
          displayedComments.map((comment, index) => {
            const authorData = getUserData(comment.authorId);
            const isReply = !!comment.replyTo;
            const uniqueKey = `${comment.id}-${toDate(comment.createdAt).getTime()}-${index}`;
            
            return (
              <div key={uniqueKey} className={`${isReply ? 'ml-4 pl-2 border-l border-zinc-700' : ''}`}>
                <div className="flex space-x-2 group">
                  <GlobalUserAvatar
                    userId={comment.authorId}
                    size="sm"
                    showTooltip={true}
                    showOnlineStatus={false}
                    className="flex-shrink-0 mt-1"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center space-x-2 mb-1">
                      <span className="font-medium text-zinc-200 text-xs">
                        {comment.authorName || authorData.name}
                      </span>
                      {(comment.authorType || authorData.type) && (
                        <span className="text-xs px-1 py-0.5 bg-zinc-700/50 text-zinc-400 rounded">
                          {comment.authorType || authorData.type}
                        </span>
                      )}
                      <span className="text-zinc-500 text-xs">
                        {formatDistanceToNow(toDate(comment.createdAt), { addSuffix: true })}
                      </span>
                      {comment.isEdited && (
                        <span className="text-zinc-500 text-xs opacity-75">(edited)</span>
                      )}
                      
                      <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
                        <button
                          onClick={() => setReplyingToId(comment.id)}
                          className="p-0.5 text-zinc-500 hover:text-zinc-300 rounded"
                          title="Reply"
                        >
                          <HiReply className="w-3 h-3" />
                        </button>
                        {canEditComment(comment) && (
                          <button
                            onClick={() => {
                              setEditingCommentId(comment.id);
                              setEditingContent(comment.content);
                            }}
                            className="p-0.5 text-zinc-500 hover:text-zinc-300 rounded"
                            title="Edit"
                          >
                            <HiPencil className="w-3 h-3" />
                          </button>
                        )}
                        {canDeleteComment(comment) && (
                          <button
                            onClick={() => handleDeleteComment(comment.id)}
                            className="p-0.5 text-zinc-500 hover:text-red-400 rounded"
                            title="Delete"
                          >
                            <HiTrash className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                    
                    {editingCommentId === comment.id ? (
                      <div className="space-y-2">
                        <CommentEditor
                          id={`edit-comment-${comment.id}`}
                          value={editingContent}
                          onChange={setEditingContent}
                          placeholder="Edit your comment..."
                          error={editError}
                          setError={setEditError}
                          onMention={() => {
                            console.log('Mention in edit mode');
                          }}
                          onFileUpload={() => {
                            const input = document.createElement('input');
                            input.type = 'file';
                            input.multiple = true;
                            input.accept = 'image/*,.pdf,.doc,.docx,.txt';
                            input.onchange = (e) => handleFileUpload((e.target as HTMLInputElement).files, 'edit');
                            input.click();
                          }}
                          onSubmit={() => handleUpdateComment(comment.id)}
                          isSubmitDisabled={updateCommentMutation.isPending}
                          files={editAttachments.map((file, index) => ({
                              id: `${index}`,
                              name: file.name,
                              size: file.size,
                              type: file.type
                          }))}
                          onRemoveFile={(fileId) => {
                              const index = parseInt(fileId);
                              removeAttachment(index, 'edit');
                          }}
                        />
                        
                        <div className="flex justify-end space-x-1">
                          <button
                            onClick={() => {
                              setEditingCommentId(null);
                              setEditingContent('');
                              setEditAttachments([]);
                            }}
                            className="px-2 py-1 bg-zinc-600 text-white text-xs rounded hover:bg-zinc-700"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="bg-zinc-800/20 rounded p-2">
                        <div 
                          className="text-zinc-300 text-xs whitespace-pre-wrap break-words leading-relaxed"
                          dangerouslySetInnerHTML={{ __html: typeof window === 'undefined' ? '' : DOMPurify.sanitize(comment.content, { USE_PROFILES: { html: true } }) }}
                        />
                        
                        {comment.attachments && comment.attachments.length > 0 && (
                          <div className="mt-2 space-y-1">
                            {comment.attachments.map((attachment: any, attIndex: number) => (
                              <div key={`attachment-${comment.id}-${attIndex}`}>
                                {renderAttachment(attachment)}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    
                    {replyingToId === comment.id && (
                      <div className="mt-2 space-y-2">
                        <CommentEditor
                          id={`reply-comment-${comment.id}`}
                          value={replyContent}
                          onChange={setReplyContent}
                          placeholder={`Reply to ${comment.authorName}...`}
                          error={replyError}
                          setError={setReplyError}
                          onMention={() => {
                            console.log('Mention in reply mode');
                          }}
                          onFileUpload={() => {
                            const input = document.createElement('input');
                            input.type = 'file';
                            input.multiple = true;
                            input.accept = 'image/*,.pdf,.doc,.docx,.txt';
                            input.onchange = (e) => handleFileUpload((e.target as HTMLInputElement).files, 'reply');
                            input.click();
                          }}
                          onSubmit={() => handleReply(comment.id)}
                          isSubmitDisabled={createCommentMutation.isPending}
                          files={replyAttachments.map((file, index) => ({
                              id: `${index}`,
                              name: file.name,
                              size: file.size,
                              type: file.type
                          }))}
                          onRemoveFile={(fileId) => {
                              const index = parseInt(fileId);
                              removeAttachment(index, 'reply');
                          }}
                        />
                        
                        <div className="flex justify-end space-x-1">
                          <button
                            onClick={() => {
                              setReplyingToId(null);
                              setReplyContent('');
                              setReplyAttachments([]);
                            }}
                            className="px-2 py-1 bg-zinc-600 text-white text-xs rounded hover:bg-zinc-700"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
        
        <div ref={commentsEndRef} className="h-1" />
      </div>

      {userDisplayData.id && (
        <div className="border-t border-zinc-700/50 p-4 flex-shrink-0">
          <div className="flex space-x-3">
            <GlobalUserAvatar
              userId={userDisplayData.id}
              size="sm"
              showTooltip={false}
              showOnlineStatus={false}
              className="flex-shrink-0 mt-1"
            />
            <div className="flex-1">
              <CommentEditor
                id="commentTextEditor"
                value={newComment}
                onChange={setNewComment}
                placeholder="Write your comment here..."
                error={commentError}
                setError={setCommentError}
                onMention={() => {
                  console.log('Mention button clicked - implement mention dropdown');
                }}
                onFileUpload={() => {
                  fileInputRef.current?.click();
                }}
                onSubmit={handleCreateComment}
                isSubmitDisabled={createCommentMutation.isPending}
                files={attachments.map((file, index) => ({
                  id: `${index}`,
                  name: file.name,
                  size: file.size,
                  type: file.type
                }))}
                onRemoveFile={(fileId) => {
                  const index = parseInt(fileId);
                  removeAttachment(index, 'new');
                }}
              />
              
              {/* Hidden file input */}
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept="image/*,.pdf,.doc,.docx,.txt"
                onChange={e => handleFileUpload(e.target.files, 'new')}
                className="hidden"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}