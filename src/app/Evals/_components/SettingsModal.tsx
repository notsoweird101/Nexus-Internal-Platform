"use client";

import React, { useState, useEffect } from "react";
import {
  X,
  Plus,
  Edit,
  Trash2,
  Save,
  CheckCircle,
  AlertCircle,
  Info,
  RefreshCw,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { doc, getDoc, updateDoc, deleteDoc, setDoc } from "firebase/firestore";
import { db } from "@/app/utils/init-firebase";
import { useEvalContext } from "../_context/EvalContext";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  evalType: string;
}

interface Category {
  id: string;
  name: string;
}

interface Provider {
  id: string;
  name: string;
  category: string;
  apiKey?: string;
  baseUrl?: string;
  questionId?: string; // Add questionId to provider interface
}

interface MetabaseRow {
  [key: string]: any;
}

interface MetabaseResponse {
  data: {
    rows: MetabaseRow[];
    cols: Array<{ name: string; display_name: string }>;
  };
}

interface EvalData {
  cycleId: string; // Changed to string
  success: number;
  failure: number;
  promptCount: number;
}

interface Feature {
  id: string;
  name: string;
  evalData: EvalData[];
}

interface RecentEvalCycle {
  id: string; // Changed to string
  success: number;
  failure: number;
  promptCount: number;
}

interface Tool {
  id: string;
  name: string;
  questionId: string;
  features?: { [key: string]: Feature };
  recentEvalCycles: RecentEvalCycle[];
}

interface FirestoreData {
  [evalType: string]: {
    [category: string]: { [key: string]: Tool };
  };
}

interface Notification {
  id: string;
  type: "success" | "error" | "warning" | "info";
  title: string;
  message: string;
  duration?: number;
}

const extractQuestionIdFromUrl = (url: string): string | null => {
  try {

    const urlObj = new URL(url);
    const pathname = urlObj.pathname;

    // Extract from /question/ID or /question/ID-name
    const questionMatch = pathname.match(/\/question\/(\d+)/);
    if (questionMatch) {
      return questionMatch[1];
    }

    // Extract from dashboard card URLs /card/ID
    const cardMatch = pathname.match(/\/card\/(\d+)/);
    if (cardMatch) {
      return cardMatch[1];
    }

    return null;
  } catch (error) {
    return null;
  }
};

// Notification Component
const NotificationToast = ({
  notification,
  onClose,
}: {
  notification: Notification;
  onClose: () => void;
}) => {
  const getIcon = () => {
    switch (notification.type) {
      case "success":
        return <CheckCircle className="w-5 h-5 text-green-400" />;
      case "error":
        return <AlertCircle className="w-5 h-5 text-red-400" />;
      case "warning":
        return <AlertCircle className="w-5 h-5 text-yellow-400" />;
      case "info":
        return <Info className="w-5 h-5 text-blue-400" />;
      default:
        return <Info className="w-5 h-5 text-blue-400" />;
    }
  };

  const getBorderColor = () => {
    switch (notification.type) {
      case "success":
        return "border-green-500/30";
      case "error":
        return "border-red-500/30";
      case "warning":
        return "border-yellow-500/30";
      case "info":
        return "border-blue-500/30";
      default:
        return "border-blue-500/30";
    }
  };

  const getBgColor = () => {
    switch (notification.type) {
      case "success":
        return "bg-green-950/40";
      case "error":
        return "bg-red-950/40";
      case "warning":
        return "bg-yellow-950/40";
      case "info":
        return "bg-blue-950/40";
      default:
        return "bg-blue-950/40";
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      onClose();
    }, notification.duration || 5000);

    return () => clearTimeout(timer);
  }, [notification.duration, onClose]);

  return (
    <motion.div
      initial={{ opacity: 0, x: 300 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 300 }}
      className={`p-4 ${getBgColor()} backdrop-blur-sm border ${getBorderColor()} rounded-lg shadow-lg max-w-sm`}
    >
      <div className="flex items-start space-x-3">
        {getIcon()}
        <div className="flex-1">
          <h4 className="text-sm font-medium text-zinc-100">
            {notification.title}
          </h4>
          <p className="text-xs text-zinc-400 mt-1">{notification.message}</p>
        </div>
        <button
          onClick={onClose}
          className="text-zinc-400 hover:text-zinc-200 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </motion.div>
  );
};

