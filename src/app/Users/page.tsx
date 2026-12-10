"use client";

import { useEffect, useState, useRef, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useLenisContainer } from '@/app/hooks/useLenis';
import {
  get,
  getDatabase,
  onValue,
  push,
  ref,
  remove,
  set,
  update,
} from "firebase/database";
import { database } from "../utils/init-firebase";
import { createPortal } from "react-dom";

// ✅ OPTIMIZED RBAC HOOKS
import { 
  useUserMeta,
  useSectionAccess,
  useUserManagementPermissions,
  useAdminPermissions
} from '../hooks/usePermissions';

// ✅ OPTIMIZED PERMISSION GATE
import { PermissionGate, AdminOnly, ManagementOnly } from '../components/PermissionGate';

// ✅ GLOBAL USER DATA INTEGRATION
import { useGlobalUserData } from '../hooks/useGlobalUserData';
import { InvitedUser, UserType } from '../types/user.types';

// Define a TypeScript interface for user objects (local table format)
interface User {
  id: string;
  sno: number;
  email: string;
  name: string;
  joiningdate: string;
  status: "Pending" | "Joined";
  type:
    | "Domain Expert"
    | "Domain Expert TL"
    | "ADMIN"
    | "In-House Team"
    | "In-House Team TL"
    | "Agent Trainer"
    | "Agent Trainer TL"
    | "General Agents";
  project: "Legacy" | "Arrow";
  access: "Forum" | "Trainee";
}

