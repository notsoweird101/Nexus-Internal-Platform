"use client";

import { useEffect, useRef, useState } from "react";
import { getCache, setCache } from "@/app/utils/cacheManager";
import { motion, AnimatePresence } from "framer-motion";
import {
  getDatabase,
  ref,
  get,
  child,
  push,
  serverTimestamp,
} from "firebase/database";
import { database } from "../../utils/init-firebase";
import {
  getStorage,
  ref as storageRef,
  uploadBytes,
  getDownloadURL,
} from "firebase/storage";
import { usePathname } from "next/navigation";
import { IoClose } from "react-icons/io5";
import { MdSchedule } from "react-icons/md";
import CustomDropdown from "@/app/components/CustomDropdown/customDropdown";
import FileUploader from "./Upload/uploadfiles";
import CTAButton from "../../components/CTAButton/ctaButton";
import { encryptObject } from "@/app/utils/encryption";
import SchedulePost from "./SchedulePost";
import RichTextEditor from "./RichTextEditor/RichTextEditor";
import { useUserMeta } from "@/app/hooks/usePermissions";

// Skeleton components (unchanged)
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
  const [categories, setCategories] = useState<any>({});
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
  const [isLoading, setIsLoading] = useState(true);

  // ✅ Use proper hooks for user information
  const { userType, userId } = useUserMeta();

  useEffect(() => {
    const fetchCategories = async () => {
      const cacheKey = "categories";
      const cached = await getCache(cacheKey);

      if (cached) {
        setCategories(cached);
        setIsLoading(false);
      } else {
        const dbRef = ref(database);
        const snapshot = await get(child(dbRef, "categories"));
        if (snapshot.exists()) {
          const data = snapshot.val();
          setCategories(data);
          await setCache(cacheKey, data);
        }
        setIsLoading(false);
      }
    };
    
    if (isOpen) {
      setIsLoading(true);
      fetchCategories();
    }
  }, [isOpen]);

  // ✅ Set default priority based on user type
  useEffect(() => {
    if (isOpen && userType) {
      setSelectedPriority(userType === "ADMIN" ? "High" : "Low");
    }
  }, [isOpen, userType]);

  const [hasSetDefaults, setHasSetDefaults] = useState(false);

  useEffect(() => {
    if (!isOpen || hasSetDefaults || Object.keys(categories).length === 0)
      return;

    const segments = pathname.split("/");
    if (segments.length >= 4) {
      const catID = segments[2];
      const forumName = segments[3];

      const matchedCategoryKey = Object.keys(categories).find(
        (key) => categories[key].CatID === catID
      );

      if (matchedCategoryKey) {
        setSelectedCategory(matchedCategoryKey);

        const forumsObj = categories[matchedCategoryKey]?.forums || {};
        const matchedForumKey = Object.keys(forumsObj).find(
          (key) => key === forumName
        );

        if (matchedForumKey) {
          setSelectedForum(matchedForumKey);
        }
      }
    }

    setHasSetDefaults(true);
  }, [isOpen, hasSetDefaults, categories, pathname]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        modalRef.current &&
        !modalRef.current.contains(event.target as Node)
      ) {
        setHasSetDefaults(false);
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) setAttachment(e.target.files[0]);
  };