// Confirmation Modal Component
const ConfirmationModal = ({
  isOpen,
  onClose,
  onConfirm,
  title,
  message,
  confirmText = "Delete",
  cancelText = "Cancel",
  type = "danger",
}: {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  message: string;
  confirmText?: string;
  cancelText?: string;
  type?: "danger" | "warning" | "info";
}) => {
  if (!isOpen) return null;

  const getButtonStyle = () => {
    switch (type) {
      case "danger":
        return "bg-red-600/90 hover:bg-red-600 border-red-500/20";
      case "warning":
        return "bg-yellow-600/90 hover:bg-yellow-600 border-yellow-500/20";
      case "info":
        return "bg-blue-600/90 hover:bg-blue-600 border-blue-500/20";
      default:
        return "bg-red-600/90 hover:bg-red-600 border-red-500/20";
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className="bg-zinc-900/90 backdrop-blur-xl border border-white/10 rounded-xl p-6 max-w-md mx-4 shadow-2xl"
      >
        <h3 className="text-lg font-semibold text-zinc-100 mb-2">{title}</h3>
        <p className="text-sm text-zinc-400 mb-6">{message}</p>
        <div className="flex gap-3 justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-zinc-700/60 hover:bg-zinc-700 text-zinc-200 rounded-lg text-sm transition-all"
          >
            {cancelText}
          </button>
          <button
            onClick={() => {
              onConfirm();
              onClose();
            }}
            className={`px-4 py-2 ${getButtonStyle()} text-white rounded-lg text-sm transition-all shadow-lg`}
          >
            {confirmText}
          </button>
        </div>
      </motion.div>
    </div>
  );
};

// FULL MetabaseService class update
class MetabaseService {
  async syncQuestionToFirestore(
    questionId: string,
    evalType: string,
    category: string,
    isRefresh: boolean = false,
    targetQuestionId?: string
  ): Promise<void> {
    const rawData = await this.fetchQuestionData(questionId);
    const transformed = this.transformToFirestoreFormat(rawData, evalType, category, questionId, isRefresh);
    const newData = transformed[evalType][category];
    const docRef = doc(db, "Evals", evalType);
    const docSnapshot = await getDoc(docRef);

    if (docSnapshot.exists()) {
      const currentData = docSnapshot.data();
      const existing = currentData[category] || {};

      if (isRefresh && targetQuestionId) {
        for (const toolKey of Object.keys(existing)) {
          if (existing[toolKey]?.questionId === targetQuestionId) {
            const matchKey = Object.keys(newData).find(
              (k) => newData[k].name === existing[toolKey].name
            );
            if (matchKey) {
              existing[toolKey] = {
                ...newData[matchKey],
                questionId: targetQuestionId,
              };
            }
          }
        }
      } else if (isRefresh) {
        for (const key in newData) {
          existing[key] = newData[key];
        }
      } else {
        Object.assign(existing, newData);
      }

      await updateDoc(docRef, { ...currentData, [category]: existing });
    } else {
      await setDoc(docRef, { [category]: newData });
    }
  }
  async fetchQuestionData(questionId: string): Promise<MetabaseResponse> {
    try {
      const response = await fetch("/analytics/api/metabase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId }),
      });

      if (!response.ok) {
        let errorData;
        try {
          errorData = await response.json();
        } catch {
          const errorText = await response.text();
          throw new Error(`HTTP ${response.status}: ${response.statusText} - ${errorText}`);
        }
        throw new Error(
          errorData.details ||
          errorData.error ||
          `HTTP ${response.status}: ${response.statusText}`
        );
      }

      const data = await response.json();
      if (!data.data || !Array.isArray(data.data.rows) || !Array.isArray(data.data.cols)) {
        throw new Error("Invalid response structure from API");
      }

      return data;
    } catch (err) {
      if (err instanceof TypeError && err.message.includes("fetch")) {
        throw new Error("Network error: Unable to connect to the API. Please check your internet connection and try again.");
      } else if (err instanceof Error) {
        throw new Error(err.message);
      } else {
        throw new Error("An unknown error occurred while fetching Metabase data");
      }
    }
  }

  transformToFirestoreFormat(
    rawData: MetabaseResponse,
    evalType: string,
    category: string,
    questionId: string,
    isRefresh: boolean = false
  ): FirestoreData {
    const extractTimestamp = (id: string): number => {
      const match = id.match(/(\d{8})[-_](\d{6})/);
      return match ? parseInt(match[1] + match[2]) : 0;
    };

    const { rows, cols } = rawData.data;
    const getColumnIndex = (searchTerms: string[]): number => {
      return cols.findIndex((col) =>
        searchTerms.some((term) =>
          col.name.toLowerCase().includes(term.toLowerCase()) ||
          col.display_name?.toLowerCase().includes(term.toLowerCase())
        )
      );
    };

    const columnIndices: Record<
  'mainId' | 'toolName' | 'featureId' | 'featureName' | 'cycleId' | 'success' | 'failure' | 'promptCount',
  number
> = {
  mainId: getColumnIndex(["main id", "main_id", "mainid", "eval id", "eval_id", "evalid"]),
  toolName: getColumnIndex(["tool name", "tool_name", "toolname", "eval name", "eval_name", "evalname"]),
  featureId: getColumnIndex(["feature id", "feature_id", "featureid"]),
  featureName: getColumnIndex(["feature name", "feature_name", "featurename"]),
  cycleId: getColumnIndex(["cycle id", "cycle_id", "cycleid"]),
  success: getColumnIndex(["success"]),
  failure: getColumnIndex(["failure"]),
  promptCount: getColumnIndex(["prompt count", "prompt_count", "promptcount"]),
};

    const required = ['mainId', 'toolName', 'cycleId'];
    const missing = required.filter((key) => columnIndices[key as keyof typeof columnIndices] === -1);
    if (missing.length) throw new Error(`Missing required columns: ${missing.join(', ')}`);

    const toolsData: { [key: string]: Tool } = {};
    const hasFeatureData = columnIndices.featureId >= 0 || columnIndices.featureName >= 0;
    const cycleDataMap: { [toolKey: string]: { [cycleId: string]: any[] } } = {};

    rows.forEach((row, index) => {
      const mainId = row[columnIndices.mainId];
      const toolName = row[columnIndices.toolName];
      const cycleId = row[columnIndices.cycleId];
      if (!mainId || !toolName || !cycleId) return;

      const toolKey = mainId.toString();
      const cycleKey = cycleId.toString();
      if (!cycleDataMap[toolKey]) cycleDataMap[toolKey] = {};
      if (!cycleDataMap[toolKey][cycleKey]) cycleDataMap[toolKey][cycleKey] = [];

      cycleDataMap[toolKey][cycleKey].push({
        mainId,
        toolName,
        featureId: columnIndices.featureId >= 0 ? row[columnIndices.featureId] : null,
        featureName: columnIndices.featureName >= 0 ? row[columnIndices.featureName] : null,
        cycleId: cycleKey,
        success: columnIndices.success >= 0 ? row[columnIndices.success] : null,
        failure: columnIndices.failure >= 0 ? row[columnIndices.failure] : null,
        promptCount: columnIndices.promptCount >= 0 ? row[columnIndices.promptCount] : null,
        index,
      });
    });

    Object.keys(cycleDataMap).forEach((toolKey) => {
      const toolCycles = cycleDataMap[toolKey];
      const firstRow = Object.values(toolCycles)[0][0];
      const toolId = firstRow.toolName.toString().toLowerCase().replace(/[^a-z0-9]/g, "");
      const toolData: Tool = {
        id: toolId,
        name: firstRow.toolName.toString(),
        questionId,
        recentEvalCycles: [],
        ...(hasFeatureData ? { features: {} } : {})
      };

      Object.entries(toolCycles).forEach(([cycleId, rows]) => {
        const cycleFeatures: any = {};
        let cycleSuccess = 0, cycleFailure = 0, totalPromptCount = 0, featureCount = 0;

        rows.forEach((row) => {
          if (hasFeatureData && row.featureId) {
            const fid = row.featureId.toString();
            const fname = row.featureName || `Feature ${fid}`;
            const success = Number(row.success || 0);
            const failure = Number(row.failure || 0);
            const prompts = Number(row.promptCount || 0);

            if (!toolData.features![fid]) {
              toolData.features![fid] = {
                id: fid,
                name: fname,
                evalData: []
              };
            }

            toolData.features![fid].evalData.push({
              cycleId,
              success,
              failure,
              promptCount: prompts,
            });

            if (!cycleFeatures[fid]) {
              cycleFeatures[fid] = { success: 0, failure: 0, promptCount: 0 };
              featureCount++;
            }

            cycleFeatures[fid].success = success;
            cycleFeatures[fid].failure = failure;
            cycleFeatures[fid].promptCount += prompts;
          } else {
            cycleSuccess += Number(row.success || 0);
            cycleFailure += Number(row.failure || 0);
            totalPromptCount += Number(row.promptCount || 0);
          }
        });

        if (hasFeatureData && featureCount > 0) {
          const fv = Object.values(cycleFeatures) as Array<{success: number; failure: number; promptCount: number}>;
          cycleSuccess = Math.round(fv.reduce((sum, f) => sum + f.success, 0) / featureCount);
          cycleFailure = Math.round(fv.reduce((sum, f) => sum + f.failure, 0) / featureCount);
          totalPromptCount = fv.reduce((sum, f) => sum + f.promptCount, 0);
        }

        toolData.recentEvalCycles.push({
          id: cycleId,
          success: cycleSuccess,
          failure: cycleFailure,
          promptCount: totalPromptCount
        });
      });

      toolData.recentEvalCycles.sort((a, b) => extractTimestamp(b.id) - extractTimestamp(a.id));

      if (hasFeatureData) {
        Object.values(toolData.features!).forEach((feature) => {
          feature.evalData.sort((a, b) => extractTimestamp(b.cycleId) - extractTimestamp(a.cycleId));
        });
      }

      toolsData[toolId] = toolData;
    });

    return {
      [evalType]: {
        [category]: toolsData,
      },
    };
  }
}



