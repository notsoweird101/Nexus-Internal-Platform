// app/components/Header.tsx - FIXED HEADER WITH BOARD INVITE SYSTEM
"use client";

import { useEffect, useRef, useState, memo, useMemo } from "react";
import { FaEdit } from "react-icons/fa";
import { IoLogOut } from "react-icons/io5";
import { MdNotifications } from "react-icons/md";
import { database } from "@/app/utils/init-firebase";
import { onValue, ref, remove, get, push, update } from "firebase/database";
import { doc, updateDoc, getDoc } from "firebase/firestore";
import { db } from "@/app/utils/init-firebase"; // Firestore instance
import { isToday, isYesterday } from "date-fns";
import { useRouter, usePathname } from "next/navigation";
import { getCache, setCache } from "@/app/utils/cacheManager";
import { clearAllCache } from "@/app/utils/cacheManager";
import Link from 'next/link';
import { useAuth } from "@/app/context/AuthContext";
import { useServerSession } from "@/app/_providers/SessionClientProvider";
import { useRBACStore } from "@/app/stores/rbac-store";
import { GlobalUserAvatar } from "../GlobalUserAvatar";

import {
  useSectionAccess,
  useUserMeta,
} from "@/app/hooks/usePermissions";
import { LayoutDashboard } from "lucide-react";

type HeaderProps = {
  onToggleSidebar?: () => void;
};

type Notification = {
  key: string;
  type: "report" | "like" | "mention" | "server_invitation" | "task_assignment" | "board_deletion_request" | "board_invite_request" | "board_invite_accepted";
  fromUser: string;
  fromUserId?: string;
  fromUserImage?: string;
  reason?: string;
  postTitle?: string;
  timestamp: any;
  read?: boolean;
  categoryId?: string;
  forumId?: string;
  postId?: string;
  commentID?: string;
  commentText?: string;
  serverId?: string;
  serverName?: string;
  message?: string;
  taskId?: string;
  taskTitle?: string;
  boardName?: string;
  boardId?: string;
  assignedBy?: string;
  requestId?: string;
  status?: 'pending' | 'accepted' | 'rejected';
};

interface MenuItem {
  name: string;
  path: string;
  section?: 'users' | 'reports' | 'tasks' | 'Evals' | 'forums' | 'training' | 'home' | 'Data Progression' | 'attendance' | 'teams';
  isVisible?: boolean;
}

// Navigation Menu Config
const MENU_ITEMS: MenuItem[] = [
  { name: "Home", path: "/home", section: 'home' },
  { name: "Users", path: "/Users", section: 'users' },
  { name: "Teams", path: "/Teams", section: 'teams' },
  { name: "Attendance", path: "/Attendance", section: 'attendance' },
  { name: "Reports", path: "/report", section: 'reports' },
  { name: "Tasks", path: "/boards", section: 'tasks' },
  { name: "Data Progression", path: "/Data-Progression", section: 'Data Progression' },
  { name: "Evals", path: "/Evals", section: 'Evals' },
  { name: "Forums", path: "/forumshift1", section: 'forums' },
  { name: "Training", path: "/training", section: 'training' },
];

// Path matching helper
const findBestMatch = (items: readonly MenuItem[], pathname: string): MenuItem | undefined => {
  const matches = items.filter(item => {
    if (item.path === '/home') {
      return pathname === '/home' || pathname === '/';
    }
    if (item.path === '/') {
      return pathname === '/';
    }
    return pathname.startsWith(item.path);
  });
  if (matches.length === 0) return undefined;
  return matches.reduce((best, current) =>
    current.path.length > best.path.length ? current : best
  );
};

// Profile image fallback
const ImageWithFallback = ({
  src,
  alt,
  className,
  fallbackText,
  ...props
}: {
  src: string | undefined | null;
  alt: string;
  className?: string;
  fallbackText?: string;
  [key: string]: any;
}) => {
  const [imgSrc, setImgSrc] = useState(src || '');
  const [hasError, setHasError] = useState(false);
  useEffect(() => {
    setImgSrc(src || '');
    setHasError(false);
  }, [src]);
  if (!imgSrc || hasError) {
    return (
      <div className={`${className} bg-zinc-700 rounded-full flex items-center justify-center`}>
        <span className="text-zinc-300 font-medium text-xs">
          {fallbackText || alt.charAt(0).toUpperCase()}
        </span>
      </div>
    );
  }
  return (
    <img
      {...props}
      src={imgSrc}
      alt={alt}
      className={`${className} rounded-full object-cover`}
      onError={() => {
        setHasError(true);
      }}
      referrerPolicy="no-referrer"
    />
  );
};

