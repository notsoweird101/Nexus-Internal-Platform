// _hooks/useDataProgressionQueries.ts
import { useQuery, useQueries } from '@tanstack/react-query';
import { collection, doc, getDocs, getDoc, query, where, orderBy } from 'firebase/firestore';
import { db } from '@/app/utils/init-firebase';
import { getCache, setCache } from '@/app/utils/cacheManager';
import { ToolData, FeatureData, SubFeatureData } from '../_stores/dataProgressionStore';

// Cache keys
const CACHE_KEYS = {
  TOOLS: 'data-progression-tools',
  FEATURES: 'data-progression-features',
  SUBFEATURES: 'data-progression-subfeatures',
  CATEGORIES: 'data-progression-categories',
  TOOL_STRUCTURE: 'tool-structure-fusion-360', // NEW
} as const;

// Cache duration (5 minutes)
const CACHE_DURATION = 5 * 60 * 1000;

// NEW: Types for the tools document structure
export interface SubFeatureStructure {
  sub_feature_id: string;
  sub_feature_name: string;
}

export interface FeatureStructure {
  category: string;
  feature_id: string;
  feature_name: string;
  subfeatures: SubFeatureStructure[];
}

export interface ToolStructure {
  tool_id: string;
  tool_name: string;
  tool_tag: string;
  evaluation_cycles: string[];
  features: FeatureStructure[];
}

