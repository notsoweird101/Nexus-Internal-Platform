"use client"

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { usePathname } from "next/navigation";
import { IoClose } from "react-icons/io5";
import { MdSchedule } from "react-icons/md";
import { 
  collection, 
  addDoc, 
  serverTimestamp,
  Timestamp 
} from 'firebase/firestore';
import { 
  getStorage, 
  ref as storageRef, 
  uploadBytes, 
  getDownloadURL 
} from 'firebase/storage';
import { db } from '@/app/utils/init-firebase';
import { encryptObject } from "@/app/utils/encryption";
import { useCategoriesQuery } from "../../_queries/useCategoriesQuery";
import { useForumPermissions } from "../../../hooks/usePermissions";
import { useServerSession } from "@/app/_providers/SessionClientProvider"; // ✅ Updated import
import CustomDropdown from "@/app/components/CustomDropdown/customDropdown";
import FileUploader from "../Upload/uploadfiles";

import SchedulePost from "./SchedulePost";
import RichTextEditor from "../RichTextEditor/RichTextEditor";
import type { CreatePostData, PostPrivacySettings } from "../../_types/posts";
import { Plus } from "lucide-react";

// Custom CTA Button
function CTAButton({
  onClick,
  className = "",
  disabled = false,
  label = "",
}: {
  onClick?: (e?: React.MouseEvent<HTMLButtonElement>) => void;
  className?: string;
  disabled?: boolean;
  label?: string;
}) {
  return (
    <button
      type="submit"
      onClick={onClick}
      disabled={disabled}
      className={`
        bg-zinc-800
        hover:bg-zinc-700
        border border-white/10
        rounded-lg
        px-4 py-2
        flex items-center justify-center gap-2
        transition
        shadow
        text-white
        text-sm
        ${className}
        ${disabled ? "opacity-50 cursor-not-allowed" : ""}
      `}
    >
      {!label && <Plus className="h-4 w-4" />}
      {label && <span>{label}</span>}
    </button>
  );
}

// Skeleton components
const SkeletonDropdown = () => (
  <div className="w-full h-10 bg-zinc-800/50 rounded-lg animate-pulse border border-zinc-700/50" />
);

const SkeletonTextarea = ({ height = "h-12" }: { height?: string }) => (
  <div className={`w-full ${height} bg-zinc-800/50 rounded-lg animate-pulse border border-zinc-700/50`} />
);

const SkeletonButton = ({ width = "w-20" }: { width?: string }) => (
  <div className={`${width} h-10 bg-zinc-800/50 rounded-lg animate-pulse`} />
);

const SkeletonLoader = () => (
  <motion.div
    initial={{ opacity: 0, scale: 0.95 }}
    animate={{ opacity: 1, scale: 1 }}
    exit={{ opacity: 0, scale: 0.95 }}
    transition={{ duration: 0.2 }}
    className="bg-zinc-900/90 w-[82vw] md:w-[60vw] lg:w-[42vw] max-h-[90vh] overflow-y-auto rounded-lg border border-zinc-800/50 shadow-2xl p-6 flex flex-col gap-5 font-manrope"
  >
    <div className="flex justify-between items-center">
      <div className="h-7 w-40 bg-zinc-800/50 rounded animate-pulse" />
      <div className="h-6 w-6 bg-zinc-800/50 rounded animate-pulse" />
    </div>
    
    <div className="flex flex-col sm:flex-row gap-4">
      <SkeletonDropdown />
      <SkeletonDropdown />
      <SkeletonDropdown />
    </div>

    <div className="flex flex-col gap-2">
      <div className="h-4 w-20 bg-zinc-800/50 rounded animate-pulse" />
      <SkeletonTextarea />
      <div className="h-3 w-12 bg-zinc-800/50 rounded animate-pulse ml-auto" />
    </div>

    <div className="flex flex-col gap-2">
      <div className="h-4 w-32 bg-zinc-800/50 rounded animate-pulse" />
      <SkeletonTextarea height="h-36" />
    </div>

    <div className="h-24 w-full bg-zinc-800/50 rounded-lg animate-pulse border border-zinc-700/50 border-dashed" />

    <div className="flex flex-col sm:flex-row items-center justify-end gap-3">
      <SkeletonButton width="w-32" />
    </div>
  </motion.div>
);