// Professional Searchable Dropdown Component
interface SearchableDropdownProps {
  options: string[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
}

const SearchableDropdown: React.FC<SearchableDropdownProps> = ({
  options,
  value,
  onChange,
  placeholder = "Select...",
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [dropdownPosition, setDropdownPosition] = useState<"bottom" | "top">(
    "bottom"
  );
  const dropdownRef = useRef<HTMLDivElement>(null);

  const filteredOptions = options.filter((option) =>
    option.toLowerCase().includes(searchTerm.toLowerCase())
  );

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setSearchTerm("");
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleToggleDropdown = () => {
    if (!isOpen && dropdownRef.current) {
      const rect = dropdownRef.current.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const spaceBelow = viewportHeight - rect.bottom;
      const spaceAbove = rect.top;

      if (spaceBelow < 300 && spaceAbove > spaceBelow) {
        setDropdownPosition("top");
      } else {
        setDropdownPosition("bottom");
      }
    }
    setIsOpen(!isOpen);
  };

  const handleSelect = (option: string) => {
    onChange(option);
    setIsOpen(false);
    setSearchTerm("");
  };

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        className="glass-panel border border-zinc-300/30 rounded-lg px-4 py-3 text-sm text-zinc-200 w-full text-left focus:outline-none focus:ring-2 focus:ring-zinc-400/50 focus:border-zinc-400/50 hover:border-zinc-300/50 transition-all duration-300 backdrop-blur-sm h-12"
        onClick={handleToggleDropdown}
      >
        <div className="flex items-center justify-between">
          <span className="truncate text-zinc-200">{value || placeholder}</span>
          <svg
            className={`w-4 h-4 text-zinc-400 transition-transform duration-200 ${isOpen ? "rotate-180" : ""}`}
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 9l-7 7-7-7"
            />
          </svg>
        </div>
      </button>

      {isOpen && (
        <div
          className={`absolute z-[100] w-full rounded-lg shadow-2xl border border-zinc-700/30 overflow-hidden ${
            dropdownPosition === "bottom" ? "mt-2" : "mb-2 bottom-full"
          }`}
          style={{
            maxHeight: "none",
            background: "rgba(24, 24, 27, 0.95)",
            backdropFilter: "blur(20px)",
            WebkitBackdropFilter: "blur(20px)",
          }}
        >
          <div className="p-3 border-b border-zinc-300/20">
            <input
              type="text"
              placeholder="Search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full px-3 py-2 bg-zinc-800/80 border border-zinc-300/30 rounded-md text-zinc-200 text-sm placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-400/50 focus:border-zinc-400/50"
              autoFocus
            />
          </div>

          <div className="max-h-80 overflow-y-auto hidden-scrollbar">
            {filteredOptions.map((option, index) => (
              <button
                key={option}
                type="button"
                className={`w-full px-3 py-3 text-left text-sm text-zinc-200 hover:bg-zinc-700/40 transition-all duration-200 border-b border-zinc-300/10 last:border-b-0 ${
                  index === 0 ? "first:rounded-t-none" : ""
                } ${
                  index === filteredOptions.length - 1
                    ? "last:rounded-b-lg"
                    : ""
                }`}
                onClick={() => handleSelect(option)}
              >
                {option}
              </button>
            ))}

            {filteredOptions.length === 0 && searchTerm && (
              <div className="px-3 py-3 text-sm text-zinc-400">
                No options found
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

// Simple Dropdown Component (for table)
interface SimpleDropdownProps {
  options: string[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

const SimpleDropdown: React.FC<SimpleDropdownProps> = ({
  options,
  value,
  onChange,
  disabled = false,
}) => {
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [dropdownPosition, setDropdownPosition] = useState<"bottom" | "top">(
    "bottom"
  );
  const [dropdownCoords, setDropdownCoords] = useState<{
    top: number;
    left: number;
    width: number;
  }>({ top: 0, left: 0, width: 0 });

  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleToggleDropdown = () => {
    if (disabled) return;
    
    if (!isOpen && dropdownRef.current) {
      const rect = dropdownRef.current.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const spaceBelow = viewportHeight - rect.bottom;
      const spaceAbove = rect.top;

      if (spaceBelow < 250 && spaceAbove > spaceBelow) {
        setDropdownPosition("top");
        setDropdownCoords({
          top: rect.top - 204,
          left: rect.left,
          width: rect.width,
        });
      } else {
        setDropdownPosition("bottom");
        setDropdownCoords({
          top: rect.bottom + 4,
          left: rect.left,
          width: rect.width,
        });
      }
    }
    setIsOpen(!isOpen);
  };

  const dropdownContent = isOpen ? (
    <div
      className="rounded-lg shadow-2xl border border-zinc-700/30 overflow-hidden"
      style={{
        position: "fixed",
        top: `${dropdownCoords.top}px`,
        left: `${dropdownCoords.left}px`,
        width: `${dropdownCoords.width}px`,
        maxHeight: "200px",
        background: "rgba(24, 24, 27, 0.98)",
        backdropFilter: "blur(20px)",
        WebkitBackdropFilter: "blur(20px)",
        zIndex: 10000,
      }}
    >
      <div className="max-h-48 overflow-y-auto hidden-scrollbar">
        {options && options.length > 0 ? (
          options.map((option, index) => (
            <button
              key={`dropdown-option-${index}-${option}`}
              type="button"
              className={`block w-full px-3 py-2 text-left text-sm transition-all duration-200 border-b border-zinc-300/10 last:border-b-0 whitespace-nowrap ${
                option === value
                  ? "bg-zinc-600/40 text-zinc-100"
                  : "text-zinc-200 hover:bg-zinc-700/40"
              }`}
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onChange(option);
                setIsOpen(false);
              }}
            >
              {option}
            </button>
          ))
        ) : (
          <div className="px-3 py-2 text-sm text-zinc-400">
            No options available
          </div>
        )}
      </div>
    </div>
  ) : null;

  return (
    <>
      <div className="relative" ref={dropdownRef}>
        <button
          type="button"
          className={`glass-panel border border-zinc-300/30 rounded-lg px-3 py-2 text-sm text-zinc-200 w-full text-left focus:outline-none focus:ring-2 focus:ring-zinc-400/50 focus:border-zinc-400/50 hover:border-zinc-300/50 transition-all duration-300 backdrop-blur-sm ${
            disabled ? 'opacity-50 cursor-not-allowed' : ''
          }`}
          onClick={handleToggleDropdown}
          disabled={disabled}
        >
          <div className="flex items-center justify-between">
            <span className="truncate text-zinc-200">{value}</span>
            <svg
              className={`w-3 h-3 text-zinc-400 transition-transform duration-200 ml-2 flex-shrink-0 ${isOpen ? "rotate-180" : ""}`}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M19 9l-7 7-7-7"
              />
            </svg>
          </div>
        </button>
      </div>

      {typeof document !== "undefined" &&
        createPortal(dropdownContent, document.body)}
    </>
  );
};

// Table Skeleton
const TableSkeleton = () => {
  return (
    <tbody>
      {[...Array(20)].map((_, index) => (
        <tr
          key={index}
          className="border-b border-zinc-700/30 hover:bg-zinc-700/20 transition-all duration-300"
        >
          <td className="px-6 py-2 whitespace-nowrap">
            <div className="h-4 bg-zinc-700/50 rounded animate-pulse w-full max-w-[200px]"></div>
          </td>
          <td className="px-6 py-2 whitespace-nowrap">
            <div className="h-4 bg-zinc-700/50 rounded animate-pulse w-32"></div>
          </td>
          <td className="px-6 py-2 whitespace-nowrap">
            <div className="h-6 bg-zinc-700/50 rounded-full animate-pulse w-16"></div>
          </td>
          <td className="px-6 py-2 whitespace-nowrap">
            <div className="w-48">
              <div className="h-8 bg-zinc-700/50 rounded-lg animate-pulse"></div>
            </div>
          </td>
          <td className="px-6 py-2 whitespace-nowrap text-right">
            <div className="h-8 w-8 bg-zinc-700/50 rounded-lg animate-pulse ml-auto"></div>
          </td>
        </tr>
      ))}
    </tbody>
  );
};

export default function UsersPage() {
  // ✅ OPTIMIZED RBAC HOOKS - Single subscription each
  const userMeta = useUserMeta();
  const sectionAccess = useSectionAccess();
  const userManagement = useUserManagementPermissions();
  const adminPermissions = useAdminPermissions();

  // ✅ DEBUG: Permission state tracking
  useEffect(() => {
    console.log('🔍 Permission Debug:', {
      isAdmin: userMeta.isAdmin,
      isGeneralAgent: userMeta.isGeneralAgent,
      adminPermissions: adminPermissions.isAdmin,
      userType: userMeta.userType,
      canAccessUsers: sectionAccess.users
    });
  }, [userMeta.isAdmin, userMeta.isGeneralAgent, adminPermissions.isAdmin, userMeta.userType, sectionAccess.users]);

  // ✅ GLOBAL USER DATA STORE INTEGRATION
  const { 
    invitedUsers,
    getAllUsers,
    getOnlineUsers,
    loading: userDataLoading,
    error: userDataError 
  } = useGlobalUserData();

  // State management
  const [search, setSearch] = useState<string>("");
  const [users, setUsers] = useState<User[]>([]);
  const [inviteEmail, setInviteEmail] = useState<string>("");
  const [invitationNotice, setInvitationNotice] = useState('');
  const [selectedUserType, setSelectedUserType] = useState<string>("Domain Expert");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isInviting, setIsInviting] = useState<boolean>(false);

  // Bulk invite states
  const [showBulkInvite, setShowBulkInvite] = useState<boolean>(false);
  const [bulkData, setBulkData] = useState<Array<{ email: string; type: string }>>([]);
  const [bulkFile, setBulkFile] = useState<File | null>(null);
  const [isBulkProcessing, setBulkProcessing] = useState<boolean>(false);
  const [showResults, setShowResults] = useState<boolean>(false);
  const [bulkResults, setBulkResults] = useState<{
    success: number;
    failed: number;
    errors: string[];
  }>({
    success: 0,
    failed: 0,
    errors: [],
  });

  // Export dropdown state
  const [showExportDropdown, setShowExportDropdown] = useState<boolean>(false);
  const exportDropdownRef = useRef<HTMLDivElement>(null);

  // Height calculation state and refs
  const [tableHeight, setTableHeight] = useState<string>("400px");
  const inviteSectionRef = useRef<HTMLDivElement>(null);
  const tableHeaderRef = useRef<HTMLDivElement>(null);

  const userTypes = [
    "ADMIN",
    "Domain Expert TL",
    "In-House Team TL",
    "Agent Trainer TL",
    "Domain Expert",
    "In-House Team",
    "Agent Trainer",
  ];

  // Filter users based on search term
  const tableScrollRef = useRef<HTMLDivElement>(null);
  const bulkScrollRef = useRef<HTMLDivElement>(null);
  
  // Apply Lenis to the chart scroll container
  useLenisContainer(tableScrollRef.current);
  useLenisContainer(bulkScrollRef.current);

  const filteredUsers = users.filter(
    (user) =>
      user.email.toLowerCase().includes(search.toLowerCase()) ||
      user.name.toLowerCase().includes(search.toLowerCase())
  );

  // ✅ INTEGRATE: Global user data with existing user state
  useEffect(() => {
    if (!userDataLoading && !userDataError && invitedUsers) {
      console.log('🔄 Processing invitedUsers data:', Object.keys(invitedUsers).length, 'users');
      
      const transformedUsers: User[] = Object.entries(invitedUsers).map(([userId, userData]: [string, InvitedUser], index) => ({
        id: userId,
        sno: index + 1,
        email: userData.email,
        name: userData.name || "-",
        joiningdate: userData.joiningdate || "-",
        status: userData.status as "Pending" | "Joined",
        type: userData.type as User["type"],
        project: (userData.project as "Legacy" | "Arrow") || "Legacy",
        access: userData.access as "Forum" | "Trainee",
      }));
      
      console.log('✅ Transformed users:', transformedUsers.length);
      setUsers(transformedUsers);
      setIsLoading(false);
    } else if (userDataError) {
      console.error("❌ Error loading users from global store:", userDataError);
      setIsLoading(false);
    }
  }, [invitedUsers, userDataLoading, userDataError]);

  // Height calculation function with content-based sizing
  const calculateHeight = useCallback(() => {
    if (!inviteSectionRef.current || !tableHeaderRef.current) {
      return;
    }

    const viewportHeight = window.innerHeight;
    const inviteSectionRect = inviteSectionRef.current.getBoundingClientRect();
    
    const topPadding = 24;
    const bottomMargin = 0;
    const containerPadding = 18;
    const spaceUsedAbove = inviteSectionRect.bottom + topPadding;
    const availableHeight = viewportHeight - spaceUsedAbove - bottomMargin - containerPadding;

    const rowHeight = 60;
    const headerHeight = 60;
    const contentHeight = headerHeight + filteredUsers.length * rowHeight;

    const minHeight = 400;
    const maxHeight = Math.min(availableHeight, viewportHeight * 0.8);

    let finalHeight;
    if (contentHeight <= maxHeight && contentHeight >= minHeight) {
      finalHeight = contentHeight;
    } else if (contentHeight < minHeight) {
      finalHeight = minHeight;
    } else {
      finalHeight = maxHeight;
    }

    setTableHeight(`${Math.round(finalHeight)}px`);
  }, [filteredUsers.length, showBulkInvite, bulkData.length, showResults]);

  // Enhanced resize handling
  useEffect(() => {
    let resizeTimer: NodeJS.Timeout;
    let animationFrameId: number;

    const debouncedCalculation = () => {
      clearTimeout(resizeTimer);
      cancelAnimationFrame(animationFrameId);
      animationFrameId = requestAnimationFrame(() => {
        resizeTimer = setTimeout(calculateHeight, 150);
      });
    };

    const handleResize = () => {
      debouncedCalculation();
    };

    window.addEventListener("resize", handleResize, { passive: true });
    window.addEventListener("orientationchange", handleResize, { passive: true });

    if (window.visualViewport) {
      window.visualViewport.addEventListener("resize", handleResize, { passive: true });
    }

    return () => {
      window.removeEventListener("resize", handleResize);
      window.removeEventListener("orientationchange", handleResize);
      if (window.visualViewport) {
        window.visualViewport.removeEventListener("resize", handleResize);
      }
      clearTimeout(resizeTimer);
      cancelAnimationFrame(animationFrameId);
    };
  }, [calculateHeight]);

  // ResizeObserver for invite section
  useEffect(() => {
    if (!inviteSectionRef.current) return;

    const resizeObserver = new ResizeObserver((entries) => {
      setTimeout(calculateHeight, 100);
    });

    resizeObserver.observe(inviteSectionRef.current);
    return () => resizeObserver.disconnect();
  }, [calculateHeight]);

  // Initial calculation and state changes
  useEffect(() => {
    const timer = setTimeout(calculateHeight, 100);
    return () => clearTimeout(timer);
  }, [calculateHeight]);

  // Export dropdown click handler
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        exportDropdownRef.current &&
        !exportDropdownRef.current.contains(event.target as Node)
      ) {
        setShowExportDropdown(false);
      }
    };

    if (showExportDropdown) {
      document.addEventListener("mousedown", handleClickOutside);
    }

    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showExportDropdown]);

  // ✅ ENHANCED USER INVITATION with proper permissions check for Admin + General Agents
  const handleInviteUser = async () => {
    if (!inviteEmail.trim()) return;
    
    // ✅ FIXED: Check permissions for both Admin and General Agents
    if (!adminPermissions.isAdmin) {
      console.error("Permission denied: Only administrators and general agents can invite users");
      return;
    }
    
    setIsInviting(true);

    try {
      const invitedUsersRef = ref(database, "invitedUsers");
      const invitedUsersSnapshot = await get(invitedUsersRef);

      if (!invitedUsersSnapshot.exists()) {
        console.error("Access denied. No invited users found.");
        return;
      }

      const invitedUsers = invitedUsersSnapshot.val();
      const invitedUserKey = Object.keys(invitedUsers).find(
        (key) => invitedUsers[key].email === inviteEmail
      );

      if (invitedUserKey) {
        console.log("Already added");
        setInviteEmail("");
        return;
      }

      const newUserRef = push(ref(database, "invitedUsers"));
      
      const newUserData = {
        email: inviteEmail.trim().toLowerCase(),
        name: "-",
        joiningdate: "-",
        status: "Invited",
        type: selectedUserType as UserType,
        invitedAt: new Date().toISOString(),
        project: "Legacy",
        access: "Forum",
        boards: [],
        teamMembers: [],
        isOnline: false,
        lastSeen: null,
        lastActivity: null,
        deviceInfo: null,
        permissions: null
      };
      
      await set(newUserRef, newUserData);

      // Saving an invitation and delivering mail are separate outcomes.
      const emailResponse = await fetch("/api/sendEmail", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: inviteEmail,
          access: "Forum",
          userType: selectedUserType
        }),
      });

      setInviteEmail("");
      setInvitationNotice(emailResponse.ok ? 'Invitation saved; email accepted by the mail provider.' : 'Invitation saved, but email was NOT sent. Email is disabled or unavailable; configure it before inviting real users.');
    } catch (error) {
      console.error("❌ Error inviting user:", error);
      setInvitationNotice('Unable to save the invitation. Check your permissions and database connection.');
    } finally {
      setIsInviting(false);
    }
  };

  // ✅ USER TYPE CHANGE with permission validation for Admin + General Agents
  const handleTypeChange = async (userId: string, newType: string) => {
    console.log(`CALLED handleTypeChange: ${userId} -> ${newType}`);

    // ✅ FIXED: Check permissions - Admin and General Agents can change user types
    if (!userMeta.isAdmin && !userMeta.isGeneralAgent) {
      console.error("Permission denied: Only administrators and general agents can change user types");
      return;
    }

    try {
      await update(ref(database, `invitedUsers/${userId}`), {
        type: newType,
      });

      console.log(`SUCCESS: Updated ${userId} to ${newType}`);

      // ✅ FIXED: Ensure proper state update with immutable pattern
      setUsers((prevUsers) =>
        prevUsers.map((user) =>
          user.id === userId ? { ...user, type: newType as User["type"] } : user
        )
      );
    } catch (error) {
      console.error("ERROR:", error);
    }
  };

  // ✅ DELETE USER with permission validation for Admin + General Agents
  const handleDeleteUser = async (userId: string) => {
    // ✅ FIXED: Use AND instead of OR - Both Admin and General Agents can delete
    if (!userMeta.isAdmin && !userMeta.isGeneralAgent) {
      console.error("Permission denied: Only administrators and general agents can delete users");
      return;
    }

    try {
      await remove(ref(database, `invitedUsers/${userId}`));
      setUsers((prevUsers) => prevUsers.filter((user) => user.id !== userId));
    } catch (error) {
      console.error("Error deleting user:", error);
    }
  };

  // Bulk invite functions (keeping your original functions)
  const validateEmail = (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const handleFileUpload = async (file: File) => {
    console.log("File uploaded:", file.name, file.type, file.size);
    setBulkFile(file);
    setBulkData([]);
    const fileExtension = file.name.split(".").pop()?.toLowerCase();

    try {
      if (fileExtension === "csv") {
        await parseCSV(file);
      } else if (fileExtension === "json") {
        await parseJSON(file);
      } else {
        alert("Unsupported file format. Please use CSV or JSON files.");
        setBulkFile(null);
        return;
      }
    } catch (error) {
      console.error("Error parsing file:", error);
      alert(
        `Error parsing file: ${error instanceof Error ? error.message : "Unknown error"}`
      );
      setBulkFile(null);
      setBulkData([]);
    }
  };

  const parseCSV = async (file: File) => {
    const text = await file.text();
    const lines = text.split("\n").filter((line) => line.trim());

    if (lines.length < 2) {
      throw new Error("CSV must have at least a header row and one data row");
    }

    const headerLine = lines[0].trim();
    const headers = headerLine
      .split(",")
      .map((h) => h.trim().toLowerCase().replace(/['"]/g, ""));

    const emailIndex = headers.findIndex((h) => h === "email");
    const typeIndex = headers.findIndex((h) => h === "type");

    if (emailIndex === -1 || typeIndex === -1) {
      alert(
        `CSV must have "email" and "type" columns. Found columns: ${headers.join(", ")}`
      );
      throw new Error('CSV must have "email" and "type" columns');
    }

    const data = [];
    for (let i = 1; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const values = line
        .split(",")
        .map((v) => v.trim().replace(/^["']|["']$/g, ""));

      if (values.length >= Math.max(emailIndex + 1, typeIndex + 1)) {
        data.push({
          email: values[emailIndex] || "",
          type: values[typeIndex] || "",
        });
      }
    }

    if (data.length === 0) {
      alert("No valid data rows found in CSV");
      return;
    }

    const validatedData = validateBulkData(data);
    setBulkData(validatedData);
  };

  const parseJSON = async (file: File) => {
    const text = await file.text();
    const jsonData = JSON.parse(text);

    if (!Array.isArray(jsonData)) {
      throw new Error("JSON must be an array of objects");
    }

    const validatedData = validateBulkData(jsonData);
    setBulkData(validatedData);
  };

  const validateBulkData = (data: Array<{ email?: string; type?: string }>) => {
    const userTypeMap = new Map();
    userTypes.forEach((type) => {
      userTypeMap.set(type.toLowerCase(), type);
    });

    const validData = data
      .map((row, index) => {
        const email = row.email?.toString().trim() || "";
        const typeInput = row.type?.toString().trim() || "";

        if (!email || !validateEmail(email)) {
          return null;
        }

        const normalizedType = userTypeMap.get(typeInput.toLowerCase());
        if (!normalizedType) {
          return null;
        }

        return { email, type: normalizedType };
      })
      .filter((item): item is { email: string; type: string } => item !== null);

    if (validData.length === 0) {
      alert(
        "No valid data found. Please check your CSV format and user types."
      );
    }

    return validData;
  };

  // ✅ BULK INVITE with permission validation for Admin + General Agents
  const processBulkInvites = async () => {
    if (bulkData.length === 0) return;

    // ✅ FIXED: Check permissions for both Admin and General Agents
    if (!adminPermissions.isAdmin) {
      console.error("Permission denied: Only administrators and general agents can bulk invite users");
      return;
    }

    setBulkProcessing(true);
    setBulkResults({ success: 0, failed: 0, errors: [] });

    let success = 0;
    let failed = 0;
    const errors: string[] = [];

    for (const userData of bulkData) {
      try {
        const invitedUsersRef = ref(database, "invitedUsers");
        const invitedUsersSnapshot = await get(invitedUsersRef);

        if (invitedUsersSnapshot.exists()) {
          const invitedUsers = invitedUsersSnapshot.val();
          const existingUser = Object.keys(invitedUsers).find(
            (key) => invitedUsers[key].email === userData.email
          );

          if (existingUser) {
            errors.push(`${userData.email}: User already exists`);
            failed++;
            continue;
          }
        }

        const newUserRef = push(ref(database, "invitedUsers"));
        
        const bulkUserData = {
          email: userData.email.trim().toLowerCase(),
          name: "-",
          joiningdate: "-",
          status: "Invited",
          type: userData.type as UserType,
          invitedAt: new Date().toISOString(),
          project: "Legacy",
          access: "Forum",
          boards: [],
          teamMembers: [],
          isOnline: false,
          lastSeen: null,
          lastActivity: null,
          deviceInfo: null,
          permissions: null
        };
        
        await set(newUserRef, bulkUserData);

        const emailResponse = await fetch("/api/sendEmail", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: userData.email,
            access: "Forum",
            userType: userData.type
          }),
        });

        if (!emailResponse.ok) {
          errors.push(`${userData.email}: Invitation saved, but email was not sent (disabled or unavailable).`);
          failed++;
        } else {
          success++;
        }
      } catch (error) {
        console.error(`Error inviting ${userData.email}:`, error);
        errors.push(`${userData.email}: Failed to send invitation`);
        failed++;
      }
    }

    setBulkResults({ success, failed, errors });
    setBulkProcessing(false);
    setShowResults(true);
  };

  const resetBulkInvite = () => {
    setBulkData([]);
    setBulkFile(null);
    setShowResults(false);
    setBulkResults({ success: 0, failed: 0, errors: [] });
  };

  // Export functions
  const exportToCSV = () => {
    const headers = ["Email", "Name", "Status", "Role", "Joining Date"];
    const csvContent = [
      headers.join(","),
      ...filteredUsers.map((user) =>
        [
          user.email,
          user.name === "-" ? "Not provided" : user.name,
          user.status,
          user.type,
          user.joiningdate === "-" ? "Not set" : user.joiningdate,
        ].join(",")
      ),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "text/csv" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `users_${new Date().toISOString().split("T")[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
    setShowExportDropdown(false);
  };

  const exportToJSON = () => {
    const jsonData = filteredUsers.map((user) => ({
      email: user.email,
      name: user.name === "-" ? "Not provided" : user.name,
      status: user.status,
      type: user.type,
      joiningDate: user.joiningdate === "-" ? "Not set" : user.joiningdate,
    }));

    const blob = new Blob([JSON.stringify(jsonData, null, 2)], {
      type: "application/json",
    });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `users_${new Date().toISOString().split("T")[0]}.json`;
    a.click();
    window.URL.revokeObjectURL(url);
    setShowExportDropdown(false);
  };

  const exportToExcel = () => {
    const headers = ["Email", "Name", "Status", "Role", "Joining Date"];
    const csvContent = [
      headers.join("\t"),
      ...filteredUsers.map((user) =>
        [
          user.email,
          user.name === "-" ? "Not provided" : user.name,
          user.status,
          user.type,
          user.joiningdate === "-" ? "Not set" : user.joiningdate,
        ].join("\t")
      ),
    ].join("\n");

    const blob = new Blob([csvContent], { type: "application/vnd.ms-excel" });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `users_${new Date().toISOString().split("T")[0]}.xlsx`;
    a.click();
    window.URL.revokeObjectURL(url);
    setShowExportDropdown(false);
  };

  return (
    <>
      <style jsx global>{`
        .glass-panel {
          background: rgba(39, 39, 42, 0.4);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          border: 1px solid rgba(161, 161, 170, 0.3);
        }

        .glass-panel-dark {
          background: rgba(24, 24, 27, 0.5);
          backdrop-filter: blur(10px);
          -webkit-backdrop-filter: blur(10px);
          border: 1px solid rgba(161, 161, 170, 0.2);
        }

        .hidden-scrollbar {
          scrollbar-width: none;
          -ms-overflow-style: none;
        }

        .hidden-scrollbar::-webkit-scrollbar {
          display: none;
          width: 0;
          height: 0;
        }

        body {
          background: linear-gradient(
            135deg,
            #1a1a1a 0%,
            #2d2d30 50%,
            #1a1a1a 100%
          );
          min-height: 100vh;
        }

        .floating-particles::before {
          content: "";
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background-image: radial-gradient(
              circle at 20% 80%,
              rgba(161, 161, 170, 0.1) 0%,
              transparent 50%
            ),
            radial-gradient(
              circle at 80% 20%,
              rgba(161, 161, 170, 0.1) 0%,
              transparent 50%
            ),
            radial-gradient(
              circle at 40% 40%,
              rgba(161, 161, 170, 0.05) 0%,
              transparent 50%
            );
          pointer-events: none;
          z-index: -1;
        }

        .responsive-table-container {
          display: flex;
          flex-direction: column;
          min-height: 400px;
          overflow: hidden;
          border-radius: 0.5rem;
        }

        .table-container {
          display: flex;
          flex-direction: column;
          height: 100%;
        }

        .table-header {
          flex-shrink: 0;
        }

        .table-body-container {
          flex: 1;
          overflow: hidden;
        }

        .table-content {
          height: 100%;
          overflow-y: auto;
          min-height: 0;
        }

        .export-dots {
          opacity: 0;
          transition: opacity 0.3s ease;
        }

        .table-container:hover .export-dots,
        .export-dots.dropdown-open {
          opacity: 1;
        }
      `}</style>

      {/* ✅ PROTECTED ROUTE: Only users with section access can view this page */}
      <PermissionGate 
        section="users" 
        fallback={
          <div className="min-h-screen flex items-center justify-center">
            <div className="text-center">
              <h1 className="text-2xl font-bold text-zinc-300 mb-2">Access Denied</h1>
              <p className="text-zinc-400">You don't have permission to access the users section.</p>
            </div>
          </div>
        }
      >
        <div className="min-h-screen floating-particles">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6"><>

            {/* ✅ FIXED: Invite Section - WITH ADMIN + GENERAL AGENTS PERMISSION CHECK */}
            <PermissionGate 
              requireAll={false}
              requireAdmin
              requireGeneralAgent
              fallback={
                <div className="backdrop-blur-3xl bg-zinc-900/50 rounded-xl shadow-2xl border border-zinc-700/30 p-4 mb-6">
                  <div className="text-center text-zinc-400">
                    <p>Only administrators and general agents can invite new users.</p>
                  </div>
                </div>
              }
            >
              <motion.div
                ref={inviteSectionRef}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.1 }}
                className="backdrop-blur-3xl bg-zinc-900/50 rounded-xl shadow-2xl border border-zinc-700/30 p-4 mb-6 transition-all duration-300 relative z-[50]"
              >
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-lg font-medium text-zinc-100">
                    Invite Users
                  </h2>

                  <div className="flex gap-1">
                    <button
                      onClick={() => setShowBulkInvite(false)}
                      className={`px-3 py-1 text-xs rounded transition-all duration-300 ${
                        !showBulkInvite
                          ? "bg-zinc-600 text-white"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      Single
                    </button>

                    <button
                      onClick={() => setShowBulkInvite(true)}
                      className={`px-3 py-1 text-xs rounded transition-all duration-300 ${
                        showBulkInvite
                          ? "bg-zinc-600 text-white"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      Bulk
                    </button>
                  </div>
                </div>

                {invitationNotice && <p role="status" className="mb-3 text-sm text-amber-200">{invitationNotice}</p>}
                <AnimatePresence mode="wait">
                  {!showBulkInvite ? (
                    // Single Invite Form
                    <motion.div
                      key="single-invite"
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -20 }}
                      transition={{ duration: 0.3 }}
                      className="flex gap-3"
                    >
                      <input
                        type="email"
                        placeholder="Enter email address"
                        value={inviteEmail}
                        onChange={(e) => setInviteEmail(e.target.value)}
                        className="flex-1 px-3 py-2 bg-zinc-800/50 border border-zinc-600/30 rounded text-zinc-200 placeholder-zinc-400 focus:outline-none focus:ring-1 focus:ring-zinc-400/50 text-sm"
                      />

                      <div className="w-40">
                        <SearchableDropdown
                          options={userTypes}
                          value={selectedUserType}
                          onChange={setSelectedUserType}
                          placeholder="Role"
                        />
                      </div>

                      <button
                        onClick={handleInviteUser}
                        disabled={isInviting || !inviteEmail.trim()}
                        className="px-4 py-2 bg-zinc-600 text-white rounded hover:bg-zinc-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 text-sm font-medium"
                      >
                        {isInviting ? (
                          <div className="flex items-center gap-1">
                            <div className="w-3 h-3 border border-white border-t-transparent rounded-full animate-spin"></div>
                            Sending
                          </div>
                        ) : (
                          "Send Invite"
                        )}
                      </button>
                    </motion.div>
                  ) : (
                    // Bulk Invite Section (keeping your existing bulk invite UI)
                    <motion.div
                      key="bulk-invite"
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 20 }}
                      transition={{ duration: 0.3 }}
                      className="space-y-3"
                    >
                      {!bulkData.length && !showResults ? (
                        <div className="border border-dashed border-zinc-600/50 rounded p-4 text-center">
                          <input
                            type="file"
                            accept=".csv,.json"
                            onChange={(e) => {
                              const files = e.target.files; 
                              if (files && files.length > 0) {
                                const file = files[0]; 
                                handleFileUpload(file); 
                              }
                            }}
                            className="hidden"
                            id="bulk-file-upload"
                          />
                          <label
                            htmlFor="bulk-file-upload"
                            className="cursor-pointer"
                          >
                            <div className="text-zinc-300 text-sm">
                              <span className="font-medium">
                                Choose CSV/JSON file
                              </span>{" "}
                              or drag here
                            </div>

                            <div className="text-xs text-zinc-500 mt-1">
                              Format: email,type (case insensitive)
                            </div>
                          </label>
                        </div>
                      ) : showResults ? (
                        // Results Display
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="space-y-2"
                        >
                          <div className="flex gap-4 text-sm">
                            <span className="text-green-400">
                              ✓ {bulkResults.success} sent
                            </span>

                            <span className="text-red-400">
                              ✗ {bulkResults.failed} failed
                            </span>

                            <span className="text-blue-400">
                              📊 {bulkData.length} total
                            </span>
                          </div>

                          {bulkResults.errors.length > 0 && (
                            <div className="bg-red-500/10 border border-red-500/30 rounded p-2 max-h-20 overflow-y-auto hidden-scrollbar text-xs">
                              {bulkResults.errors
                                .slice(0, 3)
                                .map((error, index) => (
                                  <div key={index} className="text-red-400">
                                    {error}
                                  </div>
                                ))}

                              {bulkResults.errors.length > 3 && (
                                <div className="text-red-300">
                                  ...and {bulkResults.errors.length - 3} more
                                </div>
                              )}
                            </div>
                          )}

                          <button
                            onClick={resetBulkInvite}
                            className="text-xs text-zinc-400 hover:text-zinc-200"
                          >
                            Upload another file
                          </button>
                        </motion.div>
                      ) : (
                        // File Preview
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="space-y-2"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-sm text-zinc-300">
                              {bulkData.length} users ready
                            </span>

                            <button
                              onClick={resetBulkInvite}
                              className="text-xs text-zinc-400 hover:text-zinc-200"
                            >
                              Change file
                            </button>
                          </div>

                          <div
                            className="bg-zinc-800/30 rounded overflow-y-auto hidden-scrollbar text-xs"
                            style={{
                              maxHeight: bulkData.length > 3 ? "90px" : "auto",
                              minHeight: bulkData.length > 0 ? "45px" : "auto",
                            }}
                            ref={bulkScrollRef}
                          >
                            {bulkData.map((user, index) => (
                              <div
                                key={index}
                                className="px-2 py-1 border-b border-zinc-700/30 last:border-b-0"
                              >
                                <span className="text-zinc-300">{user.email}</span>

                                <span className="text-zinc-500 ml-2">
                                  ({user.type})
                                </span>
                              </div>
                            ))}
                          </div>

                          <button
                            onClick={processBulkInvites}
                            disabled={isBulkProcessing || bulkData.length === 0}
                            className="w-full px-3 py-2 bg-zinc-600 text-white rounded hover:bg-zinc-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-300 text-sm"
                          >
                            {isBulkProcessing ? (
                              <div className="flex items-center justify-center gap-1">
                                <div className="w-3 h-3 border border-white border-t-transparent rounded-full animate-spin"></div>
                                Processing {bulkData.length} invites...
                              </div>
                            ) : (
                              `Send ${bulkData.length} Invitations`
                            )}
                          </button>
                        </motion.div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </motion.div>
            </PermissionGate>

            {/* Users Table */}
            <div
              className="responsive-table-container"
              style={{
                height: tableHeight,
                display: "flex",
                flexDirection: "column",
              }}
            >
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: 0.2 }}
                className="backdrop-blur-3xl bg-zinc-900/50 rounded-xl shadow-2xl border border-zinc-700/30 overflow-hidden relative z-[10] table-container flex flex-col h-full"
                layout
                layoutId="admin-table"
              >
                {/* Table Header */}
                <motion.div
                  ref={tableHeaderRef}
                  className="px-6 py-5 border-b border-zinc-700/30 bg-zinc-800/20 flex-shrink-0 table-header"
                  layout
                  transition={{
                    type: "spring",
                    stiffness: 400,
                    damping: 30,
                    mass: 0.8,
                  }}
                >
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-center">
                      <h2 className="text-xl font-semibold text-zinc-100 flex items-center gap-2">
                        <svg
                          className="w-5 h-5 text-zinc-400"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197m13.5-9a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z"
                          />
                        </svg>
                        Users ({filteredUsers.length})
                      </h2>

                      {/* ✅ FIXED: EXPORT PERMISSIONS - Admin and General Agents can export */}
                      <AdminOnly>
                        <div
                          className={`relative export-dots ml-4 ${showExportDropdown ? "dropdown-open" : ""}`}
                          ref={exportDropdownRef}
                        >
                          <button
                            onClick={() =>
                              setShowExportDropdown(!showExportDropdown)
                            }
                            className="flex items-center justify-center p-2 text-zinc-400 hover:text-zinc-200 transition-all duration-300 rounded-lg hover:bg-zinc-800/30"
                            title="Export options"
                          >
                            <svg
                              className="w-4 h-4"
                              fill="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path d="M12 8c1.1 0 2-.9 2-2s-.9-2-2-2-2 .9-2 2 .9 2 2 2zm0 2c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2zm0 6c-1.1 0-2 .9-2 2s.9 2 2 2 2-.9 2-2-.9-2-2-2z" />
                            </svg>
                          </button>

                          <AnimatePresence>
                            {showExportDropdown && (
                              <motion.div
                                initial={{ opacity: 0, y: -10, scale: 0.95 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: -10, scale: 0.95 }}
                                transition={{ duration: 0.2 }}
                                className="absolute right-0 mt-2 w-40 bg-zinc-800/95 border border-zinc-700/50 rounded-lg shadow-xl backdrop-blur-3xl overflow-hidden z-[9999]"
                              >
                                <div className="py-1">
                                  <button
                                    onClick={exportToCSV}
                                    className="w-full px-4 py-2 text-left text-xs text-zinc-200 hover:bg-zinc-700/40 transition-all duration-200 flex items-center gap-2"
                                  >
                                    <svg
                                      className="w-4 h-4"
                                      fill="none"
                                      stroke="currentColor"
                                      viewBox="0 0 24 24"
                                    >
                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z"
                                      />
                                    </svg>
                                    Export as CSV
                                  </button>

                                  <button
                                    onClick={exportToJSON}
                                    className="w-full px-4 py-2 text-left text-xs text-zinc-200 hover:bg-zinc-700/40 transition-all duration-200 flex items-center gap-2"
                                  >
                                    <svg
                                      className="w-4 h-4"
                                      fill="none"
                                      stroke="currentColor"
                                      viewBox="0 0 24 24"
                                    >
                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M10 20l4-16m4 4l4 4-4 4M6 16l-4-4 4-4"
                                      />
                                    </svg>
                                    Export as JSON
                                  </button>

                                  <button
                                    onClick={exportToExcel}
                                    className="w-full px-4 py-2 text-left text-xs text-zinc-200 hover:bg-zinc-700/40 transition-all duration-200 flex items-center gap-2"
                                  >
                                    <svg
                                      className="w-4 h-4"
                                      fill="none"
                                      stroke="currentColor"
                                      viewBox="0 0 24 24"
                                    >
                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2H5a2 2 0 00-2-2z"
                                      />

                                      <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M8 5a2 2 0 012-2h2a2 2 0 012 2v2H8V5z"
                                      />
                                    </svg>
                                    Export as Excel
                                  </button>
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      </AdminOnly>
                    </div>

                    <div className="flex items-center">
                      {/* Search Input */}
                      <div className="relative max-w-md">
                        <input
                          type="text"
                          placeholder="Search users..."
                          value={search}
                          onChange={(e) => setSearch(e.target.value)}
                          className="w-full pl-10 pr-4 py-3 bg-zinc-800/50 border border-zinc-600/30 rounded-lg text-zinc-200 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-zinc-400/50 transition-colors duration-300"
                        />

                        <svg
                          className="absolute left-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-zinc-400"
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={2}
                            d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                          />
                        </svg>
                      </div>
                    </div>
                  </div>
                </motion.div>

                {/* Table Body Container */}
                <div className="flex-1 overflow-hidden table-body-container rounded-lg">
                  <div className="h-full overflow-y-auto hidden-scrollbar table-content" ref={tableScrollRef}>
                    <AnimatePresence mode="wait">
                      <motion.table
                        key={`table-${filteredUsers.length}-${showBulkInvite}`}
                        className="w-full divide-y divide-zinc-700/30"
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{
                          duration: 0.3,
                          ease: "easeInOut",
                        }}
                        layout
                      >
                        <thead className="bg-zinc-800/95 sticky top-0 z-[600] backdrop-blur-3xl border-b border-zinc-700/50">
                          <tr>
                            <th className="px-6 py-2 text-left text-xs font-semibold text-zinc-300 uppercase tracking-wider">
                              Email
                            </th>
                            <th className="px-6 py-2 text-left text-xs font-semibold text-zinc-300 uppercase tracking-wider">
                              Name
                            </th>
                            <th className="px-6 py-2 text-left text-xs font-semibold text-zinc-300 uppercase tracking-wider">
                              Status
                            </th>
                            <th className="px-6 py-2 text-left text-xs font-semibold text-zinc-300 uppercase tracking-wider">
                              Role
                            </th>
                            <th className="px-6 py-2 text-right text-xs font-semibold text-zinc-300 uppercase tracking-wider">
                              Actions
                            </th>
                          </tr>
                        </thead>

                        {isLoading ? (
                          <TableSkeleton />
                        ) : (
                          <tbody className="divide-y divide-zinc-700/30">
                            <AnimatePresence>
                              {filteredUsers.map((user, index) => (
                                <motion.tr
                                  key={user.id}
                                  initial={{ opacity: 0, x: -20 }}
                                  animate={{ opacity: 1, x: 0 }}
                                  exit={{ opacity: 0, x: 20 }}
                                  transition={{
                                    duration: 0.3,
                                    delay: index * 0.05,
                                  }}
                                  className="hover:bg-zinc-700/20 transition-all duration-300 group"
                                >
                                  <td className="px-6 py-2 whitespace-nowrap">
                                    <div className="flex items-center space-x-3">
                                      <div className="text-sm font-medium text-zinc-200 group-hover:text-zinc-100 transition-colors">
                                        {user.email}
                                      </div>
                                    </div>
                                  </td>

                                  <td className="px-6 py-2 whitespace-nowrap">
                                    <div className="text-sm text-zinc-400 group-hover:text-zinc-300 transition-colors">
                                      {user.name !== "-"
                                        ? user.name
                                        : "Name not provided"}
                                    </div>
                                  </td>

                                  <td className="px-6 py-2 whitespace-nowrap">
                                    <span
                                      className={`inline-flex px-3 py-1 text-xs font-medium rounded-full transition-all duration-300 ${
                                        user.status === "Joined"
                                          ? "bg-green-500/20 text-green-300 border border-green-500/30"
                                          : "bg-yellow-500/20 text-yellow-300 border border-yellow-500/30"
                                      }`}
                                    >
                                      {user.status}
                                    </span>
                                  </td>

                                  <td className="px-6 py-2 whitespace-nowrap">
                                    <div className="w-48">
                                      {/* ✅ USER TYPE MANAGEMENT - Admin and General Agents can change types */}
                                      <ManagementOnly fallback={
                                        <div className="px-3 py-2 text-sm text-zinc-300 bg-zinc-700/30 rounded-lg">
                                          {user.type}
                                        </div>
                                      }>
                                        <SimpleDropdown
                                          options={userTypes}
                                          value={user.type}
                                          onChange={(newType) =>
                                            handleTypeChange(user.id, newType)
                                          }
                                        />
                                      </ManagementOnly>
                                    </div>
                                  </td>

                                  <td className="px-6 py-2 whitespace-nowrap text-right text-sm font-medium">
                                    {/* ✅ FIXED: DELETE USER - Admin and General Agents can delete users */}
                                    <AdminOnly fallback={
                                      <div className="text-zinc-600">
                                        <svg
                                          className="w-4 h-4"
                                          fill="none"
                                          stroke="currentColor"
                                          viewBox="0 0 24 24"
                                        >
                                          <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                          />
                                        </svg>
                                      </div>
                                    }>
                                      <button
                                        onClick={() => handleDeleteUser(user.id)}
                                        className="text-red-400 hover:text-red-300 transition-all duration-300 p-2 rounded-lg hover:bg-red-500/10 group"
                                        title="Delete user"
                                      >
                                        <svg
                                          className="w-4 h-4 group-hover:scale-110 transition-transform"
                                          fill="none"
                                          stroke="currentColor"
                                          viewBox="0 0 24 24"
                                        >
                                          <path
                                            strokeLinecap="round"
                                            strokeLinejoin="round"
                                            strokeWidth={2}
                                            d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                          />
                                        </svg>
                                      </button>
                                    </AdminOnly>
                                  </td>
                                </motion.tr>
                              ))}
                            </AnimatePresence>
                          </tbody>
                        )}
                      </motion.table>
                    </AnimatePresence>
                  </div>
                </div>
              </motion.div>
            </div>

            </></div>

        </div>
      </PermissionGate>
    </>
  );
}
