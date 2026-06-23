// _stores/dataProgressionStore.ts
import { create } from 'zustand';
import { devtools, persist, subscribeWithSelector } from 'zustand/middleware';
import { immer } from 'zustand/middleware/immer';

// Types
export interface ToolData {
  id: string;
  name: string;
  description: string;
  version: string;
  categories: string[];
  features: Record<string, string[]>;
  lastUpdated: string;
  totalFeatures: number;
  supportedFormats: string[];
}

// Updated interfaces to match Firestore structure
export interface FeatureData {
  id: string;
  tool_id: string;
  cycle_id: string;
  feature_id: string;
  feature_name: string;
  tag: string;
  category: string;
  total_data_points: number;
  distributions: {
    resolutions: Record<string, number>;
    os_types: Record<string, number>;
    contextual: {
      contextual: number;
      non_contextual: number;
    };
  };
}

export interface SubFeatureData {
  id: string;
  tool_id: string;
  cycle_id: string;
  feature_id: string;
  sub_feature_id: string;
  sub_feature_name: string;
  tag: string;
  category: string;
  total_count: number;
  distributions: {
    resolutions: Record<string, number>;
    os_types: Record<string, number>;
    contextual: {
      contextual: number;
      non_contextual: number;
    };
  };
}

// Helper function to get data points count from either type
export const getDataPointsCount = (item: FeatureData | SubFeatureData): number => {
  return 'total_data_points' in item ? item.total_data_points : item.total_count;
};

export interface CategoryStats {
  name: string;
  totalFeatures: number;
  totalDataPoints: number;
  averageSuccessRate: number;
  mostUsedFeature: string;
  leastUsedFeature: string;
}

export interface DataProgressionState {
  // Data
  toolData: ToolData | null;
  categoriesData: Record<string, FeatureData[]>;
  featuresData: Record<string, FeatureData>;
  subFeaturesData: Record<string, SubFeatureData>;

  // Loading states
  loading: boolean;
  categoriesLoading: boolean;
  featuresLoading: boolean;
  subFeaturesLoading: boolean;

  // Error states
  error: string | null;
  categoriesError: string | null;
  featuresError: string | null;
  subFeaturesError: string | null;

  // UI state
  selectedCategory: string | null;
  selectedFeature: string | null;
  selectedSubFeature: string | null;
  expandedCategories: Record<string, boolean>;
  expandedFeatures: Record<string, boolean>; // NEW

  // Cache
  lastFetched: number | null;
  cacheValidDuration: number;

  // Computed stats
  categoryStats: Record<string, CategoryStats>;
  overallStats: {
    totalCategories: number;
    totalFeatures: number;
    totalDataPoints: number;
    averageSuccessRate: number;
    mostActiveCategory: string;
    leastActiveCategory: string;
  } | null;
}

export interface DataProgressionActions {
  // Data fetchers
  setToolData: (data: ToolData) => void;
  setCategoriesData: (data: Record<string, FeatureData[]>) => void;
  setFeaturesData: (data: Record<string, FeatureData>) => void;
  setSubFeaturesData: (data: Record<string, SubFeatureData>) => void;

  // Loading setters
  setLoading: (loading: boolean) => void;
  setCategoriesLoading: (loading: boolean) => void;
  setFeaturesLoading: (loading: boolean) => void;
  setSubFeaturesLoading: (loading: boolean) => void;

  // Error setters
  setError: (error: string | null) => void;
  setCategoriesError: (error: string | null) => void;
  setFeaturesError: (error: string | null) => void;
  setSubFeaturesError: (error: string | null) => void;

  // UI actions
  setSelectedCategory: (category: string | null) => void;
  setSelectedFeature: (feature: string | null) => void;
  setSelectedSubFeature: (subFeature: string | null) => void;
  toggleCategoryExpansion: (category: string) => void;
  toggleFeatureExpansion: (featureId: string) => void; // NEW

  // Cache management
  updateLastFetched: () => void;
  isCacheValid: () => boolean;
  clearCache: () => void;

