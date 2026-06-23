"use client";
import React, { useEffect, useState, useRef } from "react";

import DOMPurify from "dompurify";
import useFirebaseData from "@/app/hooks/useFirebaseData"; // ✅ make sure it's imported
import { setCache, getCache } from "@/app/utils/cacheManager";
import EmojiPicker from "emoji-picker-react";
import { AiOutlineSmile } from "react-icons/ai";

import PostSkeletonLoading from "@/app/components/PostSkeletonLoader";
import {
  get,
  ref,
  onValue,
  remove,
  set,
  runTransaction,
  update,
  push,
  query,
  orderByChild,
  limitToFirst,
  startAfter,
} from "firebase/database";
import { database } from "@/app/utils/init-firebase";
import { use } from "react";
import { useServerSession } from "@/app/_providers/SessionClientProvider";
import { useCurrentUserId } from "@/app/hooks/usePermissions";
import { useGlobalUserData } from "@/app/hooks/useGlobalUserData";
import { AiOutlineLike, AiFillLike, AiOutlineDownload } from "react-icons/ai";
import { FaRegComment, FaComment } from "react-icons/fa";
import Link from "next/link";
import { MdReportGmailerrorred } from "react-icons/md";
import { comment } from "postcss";
// import "@app/styles/global.css"
import { usePathname, useSearchParams } from "next/navigation";
import { serverTimestamp } from "firebase/database";
import { decryptObject } from "@/app/utils/encryption";
import AttachmentSection from "@/app/forums/Components/Upload/previewfile";
import DeleteConfirmationModal from "@/app/components/DeleteConfirmationModal";
import ReportDialog from "@/app/components/ReportDialog";
import NotFound from "@/app/not-found";

import { FiTrash2 } from "react-icons/fi";
import {
  AiOutlineBold,
  AiOutlineItalic,
  AiOutlineStrikethrough,
  AiOutlineLink,
  AiOutlineSend,
} from "react-icons/ai";
import {
  BsListOl,
  BsListUl,
  BsCode,
  BsEmojiSmile,
  BsMic,
} from "react-icons/bs";
import { HiOutlineLink } from "react-icons/hi";
import { FiPlus, FiVideo, FiAtSign, FiEdit2, FiType } from "react-icons/fi";
import CommentFilterDropdown from "@/app/components/commentFilterDropdown/commentFilterDropdown";

interface PostData {
  postId: string;
  title: string;
  description: string;
  userID: string;
  date: string;
  time: string;
  likes: number;
  replies: string;
  views: number;
  timestamp: number;
  attachment?: {
    name: string;
    uploadedAt: string;
    uploadedBy: string;
    url: string;
  };
}

interface UserData {
  username: string;
  role: string;
  edited: string;
  datePosted: string;
  comment: string;
  likes: number;
  replies: number;
}

interface UserProfile {
  name: string;
  type: string;
  profileImage: string;
}