const handleSubmit = async (e?: React.FormEvent) => {
  e?.preventDefault();
  if (!title.trim()) return;
  if (!selectedCategory || !selectedForum || !postText.trim()) {
    alert("Please fill in all required fields.");
    return;
  }

  // ✅ Check if user is authenticated
  if (!userId || !userType) {
    alert("Please log in to create a post.");
    return;
  }

  const wordCount = postText.trim().split(/\s+/).length;
  if (wordCount < 8) {
    setDescriptionError("Description must be at least 8 words.");
    return;
  } else {
    setDescriptionError("");
  }
  setIsEncrypting(true);
  try {
    // ✅ Use userId from useUserMeta hook instead of sessionStorage
    const invitedUserKey = userId;

    const categoryID = categories[selectedCategory]?.CatID;
    const forumID =
      categories[selectedCategory]?.forums[selectedForum]?.SubID;

    if (!categoryID || !forumID) {
      alert("Invalid category/forum selection.");
      setIsEncrypting(false);
      return;
    }

    const now = new Date();
    const date = now.toISOString().split("T")[0];
    const time = now.toTimeString().split(" ")[0].slice(0, 5);

    let uploadedFileData = null;

    if (attachment) {
      const storage = getStorage();
      const storagePath = `uploads/${Date.now()}_${attachment.name}`;
      const fileRef = storageRef(storage, storagePath);

      await uploadBytes(fileRef, attachment);
      const downloadURL = await getDownloadURL(fileRef);

      uploadedFileData = {
        name: attachment.name,
        url: downloadURL,
        uploadedAt: new Date().toISOString(),
        uploadedBy: userType,
      };
    }

    const uniqueId =
      Date.now().toString() + "-" + Math.random().toString(36).substr(2, 9);
    
    // Create the post object with data to be encrypted
    const postDataToEncrypt = {
      title,
      description: postText,
      date,
      time,
      timestamp: serverTimestamp(),
      userID: invitedUserKey || "anonymous",
      Priority: selectedPriority,
      attachment: uploadedFileData,
      scheduledFor: scheduledTime ? scheduledTime.toISOString() : null,
      status: scheduledTime ? "scheduled" : "published",
      uniqueId: uniqueId,
      views: { count: 0 },
      likes: {},
    };

    // Encrypt only the necessary data
    const encryptedPost = await encryptObject(postDataToEncrypt);
    
    // Create the final post object with unencrypted userType
    const finalPost = {
      ...encryptedPost,
      userType: userType, // ✅ Keep userType unencrypted
    };

    if (scheduledTime) {
      const scheduledPostRef = ref(
        database,
        `scheduled_posts/${categoryID}/${selectedForum}`
      );
      await push(scheduledPostRef, {
        ...finalPost,
        scheduledFor: scheduledTime.toISOString(),
        categoryID,
        forumID: selectedForum,
      });
    } else {
      const postRef = ref(database, `post/${categoryID}/${selectedForum}`);
      await push(postRef, finalPost);
    }

    setPostText("");
    setAttachment(null);
    setSelectedCategory("");
    setSelectedForum("");
    setHasSetDefaults(false);
    setIsOpen(false);
    setScheduledTime(null);
  } catch (err) {
    console.error(err);
    alert("Failed to submit post.");
  } finally {
    setIsEncrypting(false);
  }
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
  };

  const handleRemoveSchedule = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setScheduledTime(null);
  };

  const forums = selectedCategory && categories[selectedCategory]?.forums;

  // Format scheduled time for display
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
                {/* Header with Close Button */}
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
                    aria-label="Close modal"
                  >
                    <IoClose size={20} />
                  </motion.button>
                </div>

                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  className="flex flex-col sm:flex-row w-full justify-between gap-4"
                >
                  <CustomDropdown
                    options={Object.keys(categories).map((key) => categories[key].name)}
                    selected={selectedCategory}
                    onSelect={setSelectedCategory}
                    placeholder="Select Category"
                    width="w-full sm:w-1/3"
                  />
                  <CustomDropdown
                    options={forums ? Object.keys(forums) : []}
                    selected={selectedForum}
                    onSelect={setSelectedForum}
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

                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 }}
                >
                  <FileUploader
                    file={attachment}
                    setFile={setAttachment}
                    session={{ type: userType || "USER" }}
                  />
                </motion.div>

                {/* Optimized Post Button */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.6 }}
                  className="flex justify-end items-center w-full"
                >
                  {scheduledTime ? (
                    // Scheduled state - unified button with schedule info and remove option
                    <div className="bg-zinc-800/60 border border-zinc-700/50 flex items-center rounded-lg overflow-hidden">
                      <button
                        type="submit"
                        disabled={isEncrypting}
                        className="flex items-center gap-2 pl-2 py-2 bg-transparent text-zinc-100 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <MdSchedule size={16} className="text-zinc-300" />
                        <span className="text-sm">
                          {isEncrypting ? "Scheduling..." : `Schedule for ${formatScheduledTime(scheduledTime)}`}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={handleRemoveSchedule}
                        className="px-2 py-2 text-zinc-400 transition-colors"
                        title="Remove schedule"
                      >
                        <IoClose size={16} />
                      </button>
                    </div>
                  ) : (
                    // Default state - Post Now button with schedule dropdown
                    <div className="bg-zinc-800/60 border border-zinc-700/50 flex rounded-lg items-center justify-center overflow-visible relative">
                      <CTAButton
                        type="submit"
                        label={isEncrypting ? "Posting..." : "Post Now"}
                        disabled={isEncrypting}
                        onClick={(e) => {
                          e?.preventDefault();
                          handleSubmit(e);
                        }}
                        className="bg-transparent text-zinc-100 h-fit py-2 transition-all duration-200"
                      />
                      <div className="w-px h-6 bg-zinc-700/60" />
                      <SchedulePost
                        onSchedule={(time: Date | null) => setScheduledTime(time)}
                        initialSchedule={scheduledTime}
                      />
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