// NEW: Fetch the tools document for sidebar structure
export const fetchToolStructure = async (): Promise<ToolStructure> => {
  const cacheKey = CACHE_KEYS.TOOL_STRUCTURE;

  // Try cache first
  try {
    const cached = await getCache(cacheKey);
    if (cached && cached.timestamp && Date.now() - cached.timestamp < CACHE_DURATION) {
      console.log('🎯 DataProgression: Using cached tool structure');
      return cached.data;
    }
  } catch (error) {
    console.warn('Cache read failed for tool structure:', error);
  }

  // Fetch from Firestore
  console.log('🔥 DataProgression: Fetching tool structure from tools/fusion-360');
  const docRef = doc(db, 'tools', 'fusion-360');
  const docSnap = await getDoc(docRef);

  if (!docSnap.exists()) {
    throw new Error('Fusion 360 tool document not found');
  }

  const data = docSnap.data() as ToolStructure;

  // Cache the result
  try {
    await setCache(cacheKey, {
      data,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.warn('Cache write failed for tool structure:', error);
  }

  return data;
};

// Fetch tools data (fusion-360 document from tools collection)
export const fetchToolsData = async (): Promise<ToolData> => {
  const cacheKey = CACHE_KEYS.TOOLS;

  // Try cache first
  try {
    const cached = await getCache(cacheKey);
    if (cached && cached.timestamp && Date.now() - cached.timestamp < CACHE_DURATION) {
      console.log('🎯 DataProgression: Using cached tools data');
      return cached.data;
    }
  } catch (error) {
    console.warn('Cache read failed for tools:', error);
  }

  // Fetch from Firestore
  console.log('🔥 DataProgression: Fetching tools data from Firestore');
  const docRef = doc(db, 'tools', 'fusion-360');
  const docSnap = await getDoc(docRef);

  if (!docSnap.exists()) {
    throw new Error('Fusion 360 tool document not found');
  }

  const data = { id: docSnap.id, ...docSnap.data() } as ToolData;

  // Cache the result
  try {
    await setCache(cacheKey, {
      data,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.warn('Cache write failed for tools:', error);
  }

  return data;
};

// Fetch all featurewise data (data-progression-featurewise collection)
export const fetchFeaturesData = async (cycleId?: string): Promise<FeatureData[]> => {
  const cacheKey = cycleId ? `${CACHE_KEYS.FEATURES}-${cycleId}` : CACHE_KEYS.FEATURES;

  // Try cache first
  try {
    const cached = await getCache(cacheKey);
    if (cached && cached.timestamp && Date.now() - cached.timestamp < CACHE_DURATION) {
      console.log('🎯 DataProgression: Using cached features data');
      return cached.data;
    }
  } catch (error) {
    console.warn('Cache read failed for features:', error);
  }

  // Fetch from Firestore
  console.log('🔥 DataProgression: Fetching features data from data-progression-featurewise collection', cycleId ? `for cycle: ${cycleId}` : '');

  let featuresQuery;
  if (cycleId) {
    featuresQuery = query(
      collection(db, 'data-progression-featurewise'),
      where('cycle_id', '==', cycleId)
    );
  } else {
    featuresQuery = query(
      collection(db, 'data-progression-featurewise')
    );
  }

  const querySnapshot = await getDocs(featuresQuery);
  const data: FeatureData[] = [];

  querySnapshot.forEach((doc) => {
    const docData = doc.data();
    console.log(`📄 Found feature document: ${doc.id}`, docData);
    data.push({ id: doc.id, ...(docData as object) } as FeatureData);
  });

  console.log(`✅ DataProgression: Loaded ${data.length} feature documents`);

  // Cache the result
  try {
    await setCache(cacheKey, {
      data,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.warn('Cache write failed for features:', error);
  }

  return data;
};

// Fetch all subfeaturewise data (data-progression-subfeaturewise collection)
export const fetchSubFeaturesData = async (cycleId?: string): Promise<SubFeatureData[]> => {
  const cacheKey = cycleId ? `${CACHE_KEYS.SUBFEATURES}-${cycleId}` : CACHE_KEYS.SUBFEATURES;

  // Try cache first
  try {
    const cached = await getCache(cacheKey);
    if (cached && cached.timestamp && Date.now() - cached.timestamp < CACHE_DURATION) {
      console.log('🎯 DataProgression: Using cached subfeatures data');
      return cached.data;
    }
  } catch (error) {
    console.warn('Cache read failed for subfeatures:', error);
  }

  // Fetch from Firestore
  console.log('🔥 DataProgression: Fetching subfeatures data from data-progression-subfeaturewise collection', cycleId ? `for cycle: ${cycleId}` : '');

  let subFeaturesQuery;
  if (cycleId) {
    subFeaturesQuery = query(
      collection(db, 'data-progression-subfeaturewise'),
      where('cycle_id', '==', cycleId)
    );
  } else {
    subFeaturesQuery = query(
      collection(db, 'data-progression-subfeaturewise')
    );
  }

  const querySnapshot = await getDocs(subFeaturesQuery);
  const data: SubFeatureData[] = [];

  querySnapshot.forEach((doc) => {
    const docData = doc.data();
    console.log(`📄 Found subfeature document: ${doc.id}`, docData);
    data.push({ id: doc.id, ...(docData as object) } as SubFeatureData);
  });

  console.log(`✅ DataProgression: Loaded ${data.length} subfeature documents`);

  // Cache the result
  try {
    await setCache(cacheKey, {
      data,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.warn('Cache write failed for subfeatures:', error);
  }

  return data;
};

// Fetch features for a specific category
export const fetchFeaturesByCategory = async (category: string): Promise<FeatureData[]> => {
  const cacheKey = `${CACHE_KEYS.FEATURES}-${category}`;

  // Try cache first
  try {
    const cached = await getCache(cacheKey);
    if (cached && cached.timestamp && Date.now() - cached.timestamp < CACHE_DURATION) {
      console.log(`🎯 DataProgression: Using cached features data for category: ${category}`);
      return cached.data;
    }
  } catch (error) {
    console.warn(`Cache read failed for features category ${category}:`, error);
  }

  // Fetch from Firestore
  console.log(`🔥 DataProgression: Fetching features data for category: ${category}`);
  const featuresQuery = query(
    collection(db, 'data-progression-featurewise'),
    where('category', '==', category),
    orderBy('feature_name')
  );

  const querySnapshot = await getDocs(featuresQuery);
  const data: FeatureData[] = [];

  querySnapshot.forEach((doc) => {
    data.push({ id: doc.id, ...doc.data() } as FeatureData);
  });

  // Cache the result
  try {
    await setCache(cacheKey, {
      data,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.warn(`Cache write failed for features category ${category}:`, error);
  }

  return data;
};

// Fetch subfeatures for a specific feature
export const fetchSubFeaturesByFeature = async (featureId: string): Promise<SubFeatureData[]> => {
  const cacheKey = `${CACHE_KEYS.SUBFEATURES}-${featureId}`;

  // Try cache first
  try {
    const cached = await getCache(cacheKey);
    if (cached && cached.timestamp && Date.now() - cached.timestamp < CACHE_DURATION) {
      console.log(`🎯 DataProgression: Using cached subfeatures data for feature: ${featureId}`);
      return cached.data;
    }
  } catch (error) {
    console.warn(`Cache read failed for subfeatures feature ${featureId}:`, error);
  }

  // Fetch from Firestore
  console.log(`🔥 DataProgression: Fetching subfeatures data for feature: ${featureId}`);
  const subFeaturesQuery = query(
    collection(db, 'data-progression-subfeaturewise'),
    where('feature_id', '==', featureId),
    orderBy('sub_feature_name')
  );

  const querySnapshot = await getDocs(subFeaturesQuery);
  const data: SubFeatureData[] = [];

  querySnapshot.forEach((doc) => {
    data.push({ id: doc.id, ...doc.data() } as SubFeatureData);
  });

  // Cache the result
  try {
    await setCache(cacheKey, {
      data,
      timestamp: Date.now(),
    });
  } catch (error) {
    console.warn(`Cache write failed for subfeatures feature ${featureId}:`, error);
  }

  return data;
};

// React Query Hooks

// NEW: Hook to fetch tool structure (for sidebar)
export const useToolStructure = () => {
  return useQuery({
    queryKey: ['dataProgression', 'toolStructure'],
    queryFn: fetchToolStructure,
    staleTime: CACHE_DURATION,
    gcTime: CACHE_DURATION * 2,
    refetchOnWindowFocus: false,
    retry: 3,
  });
};

// Hook to fetch tools data
export const useToolsData = () => {
  return useQuery({
    queryKey: ['dataProgression', 'tools'],
    queryFn: fetchToolsData,
    staleTime: CACHE_DURATION,
    gcTime: CACHE_DURATION * 2,
    refetchOnWindowFocus: false,
    retry: 3,
  });
};

// Hook to fetch all features data
export const useFeaturesData = (cycleId?: string) => {
  return useQuery({
    queryKey: ['dataProgression', 'features', cycleId || 'all'],
    queryFn: () => fetchFeaturesData(cycleId),
    staleTime: CACHE_DURATION,
    gcTime: CACHE_DURATION * 2,
    refetchOnWindowFocus: false,
    retry: 3,
  });
};

// Hook to fetch all subfeatures data
export const useSubFeaturesData = (cycleId?: string) => {
  return useQuery({
    queryKey: ['dataProgression', 'subfeatures', cycleId || 'all'],
    queryFn: () => fetchSubFeaturesData(cycleId),
    staleTime: CACHE_DURATION,
    gcTime: CACHE_DURATION * 2,
    refetchOnWindowFocus: false,
    retry: 3,
  });
};

// Hook to fetch features by category
export const useFeaturesByCategory = (category: string | null) => {
  return useQuery({
    queryKey: ['dataProgression', 'features', 'category', category],
    queryFn: () => category ? fetchFeaturesByCategory(category) : Promise.resolve([]),
    enabled: !!category,
    staleTime: CACHE_DURATION,
    gcTime: CACHE_DURATION * 2,
    refetchOnWindowFocus: false,
    retry: 3,
  });
};

// Hook to fetch subfeatures by feature
export const useSubFeaturesByFeature = (featureId: string | null) => {
  return useQuery({
    queryKey: ['dataProgression', 'subfeatures', 'feature', featureId],
    queryFn: () => featureId ? fetchSubFeaturesByFeature(featureId) : Promise.resolve([]),
    enabled: !!featureId,
    staleTime: CACHE_DURATION,
    gcTime: CACHE_DURATION * 2,
    refetchOnWindowFocus: false,
    retry: 3,
  });
};

// Hook to fetch all data at once for overview page
export const useDataProgressionOverview = (cycleId?: string) => {
  return useQueries({
    queries: [
      {
        queryKey: ['dataProgression', 'tools'],
        queryFn: fetchToolsData,
        staleTime: CACHE_DURATION,
        gcTime: CACHE_DURATION * 2,
        refetchOnWindowFocus: false,
        retry: 3,
      },
      {
        queryKey: ['dataProgression', 'features', cycleId || 'all'],
        queryFn: () => fetchFeaturesData(cycleId),
        staleTime: CACHE_DURATION,
        gcTime: CACHE_DURATION * 2,
        refetchOnWindowFocus: false,
        retry: 3,
      },
      {
        queryKey: ['dataProgression', 'subfeatures', cycleId || 'all'],
        queryFn: () => fetchSubFeaturesData(cycleId),
        staleTime: CACHE_DURATION,
        gcTime: CACHE_DURATION * 2,
        refetchOnWindowFocus: false,
        retry: 3,
      },
    ],
  });
};