export default function PostModal({
  isOpen,
  setIsOpen,
}: {
  isOpen: boolean;
  setIsOpen: (open: boolean) => void;
}) {
  const [postText, setPostText] = useState("");
  const [attachment, setAttachment] = useState<File | null>(null);
  const [selectedCategory, setSelectedCategory] = useState("");
  const [selectedForum, setSelectedForum] = useState("");
  const modalRef = useRef<HTMLDivElement | null>(null);
  const [selectedPriority, setSelectedPriority] = useState<
    "Urgent" | "High" | "Medium" | "Low"
  >("Low");
  const [title, setTitle] = useState("");
  const pathname = usePathname();
  const [descriptionError, setDescriptionError] = useState("");
  const [isEncrypting, setIsEncrypting] = useState(false);
  const [scheduledTime, setScheduledTime] = useState<Date | null>(null);
  const [isPrivate, setIsPrivate] = useState(false);
  const [tags, setTags] = useState<string>("");
  const [hasSetDefaults, setHasSetDefaults] = useState(false);

  // ✅ Use new hooks and queries
  const { data: categories, isLoading } = useCategoriesQuery();
  const { canCreatePrivatePosts, canCreateScheduledPosts } = useForumPermissions();
  const { session } = useServerSession(); // ✅ Use new session hook

  const canCreatePrivate = canCreatePrivatePosts;
  const canSchedule = canCreateScheduledPosts;

  // Set defaults based on current URL
  useEffect(() => {
    if (!isOpen || hasSetDefaults || !categories || Object.keys(categories).length === 0)
      return;

    const segments = pathname.split("/");
    if (segments.length >= 4) {
      const categoryIdFromUrl = segments[2];
      const forumIdFromUrl = segments[3];

      const matchedCategory = Object.values(categories).find(
        (cat) => cat.categoryId === categoryIdFromUrl
      );

      if (matchedCategory) {
        setSelectedCategory(matchedCategory.categoryId);
        if (matchedCategory.forums && matchedCategory.forums[forumIdFromUrl]) {
          setSelectedForum(forumIdFromUrl);
        }
      }
    }

    setHasSetDefaults(true);
  }, [isOpen, hasSetDefaults, categories, pathname]);

  // Set priority based on user type
  useEffect(() => {
    if (!session?.userType) return; // ✅ Use session data
    
    if (session.userType === "ADMIN") {
      setSelectedPriority("High");
    } else {
      setSelectedPriority("Low");
    }
  }, [session?.userType, isOpen]);

  // Handle click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        modalRef.current &&
        !modalRef.current.contains(event.target as Node)
      ) {
        resetForm();
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    
    if (!title.trim()) return;
    if (!selectedCategory || !selectedForum || !postText.trim()) {
      alert("Please fill in all required fields.");
      return;
    }
    
    const wordCount = postText.trim().split(/\s+/).length;
    if (wordCount < 8) {
      setDescriptionError("Description must be at least 8 words.");
      return;
    } else {
      setDescriptionError("");
    }
  
    // ✅ Check for valid session data
    if (!session?.userId || !session?.name) {
      alert("User authentication required.");
      return;
    }
  
    setIsEncrypting(true);
    
    try {
      const privacy: PostPrivacySettings = {
        isPrivate,
        sharedWith: []
      };
  
      let uploadedFileData = null;
      if (attachment) {
        const storage = getStorage();
        const storagePath = `posts/${Date.now()}_${attachment.name}`;
        const fileRef = storageRef(storage, storagePath);
  
        await uploadBytes(fileRef, attachment);
        const downloadURL = await getDownloadURL(fileRef);
  
        uploadedFileData = {
          name: attachment.name,
          url: downloadURL,
          uploadedAt: new Date().toISOString(),
          uploadedBy: session.userId, // ✅ Use session data
          type: attachment.type,
          size: attachment.size
        };
      }
  
      // ✅ Check if user can bypass moderation using session data
      const isPrivilegedUser = session.userType && [
        'ADMIN', 
        'Domain Expert TL', 
        'In-House Team TL', 
        'Agent Trainer TL', 
        'General Agents'
      ].some(role => role.toLowerCase() === session.userType.toLowerCase());
  
      const needsModeration = await checkIfForumNeedsModeration(selectedCategory, selectedForum);
      const requiresModeration = needsModeration && !isPrivilegedUser;
      
      let status: 'draft' | 'scheduled' | 'published' = 'published';
      if (scheduledTime) {
        status = 'scheduled';
      }
  
      const now = serverTimestamp();
      
      const sensitiveDataToEncrypt = {
        title,
        description: postText,
        content: postText
      };
  
      const encryptedSensitiveData = await encryptObject(sensitiveDataToEncrypt);
  
      const post: Record<string, any> = {
        categoryId: selectedCategory,
        forumId: selectedForum,
        status: status,
        authorId: session.userId, // ✅ Use session data
        createdAt: now,
        ...encryptedSensitiveData,
        authorName: session.name, // ✅ Use session data
        privacy: privacy,
        stats: { likesCount: 0, viewsCount: 0, repliesCount: 0 },
        views: { count: 0, viewedBy: {} },
        likes: {},
        priority: selectedPriority,
        tags: tags ? tags.split(',').map(t => t.trim()).filter(t => t) : [],
        isEdited: false,
        isPinned: false,
        isLocked: false
      };
  
      if (scheduledTime) post.scheduledFor = Timestamp.fromDate(scheduledTime);
      if (status === 'published') post.publishedAt = now;
      if (uploadedFileData) post.attachment = uploadedFileData;
  
      if (requiresModeration) {
        post.moderation = { moderatorApproved: false, isUnderReview: false };
      } else if (needsModeration) {
        post.moderation = {
          moderatorApproved: true,
          moderatedBy: session.userId, // ✅ Use session data
          moderatedAt: now,
          moderationNotes: 'Auto-approved (privileged user)'
        };
      }
  
      console.log('📝 Creating post with data:', {
        categoryId: post.categoryId,
        forumId: post.forumId,
        status: post.status,
        hasEncryptedTitle: typeof post.title === 'string' && post.title.length > 50,
        moderationStatus: post.moderation?.moderatorApproved,
        isPrivilegedUser,
        requiresModeration
      });
  
      const docRef = await addDoc(collection(db, 'postshift'), post);
      console.log('✅ Post created successfully:', docRef.id, requiresModeration ? '(pending moderation)' : '(auto-approved)');
      resetForm();
      
    } catch (err) {
      console.error('❌ Error creating post:', err);
      console.error('Error details:', {
        selectedCategory,
        selectedForum,
        userId: session?.userId, // ✅ Use session data
        userType: session?.userType, // ✅ Use session data
        error: err
      });
      alert("Failed to submit post. Please try again.");
    } finally {
      setIsEncrypting(false);
    }
  };

  const checkIfForumNeedsModeration = async (categoryId: string, forumId: string): Promise<boolean> => {
    if (!categories) return false;
    
    const category = categories[categoryId];
    const forum = category?.forums && category.forums[forumId] ? category.forums[forumId] : null;
    
    return forum?.accessLevel === 'public' && forum?.requiresModeration === true;
  };

  const resetForm = () => {
    setIsOpen(false);
    setDescriptionError("");
    setSelectedCategory("");
    setSelectedForum("");
    setPostText("");
    setTitle("");
    setAttachment(null);
    setHasSetDefaults(false);
    setScheduledTime(null);
    setIsPrivate(false);
    setTags("");
  };

  const handleRemoveSchedule = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setScheduledTime(null);
  };

  const forums = selectedCategory && categories && categories[selectedCategory] 
    ? categories[selectedCategory].forums 
    : null;
    
  const categoryOptions = categories ? Object.values(categories) : [];

  const formatScheduledTime = (date: Date) => {
    return date.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
    });
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 bg-black/50 z-40 flex items-center justify-center font-manrope px-2 sm:px-4"
        >
          {isLoading ? (
            <SkeletonLoader />
          ) : (
            <motion.form
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              transition={{ duration: 0.3, type: "spring", stiffness: 300, damping: 30 }}
              onSubmit={handleSubmit}
            >
              <div
                ref={modalRef}
                className="bg-zinc-900/90 backdrop-blur-md w-[82vw] md:w-[60vw] lg:w-[42vw] max-h-[90vh] overflow-visible rounded-lg shadow-2xl p-6 z-50 flex flex-col gap-5 border border-zinc-800/50"
              >
                {/* Header */}
                <div className="flex justify-between items-center">
                  <motion.h2
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.1 }}
                    className="text-xl font-semibold text-zinc-100"
                  >
                    Create a Post
                  </motion.h2>
                  <motion.button
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ delay: 0.1 }}
                    type="button"
                    onClick={resetForm}
                    className="bg-zinc-800/60 text-zinc-400 p-2 rounded-lg transition-all duration-200 focus:outline-none"
                  >
                    <IoClose size={20} />
                  </motion.button>
                </div>

                {/* Category, Forum, Priority Selection */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  className="flex flex-col sm:flex-row w-full justify-between gap-4"
                >
                  <CustomDropdown
                    options={categoryOptions.map((cat) => cat.displayName || cat.categoryName)}
                    selected={selectedCategory ? 
                      (categories && categories[selectedCategory] ? 
                        (categories[selectedCategory].displayName || categories[selectedCategory].categoryName) 
                        : "") 
                      : ""}
                    onSelect={(selected) => {
                      const category = categoryOptions.find(c => 
                        (c.displayName || c.categoryName) === selected
                      );
                      if (category) {
                        setSelectedCategory(category.categoryId);
                        setSelectedForum(""); // Reset forum when category changes
                      }
                    }}
                    placeholder="Select Category"
                    width="w-full sm:w-1/3"
                  />
                  <CustomDropdown
                    options={forums ? Object.keys(forums).map(forumId => forums[forumId].title) : []}
                    selected={selectedForum && forums && forums[selectedForum] ? forums[selectedForum].title : ""}
                    onSelect={(selected) => {
                      if (forums) {
                        const forumId = Object.keys(forums).find(id => forums[id].title === selected);
                        if (forumId) setSelectedForum(forumId);
                      }
                    }}
                    placeholder="Select Forum"
                    width="w-full sm:w-1/3"
                  />
                  <CustomDropdown
                    options={["Urgent", "High", "Medium", "Low"]}
                    selected={selectedPriority}
                    onSelect={(val) => setSelectedPriority(val as any)}
                    placeholder="Select Priority"
                    width="w-full sm:w-1/3"
                  />
                </motion.div>

                {/* Post Title */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                  className="flex flex-col w-full gap-2"
                >
                  <h3 className="text-sm font-medium text-zinc-300">Post Title</h3>
                  <textarea
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Write your post title here..."
                    className="w-full h-12 px-4 py-3 bg-zinc-800/40 border border-zinc-700/50 focus:border-zinc-600 text-sm rounded-lg outline-none resize-none text-zinc-100 placeholder-zinc-500 font-manrope transition-colors duration-200 focus:bg-zinc-800/60"
                    maxLength={80}
                  />
                  <div className="flex justify-between text-xs text-zinc-400">
                    <span>{title.length}/80 characters</span>
                  </div>
                </motion.div>

                {/* Post Description */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.4 }}
                  className="flex flex-col w-full gap-2"
                >
                  <h3 className="text-sm font-medium text-zinc-300">Post Description</h3>
                  <RichTextEditor
                    id="postTextEditor"
                    value={postText}
                    onChange={setPostText}
                    placeholder="Write your post here..."
                    height="h-36"
                    error={descriptionError}
                  />
                </motion.div>

                {/* Tags */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.45 }}
                  className="flex flex-col w-full gap-2"
                >
                  <h3 className="text-sm font-medium text-zinc-300">Tags (Optional)</h3>
                  <input
                    type="text"
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    placeholder="Enter tags separated by commas..."
                    className="w-full px-4 py-2 bg-zinc-800/40 border border-zinc-700/50 focus:border-zinc-600 text-sm rounded-lg outline-none text-zinc-100 placeholder-zinc-500 font-manrope transition-colors duration-200 focus:bg-zinc-800/60"
                  />
                  <div className="text-xs text-zinc-500">
                    Example: javascript, tutorial, beginner
                  </div>
                </motion.div>

                {/* Privacy Toggle (only for privileged users) */}
                {canCreatePrivate && (
                  <motion.div
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.47 }}
                    className="flex items-center gap-3 p-3 bg-purple-900/10 border border-purple-700/30 rounded-lg"
                  >
                    <input
                      type="checkbox"
                      id="isPrivate"
                      checked={isPrivate}
                      onChange={(e) => setIsPrivate(e.target.checked)}
                      className="w-4 h-4 text-purple-600 bg-zinc-800 border-zinc-600 rounded focus:ring-purple-500 focus:ring-2"
                    />
                    <div>
                      <label htmlFor="isPrivate" className="text-sm font-medium text-purple-300">
                        Make this post private
                      </label>
                      <p className="text-xs text-purple-400/80">
                        Only you and selected users will be able to see this post
                      </p>
                    </div>
                  </motion.div>
                )}

                {/* File Upload */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 }}
                >
                  <FileUploader
                    file={attachment}
                    setFile={setAttachment}
                    session={{ type: session?.userType || 'USER' }} // ✅ Use session data
                  />
                </motion.div>

                {/* Submit Button */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.6 }}
                  className="flex justify-end items-center w-full"
                >
                  {scheduledTime ? (
                    <div className="bg-zinc-800/60 border border-zinc-700/50 flex items-center rounded-lg overflow-hidden">
                      <button
                        type="submit"
                        disabled={isEncrypting}
                        className="flex items-center gap-2 px-4 py-2 bg-transparent text-zinc-100 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <MdSchedule size={16} className="text-zinc-300" />
                        <span className="text-sm">
                          {isEncrypting ? "Scheduling..." : `Schedule for ${formatScheduledTime(scheduledTime)}`}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={handleRemoveSchedule}
                        className="px-2 py-2 text-zinc-400 hover:text-zinc-200 transition-colors"
                        title="Remove schedule"
                      >
                        <IoClose size={16} />
                      </button>
                    </div>
                  ) : (
                    <div className="bg-zinc-800/60 border border-zinc-700/50 flex rounded-lg items-center justify-center overflow-visible relative">
                      <CTAButton
                        label={isEncrypting ? "Posting..." : "Post Now"}
                        disabled={isEncrypting}
                        onClick={(e) => {
                          e?.preventDefault();
                          handleSubmit(e);
                        }}
                        className="bg-transparent text-zinc-100 h-fit py-2 transition-all duration-200 border-0"
                      />
                      {canSchedule && (
                        <>
                          <div className="w-px h-6 bg-zinc-700/60" />
                          <SchedulePost
                            onSchedule={(time: Date | null) => setScheduledTime(time)}
                            initialSchedule={scheduledTime}
                          />
                        </>
                      )}
                    </div>
                  )}
                </motion.div>
              </div>
            </motion.form>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}