  // Computed getters
  getCategoryStats: () => Record<string, CategoryStats>;
  getOverallStats: () => DataProgressionState['overallStats'];
  getCategoriesList: () => string[];
  getFeaturesForCategory: (category: string) => FeatureData[];
  getSubFeaturesForFeature: (featureId: string) => SubFeatureData[];

  // Reset actions
  reset: () => void;
}

type DataProgressionStore = DataProgressionState & DataProgressionActions;

const initialState: DataProgressionState = {
  toolData: null,
  categoriesData: {},
  featuresData: {},
  subFeaturesData: {},
  loading: false,
  categoriesLoading: false,
  featuresLoading: false,
  subFeaturesLoading: false,
  error: null,
  categoriesError: null,
  featuresError: null,
  subFeaturesError: null,
  selectedCategory: null,
  selectedFeature: null,
  selectedSubFeature: null,
  expandedCategories: {},
  expandedFeatures: {}, // NEW
  lastFetched: null,
  cacheValidDuration: 5 * 60 * 1000,
  categoryStats: {},
  overallStats: null,
};

export const useDataProgressionStore = create<DataProgressionStore>()(
  devtools(
    persist(
      subscribeWithSelector(
        immer((set, get) => ({
          ...initialState,

          // Data setters
          setToolData: (data: ToolData) => {
            set((state) => {
              state.toolData = data;
              state.updateLastFetched();
            });
          },

          setCategoriesData: (data: Record<string, FeatureData[]>) => {
            set((state) => {
              state.categoriesData = data;
              state.categoryStats = state.getCategoryStats();
              state.overallStats = state.getOverallStats();
              state.updateLastFetched();
            });
          },

          setFeaturesData: (data: Record<string, FeatureData>) => {
            set((state) => {
              state.featuresData = data;
              state.updateLastFetched();
            });
          },

          setSubFeaturesData: (data: Record<string, SubFeatureData>) => {
            set((state) => {
              state.subFeaturesData = data;
              state.updateLastFetched();
            });
          },

          // Loading setters
          setLoading: (loading: boolean) => {
            set((state) => {
              state.loading = loading;
            });
          },

          setCategoriesLoading: (loading: boolean) => {
            set((state) => {
              state.categoriesLoading = loading;
            });
          },

          setFeaturesLoading: (loading: boolean) => {
            set((state) => {
              state.featuresLoading = loading;
            });
          },

          setSubFeaturesLoading: (loading: boolean) => {
            set((state) => {
              state.subFeaturesLoading = loading;
            });
          },

          // Error setters
          setError: (error: string | null) => {
            set((state) => {
              state.error = error;
            });
          },

          setCategoriesError: (error: string | null) => {
            set((state) => {
              state.categoriesError = error;
            });
          },

          setFeaturesError: (error: string | null) => {
            set((state) => {
              state.featuresError = error;
            });
          },

          setSubFeaturesError: (error: string | null) => {
            set((state) => {
              state.subFeaturesError = error;
            });
          },

          // UI actions
          setSelectedCategory: (category: string | null) => {
            set((state) => {
              state.selectedCategory = category;
              if (category !== get().selectedCategory) {
                state.selectedFeature = null;
                state.selectedSubFeature = null;
              }
            });
          },

          setSelectedFeature: (feature: string | null) => {
            set((state) => {
              state.selectedFeature = feature;
              if (feature !== get().selectedFeature) {
                state.selectedSubFeature = null;
              }
            });
          },

          setSelectedSubFeature: (subFeature: string | null) => {
            set((state) => {
              state.selectedSubFeature = subFeature;
            });
          },

          toggleCategoryExpansion: (category: string) => {
            set((state) => {
              state.expandedCategories[category] = !state.expandedCategories[category];
            });
          },

          // NEW: Toggle feature expansion
          toggleFeatureExpansion: (featureId: string) => {
            set((state) => {
              state.expandedFeatures[featureId] = !state.expandedFeatures[featureId];
            });
          },

          // Cache management
          updateLastFetched: () => {
            set((state) => {
              state.lastFetched = Date.now();
            });
          },

          isCacheValid: () => {
            const state = get();
            if (!state.lastFetched) return false;
            return Date.now() - state.lastFetched < state.cacheValidDuration;
          },

          clearCache: () => {
            set((state) => {
              state.categoriesData = {};
              state.featuresData = {};
              state.subFeaturesData = {};
              state.categoryStats = {};
              state.overallStats = null;
              state.lastFetched = null;
            });
          },

          // Computed getters
          getCategoryStats: (): Record<string, CategoryStats> => {
            const state = get();
            const stats: Record<string, CategoryStats> = {};

            Object.entries(state.categoriesData).forEach(([category, features]) => {
              const totalFeatures = features.length;
              const totalDataPoints = features.reduce((sum, feature) => {
                const dataPoints = getDataPointsCount(feature);
                return sum + dataPoints;
              }, 0);

              const averageSuccessRate = features.reduce((sum, feature) => {
                const contextual = feature?.distributions?.contextual?.contextual || 0;
                const total = getDataPointsCount(feature) || 1;
                return sum + (contextual / total * 100);
              }, 0) / totalFeatures;

              const sortedByUsage = [...features].sort((a, b) => {
                const aOps = getDataPointsCount(a);
                const bOps = getDataPointsCount(b);
                return bOps - aOps;
              });

              stats[category] = {
                name: category,
                totalFeatures,
                totalDataPoints,
                averageSuccessRate: Math.round(averageSuccessRate * 100) / 100,
                mostUsedFeature: sortedByUsage[0]?.feature_name || '',
                leastUsedFeature: sortedByUsage[sortedByUsage.length - 1]?.feature_name || '',
              };
            });

            return stats;
          },

          getOverallStats: (): DataProgressionState['overallStats'] => {
            const state = get();
            const categories = Object.keys(state.categoriesData);

            if (categories.length === 0) return null;

            const totalCategories = categories.length;
            let totalFeatures = 0;
            let totalDataPoints = 0;
            let totalSuccessRate = 0;
            let validFeatures = 0;

            const categoryDataPoints: Record<string, number> = {};

            Object.entries(state.categoriesData).forEach(([category, features]) => {
              totalFeatures += features.length;
              const categoryTotal = features.reduce((sum, feature) => {
                const dataPoints = getDataPointsCount(feature);
                const contextual = feature?.distributions?.contextual?.contextual || 0;
                const successRate = dataPoints > 0 ? (contextual / dataPoints * 100) : 0;

                totalDataPoints += dataPoints;
                totalSuccessRate += successRate;
                validFeatures++;
                return sum + dataPoints;
              }, 0);
              categoryDataPoints[category] = categoryTotal;
            });

            const sortedCategories = Object.entries(categoryDataPoints)
              .sort(([,a], [,b]) => b - a);

            return {
              totalCategories,
              totalFeatures,
              totalDataPoints,
              averageSuccessRate: validFeatures > 0 ? Math.round((totalSuccessRate / validFeatures) * 100) / 100 : 0,
              mostActiveCategory: sortedCategories[0]?.[0] || '',
              leastActiveCategory: sortedCategories[sortedCategories.length - 1]?.[0] || '',
            };
          },

          getCategoriesList: (): string[] => {
            const state = get();
            return Object.keys(state.categoriesData);
          },

          getFeaturesForCategory: (category: string): FeatureData[] => {
            const state = get();
            return state.categoriesData[category] || [];
          },

          getSubFeaturesForFeature: (featureId: string): SubFeatureData[] => {
            const state = get();
            return Object.values(state.subFeaturesData).filter(
              subFeature => subFeature.feature_id === featureId
            );
          },

          // Reset
          reset: () => {
            set(() => ({ ...initialState }));
          },
        }))
      ),
      {
        name: 'data-progression-store',
        partialize: (state) => ({
          categoriesData: state.categoriesData,
          featuresData: state.featuresData,
          subFeaturesData: state.subFeaturesData,
          selectedCategory: state.selectedCategory,
          selectedFeature: state.selectedFeature,
          selectedSubFeature: state.selectedSubFeature,
          expandedCategories: state.expandedCategories,
          expandedFeatures: state.expandedFeatures, // NEW
          lastFetched: state.lastFetched,
        }),
      }
    )
  )
);