const metabaseService = new MetabaseService();

export default function SettingsModal({
  isOpen,
  onClose,
  evalType,
}: SettingsModalProps) {
  const { allEvals, loading: contextLoading, refreshData } = useEvalContext();

  const [questionId, setQuestionId] = useState<string>("");
  const [loading1, setLoading1] = useState<boolean>(false);
  const [refreshingProvider, setRefreshingProvider] = useState<string | null>(
    null
  );
  const [status, setStatus] = useState<string>("");
  const [error, setError] = useState<string>("");
  const [lastSyncTime, setLastSyncTime] = useState<Date | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [providers, setProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingCategory, setEditingCategory] = useState<string | null>(null);
  const [editingProvider, setEditingProvider] = useState<string | null>(null);
  const [editingEvalType, setEditingEvalType] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [newProviderName, setNewProviderName] = useState("");
  const [newProviderApiKey, setNewProviderApiKey] = useState("");
  const [newProviderBaseUrl, setNewProviderBaseUrl] = useState("");
  const [newProviderCategory, setNewProviderCategory] = useState("");
  const [newEvalTypeName, setNewEvalTypeName] = useState("");

  // Notification system
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [confirmModal, setConfirmModal] = useState<{
    isOpen: boolean;
    title: string;
    message: string;
    onConfirm: () => void;
    type?: "danger" | "warning" | "info";
  }>({
    isOpen: false,
    title: "",
    message: "",
    onConfirm: () => {},
    type: "danger",
  });

  const showNotification = (notification: Omit<Notification, "id">) => {
    const id = Math.random().toString(36).substring(7);
    setNotifications((prev) => [...prev, { ...notification, id }]);
  };

  const removeNotification = (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const showConfirmModal = (
    title: string,
    message: string,
    onConfirm: () => void,
    type: "danger" | "warning" | "info" = "danger"
  ) => {
    setConfirmModal({
      isOpen: true,
      title,
      message,
      onConfirm,
      type,
    });
  };

  // New refresh function for individual providers
  // Updated refreshProvider function for your settings component
// Updated refreshProvider function for your settings component
// Updated syncData function for adding new providers (use input questionId)
const refreshProvider = async (provider: Provider) => {
  if (!provider.questionId) {
    showNotification({
      type: "error",
      title: "No Question ID",
      message:
        "This provider does not have a stored question ID for refresh.",
    });
    return;
  }

  setRefreshingProvider(provider.id);
  setError("");
  setStatus("");

  try {
    setStatus(`🔄 Refreshing data for ${provider.name}...`);

    // For refresh - use the provider's stored questionId
    await metabaseService.syncQuestionToFirestore(
      provider.questionId,        // Fetch data from provider's stored questionId
      evalType,
      provider.category,
      true,                       // isRefresh = true
      provider.questionId         // targetQuestionId = only update providers with this questionId
    );

    setStatus(`✅ ${provider.name} data refreshed successfully!`);

    await refreshData(true);
    loadLocalData();

    showNotification({
      type: "success",
      title: "Data Refreshed",
      message: `${provider.name} data has been updated from Metabase question ${provider.questionId}.`,
    });

    setTimeout(() => setStatus(""), 3000);
  } catch (err) {
    const errorMessage =
      err instanceof Error ? err.message : "An unknown error occurred";
    setError(`❌ Refresh failed: ${errorMessage}`);

    showNotification({
      type: "error",
      title: "Refresh Failed",
      message: `Failed to refresh ${provider.name}: ${errorMessage}`,
    });
  } finally {
    setRefreshingProvider(null);
    setTimeout(() => {
      setError("");
      setStatus("");
    }, 5000);
  }
};
const syncData = async (): Promise<void> => {
  if (!questionId.trim()) {
    setError("Please enter a question URL or ID");
    return;
  }

  // Extract question ID from URL or use direct ID
  let actualQuestionId = questionId.trim();

  // If it looks like a URL, try to extract the ID
  if (questionId.includes("/")) {
    const extractedId = extractQuestionIdFromUrl(questionId);
    if (!extractedId) {
      setError(
        "Could not extract question ID from URL. Please check the URL format."
      );
      return;
    }
    actualQuestionId = extractedId;
  }

  // Validate that we have a numeric ID
  if (!/^\d+$/.test(actualQuestionId)) {
    setError("Question ID must be a number");
    return;
  }

  if (!newProviderCategory.trim()) {
    setError("Please select a category");
    return;
  }

  setLoading1(true);
  setError("");
  setStatus("");

  try {
    setStatus("🔐 Authenticating with Metabase...");
    await new Promise((resolve) => setTimeout(resolve, 500));

    setStatus("📊 Fetching all data from Metabase...");

    // For new provider addition - just use the input questionId directly
    await metabaseService.syncQuestionToFirestore(
      actualQuestionId,           // Use the questionId from input field
      evalType,
      newProviderCategory,
      false                       // isRefresh = false
      // No targetQuestionId needed for adding new providers
    );

    setStatus("✅ All data successfully synced to Firestore!");
    await refreshData(true);

    setTimeout(() => setStatus(""), 3000);
    setLastSyncTime(new Date());

    // Clear the form
    setQuestionId("");
    setNewProviderCategory("");

    loadLocalData();

    showNotification({
      type: "success",
      title: "Data Synced Successfully",
      message: `New provider(s) added to ${newProviderCategory} category with Question ID ${actualQuestionId}.`,
    });
  } catch (err) {
    const errorMessage =
      err instanceof Error ? err.message : "An unknown error occurred";
    setError(`❌ ${errorMessage}`);

    showNotification({
      type: "error",
      title: "Sync Failed",
      message: errorMessage,
    });
  } finally {
    setLoading1(false);
  }
};

// Updated refreshProvider function (use stored questionId from provider)


  const clearMessages = () => {
    setError("");
    setStatus("");
  };

  const loadLocalData = () => {
    if (!allEvals || !allEvals[evalType]) return;

    try {
      const evalTypeData = allEvals[evalType];

      const categoryList = Object.keys(evalTypeData).map((key) => ({
        id: key,
        name: key.replace(/-/g, " ").replace(/\b\w/g, (l) => l.toUpperCase()),
      }));
      setCategories(categoryList);

      const providerList: Provider[] = [];
      Object.keys(evalTypeData).forEach((categoryKey) => {
        const categoryData = evalTypeData[categoryKey];
        if (typeof categoryData === "object" && categoryData !== null) {
          Object.keys(categoryData).forEach((toolKey) => {
            const toolData = categoryData[toolKey];
            if (toolData && typeof toolData === "object") {
              providerList.push({
                id: toolKey,
                name:
                  toolData.name ||
                  toolKey
                    .replace(/-/g, " ")
                    .replace(/\b\w/g, (l) => l.toUpperCase()),
                category: categoryKey,
                apiKey: toolData.apiKey || "",
                baseUrl: toolData.baseUrl || "",
                questionId: toolData.questionId || "", // Add questionId from stored data
              });
            }
          });
        }
      });
      setProviders(providerList);
    } catch (error) {
    }
  };

  useEffect(() => {
    if (isOpen && allEvals && !contextLoading) {
      setLoading(true);
      loadLocalData();
      setLoading(false);
    }
  }, [isOpen, evalType, allEvals, contextLoading]);

  const addCategory = async () => {
    if (!newCategoryName.trim()) return;

    try {
      const categoryKey = newCategoryName.toLowerCase().replace(/\s+/g, "-");
      const evalTypeDocRef = doc(db, "Evals", evalType);

      const docSnapshot = await getDoc(evalTypeDocRef);
      if (docSnapshot.exists()) {
        const currentData = docSnapshot.data();
        await updateDoc(evalTypeDocRef, {
          ...currentData,
          [categoryKey]: {},
        });

        setNewCategoryName("");
        await refreshData(true);
        loadLocalData();

        showNotification({
          type: "success",
          title: "Category Added",
          message: `Category "${newCategoryName}" has been created successfully.`,
        });
      }
    } catch (error) {
      showNotification({
        type: "error",
        title: "Failed to Add Category",
        message: "An error occurred while creating the category.",
      });
    }
  };

  const updateCategory = async (oldKey: string, newName: string) => {
    if (!newName.trim()) return;

    try {
      const newKey = newName.toLowerCase().replace(/\s+/g, "-");
      const evalTypeDocRef = doc(db, "Evals", evalType);

      const docSnapshot = await getDoc(evalTypeDocRef);
      if (docSnapshot.exists()) {
        const currentData = docSnapshot.data();
        const { [oldKey]: oldValue, ...restData } = currentData;

        await updateDoc(evalTypeDocRef, {
          ...restData,
          [newKey]: oldValue || {},
        });

        setEditingCategory(null);
        await refreshData(true);
        loadLocalData();

        showNotification({
          type: "success",
          title: "Category Updated",
          message: `Category has been renamed to "${newName}".`,
        });
      }
    } catch (error) {
      showNotification({
        type: "error",
        title: "Failed to Update Category",
        message: "An error occurred while updating the category.",
      });
    }
  };

  const deleteCategory = async (categoryKey: string) => {
    try {
      const evalTypeDocRef = doc(db, "Evals", evalType);
      const docSnapshot = await getDoc(evalTypeDocRef);

      if (docSnapshot.exists()) {
        const currentData = docSnapshot.data();
        const { [categoryKey]: _, ...restData } = currentData;

        await updateDoc(evalTypeDocRef, restData);
        await refreshData(true);
        loadLocalData();

        showNotification({
          type: "success",
          title: "Category Deleted",
          message: "Category has been permanently removed.",
        });
      }
    } catch (error) {
      showNotification({
        type: "error",
        title: "Failed to Delete Category",
        message: "An error occurred while deleting the category.",
      });
    }
  };

  const addProvider = async () => {
    if (!newProviderName.trim() || !newProviderCategory.trim()) return;

    try {
      const providerKey = newProviderName.toLowerCase().replace(/\s+/g, "-");
      const evalTypeDocRef = doc(db, "Evals", evalType);

      const docSnapshot = await getDoc(evalTypeDocRef);
      if (docSnapshot.exists()) {
        const currentData = docSnapshot.data();

        if (!currentData[newProviderCategory]) {
          currentData[newProviderCategory] = {};
        }

        currentData[newProviderCategory][providerKey] = {
          id: providerKey,
          name: newProviderName,
          apiKey: newProviderApiKey || "",
          baseUrl: newProviderBaseUrl || "",
          recentEvalCycles: [],
        };

        await updateDoc(evalTypeDocRef, currentData);

        setNewProviderName("");
        setNewProviderApiKey("");
        setNewProviderBaseUrl("");
        setNewProviderCategory("");
        await refreshData(true);
        loadLocalData();

        showNotification({
          type: "success",
          title: "Provider Added",
          message: `Provider "${newProviderName}" has been created successfully.`,
        });
      }
    } catch (error) {
      showNotification({
        type: "error",
        title: "Failed to Add Provider",
        message: "An error occurred while creating the provider.",
      });
    }
  };

  const updateProvider = async (
    providerId: string,
    updatedData: Partial<Provider>
  ) => {
    try {
      const evalTypeDocRef = doc(db, "Evals", evalType);
      const docSnapshot = await getDoc(evalTypeDocRef);

      if (docSnapshot.exists()) {
        const currentData = docSnapshot.data();

        let found = false;
        Object.keys(currentData).forEach((categoryKey) => {
          if (
            currentData[categoryKey] &&
            currentData[categoryKey][providerId]
          ) {
            currentData[categoryKey][providerId] = {
              ...currentData[categoryKey][providerId],
              ...updatedData,
            };
            found = true;
          }
        });

        if (found) {
          await updateDoc(evalTypeDocRef, currentData);
          setEditingProvider(null);
          await refreshData(true);
          loadLocalData();

          showNotification({
            type: "success",
            title: "Provider Updated",
            message: "Provider has been updated successfully.",
          });
        }
      }
    } catch (error) {
      showNotification({
        type: "error",
        title: "Failed to Update Provider",
        message: "An error occurred while updating the provider.",
      });
    }
  };

  const deleteProvider = async (providerId: string, category: string) => {
    try {
      const evalTypeDocRef = doc(db, "Evals", evalType);
      const docSnapshot = await getDoc(evalTypeDocRef);

      if (docSnapshot.exists()) {
        const currentData = docSnapshot.data();

        if (currentData[category] && currentData[category][providerId]) {
          delete currentData[category][providerId];
          await updateDoc(evalTypeDocRef, currentData);
          await refreshData(true);
          loadLocalData();

          showNotification({
            type: "success",
            title: "Provider Deleted",
            message: "Provider has been permanently removed.",
          });
        }
      }
    } catch (error) {
      showNotification({
        type: "error",
        title: "Failed to Delete Provider",
        message: "An error occurred while deleting the provider.",
      });
    }
  };

  const updateEvalType = async (newName: string) => {
    if (!newName.trim() || newName === evalType) return;

    try {
      const newEvalTypeKey = newName.toLowerCase().replace(/\s+/g, "-");
      const oldEvalTypeDocRef = doc(db, "Evals", evalType);
      const newEvalTypeDocRef = doc(db, "Evals", newEvalTypeKey);

      const newDocSnapshot = await getDoc(newEvalTypeDocRef);
      if (newDocSnapshot.exists()) {
        showNotification({
          type: "warning",
          title: "Name Already Exists",
          message: `Eval type "${newName}" already exists. Please choose a different name.`,
        });
        return;
      }

      const oldDocSnapshot = await getDoc(oldEvalTypeDocRef);
      if (oldDocSnapshot.exists()) {
        const currentData = oldDocSnapshot.data();

        await setDoc(newEvalTypeDocRef, currentData);
        await deleteDoc(oldEvalTypeDocRef);

        showNotification({
          type: "success",
          title: "Eval Type Updated",
          message: "Eval type has been renamed successfully. Redirecting...",
        });

        setEditingEvalType(false);
        onClose();

        // Redirect after a short delay
        setTimeout(() => {
          const currentPath = window.location.pathname;
          const newPath = currentPath.replace(
            `/Evals/${evalType}`,
            `/Evals/${newEvalTypeKey}`
          );
          window.location.href = newPath;
        }, 1000);
      }
    } catch (error) {
      showNotification({
        type: "error",
        title: "Failed to Update Eval Type",
        message: "An error occurred while renaming the eval type.",
      });
    }
  };

  const deleteEvalType = async () => {
    try {
      const evalTypeDocRef = doc(db, "Evals", evalType);
      await deleteDoc(evalTypeDocRef);

      showNotification({
        type: "success",
        title: "Eval Type Deleted",
        message: "Eval type has been permanently deleted. Redirecting...",
      });

      onClose();

      // Redirect after a short delay
      setTimeout(() => {
        window.location.href = "/Evals";
      }, 1000);
    } catch (error) {
      showNotification({
        type: "error",
        title: "Failed to Delete Eval Type",
        message: "An error occurred while deleting the eval type.",
      });
    }
  };

  // Handle click on modal content to prevent propagation
  const handleModalContentClick = (e: React.MouseEvent) => {
    e.stopPropagation();
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Modified background div - removed onClick handler */}
      <div className="fixed inset-0 z-50 flex items-end justify-end w-[100%] bg-black/20 scrollbar-hide">
        <motion.div
          className="w-[80%] h-[92vh] bg-zinc-900/60 backdrop-blur-xl overflow-hidden flex flex-col shadow-2xl scrollbar-hide"
          initial={{ x: "100%", opacity: 0 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: "100%", opacity: 0 }}
          transition={{
            type: "spring",
            stiffness: 300,
            damping: 30,
            duration: 0.3,
          }}
          onClick={handleModalContentClick} // Prevent propagation when clicking on modal content
        >
          {/* Header */}
          <div className="flex items-center justify-between px-8 py-[1.1rem] border-b border-white/10 scrollbar-hide">
            <div>
              <h2 className="text-2xl font-semibold text-zinc-100">Settings</h2>
              <p className="text-sm text-zinc-400 mt-1">{evalType}</p>
            </div>
            <button
              onClick={onClose}
              className="p-2 hover:bg-zinc-800/60 rounded-lg transition-all duration-200 backdrop-blur-sm"
            >
              <X className="w-5 h-5 text-zinc-400 hover:text-zinc-200" />
            </button>
          </div>

          {/* Content */}
          <div className=" flex-1 overflow-y-auto p-8 scrollbar-hide">
            {loading || contextLoading ? (
              <div className="flex items-center justify-center h-full">
                <div className="text-center">
                  <div className="w-8 h-8 border-2 border-zinc-600 border-t-blue-500 rounded-full animate-spin mx-auto mb-4"></div>
                  <p className="text-zinc-400">Loading settings...</p>
                </div>
              </div>
            ) : (
              <div
                className="w-[100%] flex flex-col space-y-8 justify-center scrollbar-hide"
                style={{ alignItems: "center" }}
              >
                {/* Categories Section */}
                <div className="bg-zinc-900/60 backdrop-blur-md rounded-xl border border-white/10 p-6 shadow-lg w-[65%] scrollbar-hide">
                  <div className="flex items-center justify-between mb-6 scrollbar-hide">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-gradient-to-br from-blue-500/10 to-blue-600/5 border border-blue-500/20 backdrop-blur-sm rounded-lg flex items-center justify-center shadow-lg">
                        <span className="text-white font-semibold text-sm">
                          C
                        </span>
                      </div>
                      <div>
                        <h3 className="text-lg font-medium text-zinc-100">
                          Categories
                        </h3>
                        <p className="text-sm text-zinc-400 mt-1">
                          Manage evaluation categories
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="flex gap-3 mb-6">
                    <input
                      type="text"
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="Add new category..."
                      className="flex-1 px-4 py-2 bg-zinc-800/60 backdrop-blur-sm border border-white/10 rounded-lg text-zinc-100 placeholder-zinc-500 focus:ring-none focus:border-white/20 outline-none transition-all"
                      onKeyPress={(e) => e.key === "Enter" && addCategory()}
                    />
                    <button
                      onClick={addCategory}
                      className="px-4 py-2 bg-gradient-to-br from-blue-500/10 to-blue-600/5 border border-blue-500/20 hover:bg-blue-600 backdrop-blur-sm text-white rounded-lg flex items-center gap-2 transition-all duration-200 shadow-lg"
                    >
                      <Plus className="w-4 h-4" />
                      Add
                    </button>
                  </div>

                  <div className="space-y-2 max-h-64 overflow-y-auto scrollbar-hide">
                    {categories.map((category) => (
                      <div
                        key={category.id}
                        className="flex items-center justify-between p-3 bg-zinc-800/40 backdrop-blur-sm rounded-lg hover:bg-zinc-700/50 transition-all duration-200 border border-white/5"
                      >
                        {editingCategory === category.id ? (
                          <div className="flex items-center gap-2 flex-1">
                            <input
                              type="text"
                              defaultValue={category.name}
                              className="flex-1 px-3 py-1 bg-zinc-700/60 backdrop-blur-sm border border-white/10 rounded text-zinc-100 focus:ring-2 focus:ring-blue-500/50 focus:border-blue-500/50 outline-none"
                              onKeyPress={(e) => {
                                if (e.key === "Enter") {
                                  updateCategory(
                                    category.id,
                                    (e.target as HTMLInputElement).value
                                  );
                                }
                              }}
                              autoFocus
                            />
                            <button
                              onClick={() => {
                                const input = document.querySelector(
                                  'input[type="text"]:focus'
                                ) as HTMLInputElement;
                                updateCategory(category.id, input.value);
                              }}
                              className="p-1 text-green-400 hover:text-green-300 hover:bg-green-500/10 rounded transition-all"
                            >
                              <Save className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => setEditingCategory(null)}
                              className="p-1 text-zinc-400 hover:text-zinc-300 hover:bg-zinc-600/20 rounded transition-all"
                            >
                              <X className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <>
                            <div className="flex items-center space-x-3">
                              <div className="w-2 h-2 bg-blue-500 rounded-full shadow-sm"></div>
                              <span className="text-zinc-200 font-medium">
                                {category.name}
                              </span>
                            </div>
                            <div className="flex items-center gap-1">
                              <button
                                onClick={() => setEditingCategory(category.id)}
                                className="p-1 text-zinc-400 hover:text-blue-400 hover:bg-blue-500/10 rounded transition-all"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() =>
                                  showConfirmModal(
                                    "Delete Category",
                                    `Are you sure you want to delete the category "${category.name}"? This action cannot be undone.`,
                                    () => deleteCategory(category.id),
                                    "danger"
                                  )
                                }
                                className="p-1 text-zinc-400 hover:text-red-400 hover:bg-red-500/10 rounded transition-all"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Providers Section */}
                <div className="bg-zinc-900/60 backdrop-blur-md rounded-xl border border-white/10 p-6 shadow-lg w-[65%]">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-gradient-to-br from-green-500/10 to-green-600/5 border border-green-500/20 backdrop-blur-sm rounded-lg flex items-center justify-center shadow-lg">
                        <span className="text-white font-semibold text-sm">
                          P
                        </span>
                      </div>
                      <div>
                        <h3 className="text-lg font-medium text-zinc-100">
                          Providers
                        </h3>
                        <p className="text-sm text-zinc-400 mt-1">
                          Configure Evaluation Provider
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Status and Error Messages */}
                  {(status || error) && (
                    <div className="mb-6">
                      {status && (
                        <div className="p-3 bg-blue-950/40 backdrop-blur-sm border border-blue-500/30 rounded-lg mb-2">
                          <p className="text-blue-300 text-sm">{status}</p>
                        </div>
                      )}
                      {error && (
                        <div className="p-3 bg-red-950/40 backdrop-blur-sm border border-red-500/30 rounded-lg">
                          <p className="text-red-300 text-sm">{error}</p>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="space-y-3 mb-6">
                    <div className="flex w-full justify-between">
                      <div className="w-[45%]">
                        <label
                          htmlFor="questionId"
                          className="block text-sm font-semibold text-gray-300 mb-2"
                        >
                          Metabase Question URL or ID
                        </label>
                        <input
                          type="text"
                          id="questionId"
                          value={questionId}
                          onChange={(e) => {
                            setQuestionId(e.target.value);
                            clearMessages();
                          }}
                          placeholder="Paste Metabase URL or enter question ID"
                          className="w-full px-4 py-2 bg-zinc-800/60 backdrop-blur-sm border border-white/10 rounded-lg focus:outline-none focus:ring-0 focus:border-white/20"
                          disabled={loading1}
                        />
                        {questionId && (
                          <p className="text-xs text-zinc-500 mt-1">
                            {extractQuestionIdFromUrl(questionId)
                              ? `Detected Question ID: ${extractQuestionIdFromUrl(questionId)}`
                              : /^\d+$/.test(questionId.trim())
                                ? `Question ID: ${questionId}`
                                : "Invalid URL or ID format"}
                          </p>
                        )}
                      </div>
                      <div className="w-[45%]">
                        <label
                          htmlFor="evalCategory"
                          className="block text-sm font-semibold text-gray-300 mb-2"
                        >
                          Eval Category
                        </label>
                        <select
                          id="evalCategory"
                          value={newProviderCategory}
                          onChange={(e) =>
                            setNewProviderCategory(e.target.value)
                          }
                          className="w-full px-4 py-[0.625rem] bg-zinc-800/60 backdrop-blur-sm border border-white/10 rounded-lg text-zinc-100 focus:ring-0 focus:border-emerald-500/50 outline-none transition-all"
                        >
                          <option
                            value=""
                            className="bg-zinc-800 text-zinc-400"
                          >
                            Select Category
                          </option>
                          {categories.map((category) => (
                            <option
                              key={category.id}
                              value={category.id}
                              className="bg-zinc-800 text-zinc-100"
                            >
                              {category.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <button
                        onClick={syncData}
                        disabled={
                          loading1 ||
                          !questionId.trim() ||
                          !newProviderCategory.trim()
                        }
                        className={`px-4 py-2 bg-gradient-to-br from-green-500/10 to-green-600/5 border border-green-500/20 
                          hover:from-green-600/10 hover:to-green-700/5 hover:border-green-600/20 
                          disabled:from-zinc-700/30 disabled:to-zinc-800/30 disabled:border-white/10 
                          backdrop-blur-sm text-white rounded-lg transition-all duration-200${
                            loading1 || !questionId.trim()
                              ? " cursor-not-allowed"
                              : " shadow-md hover:shadow-lg"
                          }`}
                      >
                        {loading1 ? (
                          <span className="flex items-center justify-center">
                            <svg
                              className="animate-spin -ml-1 mr-3 h-5 w-5 text-white"
                              xmlns="http://www.w3.org/2000/svg"
                              fill="none"
                              viewBox="0 0 24 24"
                            >
                              <circle
                                className="opacity-25"
                                cx="12"
                                cy="12"
                                r="10"
                                stroke="currentColor"
                                strokeWidth="4"
                              ></circle>
                              <path
                                className="opacity-75"
                                fill="currentColor"
                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                              ></path>
                            </svg>
                            Syncing...
                          </span>
                        ) : (
                          "Add Data"
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="space-y-3 max-h-64 overflow-y-auto scrollbar-hide">
                    {providers.map((provider) => (
                      <div
                        key={provider.id}
                        className="p-4 bg-zinc-800/40 backdrop-blur-sm rounded-lg hover:bg-zinc-700/50 transition-all duration-200 border border-white/5"
                      >
                        {editingProvider === provider.id ? (
                          <div className="space-y-3">
                            <select
                              defaultValue={provider.name}
                              className="w-full px-3 py-2 bg-zinc-700/60 backdrop-blur-sm border border-white/10 rounded-lg text-zinc-100 focus:ring-2 focus:ring-emerald-500/50 focus:border-emerald-500/50 outline-none"
                            >
                              {categories.map((category) => (
                                <option
                                  key={category.id}
                                  value={category.id}
                                  className="bg-zinc-700 text-zinc-100"
                                >
                                  {category.name}
                                </option>
                              ))}
                            </select>

                            <div className="flex gap-2">
                              <button
                                onClick={() => {
                                  const inputs = document.querySelectorAll(
                                    `input`
                                  ) as NodeListOf<HTMLInputElement>;
                                  const select = document.querySelectorAll(
                                    `select`
                                  ) as NodeListOf<HTMLSelectElement>;
                                  const name = inputs[inputs.length - 1].value;
                                  const category =
                                    select[select.length - 1].value;
                                  updateProvider(provider.id, {
                                    name,
                                    category,
                                  });
                                }}
                                className="px-3 py-1 bg-emerald-600/90 hover:bg-emerald-600 backdrop-blur-sm text-white rounded text-sm transition-all"
                              >
                                Save
                              </button>
                              <button
                                onClick={() => setEditingProvider(null)}
                                className="px-3 py-1 bg-zinc-600/60 hover:bg-zinc-600 backdrop-blur-sm text-zinc-200 rounded text-sm transition-all"
                              >
                                Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between">
                            <div className="flex items-center space-x-4">
                              <div className="w-10 h-10 bg-zinc-700/60 backdrop-blur-sm rounded-lg flex items-center justify-center border border-white/10">
                                <span className="text-emerald-400 font-semibold">
                                  {provider.name.charAt(0).toUpperCase()}
                                </span>
                              </div>
                              <div>
                                <div className="flex items-center space-x-2 mb-1">
                                  <h4 className="font-medium text-zinc-200">
                                    {provider.name}
                                  </h4>
                                  <span className="px-2 py-1 bg-gradient-to-br from-green-500/10 to-green-600/5 border border-green-500/20 text-emerald-300 text-xs rounded-full">
                                    {categories.find(
                                      (cat) => cat.id === provider.category
                                    )?.name || provider.category}
                                  </span>
                                  {provider.questionId && (
                                    <span className="px-2 py-1 bg-blue-500/10 border border-blue-500/20 text-blue-300 text-xs rounded-full">
                                      Q: {provider.questionId}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                            <div className="flex items-center gap-1">
                              {provider.questionId && (
                                <button
                                  onClick={() => refreshProvider(provider)}
                                  disabled={refreshingProvider === provider.id}
                                  className="p-1 text-zinc-400 hover:text-blue-400 hover:bg-blue-500/10 rounded transition-all disabled:opacity-50 disabled:cursor-not-allowed"
                                  title="Refresh data from Metabase"
                                >
                                  <RefreshCw
                                    className={`w-4 h-4 ${refreshingProvider === provider.id ? "animate-spin" : ""}`}
                                  />
                                </button>
                              )}
                              <button
                                onClick={() => setEditingProvider(provider.id)}
                                className="p-1 text-zinc-400 hover:text-emerald-300 hover:bg-gradient-to-br from-green-500/10 to-green-600/5 rounded transition-all"
                              >
                                <Edit className="w-4 h-4" />
                              </button>
                              <button
                                onClick={() =>
                                  showConfirmModal(
                                    "Delete Provider",
                                    `Are you sure you want to delete the provider "${provider.name}"? This action cannot be undone.`,
                                    () =>
                                      deleteProvider(
                                        provider.id,
                                        provider.category
                                      ),
                                    "danger"
                                  )
                                }
                                className="p-1 text-zinc-400 hover:text-red-400 hover:bg-red-500/10 rounded transition-all"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Eval Type Section */}
                <div className="bg-zinc-900/60 backdrop-blur-md rounded-xl border border-white/10 p-6 shadow-lg w-[65%]">
                  <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center space-x-3">
                      <div className="w-10 h-10 bg-gradient-to-br from-purple-500/10 to-purple-600/5 border border-purple-500/20 backdrop-blur-sm rounded-lg flex items-center justify-center shadow-lg">
                        <span className="text-white font-semibold text-sm">
                          E
                        </span>
                      </div>
                      <div>
                        <h3 className="text-lg font-medium text-zinc-100">
                          Eval Type
                        </h3>
                        <p className="text-sm text-zinc-400 mt-1">
                          Manage evaluation type settings
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-6">
                    {/* Update Section */}
                    <div className="p-4 bg-zinc-800/40 backdrop-blur-sm rounded-lg border border-white/5">
                      <h4 className="text-sm font-medium text-zinc-200 mb-3">
                        Update Name
                      </h4>
                      {editingEvalType ? (
                        <div className="space-y-3">
                          <input
                            type="text"
                            value={newEvalTypeName}
                            onChange={(e) => setNewEvalTypeName(e.target.value)}
                            placeholder="Enter new name..."
                            className="w-full px-4 py-2 bg-zinc-700/60 backdrop-blur-sm border border-white/10 rounded-lg text-zinc-100 placeholder-zinc-500 focus:ring-2 focus:ring-purple-500/50 focus:border-purple-500/50 outline-none transition-all"
                            onKeyPress={(e) => {
                              if (e.key === "Enter") {
                                updateEvalType(newEvalTypeName);
                              }
                            }}
                            autoFocus
                          />
                          <div className="flex gap-2">
                            <button
                              onClick={() => updateEvalType(newEvalTypeName)}
                              disabled={!newEvalTypeName.trim()}
                              className="px-4 py-2 bg-purple-600/90 hover:bg-purple-600 disabled:bg-zinc-600/40 disabled:text-zinc-500 backdrop-blur-sm text-white rounded-lg text-sm transition-all"
                            >
                              Save
                            </button>
                            <button
                              onClick={() => {
                                setEditingEvalType(false);
                                setNewEvalTypeName("");
                              }}
                              className="px-4 py-2 bg-zinc-600/60 hover:bg-zinc-600 backdrop-blur-sm text-zinc-200 rounded-lg text-sm transition-all"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-sm text-zinc-400">
                              Current:{" "}
                              <span className="font-mono bg-zinc-700/60 backdrop-blur-sm px-2 py-1 rounded text-xs text-purple-300 border border-white/10">
                                {evalType}
                              </span>
                            </p>
                          </div>
                          <button
                            onClick={() => {
                              setEditingEvalType(true);
                              setNewEvalTypeName(
                                evalType
                                  .replace(/-/g, " ")
                                  .replace(/\b\w/g, (l) => l.toUpperCase())
                              );
                            }}
                            className="px-3 py-1 bg-gradient-to-br from-purple-500/10 to-purple-600/5 border border-purple-500/20 hover:from-purple-600/10 hover:to-purple-700/5 hover:border-purple-600/20 backdrop-blur-sm text-white rounded text-sm transition-all"
                          >
                            Rename
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Delete Section */}
                    <div className="p-4 bg-red-950/40 backdrop-blur-sm border border-red-500/20 rounded-lg">
                      <h4 className="text-sm font-medium text-red-300 mb-2">
                        Danger Zone
                      </h4>
                      <p className="text-sm text-red-400 mb-3">
                        Permanently delete "{evalType}" and all associated data.
                      </p>
                      <button
                        onClick={() =>
                          showConfirmModal(
                            "Delete Eval Type",
                            `Are you sure you want to delete the eval type "${evalType}" and all associated data? This action cannot be undone.`,
                            deleteEvalType,
                            "danger"
                          )
                        }
                        className="px-4 py-2 bg-red-600/90 hover:bg-red-600 backdrop-blur-sm text-white rounded-lg text-sm transition-all shadow-lg"
                      >
                        Delete Forever
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </motion.div>
      </div>

      {/* Notification Container */}
      <div className="fixed top-4 right-4 z-[60] space-y-2">
        <AnimatePresence>
          {notifications.map((notification) => (
            <NotificationToast
              key={notification.id}
              notification={notification}
              onClose={() => removeNotification(notification.id)}
            />
          ))}
        </AnimatePresence>
      </div>

      {/* Confirmation Modal */}
      <ConfirmationModal
        isOpen={confirmModal.isOpen}
        onClose={() => setConfirmModal((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={confirmModal.onConfirm}
        title={confirmModal.title}
        message={confirmModal.message}
        type={confirmModal.type}
      />
    </>
  );
}