export default function PostsPage({
  params,
}: {
  params: Promise<{ category: string; forumId: string; PostId: string }>;
}) {
  const {
    category: CategoryID,
    forumId: forumID,
    PostId: PostID,
  } = use(params);
  const newPostColors = [
    "text-green-400",
    "text-blue-400",
    "text-pink-400",
    "text-purple-400",
  ];
  const ALL_USERS_MENTION = {
    uid: 'all_users_mention_uid', // A unique ID for this special mention
    name: '@all',
    type: 'Mention everyone in this post', // Or a more specific description
    profileImage: null, // Or path to a specific icon for @all
    // Add an email or tagemail if your backend notification relies on it for @all,
    // otherwise, the backend will need to parse "@all" from the comment text.
    // For simplicity here, we'll assume the backend parses "@all" from the text.
    email: 'all@example.com' // Placeholder, adjust if needed for handleSuggestionClick logic
  };
  const [currentPost, setCurrentPost] = useState<PostData | null>(null);
  const [replies, setReplies] = useState<any[]>([]);
  const [showComments, setShowComments] = useState(false);
  const [likesCount, setLikesCount] = useState(0);
  const [commentInput, setCommentInput] = useState("");
  const [hasLiked, setHasLiked] = useState(false);
  const [replyLikes, setReplyLikes] = useState<Record<string, number>>({});
  const [userType, setUserType] = useState<string | null>(null);
  const [currentPostDecrypted, setCurrentPostDecrypted] =
    useState<PostData | null>(null);
  const [repliesDecrypted, setRepliesDecrypted] = useState<any[]>([]);
  const [isDecrypting, setIsDecrypting] = useState(false);
  const [userLikedReplies, setUserLikedReplies] = useState<
    Record<string, boolean>
  >({});
  const [selectedQuote, setSelectedQuote] = useState<any | null>(null);
  const replyRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const [scrollToReplyId, setScrollToReplyId] = useState<string | null>(null);
  const [commentFilter, setCommentFilter] = useState("newest");
  const [editingCommentId, setEditingCommentId] = useState<string | null>(null);
  const [editCommentText, setEditCommentText] = useState("");
  const [filteredSuggestions, setFilteredSuggestions] = useState<any[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [mentionQuery, setMentionQuery] = useState("");
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [commentToDelete, setCommentToDelete] = useState<string | null>(null);
  const suggestionRef = useRef<HTMLDivElement>(null);

  // ✅ Use proper session management hooks
  const { session, loading: sessionLoading, isAuthenticated } = useServerSession();
  const currentUserID = useCurrentUserId();
  const { getUser } = useGlobalUserData();

  // ✅ Create currentUser object for compatibility with existing code
  const currentUser = session ? {
    uid: session.userId,
    email: session.email,
    displayName: session.name,
    photoURL: session.photoURL
  } : null;

  const [taggedUsers, setTaggedUsers] = useState<
    { name: string; uid: string; tagemail: string }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [invitedUsers, setInvitedUsers] = useState<any[]>([]);
  const [attachmentData, setAttachmentData] = useState<any | null>(null); // Store attachment dat

  // ✅ Get post author data using useGlobalUserData hook
  const postUser = currentPost?.userID ? getUser(currentPost.userID) : null;
  const [editFilteredSuggestions, setEditFilteredSuggestions] = useState<any[]>(
    []
  );
  const [showEditSuggestions, setShowEditSuggestions] = useState(false);
  const [editMentionQuery, setEditMentionQuery] = useState("");
  const editSuggestionRef = useRef<HTMLDivElement>(null);
  const [reportDialogOpen, setReportDialogOpen] = useState(false);
  const [reportDialogProps, setReportDialogProps] = useState({
    title: "",
    message: "",
    type: "info" as "success" | "error" | "info",
  });

  const sanitizedContent = currentPostDecrypted
    ? DOMPurify.sanitize(currentPostDecrypted.description || "", {
        ALLOWED_TAGS: [
          "p",
          "h1",
          "h2",
          "h3",
          "h4",
          "strong",
          "em",
          "u",
          "ul",
          "ol",
          "li",
          "a",
          "blockquote",
          "span",
          "br",
          "div",
          "img",
          "pre",
          "code",
        ],
        ALLOWED_ATTR: [
          "href",
          "target",
          "class",
          "data-list",
          "src",
          "alt",
          "style",
          "align",
          "contenteditable",
          "rel",
          "data-*",
        ],
      })
    : "";

  const showReportDialog = (
    title: string,
    message: string,
    type: "success" | "error" | "info"
  ) => {
    setReportDialogProps({ title, message, type });
    setReportDialogOpen(true);
  };


  useEffect(() => {
    const usersRef = ref(database, "invitedUsers");
    onValue(usersRef, (snapshot) => {
      const data = snapshot.val();
      const formatted = data
        ? Object.entries(data).map(([uid, val]: [string, any]) => ({
            uid,
            ...val,
          }))
        : [];
      setInvitedUsers(formatted);
    });
  }, []);

  useEffect(() => {
    // const usType = sessionStorage.getItem("userType");
    const usType = localStorage.getItem("userTYPE");
    if (usType) {
      setUserType(usType);
    } else {
      console.log("No userType found in sessionStorage");
    }
    const handleClickOutside = (event: MouseEvent) => {
      if (
        suggestionRef.current &&
        !suggestionRef.current.contains(event.target as Node)
      ) {
        setShowSuggestions(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);



  const formatTimestamp = (timestamp: any): string => {
    if (!timestamp) return "Just now";

    let date;

    // Check if it's a Firebase server timestamp object
    if (timestamp && typeof timestamp === "object") {
      // Check for Firestore timestamp format (has .seconds property)
      if (timestamp.seconds !== undefined) {
        date = new Date(
          timestamp.seconds * 1000 + (timestamp.nanoseconds || 0) / 1000000
        );
      }
      // If it has a .toDate() method, it's a Firebase Timestamp object
      else if (timestamp.toDate && typeof timestamp.toDate === "function") {
        date = timestamp.toDate();
      }
      // Handle special Firebase timestamp placeholder values
      else if (timestamp[".sv"] === "timestamp") {
        return "Processing..."; // Server hasn't processed it yet
      }
    }
    // Handle regular number timestamps
    else if (typeof timestamp === "number") {
      date = new Date(timestamp);
    }

    // If we have a valid date, format it using local time with timezone indicator
    if (date instanceof Date) {
      // Format: "YYYY-MM-DD • HH:MM (Timezone)"
      const formattedDate = date
        .toLocaleDateString("en-GB", {
          year: "numeric",
          month: "2-digit",
          day: "2-digit",
        })
        .split("/")
        .reverse()
        .join("-"); // Convert DD/MM/YYYY to YYYY-MM-DD

      const formattedTime = date.toLocaleTimeString("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      });

      // Add timezone offset

      return `${formattedDate} • ${formattedTime}`;
    }

    return "Processing..."; // Fallback for timestamps being processed
  };

  // OPTION 2: Keep using pure UTC time (if you want global consistency)
  const formatTimestampUTC = (timestamp: any): string => {
    if (!timestamp) return "Just now";

    let date;

    // Check if it's a Firebase server timestamp object
    if (timestamp && typeof timestamp === "object") {
      // Check for Firestore timestamp format (has .seconds property)
      if (timestamp.seconds !== undefined) {
        date = new Date(
          timestamp.seconds * 1000 + (timestamp.nanoseconds || 0) / 1000000
        );
      }
      // If it has a .toDate() method, it's a Firebase Timestamp object
      else if (timestamp.toDate && typeof timestamp.toDate === "function") {
        date = timestamp.toDate();
      }
      // Handle special Firebase timestamp placeholder values
      else if (timestamp[".sv"] === "timestamp") {
        return "Processing..."; // Server hasn't processed it yet
      }
    }
    // Handle regular number timestamps
    else if (typeof timestamp === "number") {
      date = new Date(timestamp);
    }

    // If we have a valid date, format it using UTC
    if (date instanceof Date) {
      // Use toISOString for consistent UTC format
      const formattedDate = date.toISOString().split("T")[0]; // YYYY-MM-DD
      const formattedTime = date.toISOString().split("T")[1].slice(0, 5); // HH:MM
      return `${formattedDate} • ${formattedTime} UTC`; // Explicitly show it's UTC
    }

    return "Processing..."; // Fallback for timestamps being processed
  };

  // Modified function that won't generate link previews for quoted replies
  const sanitizeAndRenderHtml = (
    htmlContent: string,
    isQuotedReply = false
  ): string => {
    const tempDiv = document.createElement("div");
    tempDiv.innerHTML = htmlContent;

    // Find all elements
    const allElements = tempDiv.getElementsByTagName("*");

    // Allowed tags and their attributes
    const allowedTags = ["span", "strong", "em", "u", "code", "br", "a"];
    const allowedAttributes = {
      span: ["class", "contenteditable", "data-user-id"],
      a: ["href", "target", "rel"],
    };

    // Loop through elements in reverse (to handle removed nodes)
    for (let i = allElements.length - 1; i >= 0; i--) {
      const element = allElements[i];
      const tagName = element.tagName.toLowerCase();

      // Remove disallowed tags
      if (!allowedTags.includes(tagName)) {
        // Replace with text content
        const text = document.createTextNode(element.textContent || "");
        element.parentNode?.replaceChild(text, element);
        continue;
      }

      // Remove disallowed attributes
      const attrs = Array.from(element.attributes);
      for (const attr of attrs) {
        if (
          !allowedAttributes[tagName as keyof typeof allowedAttributes] ||
          !allowedAttributes[
            tagName as keyof typeof allowedAttributes
          ].includes(attr.name)
        ) {
          element.removeAttribute(attr.name);
        }
      }

      // Special case for links
      if (tagName === "a") {
        // Ensure links open in new tab and have proper security
        element.setAttribute("target", "_blank");
        element.setAttribute("rel", "noopener noreferrer");
        element.classList.add("text-blue-400", "hover:underline");

        // Make sure href is safe (starts with http:// or https://)
        const href = element.getAttribute("href");
        if (
          href &&
          !href.startsWith("http://") &&
          !href.startsWith("https://")
        ) {
          element.setAttribute("href", `https://${href}`);
        }
      }
    }

    // Only process URLs and create preview containers if this is NOT a quoted reply
    if (!isQuotedReply) {
      const urlRegex = /(https?:\/\/|www\.)[^\s<>]+\.[^\s<>]+/g;

      // We need to process text nodes, so first get all nodes
      const walker = document.createTreeWalker(
        tempDiv,
        NodeFilter.SHOW_TEXT,
        null
      );

      // Collect all text nodes that need to be processed
      const textNodes: { node: Text; parent: Node }[] = [];
      let currentNode;
      while ((currentNode = walker.nextNode())) {
        if (
          currentNode.nodeType === Node.TEXT_NODE &&
          currentNode.textContent &&
          urlRegex.test(currentNode.textContent)
        ) {
          textNodes.push({
            node: currentNode as Text,
            parent: currentNode.parentNode as Node,
          });
        }
      }

      // Process collected text nodes
      textNodes.forEach(({ node, parent }) => {
        const text = node.textContent || "";
        const fragments: (
          | string
          | HTMLElement
          | HTMLDivElement
          | HTMLAnchorElement
        )[] = [];

        let lastIndex = 0;
        let match;

        // Reset the regex before using it again
        urlRegex.lastIndex = 0;

        while ((match = urlRegex.exec(text)) !== null) {
          // Add text before the match
          if (match.index > lastIndex) {
            fragments.push(text.substring(lastIndex, match.index));
          }

          // Create the link element
          const url = match[0];
          const fullUrl = url.startsWith("www.") ? `https://${url}` : url;

          const link = document.createElement("a");
          link.href = fullUrl;
          link.textContent = url;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.className = "text-blue-400 hover:underline"; // Add styling
          fragments.push(link);

          const previewContainer = document.createElement("div");
          previewContainer.className =
            "link-preview-container my-2 rounded-md w-2/3 overflow-hidden border border-zinc-700";
          const previewPanel = document.createElement("div");
          previewPanel.className =
            "link-preview-panel bg-zinc-800 p-3 flex flex-col rounded-md mt-1";

          // Create favicon + title row
          const titleRow = document.createElement("div");
          titleRow.className = "flex items-center gap-2 mb-2";

          // Favicon (placeholder)
          const favicon = document.createElement("div");
          favicon.className = "w-4 h-4 bg-zinc-600 rounded-sm flex-shrink-0";

          // Title (placeholder using domain)
          const domain = new URL(fullUrl).hostname.replace("www.", "");
          const title = document.createElement("div");
          title.className = "text-sm font-medium text-zinc-200";
          title.textContent = domain;

          titleRow.appendChild(favicon);
          titleRow.appendChild(title);

          // URL display
          const urlDisplay = document.createElement("div");
          urlDisplay.className = "text-xs text-zinc-400 truncate";
          urlDisplay.textContent = fullUrl;

          // Assemble the preview
          previewPanel.appendChild(titleRow);
          previewPanel.appendChild(urlDisplay);

          // Add open in new tab button
          const openButton = document.createElement("a");
          openButton.href = fullUrl;
          openButton.target = "_blank";
          openButton.rel = "noopener noreferrer";
          openButton.className =
            "text-xs mt-2 text-blue-400 hover:underline self-end";
          openButton.textContent = "Open link";
          previewPanel.appendChild(openButton);

          // Add link and preview to container
          previewContainer.appendChild(previewPanel);

          // Add preview container to fragments
          fragments.push(previewContainer);

          lastIndex = match.index + url.length;

          // Load metadata for this URL
          // We'll use a function to fetch metadata later
          fetchLinkMetadata(fullUrl, previewContainer);
        }

        // Add any remaining text
        if (lastIndex < text.length) {
          fragments.push(text.substring(lastIndex));
        }

        // Replace the original text node with all fragments
        if (fragments.length > 1) {
          // Remove the original node first
          parent.removeChild(node);

          // Insert all fragments
          fragments.forEach((fragment) => {
            if (typeof fragment === "string") {
              parent.appendChild(document.createTextNode(fragment));
            } else {
              parent.appendChild(fragment);
            }
          });
        }
      });
    } // End of if (!isQuotedReply) block

    return tempDiv.innerHTML;
  };

  // Function to fetch metadata from a URL
  // Function to fetch metadata from a URL with smaller video preview
  const fetchLinkMetadata = (url: string, container: HTMLElement): void => {
    try {
      // Extract domain information
      const domain = new URL(url).hostname.replace("www.", "");

      // Find the preview panel
      const previewPanel = container.querySelector(".link-preview-panel");
      if (!previewPanel) return;

      // Get existing elements
      const titleRow = previewPanel.querySelector(".flex");
      const faviconEl = titleRow?.querySelector(
        "div:first-child"
      ) as HTMLElement | null;
      const titleEl = titleRow?.querySelector(".text-sm") as HTMLElement | null;

      // Update favicon and title
      if (faviconEl && titleEl) {
        // Update favicon
        faviconEl.innerHTML = "";
        const img = document.createElement("img");
        img.src = "https://www.google.com/s2/favicons?domain=${domain}";
        img.className = "w-4 h-4";
        img.alt = "";
        img.onerror = () => {
          img.style.display = "none";
        };
        faviconEl.appendChild(img);

        // Special handling for YouTube videos
        if (domain.includes("youtube.com") || domain.includes("youtu.be")) {
          // Set title
          titleEl.textContent = "YouTube Video";

          // Extract video ID
          let videoId: string | null = null;

          if (url.includes("youtube.com/watch")) {
            const urlObj = new URL(url);
            videoId = urlObj.searchParams.get("v");
          } else if (url.includes("youtu.be/")) {
            const parts = url.split("youtu.be/");
            if (parts.length > 1) {
              videoId = parts[1].split("?")[0];
            }
          } else if (url.includes("youtube.com/embed/")) {
            const parts = url.split("youtube.com/embed/");
            if (parts.length > 1) {
              videoId = parts[1].split("?")[0];
            }
          }

          // Clean up the video ID
          if (videoId) {
            videoId = videoId.replace(/[^a-zA-Z0-9\-_]/g, "");

            // Clear any existing preview elements
            const existingElements =
              previewPanel.querySelectorAll(":not(.flex)");
            existingElements.forEach((el) => {
              if (el.parentNode === previewPanel) {
                previewPanel.removeChild(el);
              }
            });

            // Create a clickable wrapper for the entire preview
            const clickableWrapper = document.createElement("a");
            clickableWrapper.href = url;
            clickableWrapper.target = "_blank"; // Open in new tab
            clickableWrapper.rel = "noopener noreferrer"; // Security best practice
            clickableWrapper.className = "block w-full no-underline"; // Make it take full width and remove underline

            // Create a medium-sized side-by-side preview
            const previewContainer = document.createElement("div");
            previewContainer.className =
              "flex rounded overflow-hidden border border-zinc-700 my-2 hover:border-blue-500 transition-colors duration-150";

            // Left side: Medium-sized thumbnail
            const thumbnailContainer = document.createElement("div");
            thumbnailContainer.className = "relative w-48 flex-shrink-0";
            thumbnailContainer.style.height = "96px"; // Fixed height

            // Create the thumbnail image
            const thumbnailImg = document.createElement("img");
            thumbnailImg.src = `https://img.youtube.com/vi/${videoId}/mqdefault.jpg`;
            thumbnailImg.className = "w-full h-full object-cover";
            thumbnailImg.alt = "YouTube Video";
            thumbnailImg.loading = "lazy";

            // Error handler for the image
            thumbnailImg.onerror = () => {
              thumbnailImg.src =
                'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="192" height="96" viewBox="0 0 192 96"%3E%3Crect width="192" height="96" fill="%23333"/%3E%3Cpolygon points="70,30 130,48 70,66" fill="%23fff"/%3E%3C/svg%3E';
            };

            // Play button overlay
            const playButton = document.createElement("div");
            playButton.className =
              "absolute inset-0 flex items-center justify-center";
            playButton.innerHTML = `
              <div class="w-10 h-10 bg-red-600 rounded-full flex items-center justify-center">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="white">
                  <polygon points="9,6 18,12 9,18" />
                </svg>
              </div>`;

            // Assemble thumbnail section
            thumbnailContainer.appendChild(thumbnailImg);
            thumbnailContainer.appendChild(playButton);
            previewContainer.appendChild(thumbnailContainer);

            // Right side: Content with more details
            const contentContainer = document.createElement("div");
            contentContainer.className =
              "p-3 flex-1 bg-zinc-800 flex flex-col justify-center";

            // Title
            const titleElement = document.createElement("div");
            titleElement.className = "text-sm text-zinc-100 font-medium mb-1";
            titleElement.textContent = "YouTube Video";

            // Domain info
            const sourceInfo = document.createElement("div");
            sourceInfo.className = "text-xs text-zinc-400";
            sourceInfo.textContent = "youtube.com";

            // URL display (truncated)
            const urlDisplay = document.createElement("div");
            urlDisplay.className = "text-xs text-zinc-500 mt-1 truncate";
            urlDisplay.textContent = url;

            // Assemble content section
            contentContainer.appendChild(titleElement);
            contentContainer.appendChild(sourceInfo);
            contentContainer.appendChild(urlDisplay);
            previewContainer.appendChild(contentContainer);

            // Add the preview to the clickable wrapper
            clickableWrapper.appendChild(previewContainer);

            // Add the clickable wrapper to the panel
            previewPanel.appendChild(clickableWrapper);
          }
        }
        // Handle non-YouTube links with a similar medium-sized preview
        else {
          // Clear any existing preview elements
          const existingElements = previewPanel.querySelectorAll(":not(.flex)");
          existingElements.forEach((el) => {
            if (el.parentNode === previewPanel) {
              previewPanel.removeChild(el);
            }
          });

          // Set a generic title based on domain
          let title = domain.charAt(0).toUpperCase() + domain.slice(1);
          titleEl.textContent = title;

          // Create clickable wrapper for the entire preview
          const clickableWrapper = document.createElement("a");
          clickableWrapper.href = url;
          clickableWrapper.target = "_blank"; // Open in new tab
          clickableWrapper.rel = "noopener noreferrer"; // Security best practice
          clickableWrapper.className = "block w-full no-underline"; // Make it take full width and remove underline

          // Create medium-sized side-by-side preview
          const previewContainer = document.createElement("div");
          previewContainer.className =
            "flex rounded overflow-hidden border border-zinc-700 my-2 hover:border-blue-500 transition-colors duration-150";

          // Left side: Domain icon/image
          const iconContainer = document.createElement("div");
          iconContainer.className =
            "w-48 flex-shrink-0 bg-zinc-700 flex items-center justify-center";
          iconContainer.style.height = "96px"; // Fixed height

          // Different icon based on domain type
          let iconHtml = "";

          if (domain.includes("github")) {
            iconHtml = `
              <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-zinc-300">
                <path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"></path>
              </svg>`;
          } else if (domain.includes("linkedin") || url.includes("lnkd.in")) {
            iconHtml = `
              <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-zinc-300">
                <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z"></path>
                <rect x="2" y="9" width="4" height="12"></rect>
                <circle cx="4" cy="4" r="2"></circle>
              </svg>`;
          } else if (domain.includes("unsplash")) {
            iconHtml = `
              <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-zinc-300">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
                <circle cx="8.5" cy="8.5" r="1.5"></circle>
                <polyline points="21 15 16 10 5 21"></polyline>
              </svg>`;
          } else {
            // Default globe icon for websites
            iconHtml = `
              <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-zinc-300">
                <circle cx="12" cy="12" r="10"></circle>
                <line x1="2" y1="12" x2="22" y2="12"></line>
                <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"></path>
              </svg>`;
          }

          iconContainer.innerHTML = iconHtml;
          previewContainer.appendChild(iconContainer);

          // Right side: Content
          const contentContainer = document.createElement("div");
          contentContainer.className =
            "p-3 flex-1 bg-zinc-800 flex flex-col justify-center";

          // Get a more descriptive title if possible
          let description = "";
          if (domain.includes("github")) {
            description = "GitHub Repository";
          } else if (domain.includes("docs.")) {
            description = "Documentation";
          } else if (domain.includes("linkedin")) {
            description = "LinkedIn Post";
          } else if (domain.includes("unsplash")) {
            description = "Unsplash Image";
          }

          // Title element
          const titleElement = document.createElement("div");
          titleElement.className = "text-sm text-zinc-100 font-medium mb-1";
          titleElement.textContent = description || title;

          // Source info
          const sourceInfo = document.createElement("div");
          sourceInfo.className = "text-xs text-zinc-400";
          sourceInfo.textContent = domain;

          // URL display
          const urlDisplay = document.createElement("div");
          urlDisplay.className = "text-xs text-zinc-500 mt-1 truncate";
          urlDisplay.textContent = url;

          // Assemble content section
          contentContainer.appendChild(titleElement);
          contentContainer.appendChild(sourceInfo);
          contentContainer.appendChild(urlDisplay);
          previewContainer.appendChild(contentContainer);

          // Add the preview to the clickable wrapper
          clickableWrapper.appendChild(previewContainer);

          // Add the clickable wrapper to the panel
          previewPanel.appendChild(clickableWrapper);
        }
      }
    } catch (error) {
      console.error("Error in fetchLinkMetadata:", error);
    }
  };

  // Now let's update the Quote Reply component to handle dynamic height

  const isOverflowing = (element: HTMLElement | null): boolean => {
    if (!element) return false;
    return element.scrollHeight > element.clientHeight;
  };

  // This function will be used to auto-resize the quoted reply
  // Function to adjust quoted reply heights
  const adjustQuotedReplyHeight = (quoteElement: HTMLElement): void => {
    if (!quoteElement) return;

    // Get the content element (the div containing the comment text)
    const contentElement = quoteElement.querySelector("div");
    if (!contentElement) return;

    // First remove any fixed height that might be limiting it
    quoteElement.style.removeProperty("height");
    quoteElement.classList.remove("h-20");

    // Measure the content
    const contentHeight = contentElement.scrollHeight;

    // Check if content is long
    if (contentHeight > 80) {
      // For very long content, set a max height and ensure overflow works
      if (contentHeight > 160) {
        // Set a maximum height with scrolling
        quoteElement.style.maxHeight = "160px";
        quoteElement.style.overflow = "auto";

        // Add a fade indicator at the bottom to show there's more content
        const fadeIndicator = document.createElement("div");
        fadeIndicator.className =
          "absolute bottom-0 left-0 right-0 h-6 bg-gradient-to-t from-zinc-800 to-transparent pointer-events-none";

        // Only add the fade indicator if it doesn't already exist
        if (!quoteElement.querySelector(".from-zinc-800")) {
          quoteElement.appendChild(fadeIndicator);
        }
      } else {
        // For moderately long content, just set the exact height needed
        quoteElement.style.height = `${contentHeight + 24}px`; // Add padding
        quoteElement.style.overflow = "visible";
      }
    } else {
      // For short content, set a minimum height
      quoteElement.style.height = "auto";
      quoteElement.style.minHeight = "80px";
      quoteElement.style.overflow = "visible";
    }

    // Ensure the container has position relative for absolute positioning of fade indicator
    quoteElement.style.position = "relative";
  };

  const handleSuggestionClick = (user: any) => {
    if (!editorRef.current) return;

    try {
      const html = editorRef.current.innerHTML;
      const text = editorRef.current.textContent || "";

      const atIndex = text.lastIndexOf("@");

      if (atIndex === -1) return;
      const textBeforeAt = text.substring(0, atIndex);
      const textAfterAt = text.substring(atIndex + 1);
      const spaceIndex = textAfterAt.indexOf(" ");
      const query =
        spaceIndex > -1 ? textAfterAt.substring(0, spaceIndex) : textAfterAt;
      const textAfterQuery =
        spaceIndex > -1 ? textAfterAt.substring(spaceIndex) : "";

      const htmlBeforeAt = html.substring(0, html.lastIndexOf("@"));
      const mentionSpan = `<span class="bg-blue-500/20 text-blue-400 px-1 rounded" contenteditable="false">@${user.name}</span> `;

      editorRef.current.innerHTML = htmlBeforeAt + mentionSpan + textAfterQuery;
      setCommentInput(editorRef.current.innerHTML);
      const sanitizedEmail = user.email.replace(/\./g, "_");
      setTaggedUsers((prev) => {
        const exists = prev.some((u) => u.uid === user.uid);
        if (exists) return prev;
        return [
          ...prev,
          {
            name: user.name,
            uid: user.uid,
            tagemail: sanitizedEmail,
          },
        ];
      });

      // Hide suggestions
      setShowSuggestions(false);
      placeCursorAtEnd();
    } catch (error) {
      if (editorRef.current) {
        const mentionSpan = `<span class="bg-blue-500/20 text-blue-400 px-1 rounded" contenteditable="false">@${user.name}</span> `;
        editorRef.current.innerHTML += mentionSpan;
        setCommentInput(editorRef.current.innerHTML);
        placeCursorAtEnd();
        setShowSuggestions(false);
      }
    }
  };
  function placeCursorAtEnd() {
    if (!editorRef.current) return;

    editorRef.current.focus();

    // Create a range at the end of the editor
    const range = document.createRange();
    range.selectNodeContents(editorRef.current);
    range.collapse(false);

    // Apply the range to the selection
    const selection = window.getSelection();
    if (selection) {
      selection.removeAllRanges();
      selection.addRange(range);
    }
  }

  const handleEditComment = (commentId: string, currentText: string) => {
    // Create a temporary div to work with
    const tempDiv = document.createElement("div");
    tempDiv.innerHTML = currentText;

    // 1. Remove all link preview containers first
    const linkPreviews = tempDiv.querySelectorAll(".link-preview-container");
    linkPreviews.forEach((preview) => {
      preview.parentNode?.removeChild(preview);
    });

    // 2. Extract tagged users
    const mentions = tempDiv.querySelectorAll('span[contenteditable="false"]');
    const extractedTaggedUsers: {
      name: string;
      uid: string;
      tagemail: string;
    }[] = [];

    mentions.forEach((mention) => {
      const mentionText = mention.textContent || "";
      const username = mentionText.startsWith("@")
        ? mentionText.substring(1)
        : mentionText;

      const taggedUser = invitedUsers.find((user) => user.name === username);
      if (taggedUser) {
        const sanitizedEmail = taggedUser.email.replace(/\./g, "_");
        extractedTaggedUsers.push({
          name: taggedUser.name,
          uid: taggedUser.uid,
          tagemail: sanitizedEmail,
        });
      }

      // Replace mention with text
      const textNode = document.createTextNode("@" + username + " ");
      mention.parentNode?.replaceChild(textNode, mention);
    });

    // 3. Replace links with their text
    const links = tempDiv.querySelectorAll("a");
    links.forEach((link) => {
      if (link.textContent && link.href) {
        const textNode = document.createTextNode(link.textContent || "");
        link.parentNode?.replaceChild(textNode, link);
      }
    });

    // 4. Convert HTML to plain text with line breaks
    let plainText = tempDiv.innerHTML
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<div>/gi, "\n")
      .replace(/<\/div>/gi, "")
      .replace(/<p>/gi, "")
      .replace(/<\/p>/gi, "\n");

    // 5. Get the final plain text
    const textDiv = document.createElement("div");
    textDiv.innerHTML = plainText;

    // Set state
    setTaggedUsers(extractedTaggedUsers);
    setEditingCommentId(commentId);
    setEditCommentText(textDiv.textContent || "");
  };
  const handleEditTextareaKeyDown = (
    e: React.KeyboardEvent<HTMLTextAreaElement>
  ) => {
    // Check for @ symbol typing
    if (e.key === "@") {
      setShowEditSuggestions(true);
      setEditMentionQuery("");
      setEditFilteredSuggestions(invitedUsers);
    }

    // Handle navigation in the suggestion dropdown
    if (showEditSuggestions && editFilteredSuggestions.length > 0) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();

        const items = editSuggestionRef.current?.querySelectorAll("li");
        if (!items || items.length === 0) return;

        const currentFocusedIndex = Array.from(items).findIndex(
          (item) => item.getAttribute("data-focused") === "true"
        );

        // Clear current focus
        items.forEach((item) => {
          item.classList.remove("bg-zinc-700");
          item.removeAttribute("data-focused");
        });

        // Determine new focus index
        let newIndex;
        if (e.key === "ArrowDown") {
          newIndex =
            currentFocusedIndex < 0 || currentFocusedIndex === items.length - 1
              ? 0
              : currentFocusedIndex + 1;
        } else {
          newIndex =
            currentFocusedIndex <= 0
              ? items.length - 1
              : currentFocusedIndex - 1;
        }

        // Set new focus
        if (items[newIndex]) {
          items[newIndex].classList.add("bg-zinc-700");
          items[newIndex].setAttribute("data-focused", "true");
          items[newIndex].scrollIntoView({ block: "nearest" });
        }
      } else if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();

        const focusedItem = editSuggestionRef.current?.querySelector(
          'li[data-focused="true"]'
        );
        if (focusedItem) {
          const userIndex = Array.from(
            editSuggestionRef.current?.querySelectorAll("li") || []
          ).indexOf(focusedItem as HTMLLIElement);

          if (userIndex >= 0 && userIndex < editFilteredSuggestions.length) {
            handleEditSuggestionClick(editFilteredSuggestions[userIndex]);
          }
        } else if (editFilteredSuggestions.length > 0) {
          handleEditSuggestionClick(editFilteredSuggestions[0]);
        }
      } else if (e.key === "Escape") {
        setShowEditSuggestions(false);
      }
    }
  };

  // Add function to handle edit textarea input for filtering suggestions
  const handleEditTextareaInput = (
    e: React.ChangeEvent<HTMLTextAreaElement>
  ) => {
    setEditCommentText(e.target.value);

    const textarea = e.target as HTMLTextAreaElement;
    const text = textarea.value;
    const cursorPosition = e.target.selectionStart || 0;

    // Find the last @ before the cursor

    const textBeforeCursor = text.substring(0, cursorPosition);
    const lastAtIndex = textBeforeCursor.lastIndexOf("@");

    if (lastAtIndex !== -1) {
      // Get the text between @ and cursor
      const query = textBeforeCursor.substring(lastAtIndex + 1);

      // If there's a space after @, don't show suggestions
      if (!query.includes(" ")) {
        setEditMentionQuery(query);

        // Filter users whose names contain the query
        if (query) {
          const matchedUsers = invitedUsers.filter((user) =>
            user.name.toLowerCase().includes(query.toLowerCase())
          );
          setEditFilteredSuggestions(matchedUsers);
          setShowEditSuggestions(true);
        } else {
          setEditFilteredSuggestions(invitedUsers);
          setShowEditSuggestions(true);
        }
        return;
      }
    }

    setShowEditSuggestions(false);
    updateEditLinkPreviews(textarea);
  };
  function updateEditLinkPreviews(textarea: HTMLTextAreaElement) {
    const urlRegex = /(https?:\/\/|www\.)[^\s<>"']+\.[^\s<>"']+/g;
    const text = textarea.value;

    // Find all URLs in the text
    const urls: string[] = [];
    let match;

    // Reset regex before using
    urlRegex.lastIndex = 0;

    while ((match = urlRegex.exec(text)) !== null) {
      const url = match[0];
      const fullUrl = url.startsWith("www.") ? `https://${url}` : url;
      urls.push(fullUrl);
    }

    // Get or create the link preview container
    let previewContainer = document.getElementById(
      `edit-link-preview-${editingCommentId}`
    );

    if (!previewContainer) {
      previewContainer = document.createElement("div");
      previewContainer.id = `edit-link-preview-${editingCommentId}`;
      previewContainer.className = "mt-2 space-y-2";

      // Insert after the textarea
      const textareaParent = textarea.parentNode;
      if (textareaParent) {
        if (textareaParent.nextSibling) {
          textareaParent.parentNode?.insertBefore(
            previewContainer,
            textareaParent.nextSibling
          );
        } else {
          textareaParent.parentNode?.appendChild(previewContainer);
        }
      }
    }

    // Clear existing previews
    previewContainer.innerHTML = "";

    // Create preview elements for each URL
    urls.forEach((url) => {
      const previewItem = document.createElement("div");
      previewItem.className =
        "flex items-center gap-2 p-2 bg-zinc-800 rounded-md text-xs";

      // Create link icon
      const icon = document.createElement("div");
      icon.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="text-blue-400"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>`;

      // Create link text
      const linkText = document.createElement("a");
      linkText.href = url;
      linkText.target = "_blank";
      linkText.rel = "noopener noreferrer";
      linkText.className = "text-blue-400 hover:underline truncate";
      linkText.textContent = url;

      // Assemble preview
      previewItem.appendChild(icon);
      previewItem.appendChild(linkText);
      previewContainer?.appendChild(previewItem);
    });

    // Hide container if no URLs
    if (urls.length === 0 && previewContainer) {
      previewContainer.innerHTML = "";
    }
  }

  // Add function to handle suggestion click in edit mode
  const handleEditSuggestionClick = (user: any) => {
    const textarea = document.querySelector<HTMLTextAreaElement>(
      'textarea[data-edit-id="' + editingCommentId + '"]'
    );
    if (!textarea) return;

    const text = textarea.value;
    const cursorPos = textarea.selectionStart || 0;

    // Find the position of the @ symbol
    const textBeforeCursor = text.substring(0, cursorPos);
    const lastAtIndex = textBeforeCursor.lastIndexOf("@");

    if (lastAtIndex === -1) return;

    // Replace the @query with @username
    const textBefore = text.substring(0, lastAtIndex);
    const textAfter = text.substring(cursorPos);
    const newText = textBefore + "@" + user.name + " " + textAfter;

    // Update the state
    setEditCommentText(newText);

    // Add to tagged users
    const sanitizedEmail = user.email.replace(/\./g, "_");
    setTaggedUsers((prev) => {
      const exists = prev.some((u) => u.uid === user.uid);
      if (exists) return prev;
      return [
        ...prev,
        {
          name: user.name,
          uid: user.uid,
          tagemail: sanitizedEmail,
        },
      ];
    });

    // Hide suggestions
    setShowEditSuggestions(false);

    // Set focus back to textarea and place cursor after the mention
    setTimeout(() => {
      if (textarea) {
        textarea.focus();
        const newCursorPos = lastAtIndex + user.name.length + 2; // +2 for @ and space
        textarea.setSelectionRange(newCursorPos, newCursorPos);
      }
    }, 0);
  };

  const saveEditedComment = async (commentId: string) => {
    if (!editCommentText.trim()) return;

    try {
      const commentPath = `post/${CategoryID}/${forumID}/${PostID}/replies/${commentId}`;
      const commentRef = ref(database, commentPath);

      // 1. Create a temporary div to process the content
      const tempDiv = document.createElement("div");

      // 2. Process the text, looking for URLs and mentions
      const urlRegex = /(https?:\/\/|www\.)[^\s<>]+\.[^\s<>]+/g;
      const mentionRegex = /@(\w+)/g;

      // Split by newlines to preserve structure
      const lines = editCommentText.split("\n");

      // Process each line separately
      lines.forEach((line, index) => {
        if (index > 0) {
          // Add a <br> for line breaks, but only between lines (not at end)
          tempDiv.appendChild(document.createElement("br"));
        }

        if (line.trim() === "") {
          // Skip empty lines - they're represented by the <br> we just added
          return;
        }

        // Process the line for URLs and mentions
        let lastProcessedPosition = 0;

        // First try to find all matches (URLs and mentions)
        const urlMatches = [...line.matchAll(urlRegex)];
        const mentionMatches = [...line.matchAll(mentionRegex)];

        // Combine and sort all matches by their position
        const allMatches = [
          ...urlMatches.map((match) => ({ type: "url", match })),
          ...mentionMatches.map((match) => ({ type: "mention", match })),
        ].sort((a, b) => a.match.index! - b.match.index!);

        for (const { type, match } of allMatches) {
          const matchStart = match.index!;
          const matchEnd = matchStart + match[0].length;

          // Add text before this match
          if (matchStart > lastProcessedPosition) {
            const textBefore = line.substring(
              lastProcessedPosition,
              matchStart
            );
            tempDiv.appendChild(document.createTextNode(textBefore));
          }

          if (type === "url") {
            // Create link element
            const url = match[0];
            const fullUrl = url.startsWith("www.") ? `https://${url}` : url;

            const link = document.createElement("a");
            link.href = fullUrl;
            link.textContent = url;
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.className = "text-blue-400 hover:underline";

            tempDiv.appendChild(link);
          } else if (type === "mention") {
            const username = match[1];
            const taggedUser = taggedUsers.find(
              (user) => user.name === username
            );

            if (taggedUser) {
              const mentionSpan = document.createElement("span");
              mentionSpan.className =
                "bg-blue-500/20 text-blue-400 px-1 rounded";
              mentionSpan.setAttribute("contenteditable", "false");
              mentionSpan.textContent = `@${username}`;
              tempDiv.appendChild(mentionSpan);
            } else {
              // Just add as regular text if user not found
              tempDiv.appendChild(document.createTextNode(match[0]));
            }
          }

          lastProcessedPosition = matchEnd;
        }

        // Add any remaining text after the last match
        if (lastProcessedPosition < line.length) {
          const textAfter = line.substring(lastProcessedPosition);
          tempDiv.appendChild(document.createTextNode(textAfter));
        }
      });

      // 3. Get the processed HTML
      const formattedComment = tempDiv.innerHTML;

      // 4. Encrypt and save
      const { encryptObject } = await import("@/app/utils/encryption");

      const updatedComment = {
        comment: formattedComment,
        edited: true,
        editedAt: serverTimestamp(),
      };

      const encryptedComment = await encryptObject(updatedComment);

      await update(commentRef, {
        ...encryptedComment,
        editedAt: serverTimestamp(),
      });

      // 5. Send notifications for mentions
      const uniqueTagged = taggedUsers.filter(
        (value, index, self) =>
          index === self.findIndex((t) => t.uid === value.uid)
      );

      const userProfileImage = currentUser?.photoURL || "/default-avatar.png";
      const userName = currentUser?.displayName || "Anonymous";

      for (const tagged of uniqueTagged) {
        if (formattedComment.includes(tagged.name)) {
          const notificationRef = ref(
            database,
            `notifications/${tagged.tagemail}`
          );
          const newNotification = {
            type: "mention",
            fromUser: userName,
            fromUserId: currentUserID,
            fromUserImage: userProfileImage,
            postId: PostID,
            forumId: forumID,
            categoryId: CategoryID,
            commentID: commentId,
            timestamp: serverTimestamp(),
            message: `mentioned you in a comment.`,
            read: false,
            postTitle: currentPostDecrypted?.title || "Unknown Post",
            commentText: formattedComment
              .replace(/<[^>]*>/g, "")
              .substring(0, 150),
          };
          await push(notificationRef, newNotification);
        }
      }
      const previewContainer = document.getElementById(
        `edit-link-preview-${commentId}`
      );
      if (previewContainer) {
        previewContainer.parentNode?.removeChild(previewContainer);
      }
      // Reset editing state
      setEditingCommentId(null);
      setEditCommentText("");
      setTaggedUsers([]);
    } catch (error) {
      console.error("Error updating comment:", error);
    }
  };
  const handleDeleteComment = (commentId: string) => {
    setCommentToDelete(commentId);
    setIsDeleteModalOpen(true);
  };
  const confirmDeleteComment = async () => {
    if (!commentToDelete) return;

    try {
      const commentPath = `post/${CategoryID}/${forumID}/${PostID}/replies/${commentToDelete}`;
      const commentRef = ref(database, commentPath);

      // Remove from Firebase - this will trigger our onValue listener
      // which will then update all connected clients
      await remove(commentRef);

      // Reset state
      setCommentToDelete(null);
      setIsDeleteModalOpen(false);
    } catch (error) {
      console.error("Error deleting comment:", error);
    }
  };

  const [openReportMenuId, setOpenReportMenuId] = useState<string | null>(null);
  const reportMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement;
      if (
        !target.closest(".report-dropdown") &&
        !target.closest(".report-button")
      ) {
        setOpenReportMenuId(null);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleReportReasonClick = async (
    event: React.MouseEvent,
    type: "post" | "comment",
    itemId: string,
    content: string,
    reason: string
  ) => {
    // Prevent event propagation to stop the click from bubbling up
    // This prevents the click-outside handler from closing the dropdown
    event.stopPropagation();

    // Process the report
    try {
      await handleReport(type, itemId, content, reason);

      // Show feedback to user
      if (userType === "ADMIN") {
        showReportDialog(
          "Report Submitted",
          `This ${type} has been reported as "${reason}" and has been removed since you have admin privileges.`,
          "success"
        );
      } else {
        showReportDialog(
          "Report Submitted",
          `Thank you for reporting this ${type}. Our moderators have been notified and will review it shortly.`,
          "success"
        );
      }

      // Close the menu
      setOpenReportMenuId(null);
    } catch (error) {
      console.error("Error submitting report:", error);
      showReportDialog(
        "Error",
        "There was an error submitting your report. Please try again.",
        "error"
      );
    }
  };

  const incrementUniqueView = async (
    categoryId: string,
    forumId: string,
    postId: string
  ) => {
    if (!currentUserID || !categoryId || !forumId || !postId) return;

    try {
      console.log("Attempting to increment view count...");

      // References to Firebase paths
      const viewedByRef = ref(
        database,
        `post/${categoryId}/${forumId}/${postId}/views/viewedBy/${currentUserID}`
      );
      const countRef = ref(
        database,
        `post/${categoryId}/${forumId}/${postId}/views/count`
      );

      // Check if the user has already viewed this post
      const hasViewed = await get(viewedByRef);

      if (!hasViewed.exists()) {
        console.log("User has not viewed post before, incrementing count...");

        // Mark user as having viewed by setting their ID in viewedBy
        await update(
          ref(database, `post/${categoryId}/${forumId}/${postId}/views`),
          {
            [`viewedBy/${currentUserID}`]: true,
          }
        );

        // Increment view count using a transaction to prevent race conditions
        await runTransaction(countRef, (currentCount) => {
          console.log("Current view count:", currentCount || 0);
          return (currentCount || 0) + 1;
        });

        // Also update the cache for real-time UI updates
        const postsCacheKey = `posts_${categoryId}_${forumId}`;
        const cachedPosts = await getCache(postsCacheKey);

        if (cachedPosts && cachedPosts[postId]) {
          // Initialize views object if it doesn't exist
          if (!cachedPosts[postId].views) {
            cachedPosts[postId].views = {
              count: 1,
              viewedBy: { [currentUserID]: true },
            };
          } else {
            // Increment count
            cachedPosts[postId].views.count =
              (cachedPosts[postId].views.count || 0) + 1;

            // Initialize viewedBy if it doesn't exist
            if (!cachedPosts[postId].views.viewedBy) {
              cachedPosts[postId].views.viewedBy = {};
            }

            // Add current user to viewedBy
            cachedPosts[postId].views.viewedBy[currentUserID] = true;
          }

          // Update cache
          await setCache(postsCacheKey, cachedPosts);
        }

        console.log("View count incremented successfully");
      } else {
        console.log("User has already viewed this post");
      }
    } catch (error) {
      console.error("Error incrementing view count:", error);
    }
  };

  const editorRef = useRef<HTMLDivElement>(null);
  function applyCommand(
    p0: string,
    p1: string,
    command: "bold" | "italic" | "strikeThrough" | "code" | "link"
  ) {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return;

    const range = selection.getRangeAt(0);
    const selectedText = selection.toString();

    if (!selectedText) return;

    if (command === "link") {
      const url = prompt("Enter URL:");
      if (!url) return;
      const a = document.createElement("a");
      a.href = url;
      a.textContent = selectedText;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      range.deleteContents();
      range.insertNode(a);
      moveCaretAfter(a);
      handleEditorInput();
      return;
    }

    let tag: keyof HTMLElementTagNameMap;
    switch (command) {
      case "bold":
        tag = "strong";
        break;
      case "italic":
        tag = "em";
        break;
      case "strikeThrough":
        tag = "s";
        break;
      case "code":
        tag = "code";
        break;
      default:
        return;
    }

    range.deleteContents();
    const el = document.createElement(tag);
    el.textContent = selectedText;
    range.insertNode(el);
    moveCaretAfter(el);
    handleEditorInput();
  }

  function moveCaretAfter(node: Node) {
    const range = document.createRange();
    const sel = window.getSelection();
    range.setStartAfter(node);
    range.collapse(true);
    sel?.removeAllRanges();
    sel?.addRange(range);
  }

  function handleEditorInput() {
    if (!editorRef.current) return;

    const html = editorRef.current.innerHTML;
    setCommentInput(html); // Store raw HTML
    highlightLinksInEditor(editorRef.current);
    // Check for @ mentions
    const text = editorRef.current.textContent || "";
    const atIndex = text.lastIndexOf("@");

    if (atIndex !== -1) {
      const query = text.substring(atIndex + 1).trim();
      setMentionQuery(query);

      if (query) {
        // Filter users whose names contain the query
        const matchedUsers = invitedUsers.filter((user) =>
          user.name.toLowerCase().includes(query.toLowerCase())
        );
        setFilteredSuggestions(matchedUsers);
        setShowSuggestions(true);
        if (matchedUsers.length > 0) {
          // After the suggestions are rendered, focus on the first matched item
          setTimeout(() => {
            const suggestionsDiv = suggestionRef.current;
            if (suggestionsDiv) {
              const firstMatchedItem = suggestionsDiv.querySelector("li");
              if (firstMatchedItem) {
                firstMatchedItem.classList.add("bg-zinc-700"); // Highlight the first item
                firstMatchedItem.setAttribute("data-focused", "true");
                firstMatchedItem.scrollIntoView({ block: "nearest" });
              }
            }
          }, 10);
        }
      } else {
        // Show all users when just @ is typed
        setFilteredSuggestions(
          invitedUsers.filter((user) => user.status === "Joined")
        );
        setShowSuggestions(true);
      }
    } else {
      setShowSuggestions(false);
    }
  }
  function highlightLinksInEditor(editor: HTMLDivElement) {
    // Use a debounce mechanism to prevent too frequent updates
    if ((editor as any)._linkProcessingTimeout) {
      clearTimeout((editor as any)._linkProcessingTimeout);
    }

    // Set a timeout to process links after a short delay
    (editor as any)._linkProcessingTimeout = setTimeout(() => {
      const urlRegex = /(https?:\/\/|www\.)[^\s<>"']+\.[^\s<>"']+/g;
      const html = editor.innerHTML;

      // Skip if we're in the middle of editing a link
      if (html.includes("<a href=") && !html.includes("</a>")) return;

      // Skip if the user is actively selecting text (to prevent disruption)
      const selection = window.getSelection();
      if (selection && selection.rangeCount > 0 && !selection.isCollapsed)
        return;

      // Parse the HTML into a DOM tree we can work with
      const tempDiv = document.createElement("div");
      tempDiv.innerHTML = html;

      // Track if we're currently inside a contenteditable="false" element
      let inNonEditableElement = false;

      // We need to process text nodes, so get all nodes
      const walker = document.createTreeWalker(
        tempDiv,
        NodeFilter.SHOW_ALL,
        null
      );

      // Collect all text nodes that need processing
      const textNodes: { node: Text; parent: Node }[] = [];
      let currentNode;

      while ((currentNode = walker.nextNode())) {
        // Check if we're entering or leaving a non-editable element
        if (currentNode.nodeType === Node.ELEMENT_NODE) {
          const element = currentNode as Element;
          if (element.getAttribute("contenteditable") === "false") {
            inNonEditableElement = true;
            continue;
          } else if (element.nodeName === "/SPAN") {
            inNonEditableElement = false;
          }
        }

        // Skip processing text inside non-editable elements (like mentions)
        if (inNonEditableElement) continue;

        if (
          currentNode.nodeType === Node.TEXT_NODE &&
          currentNode.textContent &&
          urlRegex.test(currentNode.textContent)
        ) {
          // Skip text nodes that are children of links already
          let parent = currentNode.parentNode;
          let isInLink = false;

          while (parent) {
            if (parent.nodeName === "A") {
              isInLink = true;
              break;
            }
            parent = parent.parentNode;
          }

          if (!isInLink) {
            textNodes.push({
              node: currentNode as Text,
              parent: currentNode.parentNode as Node,
            });
          }
        }
      }

      // Only proceed if we have text nodes to process and if the content has changed
      if (
        textNodes.length === 0 ||
        (editor as any)._lastProcessedContent === html
      ) {
        return;
      }

      // Mark this content as processed to avoid unnecessary reruns
      (editor as any)._lastProcessedContent = html;

      // Process each text node containing URLs
      let hasChanges = false;

      textNodes.forEach(({ node, parent }) => {
        const text = node.textContent || "";
        const fragments: (string | HTMLElement)[] = [];

        let lastIndex = 0;
        let match;

        // Reset regex before using
        urlRegex.lastIndex = 0;

        while ((match = urlRegex.exec(text)) !== null) {
          // Add text before the match
          if (match.index > lastIndex) {
            fragments.push(text.substring(lastIndex, match.index));
          }

          // Create link element
          const url = match[0];
          const fullUrl = url.startsWith("www.") ? `https://${url}` : url;

          const link = document.createElement("a");
          link.href = fullUrl;
          link.textContent = url;
          link.target = "_blank";
          link.rel = "noopener noreferrer";
          link.className = "text-blue-400 hover:underline";
          fragments.push(link);
          hasChanges = true;

          lastIndex = match.index + url.length;
        }

        // Add any remaining text
        if (lastIndex < text.length) {
          fragments.push(text.substring(lastIndex));
        }

        // Only replace if we have multiple fragments (meaning we found URLs)
        if (fragments.length > 1) {
          // Remove the original node
          parent.removeChild(node);

          // Insert fragments
          fragments.forEach((fragment) => {
            if (typeof fragment === "string") {
              parent.appendChild(document.createTextNode(fragment));
            } else {
              parent.appendChild(fragment);
            }
          });
        }
      });

      // Only update if changes were made, to avoid cursor position issues
      if (hasChanges) {
        // Save cursor position
        let savedSelection = null;
        if (selection && selection.rangeCount > 0) {
          savedSelection = saveSelection(editor);
        }

        // Update HTML
        editor.innerHTML = tempDiv.innerHTML;

        // Try to restore cursor position using the saved selection
        if (savedSelection) {
          restoreSelection(editor, savedSelection);
        }
      }
    }, 300); // Only process after 300ms of inactivity to prevent flickering
  }
  function saveSelection(containerEl: HTMLElement) {
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return null;

    const range = selection.getRangeAt(0);
    const preSelectionRange = range.cloneRange();
    preSelectionRange.selectNodeContents(containerEl);
    preSelectionRange.setEnd(range.startContainer, range.startOffset);
    const start = preSelectionRange.toString().length;

    return {
      start: start,
      end: start + range.toString().length,
      text: range.toString(),
    };
  }

  function restoreSelection(
    containerEl: HTMLElement,
    savedSel: { start: number; end: number; text: string }
  ) {
    if (!savedSel) return;

    const selection = window.getSelection();
    if (!selection) return;

    let charIndex = 0;
    const range = document.createRange();
    range.setStart(containerEl, 0);
    range.collapse(true);

    const nodeStack: Node[] = [containerEl];
    let node;
    let foundStart = false;
    let foundEnd = false;

    // Find start and end points by walking through DOM nodes
    while (!foundEnd && (node = nodeStack.pop())) {
      if (node.nodeType === Node.TEXT_NODE) {
        const nextCharIndex = charIndex + (node.textContent?.length || 0);

        if (
          !foundStart &&
          savedSel.start >= charIndex &&
          savedSel.start <= nextCharIndex
        ) {
          range.setStart(node, savedSel.start - charIndex);
          foundStart = true;
        }

        if (
          foundStart &&
          savedSel.end >= charIndex &&
          savedSel.end <= nextCharIndex
        ) {
          range.setEnd(node, savedSel.end - charIndex);
          foundEnd = true;
        }

        charIndex = nextCharIndex;
      } else {
        let i = node.childNodes.length;
        while (i--) {
          nodeStack.push(node.childNodes[i]);
        }
      }
    }

    // Apply the range to the selection
    selection.removeAllRanges();
    selection.addRange(range);
  }
  function handleEditorKeyDown(e: React.KeyboardEvent) {
    if (showSuggestions && filteredSuggestions.length > 0) {
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault(); // Prevent cursor movement in the editor

        const suggestionsDiv = suggestionRef.current;
        if (!suggestionsDiv) return;

        const items = Array.from(suggestionsDiv.querySelectorAll("li"));
        const currentFocusedIndex = items.findIndex(
          (item) => item.getAttribute("data-focused") === "true"
        );

        // Clear current focus
        items.forEach((item) => {
          item.classList.remove("bg-zinc-700");
          item.removeAttribute("data-focused");
        });

        // Determine new focus index
        let newIndex;
        if (e.key === "ArrowDown") {
          newIndex =
            currentFocusedIndex < 0 || currentFocusedIndex === items.length - 1
              ? 0
              : currentFocusedIndex + 1;
        } else {
          // ArrowUp
          newIndex =
            currentFocusedIndex <= 0
              ? items.length - 1
              : currentFocusedIndex - 1;
        }

        // Set new focus
        if (items[newIndex]) {
          items[newIndex].classList.add("bg-zinc-700");
          items[newIndex].setAttribute("data-focused", "true");
          items[newIndex].scrollIntoView({ block: "nearest" });
        }
      } else if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();

        const suggestionsDiv = suggestionRef.current;
        if (!suggestionsDiv) return;

        const focusedItem = suggestionsDiv.querySelector(
          'li[data-focused="true"]'
        );
        if (focusedItem) {
          // Find the user data for this item
          const userIndex = Array.from(
            suggestionsDiv.querySelectorAll("li")
          ).indexOf(focusedItem as HTMLLIElement);
          if (userIndex >= 0 && userIndex < filteredSuggestions.length) {
            handleSuggestionClick(filteredSuggestions[userIndex]);
          }
        } else {
          // If no item is focused but there are suggestions, select the first one
          if (filteredSuggestions.length > 0) {
            handleSuggestionClick(filteredSuggestions[0]);
          } else {
            // No suggestions available, submit the form
            handleSubmit();
          }
        }
      } else if (e.key === "Escape") {
        setShowSuggestions(false);
      }
    } else if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  }

  const handleReport = async (
    type: "post" | "comment",
    itemId: string,
    content: string,
    reason: string
  ) => {
    if (!currentUserID) {
      console.error("Cannot report: User not logged in");
      return;
    }
    // Get the current user's profile image and name
    const userProfileImage = currentUser?.photoURL || "/default-avatar.png";
    const userName = currentUser?.displayName || "Anonymous";
    // const usType = sessionStorage.getItem("userType");
    const usType = localStorage.getItem("userTYPE");

    setUserType(usType);
    const reportData = {
      type,
      itemId,
      content: content.substring(0, 500),
      reason,
      reportedBy: userName,
      reporterId: currentUserID,
      reporterImage: userProfileImage, // Add the user's profile image
      postId: PostID,
      forumId: forumID,
      categoryId: CategoryID,
      timestamp: serverTimestamp(),
      ...(type === "comment" && { commentID: itemId }),
      // Include post title for better context in notifications
      postTitle: currentPostDecrypted?.title || "Unknown Post",
    };
    // Save report to Firebase
    await push(ref(database, `reports`), reportData);
    // Check if the user is an admin
    if (userType === "ADMIN") {
      // Admin: Delete post or comment immediately
      if (type === "post") {
        await remove(ref(database, `post/${CategoryID}/${forumID}/${PostID}`));
      } else if (type === "comment") {
        await remove(
          ref(
            database,
            `post/${CategoryID}/${forumID}/${PostID}/replies/${itemId}`
          )
        );
      }
    } else {
      // Non-admin: Send notification to admin
      const adminRef = ref(database, "invitedUsers");
      const adminsSnapshot = await get(adminRef);

      if (adminsSnapshot.exists()) {
        const adminsData = adminsSnapshot.val();
        const adminEmails = Object.entries(adminsData)
          .filter(([key, value]: [string, any]) => value.type === "ADMIN")
          .map(([key, value]: [string, any]) => value.email);

        // Send notifications to all admins
        for (const adminEmail of adminEmails) {
          const adminNotificationRef = ref(
            database,
            `notifications/${adminEmail.replace(/\./g, "_")}`
          );  
          let cleaned = content
          .replace(/&nbsp;/g, ' ')   // Replace non-breaking spaces with regular spaces
          .replace(/&amp;/g, '&')    // Replace &amp; with &
          .replace(/&lt;/g, '<')     // Replace &lt; with <
          .replace(/&gt;/g, '>')     // Replace &gt; with >
          .replace(/&quot;/g, '"')   // Replace &quot; with "
          .replace(/&#039;/g, "'");  // Replace &#039; with '
        
        // Step 4: Handle multiple spaces and trim
        cleaned = cleaned.replace(/\s+/g, ' ').trim();

          const newNotification = {
            type: "report",
            fromUser: userName,
            fromUserId: currentUserID,
            fromUserImage: userProfileImage, // Add the user's profile image to the notification
            postId: PostID,
            forumId: forumID,
            categoryId: CategoryID,
            commentID: type === "comment" ? itemId : null,
            reason,
            timestamp: serverTimestamp(),
            message: `reported a ${type}.`,
            postTitle: currentPostDecrypted?.title || "Unknown Post",
            read: false,
            commentText: cleaned.replace(/<[^>]*>/g, "")
            .substring(0, 150),
          };

          await push(adminNotificationRef, newNotification);
        }
      }
    }
  };

  const postPath = `post/${CategoryID}/${forumID}/${PostID}`;
  const repliesPath = `post/${CategoryID}/${forumID}/${PostID}/replies`;

  const { data: postData, loading: loadingPost } = useFirebaseData(postPath);
  const { data: repliesData, loading: loadingReplies } =
    useFirebaseData(repliesPath);

  useEffect(() => {
    const processData = async () => {
      // ✅ FIX: Check for required route params
      if (!CategoryID || !forumID || !PostID) {
        setLoading(false);
        return;
      }

      // ✅ FIX: Wait for session to be ready before setting up listeners
      if (sessionLoading) {
        console.log('⏳ Waiting for session to initialize...');
        return; // Don't set loading to false, keep waiting
      }

      // ✅ FIX: Now we know session is ready, check if we have a user
      if (!currentUserID) {
        console.log('⚠️ No authenticated user found');
        setLoading(false);
        return;
      }

      console.log('✅ Session ready, setting up post listeners for user:', currentUserID);

      // Set up real-time listener for post data
      const postRef = ref(database, `post/${CategoryID}/${forumID}/${PostID}`);
      const repliesRef = ref(
        database,
        `post/${CategoryID}/${forumID}/${PostID}/replies`
      );

      // Listen for changes to the post
      const unsubscribePost = onValue(postRef, async (snapshot) => {
        if (snapshot.exists()) {
          const postData = snapshot.val();
          setCurrentPost({ postId: PostID, ...postData });
          setCurrentPostDecrypted(
            await decryptObject({ postId: PostID, ...postData })
          );
          setAttachmentData(postData.attachment);
          setLikesCount(
            postData.likes ? Object.keys(postData.likes).length : 0
          );
          setHasLiked(
            currentUserID ? !!postData.likes?.[currentUserID] : false
          );
        } else {
          // ✅ Post doesn't exist
          console.log('❌ Post not found');
          setLoading(false);
        }
      });

      // Listen for changes to replies in real-time
      const unsubscribeReplies = onValue(repliesRef, async (snapshot) => {
        if (snapshot.exists()) {
          const repliesData = snapshot.val();

          const initialReplies = Object.entries(repliesData).map(
            ([key, value]: any) => {
              // Extract the timestamp - this will now be the server timestamp
              const timestamp = value.timestamp;
              const isPending = value._pendingServerTimestamp === true;
              // Process it through our helper function
              return {
                id: key,
                ...value,
                // Pass the raw timestamp directly - we'll format it properly in the UI
                timestamp: timestamp,
                // Flag for UI to show "Posting..." for comments still waiting for their timestamp
                isPending: isPending,
              };
            }
          );
          // Update cache with latest data from Firebase
          await setCache(
            `post/${CategoryID}/${forumID}/${PostID}/replies`,
            repliesData
          );

          // Decrypt replies for UI display
          const decryptedReplies = await Promise.all(
            initialReplies.map(async (reply) => ({
              ...reply,
              ...(await decryptObject(reply)),
            }))
          );

          setReplies(initialReplies);
          setRepliesDecrypted(sortReplies(decryptedReplies, commentFilter));
          setReplyLikes(mapReplyLikes(initialReplies, currentUserID));
          setUserLikedReplies(
            mapUserLikedReplies(initialReplies, currentUserID)
          );
          setLoading(false);
        } else {
          // If there are no replies, set empty arrays
          setReplies([]);
          setRepliesDecrypted([]);
          setReplyLikes({});
          setUserLikedReplies({});

          await setCache(`post/${CategoryID}/${forumID}/${PostID}/replies`, {});
          setLoading(false);
        }
      });

      // Cleanup function to remove all listeners when component unmounts
      return () => {
        unsubscribePost();
        unsubscribeReplies();
      };
    };

    processData();
  }, [
    CategoryID,
    forumID,
    PostID,
    currentUserID,
    sessionLoading, // ✅ FIX: Added sessionLoading to re-run when session is ready
    commentFilter,
    // ✅ FIX: Removed currentPost?.userID from dependencies to prevent infinite loop
  ]);

  useEffect(() => {
    const syncCacheWithServer = async () => {
      if (!CategoryID || !forumID || !PostID) return;

      try {
        // Get current cache
        const cachedReplies = await getCache(
          `post/${CategoryID}/${forumID}/${PostID}/replies`
        );

        // Check if we have any pending server timestamps in the cache
        const hasPendingTimestamps =
          cachedReplies &&
          Object.values(cachedReplies).some(
            (reply: any) => reply._pendingServerTimestamp === true
          );

        // If we have pending timestamps, force a refresh from the server
        if (hasPendingTimestamps) {
          console.log(
            "Found pending timestamps in cache, syncing with server..."
          );
          const repliesRef = ref(
            database,
            `post/${CategoryID}/${forumID}/${PostID}/replies`
          );
          const snapshot = await get(repliesRef);

          if (snapshot.exists()) {
            // Update cache with server data
            await setCache(
              `post/${CategoryID}/${forumID}/${PostID}/replies`,
              snapshot.val()
            );
          }
        }
      } catch (error) {
        console.error("Error syncing cache with server:", error);
      }
    };

    syncCacheWithServer();
  }, [CategoryID, forumID, PostID]);
  useEffect(() => {
    // Only increment view when post data is loaded and we have the current user
    if (
      currentPostDecrypted &&
      currentUserID &&
      CategoryID &&
      forumID &&
      PostID
    ) {
      // Call the view incrementing function
      incrementUniqueView(CategoryID, forumID, PostID);
    }
  }, [currentPostDecrypted, currentUserID, CategoryID, forumID, PostID]);



  // Helper functions (sortReplies, mapReplyLikes, mapUserLikedReplies) remain the same
  const sortReplies = (replies: any[], filter: string) => {
    let sorted = [...replies];

    const getTimestampValue = (reply: any) => {
      // For pending comments, always put them at the top or bottom depending on filter
      if (reply.isPending) {
        return filter === "newest" ? Date.now() + 1000000 : 0;
      }

      // Try to get an actual timestamp value
      const date = getTimestampFromServerValue(reply.timestamp);
      if (date) return date.getTime();

      // Fallback to older date formats
      if (reply.date && reply.time) {
        try {
          return new Date(`${reply.date}T${reply.time}:00Z`).getTime();
        } catch (e) {
          return 0;
        }
      }

      return 0; // Default value
    };

    if (filter === "newest") {
      sorted.sort((a, b) => getTimestampValue(b) - getTimestampValue(a));
    } else if (filter === "oldest") {
      sorted.sort((a, b) => getTimestampValue(a) - getTimestampValue(b));
    } else if (filter === "mostLiked") {
      sorted.sort(
        (a, b) =>
          Object.keys(b.likes || {}).length - Object.keys(a.likes || {}).length
      );
    }

    return sorted;
  };

  // Helper functions (sortReplies, mapReplyLikes, mapUserLikedReplies) remain the same
  const mapReplyLikes = (replies: any[], currentUserID: string | undefined) => {
    const likes: Record<string, number> = {};
    replies.forEach((reply) => {
      likes[reply.id] = Object.keys(reply.likes || {}).length;
    });
    return likes;
  };

  const mapUserLikedReplies = (
    replies: any[],
    currentUserID: string | undefined
  ) => {
    const liked: Record<string, boolean> = {};
    replies.forEach((reply) => {
      liked[reply.id] = currentUserID ? !!reply.likes?.[currentUserID] : false;
    });
    return liked;
  };
  const searchParams = useSearchParams();
  const pathname = usePathname();

  const [previewFile, setPreviewFile] = useState<null | {
    url: string;
    name: string;
    type: string;
  }>(null);

  const closeModal = () => setPreviewFile(null);

  useEffect(() => {
    const handleEsc = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeModal();
    };
    document.addEventListener("keydown", handleEsc);
    return () => document.removeEventListener("keydown", handleEsc);
  }, []);

  useEffect(() => {
    const commentId = searchParams.get("id");
    if (!commentId || !replies.length) return;

    const target = replyRefs.current[commentId];
    if (target) {
      // Scroll and highlight
      target.scrollIntoView({ behavior: "smooth", block: "center" });
      target.classList.add(
        "ring-2",
        "ring-blue-500",
        "rounded-md",
        "transition",
        "duration-1000",
        "opacity-100"
      );

      setTimeout(() => {
        target.classList.add("opacity-0");
      }, 100);

      setTimeout(() => {
        target.classList.remove(
          "ring-2",
          "ring-blue-500",
          "rounded-md",
          "transition",
          "duration-1000",
          "opacity-100",
          "opacity-0"
        );
      }, 2000);
    }
  }, [searchParams, pathname, replies]);

  useEffect(() => {
    const idFromSession = sessionStorage.getItem("scrollToReplyId");
    if (idFromSession) {
      setScrollToReplyId(idFromSession);
      sessionStorage.removeItem("scrollToReplyId");
    }
  }, []);

  useEffect(() => {
    if (!currentUserID || !CategoryID || !forumID || !PostID) return;
    const likesRef = ref(
      database,
      `post/${CategoryID}/${forumID}/${PostID}/likes`
    );
    const unsubscribe = onValue(likesRef, (snapshot) => {
      const likesData = snapshot.val() || {};
      setLikesCount(Object.keys(likesData).length);
      setHasLiked(!!likesData[currentUserID]);
    });

    return () => unsubscribe();
  }, [currentUserID, CategoryID, forumID, PostID]);

  const handleLikeToggle = async () => {
    if (!currentUserID) return;

    const likeRef = ref(
      database,
      `post/${CategoryID}/${forumID}/${PostID}/likes/${currentUserID}`
    );

    if (hasLiked) {
      await remove(likeRef);
      setHasLiked(false);
    } else {
      await set(likeRef, true);
      setHasLiked(true);
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!currentUserID || commentInput.trim() === "") return;

    const userProfileImage = currentUser?.photoURL || "/default-avatar.png";
    const userName = currentUser?.displayName || "Anonymous";

    const commentPath = `post/${CategoryID}/${forumID}/${PostID}/replies`;

    const { encryptObject } = await import("@/app/utils/encryption");
    const commentRef = ref(database, commentPath);
    const newCommentRef = push(commentRef);
    const commentID = newCommentRef.key;
    if (!commentID) {
      console.error("Failed to generate comment ID");
      return;
    }

    const newComment = {
      commentID,
      userID: currentUserID,
      username: userName,
      profileImage: userProfileImage,
      comment: commentInput,
      timestamp: serverTimestamp(),
      likes: 0,
      quotedReply: selectedQuote || null,
    };

    const encryptedComment = await encryptObject(newComment);

    // 1. Save to IndexedDB Cache
    const cached = (await getCache(commentPath)) || {};
    const updatedCache = {
      ...cached,
      [commentID]: {
        ...encryptedComment,
        _pendingServerTimestamp: true,
        // Add a local timestamp to the cache for immediate displa
      },
    };
    await setCache(commentPath, updatedCache);

    // 2. Then push from cache to Firebase
    await set(newCommentRef, encryptedComment);

    // 3. Handle mention notifications
    const uniqueTagged = taggedUsers.filter(
      (value, index, self) =>
        index === self.findIndex((t) => t.uid === value.uid)
    );

    for (const tagged of uniqueTagged) {
      if (commentInput.includes(tagged.name)) {
        const notificationRef = ref(
          database,
          `notifications/${tagged.tagemail}`
        );
        const newNotification = {
          type: "mention",
          fromUser: userName,
          fromUserId: currentUserID,
          fromUserImage: userProfileImage,
          postId: PostID,
          forumId: forumID,
          categoryId: CategoryID,
          commentID,
          timestamp: serverTimestamp(),
          message: `mentioned you in a comment.`,
          read: false,
          postTitle: currentPostDecrypted?.title || "Unknown Post",
          commentText: commentInput.replace(/<[^>]*>/g, "").substring(0, 150),
        };
        await push(notificationRef, newNotification);
      }
    }

    // Decrypt the new comment for display
    const decryptedComment = await decryptObject({
      ...newComment,
      ...encryptedComment,
    });

    // Update UI state immediately
    setReplies((prev) => {
      // Check if this comment ID already exists
      const exists = prev.some((reply) => reply.id === commentID);
      if (exists) return prev; // Don't add duplicate

      return [
        ...prev,
        {
          id: commentID,
          ...newComment,
          timestamp: null, // This will be resolved by Firebase later
          isPending: true,
          // Remove date/time fields - they'll be calculated from the server timestamp
        },
      ];
    });

    setRepliesDecrypted((prev) => {
      // Check if this comment ID already exists
      const exists = prev.some((reply) => reply.id === commentID);
      if (exists) return sortReplies(prev, commentFilter); // Don't add duplicate

      return sortReplies(
        [
          ...prev,
          {
            ...decryptedComment,
            id: commentID,
            timestamp: null,
            isPending: true,
          },
        ],
        commentFilter
      );
    });

    setReplyLikes((prev) => ({ ...prev, [commentID]: 0 }));
    setUserLikedReplies((prev) => ({ ...prev, [commentID]: false }));

    // 4. Reset input and UI
    setCommentInput("");
    setSelectedQuote(null);
    setShowComments(false);
    setTaggedUsers([]);
    if (editorRef.current) editorRef.current.innerHTML = "";
  };

  const getTimestampFromServerValue = (timestamp: any): Date | null => {
    // Null check
    if (!timestamp) return null;

    // Firebase server timestamp processing
    if (typeof timestamp === "object") {
      // Firestore timestamp format with seconds/nanoseconds
      if (timestamp.seconds !== undefined) {
        return new Date(
          timestamp.seconds * 1000 + (timestamp.nanoseconds || 0) / 1000000
        );
      }

      // Firebase Timestamp object with toDate method
      if (timestamp.toDate && typeof timestamp.toDate === "function") {
        return timestamp.toDate();
      }

      // Special placeholder values that Firebase uses
      if (
        timestamp[".sv"] === "timestamp" ||
        timestamp === "FIREBASE_TIMESTAMP" ||
        timestamp === "SERVER_TIMESTAMP"
      ) {
        return null; // Not yet processed by server
      }
    }

    // Handle numeric timestamps (milliseconds since epoch)
    if (typeof timestamp === "number") {
      return new Date(timestamp);
    }

    // Handle ISO string timestamps
    if (
      typeof timestamp === "string" &&
      timestamp.match(/^\d{4}-\d{2}-\d{2}/)
    ) {
      return new Date(timestamp);
    }

    return null; // Couldn't process the timestamp
  };

  const handleReplyLikeToggle = async (replyId: string) => {
    if (!currentUserID || !CategoryID || !forumID || !PostID) return;

    const likeRef = ref(
      database,
      `post/${CategoryID}/${forumID}/${PostID}/replies/${replyId}/likes/${currentUserID}`
    );
    const replyHasLiked = userLikedReplies[replyId];

    if (replyHasLiked) {
      await remove(likeRef);
    } else {
      await set(likeRef, true);
    }
  };

  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function formatText(prefix: string, suffix: string) {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = commentInput.slice(start, end);
    const before = commentInput.slice(0, start);
    const after = commentInput.slice(end);

    const newValue = `${before}${prefix}${selectedText}${suffix}${after}`;
    setCommentInput(newValue);

    // Move cursor after suffix
    const newCursorPosition =
      start + prefix.length + selectedText.length + suffix.length;
    setTimeout(() => {
      textarea.setSelectionRange(newCursorPosition, newCursorPosition);
      textarea.focus();
    }, 0);
  }

  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const handleEmojiClick = (emojiData: any) => {
    const emoji = emojiData.emoji;
    const editor = editorRef.current;
    if (editor) {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return;

      const range = selection.getRangeAt(0);
      range.deleteContents();
      range.insertNode(document.createTextNode(emoji));
      range.collapse(false);

      selection.removeAllRanges();
      selection.addRange(range);
      editor.focus();
    }
    setShowEmojiPicker(false);
  };

  return (
    <>
      {/* Main Content */}

      <main className="flex-1 max-h-[92vh] bg-zinc-900 font-manrope relative">
        {loading ? (
          // Use the skeleton loader when loading
          <PostSkeletonLoading />
        ) : currentPostDecrypted ? (
          <div className="h-full flex flex-col">
            {/* Scrollable content area */}
            <div className="flex-1 overflow-y-auto pr-1">
              <div className="mb-4">
                {/* Post Header */}
                <div className="flex items-center justify-between border-b border-white/10 py-2 mt-2 text-sm text-gray-400 px-8">
                  <div>
                    <Link href={"/forums"}>Forums</Link> &gt;{" "}
                    <Link href={`/forums/${CategoryID}/${forumID}`}>
                      # {forumID}
                    </Link>{" "}
                    &gt; {currentPostDecrypted.title}
                  </div>
                </div>

                {/* Main Post */}
                <div className="bg-zinc-900 flex flex-row py-4 px-8 items-start justify-between gap-8">
                  <div className="flex flex-col flex-1">
                    <div className="flex items-center justify-between text-sm text-[#f0f0f0]">
                      <div className="flex gap-4">
                        <div className="w-10 h-10 bg-gray-700 rounded-full flex items-center justify-center">
                          {postUser?.profileImage ? (
                            <img
                              src={postUser?.profileImage}
                              alt=""
                              className="w-11 h-10 rounded-full object-cover"
                            />
                          ) : (
                            postUser?.name.slice(0, 1)
                          )}
                        </div>
                        <div className="flex w-36 justify-between items-center">
                          <div className="flex flex-col">
                            <span className="font-semibold text-white">
                              {postUser?.name}
                            </span>
                            <span>{postUser?.type}</span>
                          </div>
                          <div className="relative">
                            <button
                              className="hover:text-white report-button"
                              title="Report this post"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenReportMenuId((prev) =>
                                  prev === PostID ? null : PostID
                                );
                              }}
                            >
                              <MdReportGmailerrorred className="text-xl" />
                            </button>
                            {openReportMenuId === PostID && (
                              <div className="absolute right-0 mt-2 w-56 bg-zinc-800 border border-zinc-700 rounded-md shadow-lg z-50 report-dropdown">
                                <ul className="py-1 text-sm text-white">
                                  {[
                                    "Harmful Content",
                                    "Violent or Repulsive",
                                    "Abusive or Harassing",
                                    "Misinformation",
                                    "Spam",
                                    "Other",
                                  ].map((reason) => (
                                    <li
                                      key={reason}
                                      className="px-4 py-2 hover:bg-zinc-700 cursor-pointer"
                                      onClick={(e) =>
                                        handleReportReasonClick(
                                          e,
                                          "post",
                                          PostID,
                                          currentPostDecrypted?.description || "",
                                          reason
                                        )
                                      }
                                    >
                                      {reason}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        </div>
                      </div>
                    </div>

                    <h2 className="text-3xl text-[#f0f0f0] font-semibold mb-2 ml-14 pt-2">
                      {currentPostDecrypted.title}
                    </h2>
                    <p className="text-sm text-gray-400 ml-14">
                      {currentPostDecrypted?.timestamp ? (
                        <span title="Local time">
                          {formatTimestamp(
                            currentPostDecrypted?.timestamp as number
                          )}
                        </span>
                      ) : (
                        currentPostDecrypted.date
                      )}
                    </p>

                    <div className="mt-3 ml-14 text-sm leading-relaxed text-gray-200">
                      <div
                        className="rich-text-content" // Add this class for styling
                        dangerouslySetInnerHTML={{ __html: sanitizedContent }}
                      />
                    </div>

                    <div className="flex gap-4 mt-4 ml-14 text-gray-300 text-sm items-center">
                      <button
                        onClick={handleLikeToggle}
                        className={`hover:text-white ${hasLiked ? "text-blue-400" : "text-gray-300"}`}
                      >
                        <div className="flex items-center gap-1">
                          <span className="text-lg">
                            {hasLiked ? <AiFillLike /> : <AiOutlineLike />}
                          </span>
                          {likesCount}
                        </div>
                      </button>
                      <button
                        onClick={() => setShowComments(!showComments)}
                        className="hover:text-white"
                      >
                        <div className="flex items-center gap-1">
                          <span className="text-base">
                            <FaRegComment />
                          </span>
                          {currentPostDecrypted.replies
                            ? Object.keys(currentPostDecrypted.replies).length
                            : 0}
                        </div>
                      </button>
                    </div>
                  </div>
                  <AttachmentSection attachmentData={attachmentData} />
                </div>

                {/* Comment Filter */}
                {repliesDecrypted.length > 0 && (
                  <div className="px-12 flex justify-between mb-4">
                    <h6 className="text-gray-400 px-16 text-sm">Comments</h6>
                    <CommentFilterDropdown
                      commentFilter={commentFilter}
                      setCommentFilter={setCommentFilter}
                    />
                  </div>
                )}

                {/* Replies */}
                <div className="flex flex-col gap-2">
                  {repliesDecrypted.map((reply, index) => (
                    <div
                      key={reply.id}
                      className="bg-zinc-900 px-8 text-sm pl-24 animate-fadeIn"
                    >
                      <div
                        className="pt-2 pb-2 px-4 comment-container relative"
                        ref={(el) => {
                          replyRefs.current[reply.id] = el;
                          // After render, adjust any quote heights if needed
                          if (el && reply.quotedReply) {
                            const quoteEl = el.querySelector(
                              ".quoted-reply-container"
                            );
                            if (quoteEl instanceof HTMLElement) {
                              adjustQuotedReplyHeight(quoteEl);
                            }
                          }
                        }}
                      >
                        <div className="flex justify-between align-center gap-6">
                          <div className="flex text-[#f0f0f0] text-sm ">
                            <div className="flex gap-4">
                              <div className="w-11 h-11 bg-gray-700 rounded-full flex items-center justify-center">
                                <img
                                  src={reply?.profileImage || "img"}
                                  alt=""
                                  className="w-11 h-11 rounded-full object-cover"
                                />
                              </div>
                              <div className="flex flex-col gap-1">
                                <span className="font-semibold text-white">
                                  {reply.username}
                                </span>
                                <span className="text-xs">
                                  {reply.isPending
                                    ? "Posting..." // Show loading state for pending comments
                                    : formatTimestamp(reply.timestamp)}
                                  {reply.edited && (
                                    <span className="ml-2">(edited)</span>
                                  )}
                                </span>
                              </div>
                            </div>
                          </div>
                          {reply.userID === currentUserID && (
                            <div className="comment-actions">
                              <button
                                onClick={() =>
                                  handleEditComment(reply.id, reply.comment)
                                }
                                className="action-button edit-button"
                                title="Edit comment"
                              >
                                <FiEdit2 size={16} />
                              </button>
                              <button
                                onClick={() => handleDeleteComment(reply.id)}
                                className="action-button delete-button"
                                title="Delete comment"
                              >
                                <FiTrash2 size={16} />
                              </button>
                            </div>
                          )}
                          <div className="relative top-1">
                            <button
                              className="hover:text-white"
                              title="Report"
                              onClick={(e) => {
                                e.stopPropagation();
                                setOpenReportMenuId((prev) =>
                                  prev === reply.id ? null : reply.id
                                );
                              }}
                            >
                              <MdReportGmailerrorred className="text-xl" />
                            </button>
                            {openReportMenuId === reply.id && (
                              <div className="absolute right-0 mt-2 w-56 bg-zinc-800 border border-zinc-700 rounded-md shadow-lg z-50 report-dropdown">
                                <ul className="py-1 text-sm text-white">
                                  {[
                                    "Harmful Content",
                                    "Violent or Repulsive",
                                    "Abusive or Harassing",
                                    "Misinformation",
                                    "Spam",
                                    "Other",
                                  ].map((reason) => (
                                    <li
                                      key={reason}
                                      className="px-4 py-2 hover:bg-zinc-700 cursor-pointer"
                                      onClick={(e) =>
                                        handleReportReasonClick(
                                          e,
                                          "comment",
                                          reply.id,
                                          reply.comment,
                                          reason
                                        )
                                      }
                                    >
                                      {reason}
                                    </li>
                                  ))}
                                </ul>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className=" ml-5 border-l border-zinc-600 mt-2">
                          <div className="mr-20">
                            {reply.quotedReply && (
                              <div
                                className="text-sm text-zinc-400 rounded-md ml-8 w-full pl-4 mb-2 transition-all quoted-reply-container bg-zinc-800 pt-3 relative h-fit"
                                onClick={() => {
                                  const target =
                                    replyRefs.current[reply.quotedReply.id];
                                  if (target) {
                                    const yOffset = -100;
                                    const y =
                                      target.getBoundingClientRect().top +
                                      window.scrollY +
                                      yOffset;
                                    target.scrollIntoView({
                                      behavior: "smooth",
                                    });
                                    target.classList.add(
                                      "ring-2",
                                      "ring-indigo-400",
                                      "rounded-md",
                                      "transition",
                                      "duration-1000",
                                      "opacity-100"
                                    );
                                    setTimeout(() => {
                                      target.classList.add("opacity-0");
                                    }, 50);
                                    setTimeout(() => {
                                      target.classList.remove(
                                        "ring-2",
                                        "ring-indigo-400",

                                        "rounded-md",
                                        "transition",
                                        "duration-1000",
                                        "opacity-100",
                                        "opacity-0"
                                      );
                                    }, 1100);
                                  }
                                }}
                              >
                                <span className="font-semibold">
                                  {reply.quotedReply.username}
                                </span>
                                :{" "}
                                <div
                                  className="inline-block w-full pb-3 pr-4"
                                  dangerouslySetInnerHTML={{
                                    __html: sanitizeAndRenderHtml(
                                      reply.quotedReply.comment,
                                      true
                                    ),
                                  }}
                                />
                              </div>
                            )}
                          </div>
                          {editingCommentId === reply.id ? (
                            <div className="pt-1 mt-2 pl-10 relative">
                              <textarea
                                value={editCommentText}
                                onChange={handleEditTextareaInput}
                                onKeyDown={handleEditTextareaKeyDown}
                                data-edit-id={reply.id}
                                className="w-full bg-zinc-800 text-white text-sm px-3 py-2 rounded-md placeholder-gray-400 outline-none resize-none min-h-[100px]"
                              />
                              {showEditSuggestions &&
                                editFilteredSuggestions.length > 0 && (
                                  <div
                                    ref={editSuggestionRef}
                                    className="absolute top-0 left-10 right-0 transform -translate-y-full bg-zinc-800 border border-zinc-700 rounded-md z-30 max-h-40 overflow-y-auto shadow-lg"
                                  >
                                    <div className="py-1 px-2 text-xs text-zinc-400 border-b border-zinc-700">
                                      Mention a user
                                    </div>
                                    <ul>
                                      {editFilteredSuggestions.map(
                                        (user, index) => (
                                          <li
                                            key={user.uid}
                                            data-user-id={user.uid}
                                            onClick={() =>
                                              handleEditSuggestionClick(user)
                                            }
                                            className="px-3 py-2 hover:bg-zinc-700 cursor-pointer flex items-center gap-2 transition-colors duration-150 ease-in-out"
                                          >
                                            <div className="w-6 h-6 rounded-full bg-zinc-600 flex-shrink-0 overflow-hidden">
                                              {user.profileImage ? (
                                                <img
                                                  src={user.profileImage}
                                                  alt=""
                                                  className="w-full h-full object-cover"
                                                />
                                              ) : (
                                                <div className="w-full h-full flex items-center justify-center text-xs">
                                                  {user.name.charAt(0)}
                                                </div>
                                              )}
                                            </div>
                                            <div className="flex flex-col">
                                              <span className="text-sm text-white">
                                                {user.name
                                                  .toLowerCase()
                                                  .includes(
                                                    editMentionQuery.toLowerCase()
                                                  ) ? (
                                                  <>
                                                    {user.name.substring(
                                                      0,
                                                      user.name
                                                        .toLowerCase()
                                                        .indexOf(
                                                          editMentionQuery.toLowerCase()
                                                        )
                                                    )}
                                                    <span className="bg-blue-500/30 text-blue-300">
                                                      {user.name.substring(
                                                        user.name
                                                          .toLowerCase()
                                                          .indexOf(
                                                            editMentionQuery.toLowerCase()
                                                          ),
                                                        user.name
                                                          .toLowerCase()
                                                          .indexOf(
                                                            editMentionQuery.toLowerCase()
                                                          ) +
                                                          editMentionQuery.length
                                                      )}
                                                    </span>
                                                    {user.name.substring(
                                                      user.name
                                                        .toLowerCase()
                                                        .indexOf(
                                                          editMentionQuery.toLowerCase()
                                                        ) +
                                                        editMentionQuery.length
                                                    )}
                                                  </>
                                                ) : (
                                                  user.name
                                                )}
                                              </span>
                                              <span className="text-xs text-zinc-400">
                                                {user.type || "Member"}
                                              </span>
                                            </div>
                                          </li>
                                        )
                                      )}
                                    </ul>
                                  </div>
                                )}
                              <div className="flex gap-2 mt-2">
                                <button
                                  onClick={() => saveEditedComment(reply.id)}
                                  className="px-3 py-1 bg-slate-700 text-white text-xs rounded hover:bg-slate-800"
                                >
                                  Save
                                </button>
                                <button
                                  onClick={() => {
                                    setEditingCommentId(null);
                                    setEditCommentText("");
                                    setTaggedUsers([]);
                                    setShowEditSuggestions(false);
                                  }}
                                  className="px-3 py-1 bg-zinc-700 text-white text-xs rounded hover:bg-zinc-600"
                                >
                                  Cancel
                                </button>
                              </div>
                            </div>
                          ) : (
                            <p
                              className="pt-1 mt-2 text-gray-200 leading-relaxed pl-10"
                              id={reply.id}
                              dangerouslySetInnerHTML={{
                                __html: sanitizeAndRenderHtml(reply.comment),
                              }}
                            ></p>
                          )}

                          <div className="flex gap-4 mt-3 text-gray-300 text-sm pl-10">
                            <button
                              onClick={() => handleReplyLikeToggle(reply.id)}
                              className={`hover:text-white ${userLikedReplies[reply.id] ? "text-blue-400" : "text-gray-300"}`}
                            >
                              <div className="flex items-center gap-1">
                                <span className="text-xl">
                                  {userLikedReplies[reply.id] ? (
                                    <AiFillLike />
                                  ) : (
                                    <AiOutlineLike />
                                  )}
                                </span>
                                {replyLikes[reply.id] || 0}
                              </div>
                            </button>

                            <button
                              onClick={() =>
                                selectedQuote?.id === reply.id
                                  ? setSelectedQuote(null)
                                  : setSelectedQuote(reply)
                              }
                              className="hover:text-white"
                            >
                              <div className="flex items-center gap-1">
                                <span className="text-base">
                                  {selectedQuote?.id === reply.id ? (
                                    <FaComment />
                                  ) : (
                                    <FaRegComment />
                                  )}
                                </span>
                              </div>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Sticky Form */}
            {currentPost && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSubmit();
                }}
                className="bg-zinc-900 px-3 py-2 border-t border-white/10 sticky bottom-0 z-10"
              >
                {/* Quoted Message */}
                {selectedQuote && (
                  <div className="mb-2 px-3 py-2 border-l-4 border-blue-500 bg-slate-800 rounded text-sm text-white relative">
                    <span className="font-medium">
                      {selectedQuote.username}
                    </span>
                    <div
                      className="block text-xs text-gray-300 mt-0.5"
                      dangerouslySetInnerHTML={{
                        __html: sanitizeAndRenderHtml(
                          selectedQuote.comment.length > 350
                            ? selectedQuote.comment.substring(0, 350) + "..."
                            : selectedQuote.comment
                        ),
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => setSelectedQuote(null)}
                      className="absolute top-1 right-3 text-xs text-gray-400 hover:text-red-400"
                    >
                      ✕
                    </button>
                  </div>
                )}

                {/* Editor Area */}
                <div className="flex items-center gap-3 relative">
                  <div className="flex flex-col w-full relative">
                    <div
                      ref={editorRef}
                      contentEditable
                      className="w-full bg-zinc-800 text-white text-sm px-3 py-2 rounded-md placeholder-gray-400 outline-none border border-zinc-700 min-h-[3rem] max-h-40 overflow-y-auto empty-editor"
                      onInput={handleEditorInput}
                      onKeyDown={handleEditorKeyDown}
                      data-placeholder="Add a comment..."
                      suppressContentEditableWarning={true}
                    ></div>

                    {/* Suggestions Dropdown */}
                    {showSuggestions && filteredSuggestions.length > 0 && (
                      <div
                        ref={suggestionRef}
                        className="absolute bottom-full mb-1 left-0 right-0 bg-zinc-800 border border-zinc-700 rounded-md z-30 max-h-40 overflow-y-auto shadow-lg"
                      >
                        <div className="py-1 px-2 text-xs text-zinc-400 border-b border-zinc-700">
                          Mention a user
                        </div>
                        <ul>
                          {filteredSuggestions.map((user, index) => (
                            <li
                              key={user.uid}
                              data-user-id={user.uid}
                              onClick={() => handleSuggestionClick(user)}
                              className="px-3 py-2 hover:bg-zinc-700 cursor-pointer flex items-center gap-2 transition-colors duration-150 ease-in-out"
                            >
                              <div className="w-6 h-6 rounded-full bg-zinc-600 flex-shrink-0 overflow-hidden">
                                {user.profileImage ? (
                                  <img
                                    src={user.profileImage}
                                    alt=""
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center text-xs">
                                    {user.name.charAt(0)}
                                  </div>
                                )}
                              </div>
                              <div className="flex flex-col">
                                <span className="text-sm text-white">
                                  {user.name
                                    .toLowerCase()
                                    .includes(mentionQuery.toLowerCase()) ? (
                                    <>
                                      {user.name.substring(
                                        0,
                                        user.name
                                          .toLowerCase()
                                          .indexOf(mentionQuery.toLowerCase())
                                      )}
                                      <span className="bg-blue-500/30 text-blue-300">
                                        {user.name.substring(
                                          user.name
                                            .toLowerCase()
                                            .indexOf(
                                              mentionQuery.toLowerCase()
                                            ),
                                          user.name
                                            .toLowerCase()
                                            .indexOf(
                                              mentionQuery.toLowerCase()
                                            ) + mentionQuery.length
                                        )}
                                      </span>
                                      {user.name.substring(
                                        user.name
                                          .toLowerCase()
                                          .indexOf(mentionQuery.toLowerCase()) +
                                          mentionQuery.length
                                      )}
                                    </>
                                  ) : (
                                    user.name
                                  )}
                                </span>
                                <span className="text-xs text-zinc-400">
                                  {user.type || "Member"}
                                </span>
                              </div>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                </div>

                {/* Toolbar */}
                {/* Toolbar */}
                <div className="flex justify-between items-center mt-2 text-gray-400 text-base px-1 flex-wrap gap-3 relative">
                  <div className="flex gap-4">
                    <button
                      type="button"
                      onClick={() => applyCommand("", "", "bold")}
                      className="hover:text-white"
                    >
                      <AiOutlineBold />
                    </button>
                    <button
                      type="button"
                      onClick={() => applyCommand("", "", "italic")}
                      className="hover:text-white"
                    >
                      <AiOutlineItalic />
                    </button>
                    <button
                      type="button"
                      onClick={() => applyCommand("", "", "strikeThrough")}
                      className="hover:text-white"
                    >
                      <AiOutlineStrikethrough />
                    </button>
                    <button
                      type="button"
                      onClick={() => applyCommand("", "<code></code>", "code")}
                      className="hover:text-white"
                    >
                      <BsCode />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 relative">
                    {/* Emoji Button */}
                    <button
                      type="button"
                      onClick={() => setShowEmojiPicker((prev) => !prev)}
                      className="hover:text-white"
                      title="Insert Emoji"
                    >
                      <AiOutlineSmile size={20} />
                    </button>

                    {/* Send Button */}
                    <button
                      type="submit"
                      disabled={!commentInput.trim()}
                      className="p-2 text-white bg-indigo-600 rounded-md hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <AiOutlineSend />
                    </button>

                    {/* Emoji Picker Dropdown */}
                    {showEmojiPicker && (
                      <div className="absolute bottom-12 right-0 z-50">
                        <EmojiPicker
                          onEmojiClick={handleEmojiClick}
                          autoFocusSearch={false}
                        />
                      </div>
                    )}
                  </div>
                </div>
              </form>
            )}
          </div>
        ) : (
            <NotFound isForum={true} />
        )}
      </main>

      <DeleteConfirmationModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        onConfirm={confirmDeleteComment}
        title="Delete Comment"
        message="Are you sure you want to delete this comment? This action cannot be undone."
      />
      <ReportDialog
        isOpen={reportDialogOpen}
        onClose={() => setReportDialogOpen(false)}
        title={reportDialogProps.title}
        message={reportDialogProps.message}
        type={reportDialogProps.type}
      />
    </>
  );
}