const Header = memo(function Header({ onToggleSidebar }: HeaderProps) {
  const { session, isAuthenticated } = useServerSession();
  const { logout, loading: authLoading } = useAuth();

  // RBAC store and fallback
  const rbacUserType = useRBACStore(state => state.currentUser?.type);
  const rbacInitialized = useRBACStore(state => state.initialized);

  // Hydration state
  const [isClient, setIsClient] = useState(false);
  useEffect(() => { setIsClient(true); }, []);

  // User display data
  const userDisplayData = useMemo(() => {
    if (session && isAuthenticated) {
      const displayName = session.name || 'User';
      const photoURL = session.photoURL;
      return {
        id: session.userId || '',
        displayName,
        email: session.email || '',
        photoURL: photoURL || '',
        firstName: displayName.split(' ')[0]
      };
    }
    return {
      id: '',
      displayName: 'User',
      email: '',
      photoURL: '',
      firstName: 'User'
    };
  }, [session, isAuthenticated]);

  const userMeta = useUserMeta();
  const sectionAccess = useSectionAccess();

  const currentUserType = useMemo(() => {
    if (rbacInitialized && rbacUserType) {
      return rbacUserType;
    }
    if (session?.userType) {
      return session.userType;
    }
    if (userMeta.userType) {
      return userMeta.userType;
    }
    return 'user';
  }, [rbacInitialized, rbacUserType, session?.userType, userMeta.userType]);

  const isGlobalLoading = authLoading || !isClient;

  // FIXED fallback menu logic
  const getMenuItemsForUserType = (userType: string | null | undefined): MenuItem[] => {
    const normalizedType = userType?.toLowerCase();

    // Data Progression included for all types per your logic; adjust if needed!
    const baseItems: MenuItem[] = [
      { name: "Home", path: "/home", section: 'home' },
      { name: "Attendance", path: "/Attendance", section: 'attendance' },
      { name: "Reports", path: "/report", section: 'reports' },
      { name: "Tasks", path: "/boards", section: 'tasks' },
      { name: "Data Progression", path: "/Data-Progression", section: 'Data Progression' },
      { name: "Evals", path: "/Evals", section: 'Evals' },
      { name: "Forums", path: "/forumshift1", section: 'forums' },
      { name: "Training", path: "/training", section: 'training' },
    ];

    if (normalizedType === 'admin') {
      return [
        { name: "Home", path: "/home", section: 'home' },
        { name: "Users", path: "/Users", section: 'users' },
        { name: "Teams", path: "/Teams", section: 'teams' },
        { name: "Attendance", path: "/Attendance", section: 'attendance' },
        { name: "Reports", path: "/report", section: 'reports' },
        { name: "Tasks", path: "/boards", section: 'tasks' },
        { name: "Data Progression", path: "/Data-Progression", section: 'Data Progression' },
        { name: "Evals", path: "/Evals", section: 'Evals' },
        { name: "Forums", path: "/forumshift1", section: 'forums' },
        { name: "Training", path: "/training", section: 'training' },
      ];
    } else if (normalizedType?.includes('tl') ||
        normalizedType?.includes('team lead') ||
        normalizedType === 'domain expert tl' ||
        normalizedType === 'in-house team tl' ||
        normalizedType === 'agent trainer tl') {
      return [
        { name: "Home", path: "/home", section: 'home' },
        { name: "Teams", path: "/Teams", section: 'teams' },
        { name: "Attendance", path: "/Attendance", section: 'attendance' },
        { name: "Reports", path: "/report", section: 'reports' },
        { name: "Tasks", path: "/boards", section: 'tasks' },
        { name: "Data Progression", path: "/Data-Progression", section: 'Data Progression' },
        { name: "Evals", path: "/Evals", section: 'Evals' },
        { name: "Forums", path: "/forumshift1", section: 'forums' },
        { name: "Training", path: "/training", section: 'training' },
      ];
    }
    return baseItems;
  };

  // FIXED: Add explicit break after each case in switch
  const filteredMenuItems = useMemo(() => {
    if (!isGlobalLoading && rbacInitialized && userMeta.userType && sectionAccess) {
      return MENU_ITEMS.map(item => {
        let isVisible = true;
        switch (item.section) {
          case 'users':
            isVisible = sectionAccess.users; break;
          case 'Data Progression':
            isVisible = sectionAccess.DataProgression; break;
          case 'reports':
            isVisible = sectionAccess.reports; break;
          case 'Evals':
            isVisible = sectionAccess.analytics; break;
          case 'teams':
            isVisible = sectionAccess.teams; break;
          case 'forums':
            isVisible = sectionAccess.forums; break;
          case 'training':
            isVisible = sectionAccess.training; break;
          case 'tasks':
            isVisible = sectionAccess.teamAllocation; break;
          case 'attendance':
            isVisible = sectionAccess.attendance; break;
          case 'home':
          default:
            isVisible = true;
        }
        return { ...item, isVisible };
      });
    }
    const typeForMenu = currentUserType;
    return getMenuItemsForUserType(typeForMenu).map(item => ({
      ...item,
      isVisible: true
    }));
  }, [isGlobalLoading, rbacInitialized, userMeta.userType, sectionAccess, currentUserType]);

  // STARTING NOTIFICATION/PROFILE STATE MANAGEMENT AND UI LOGIC
  const [notificationCount, setNotificationCount] = useState(0);
  const [showNotifModal, setShowNotifModal] = useState(false);
  const [showProfileDropdown, setShowProfileDropdown] = useState(false);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [activeIndicatorStyle, setActiveIndicatorStyle] = useState({ width: 0, left: 0 });
  const [newNotificationsCount, setNewNotificationsCount] = useState(0);

  const router = useRouter();
  const pathname = usePathname();

  const notifRef = useRef<HTMLDivElement | null>(null);
  const profileRef = useRef<HTMLDivElement | null>(null);
  const navRef = useRef<HTMLDivElement | null>(null);
  const linkRefs = useRef<{ [key: string]: HTMLAnchorElement | null }>({});

  const handleInviteAction = async (notif: Notification, action: 'accept' | 'reject') => {
    if (!notif.fromUserId || !notif.boardId) return;

    try {
      if (action === 'accept') {
        const boardRef = doc(db, 'boards', notif.boardId);
        const boardSnap = await getDoc(boardRef);

        if (boardSnap.exists()) {
          const boardData = boardSnap.data();
          const currentMembers = boardData.members || [];

          if (!currentMembers.includes(notif.fromUserId)) {
            const updatedMembers = [...currentMembers, notif.fromUserId];
            await updateDoc(boardRef, { members: updatedMembers });
            console.log('✅ User added to board members:', {
              boardId: notif.boardId,
              newMember: notif.fromUserId,
              updatedMembers
            });
          }
        }

        const requesterRef = ref(database, `invitedUsers/${notif.fromUserId}`);
        const requesterSnapshot = await get(requesterRef);
        const requesterData = requesterSnapshot.val();

        if (requesterData?.email) {
          const requesterEmailKey = requesterData.email.replace(/\./g, "_");
          const notificationRef = ref(database, `notifications/${requesterEmailKey}`);

          await push(notificationRef, {
            type: "board_invite_accepted",
            fromUser: userDisplayData.displayName,
            boardId: notif.boardId,
            boardName: notif.boardName,
            message: `Your request to join "${notif.boardName}" has been accepted! 🎉`,
            timestamp: Date.now(),
            read: false
          });

          console.log('✅ Acceptance notification sent to requester');
        }

        alert('✅ User added to board successfully! They can now access the board.');
      } else {
        console.log('❌ Board invite request rejected');
      }

      const email = userDisplayData?.email;
      if (email && notif.key) {
        const normalizedEmail = email.replace(/\./g, "_");
        const notifToDeleteRef = ref(database, `notifications/${normalizedEmail}/${notif.key}`);
        await remove(notifToDeleteRef);
        console.log('🗑️ Notification removed:', notif.key);
      }

    } catch (error) {
      console.error('❌ Error handling invite:', error);
      alert('Failed to process invite request. Please try again.');
    }
  };

  useEffect(() => {
    const updateIndicator = () => {
      if (!navRef.current || !isClient) {
        setActiveIndicatorStyle({ width: 0, left: 0 });
        return;
      }
      const visibleItems = filteredMenuItems.filter(item => item.isVisible);
      const activeItem = findBestMatch(visibleItems, pathname);

      if (activeItem) {
        const activeLink = linkRefs.current[activeItem.path];
        if (activeLink && navRef.current) {
          const navRect = navRef.current.getBoundingClientRect();
          const linkRect = activeLink.getBoundingClientRect();
          const width = linkRect.width + 8;
          const left = linkRect.left - navRect.left + 4;
          setActiveIndicatorStyle({ width, left });
        }
      } else {
        setActiveIndicatorStyle({ width: 0, left: 0 });
      }
    };
    const timer = setTimeout(updateIndicator, 50);

    const handleResize = () => {
      clearTimeout(timer);
      setTimeout(updateIndicator, 50);
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', handleResize);
    }
    return () => {
      clearTimeout(timer);
      if (typeof window !== 'undefined') {
        window.removeEventListener('resize', handleResize);
      }
    };
  }, [pathname, filteredMenuItems, isClient]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (notifRef.current && !notifRef.current.contains(target)) {
        setShowNotifModal(false);
      }
      if (profileRef.current && !profileRef.current.contains(target)) {
        setShowProfileDropdown(false);
      }
    };
    if (showNotifModal || showProfileDropdown) {
      document.addEventListener("mousedown", handleClickOutside);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [showNotifModal, showProfileDropdown]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const autoId = userDisplayData?.id;
    if (!autoId) return;
    let unsubscribe: (() => void) | null = null;
    const setupListener = async () => {
      try {
        const invitedUserRef = ref(database, `invitedUsers/${autoId}`);
        const userSnapshot = await get(invitedUserRef);
        const userData = userSnapshot.val();
        if (!userData?.email) return;
        const emailKey = userData.email.replace(/\./g, "_");
        const notifPath = `notifications/${emailKey}`;
        const notifRefDB = ref(database, notifPath);
        const cacheKey = `notifications_${emailKey}`;
        const cached = await getCache(cacheKey);

        if (cached) {
          const notifArray: Notification[] = Object.entries(cached).map(
            ([key, value]: [string, any]) => ({ ...value, key })
          );
          const unreadCount = notifArray.filter((n) => !n.read).length;
          setNotificationCount(unreadCount);
          setNotifications(notifArray.reverse());
        }

        let previousNotificationCount = cached ? Object.keys(cached).length : 0;
        unsubscribe = onValue(notifRefDB, async (snapshot) => {
          const data = snapshot.val();
          if (!data) {
            setNotificationCount(0);
            setNotifications([]);
            setNewNotificationsCount(0);
            return;
          }
          const notifArray: Notification[] = Object.entries(data).map(
            ([key, value]: [string, any]) => ({ ...value, key })
          );
          const unreadCount = notifArray.filter((n) => !n.read).length;
          setNotificationCount(unreadCount);
          const sortedNotifications = notifArray.reverse();
          setNotifications(sortedNotifications);

          const currentNotificationCount = notifArray.length;
          if (currentNotificationCount > previousNotificationCount) {
            const newCount = currentNotificationCount - previousNotificationCount;
            setNewNotificationsCount(prev => prev + newCount);
            setTimeout(() => {
              setNewNotificationsCount(0);
            }, 10000);
          }
          previousNotificationCount = currentNotificationCount;
          await setCache(cacheKey, data);
        });
      } catch (error) {
        console.error('Error setting up notifications:', error);
      }
    };
    setupListener();
    return () => {
      if (unsubscribe) {
        unsubscribe();
      }
    };
  }, [userDisplayData?.id]);

  // Event handlers
  const handleNotificationModalToggle = () => {
    setShowNotifModal(prev => !prev);
    if (!showNotifModal) {
      setNewNotificationsCount(0);
    }
  };

  const onLogout = async () => {
    try {
      console.log('🚪 Logout initiated...');
      try {
        const { useRBACStore } = await import('../../stores/rbac-store');
        const { useUserDataStore } = await import('../../stores/user-data-store');
        useRBACStore.getState().resetRBAC();
        useUserDataStore.getState().stopUserDataSubscription();
        useUserDataStore.getState().stopPresenceTracking();
      } catch (error) {
        console.error('Error clearing stores:', error);
      }
      await clearAllCache();
      try {
        await fetch('/api/session', {
          method: 'DELETE',
          headers: {
            'Content-Type': 'application/json',
          }
        });
      } catch (error) {
        console.error('Error clearing server session:', error);
      }
      try {
        await logout();
      } catch (error) {
        console.error('Error in logout function:', error);
      }
      console.log('✅ Logout complete, redirecting to root...');
      window.location.href = "/";
    } catch (error) {
      console.error('Logout error:', error);
      window.location.href = "/";
    }
  };

  const handleLogoClick = () => {
    router.push("/home");
  };

  const cleanMentionText = (commentText: string | undefined, username: string): string => {
    if (!commentText) return "";
    let cleaned = commentText
      .replace(new RegExp(`<span[^>]*>@${username}<\\/span>`, 'gi'), '')
      .replace(new RegExp(`@${username}\\b`, 'gi'), '')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#039;/g, "'")
      .replace(/\s+/g, ' ')
      .trim();
    return cleaned;
  };

  const formatTimestamp = (timestamp: any): string => {
    if (!timestamp) return "";
    let date;
    if (timestamp && typeof timestamp === 'object') {
      if (timestamp.seconds !== undefined) {
        date = new Date(timestamp.seconds * 1000 + (timestamp.nanoseconds || 0) / 1000000);
      } else if (timestamp['.sv'] === 'timestamp') {
        return "Just now";
      }
    } else if (typeof timestamp === 'number') {
      date = new Date(timestamp);
    } else if (typeof timestamp === 'string') {
      date = new Date(timestamp);
    }
    if (!date || isNaN(date.getTime())) {
      return "Unknown time";
    }
    try {
      const hours = date.getHours();
      const minutes = date.getMinutes();
      const ampm = hours >= 12 ? 'PM' : 'AM';
      const displayHours = hours % 12 || 12;
      const displayMinutes = minutes.toString().padStart(2, '0');
      return `${displayHours}:${displayMinutes} ${ampm}`;
    } catch (error) {
      console.error("Error formatting date:", error);
      return "Invalid time";
    }
  };

  const handleNotificationClick = (notif: Notification) => {
    if (notif.type === "board_invite_request") return;
    const email = userDisplayData?.email;
    if (email && notif.key) {
      const normalizedEmail = email.replace(/\./g, "_");
      const notifToDeleteRef = ref(database, `notifications/${normalizedEmail}/${notif.key}`);
      remove(notifToDeleteRef);
    }
    if (notif.type === "board_deletion_request" && notif.requestId) {
      router.push(`/admin/deletion-requests?request=${notif.requestId}`);
      setShowNotifModal(false);
      return;
    }
    if (notif.type === "task_assignment" && notif.boardId && notif.taskId) {
      router.push(`/boards/${notif.boardId}?task=${notif.taskId}`);
      setShowNotifModal(false);
      return;
    }
    if (notif.type === "server_invitation" && notif.serverId) {
      router.push(`/chat/${notif.serverId}`);
      setShowNotifModal(false);
      return;
    }
    if (notif.type === "board_invite_accepted" && notif.boardId) {
      router.push(`/boards/${notif.boardId}`);
      setShowNotifModal(false);
      return;
    }
    if (notif.categoryId && notif.forumId && notif.postId) {
      let redirectURL = `/forums/${notif.categoryId}/${notif.forumId}/${notif.postId}`;
      if ((notif.type === "report" || notif.type === "mention") && notif.commentID) {
        redirectURL += `?id=${notif.commentID}`;
        if (typeof window !== 'undefined') {
          sessionStorage.setItem("scrollToReplyId", notif.commentID);
        }
      }
      router.push(redirectURL);
      setShowNotifModal(false);
    } else {
      console.warn("Notification missing routing information:", notif);
      alert("Unable to navigate to this notification's content.");
    }
  };

  const handleMarkAllAsRead = async () => {
    if (!userDisplayData?.email) return;
    const normalizedEmail = userDisplayData.email.replace(/\./g, "_");
    const notificationsPath = `notifications/${normalizedEmail}`;
    try {
      const notificationsRef = ref(database, notificationsPath);
      await remove(notificationsRef);
      setNotifications([]);
      setNotificationCount(0);
      setNewNotificationsCount(0);
      setShowNotifModal(false);
      const cacheKey = `notifications_${normalizedEmail}`;
      await setCache(cacheKey, {});
    } catch (error) {
      console.error('Error clearing notifications:', error);
    }
  };

  const categorized = useMemo(() => {
    return notifications
      .map((n) => ({
        ...n,
        dateCategory: isToday(new Date(n.timestamp))
          ? "Today"
          : isYesterday(new Date(n.timestamp))
            ? "Yesterday"
            : "Older",
      }))
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
  }, [notifications]);

  const renderNotificationContent = (notif: Notification) => {
    if (notif.type === "board_invite_request") {
      return (
        <div className="space-y-3">
          <div>
            <span className="font-medium text-white">
              {notif.fromUser} wants to join your board
            </span>
            <span className="text-xs text-blue-400 mt-1 block">
              "{notif.boardName}"
            </span>
          </div>
          <div className="flex gap-2">
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleInviteAction(notif, 'accept');
              }}
              className="px-3 py-1 bg-green-600 hover:bg-green-700 text-white text-xs rounded transition-colors font-medium"
            >
              ✅ Accept
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                handleInviteAction(notif, 'reject');
              }}
              className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white text-xs rounded transition-colors font-medium"
            >
              ❌ Reject
            </button>
          </div>
        </div>
      );
    }
    if (notif.type === "board_invite_accepted") {
      return (
        <>
          <span className="font-medium text-green-400">
            🎉 Board Access Granted!
          </span>
          <span className="text-xs text-green-300 mt-1 block">
            {notif.message}
          </span>
          <span className="text-xs text-blue-400 mt-1 block">
            Click to view the board
          </span>
        </>
      );
    }
    if (notif.type === "board_deletion_request") {
      return (
        <>
          <span className="font-medium text-white">
            {notif.fromUser} requested deletion of board
          </span>
          <span className="text-xs text-orange-400 mt-1">
            "{notif.boardName}" - Click to review
          </span>
        </>
      );
    }
    if (notif.type === "task_assignment") {
      return (
        <>
          <span className="font-medium text-white">
            {notif.fromUser} {notif.message}
          </span>
          <span className="text-xs text-blue-400 mt-1">
            Click to view task
          </span>
        </>
      );
    }
    if (notif.type === "server_invitation") {
      return (
        <>
          <span className="font-medium text-white">
            {notif.fromUser} invited you to join a server
          </span>
          <span className="text-xs text-blue-400 mt-1">
            "{notif.serverName || 'Unnamed server'}"
          </span>
        </>
      );
    }
    let displayCommentText = notif.commentText;
    if (notif.type === "mention" && notif.commentText && userDisplayData?.displayName) {
      displayCommentText = cleanMentionText(notif.commentText, userDisplayData.displayName);
    }
    return (
      <>
        <span className="font-medium text-white">
          {notif.fromUser} {" "}
          {notif.type === "report"
            ? notif?.message
            : notif.type === "mention"
              ? "mentioned you"
              : "liked your comment"}
        </span>
        {displayCommentText && (
          <span className="text-xs text-gray-300 mt-1 italic">
            "{displayCommentText.length > 40 ? displayCommentText.slice(0, 40) + "..." : displayCommentText}"
          </span>
        )}
        {(notif.type === "report" || notif.type === "like" || notif.type === "mention") && notif.postTitle && (
          <span className="text-xs text-gray-400 mt-1">Post: "{notif.postTitle}"</span>
        )}
        {notif.type === "report" && notif.reason && (
          <span className="text-xs text-gray-400 mt-1">Reason: {notif.reason}</span>
        )}
      </>
    );
  };

  const activeItem = useMemo(() => findBestMatch(filteredMenuItems, pathname), [filteredMenuItems, pathname]);

  return (
    <header className="bg-zinc-950/40 w-full z-40 border-b border-white/10 font-manrope flex h-[8vh] items-center justify-between gap-2 px-2 sm:px-6 backdrop-blur-md">
      {/* LOGO */}
      <button aria-label="Nexus home" onClick={handleLogoClick} className="flex shrink-0 items-center hover:opacity-80 transition-opacity">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-white/5 border border-white/10 flex items-center justify-center">
            <LayoutDashboard className="w-4 h-4 text-orange-300" strokeWidth={1.5} />
          </div>
          <span className="hidden sm:inline text-zinc-100 font-semibold text-sm font-manrope tracking-wide">Nexus</span>
        </div>
      </button>
      {/* NAVIGATION */}
      <div className="min-w-0 flex-1 lg:flex-none overflow-x-auto scrollbar-hide bg-zinc-800/50 backdrop-blur-sm border border-zinc-700/50 rounded-xl px-2 py-1 relative">
        {activeIndicatorStyle.width > 0 && (
          <div
            className="absolute top-1 bottom-1 bg-zinc-700/50 backdrop-blur-md border border-white/10 rounded-lg shadow-lg py-4"
            style={{
              width: `${activeIndicatorStyle.width}px`,
              left: `${activeIndicatorStyle.left}px`,
              transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
              willChange: 'transform, width, left',
            }}
          />
        )}
        <nav ref={navRef} className="flex items-center space-x-1 relative z-10">
          {filteredMenuItems.map((item) => {
            const isActive = item.path === activeItem?.path;
            return (
              <Link
                key={`${item.path}-${item.name}`}
                href={item.path}
                ref={(el) => {
                  if (item.isVisible) {
                    linkRefs.current[item.path] = el;
                  }
                }}
                className={`shrink-0 whitespace-nowrap px-2 lg:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium transition-all duration-300 relative z-10 ${
                  isActive ? "text-white" : "text-zinc-400 hover:text-white"
                } ${
                  !item.isVisible ? "hidden" : ""
                }`}
                style={{
                  display: item.isVisible ? 'block' : 'none'
                }}
              >
                {item.name}
              </Link>
            );
          })}
        </nav>
      </div>
      {/* RIGHT SECTION */}
      <div className="flex shrink-0 justify-end">
        <div className="flex items-center bg-zinc-800/50 backdrop-blur-sm border border-zinc-700/50 rounded-xl pl-1 pr-2 py-2 h-12">
          {/* NOTIFICATIONS */}
          <div className="relative" ref={notifRef}>
            <button
              type="button"
              onClick={handleNotificationModalToggle}
              className="relative py-2 px-1 text-zinc-400 hover:text-white hover:bg-zinc-700/50 transition-all duration-200 rounded-lg group"
            >
              <MdNotifications className="text-md" />
              {notificationCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 w-4 h-4 bg-red-500 rounded-full flex items-center justify-center ring-2 ring-zinc-900">
                  <span className="text-[10px] text-white font-medium">
                    {notificationCount > 9 ? '9+' : notificationCount}
                  </span>
                </span>
              )}
              {newNotificationsCount > 0 && (
                <span className="absolute -top-1 -left-1 w-3 h-3 bg-green-500 rounded-full animate-pulse ring-2 ring-zinc-900"></span>
              )}
            </button>
            {/* Notification Modal */}
            {showNotifModal && (
              <div className="absolute right-0 top-full mt-2 w-96 bg-zinc-900 border border-white/10 rounded-xl shadow-xl z-50 max-h-[26rem] overflow-y-auto scrollbar-hide">
                <div className="p-4 border-b border-white/10 flex items-center justify-between">
                  <h3 className="text-white font-semibold text-lg">Notifications</h3>
                  {notificationCount > 0 && (
                    <button
                      onClick={handleMarkAllAsRead}
                      className="text-sm text-blue-400 hover:underline transition-opacity duration-200"
                    >
                      Mark all as read
                    </button>
                  )}
                </div>
                <div className="px-4 py-2 text-sm text-gray-400">
                  {categorized.length === 0 ? (
                    <p className="text-[#f0f0f0]">No new notifications.</p>
                  ) : (
                    ["Today", "Yesterday", "Older"].map((section) => {
                      const sectionNotifs = categorized.filter((n) => n.dateCategory === section);
                      if (sectionNotifs.length === 0) return null;
                      return (
                        <div key={section} className="mb-4">
                          <p className="text-xs font-medium text-white mb-2">{section}</p>
                          {sectionNotifs.map((notif) => (
                            <div
                              key={notif.key}
                              className={`p-3 rounded hover:bg-zinc-800 ${notif.type === 'board_invite_request' ? 'cursor-default' : 'cursor-pointer'
                                } border-b border-white/10 transition-all duration-300 ${notif.type === 'board_deletion_request' ? 'border-l-4 border-l-orange-500' : ''
                                } ${notif.type === 'board_invite_request' ? 'border-l-4 border-l-blue-500' : ''
                                } ${notif.type === 'board_invite_accepted' ? 'border-l-4 border-l-green-500' : ''
                                }`}
                              onClick={() => handleNotificationClick(notif)}
                            >
                              <div className="flex justify-between items-start">
                                <div className="flex flex-col flex-1">
                                  {renderNotificationContent(notif)}
                                </div>
                                <span className="text-xs text-gray-400 whitespace-nowrap pl-2" suppressHydrationWarning>
                                  {formatTimestamp(notif.timestamp)}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}
          </div>
          <div className="w-px h-7 bg-zinc-600/50 mx-1"></div>
          {/* PROFILE SECTION */}
          <div className="relative" ref={profileRef}>
            <button
              aria-label="User menu"
              aria-expanded={showProfileDropdown}
              onClick={() => setShowProfileDropdown(!showProfileDropdown)}
              className="flex items-center gap-1 hover:bg-zinc-700/40 transition-all duration-200 rounded-lg px-2 py-1 group"
            >
              <GlobalUserAvatar
                userId={userDisplayData.id}
                size="sm"
                showTooltip={false}
                showOnlineStatus={true}
                interactive={false}
              />
              <div className="flex flex-col items-start min-w-0">
                <span className="text-white font-medium text-sm leading-none truncate max-w-12">
                  {userDisplayData.firstName}
                </span>
                <span className="text-zinc-500 text-xs leading-none mt-0.5 capitalize" suppressHydrationWarning>
                  {currentUserType?.toLowerCase() || 'user'}
                </span>
              </div>
            </button>
            {/* Profile Dropdown */}
            {showProfileDropdown && (
              <div className="absolute right-0 top-full mt-2 w-52 bg-zinc-900/95 backdrop-blur-sm border border-zinc-800/60 rounded-xl shadow-2xl z-50 overflow-hidden">
                <div className="p-3 border-b border-zinc-800/50 bg-zinc-800/20">
                  <div className="flex items-center gap-3">
                    <GlobalUserAvatar
                      userId={userDisplayData.id}
                      size="md"
                      showTooltip={false}
                      showOnlineStatus={true}
                      interactive={false}
                    />
                    <div className="flex flex-col min-w-0">
                      <span className="text-white font-medium text-sm truncate">
                        {userDisplayData.displayName}
                      </span>
                      <span className="text-zinc-400 text-xs capitalize" suppressHydrationWarning>
                        {currentUserType?.toLowerCase() || 'user'}
                      </span>
                    </div>
                  </div>
                </div>
                <div className="p-1.5">
                  <button
                    onClick={() => {
                      router.push('/profile/edit');
                      setShowProfileDropdown(false);
                    }}
                    className="w-full flex items-center gap-3 text-zinc-300 hover:text-white hover:bg-zinc-800/60 transition-all duration-200 px-3 py-2.5 rounded-lg text-left group"
                  >
                    <FaEdit className="w-4 h-4 text-zinc-500 group-hover:text-zinc-400" />
                    <span className="font-medium">Edit Profile</span>
                  </button>
                  <button
                    onClick={() => {
                      setShowProfileDropdown(false);
                      onLogout();
                    }}
                    className="w-full flex items-center gap-3 text-zinc-300 hover:text-red-400 hover:bg-red-500/10 transition-all duration-200 px-3 py-2.5 rounded-lg text-left group"
                  >
                    <IoLogOut className="w-4 h-4 text-zinc-500 group-hover:text-red-400" />
                    <span className="font-medium">Logout</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}, () => true);

Header.displayName = 'Header';

export default Header;
