// /teams/_services/evalService.ts

import { collection, getDocs, doc, getDoc } from 'firebase/firestore';
import { db } from '../../utils/init-firebase'; // Updated to match your import path
import { EvalOption } from '../_types/team.types';

interface EvalStructure {
  evalTypes: EvalOption[];
  evalCategories: { [evalType: string]: EvalOption[] };
  evalProviders: { [evalCategory: string]: EvalOption[] };
}

class EvalService {
  private cache: EvalStructure | null = null;
  private cacheTimestamp: number = 0;
  private readonly CACHE_DURATION = 5 * 60 * 1000; // 5 minutes

  /**
   * Get all eval types from Firestore Evals collection
   */
  async getEvalTypes(): Promise<EvalOption[]> {
    try {
      const evalsCollection = collection(db, 'Evals');
      const snapshot = await getDocs(evalsCollection);

      const evalTypes: EvalOption[] = snapshot.docs.map(doc => ({
        value: doc.id,
        label: this.formatLabel(doc.id)
      }));

      console.log('Fetched eval types:', evalTypes);
      return evalTypes;
    } catch (error) {
      console.error('Error fetching eval types:', error);
      throw new Error('Failed to fetch eval types');
    }
  }

  /**
   * Get all categories for a specific eval type
   */
  async getEvalCategories(evalType: string): Promise<EvalOption[]> {
    try {
      const evalDoc = doc(db, 'Evals', evalType);
      const docSnapshot = await getDoc(evalDoc);

      if (!docSnapshot.exists()) {
        console.warn(`Eval type document '${evalType}' not found`);
        return [];
      }

      const data = docSnapshot.data();
      const categories: EvalOption[] = [];

      // Get all collection names in the eval document (these are categories)
      for (const key in data) {
        if (key !== 'metadata' && typeof data[key] === 'object' && data[key] !== null) {
          categories.push({
            value: key,
            label: this.formatLabel(key)
          });
        }
      }

      console.log(`Fetched categories for ${evalType}:`, categories);
      return categories;
    } catch (error) {
      console.error(`Error fetching categories for ${evalType}:`, error);
      throw new Error(`Failed to fetch categories for ${evalType}`);
    }
  }

  /**
   * Get all providers for a specific eval category
   */
  async getEvalProviders(evalType: string, evalCategory: string): Promise<EvalOption[]> {
    try {
      const evalDoc = doc(db, 'Evals', evalType);
      const docSnapshot = await getDoc(evalDoc);

      if (!docSnapshot.exists()) {
        console.warn(`Eval type document '${evalType}' not found`);
        return [];
      }

      const data = docSnapshot.data();
      const categoryData = data[evalCategory];

      if (!categoryData || typeof categoryData !== 'object') {
        console.warn(`Category '${evalCategory}' not found in eval type '${evalType}'`);
        return [];
      }

      const providers: EvalOption[] = [];

      // Get all provider names from the category data
      for (const providerKey in categoryData) {
        if (providerKey !== 'metadata') {
          providers.push({
            value: providerKey,
            label: this.formatLabel(providerKey)
          });
        }
      }

      console.log(`Fetched providers for ${evalType}/${evalCategory}:`, providers);
      return providers;
    } catch (error) {
      console.error(`Error fetching providers for ${evalType}/${evalCategory}:`, error);
      throw new Error(`Failed to fetch providers for ${evalType}/${evalCategory}`);
    }
  }

  /**
   * Format document ID into a human-readable label
   */
  private formatLabel(id: string): string {
    return id
      .replace(/[-_]/g, ' ')
      .replace(/\b\w/g, (char) => char.toUpperCase());
  }

  /**
   * Get the full eval structure with caching
   */
  async getFullEvalStructure(): Promise<EvalStructure> {
    const now = Date.now();

    // Return cached data if it's still valid
    if (this.cache && (now - this.cacheTimestamp) < this.CACHE_DURATION) {
      return this.cache;
    }

    try {
      const evalTypes = await this.getEvalTypes();
      const evalCategories: { [evalType: string]: EvalOption[] } = {};
      const evalProviders: { [evalCategory: string]: EvalOption[] } = {};

      // Get categories for each eval type
      for (const evalType of evalTypes) {
        const categories = await this.getEvalCategories(evalType.value);
        evalCategories[evalType.value] = categories;

        // Get providers for each category
        for (const category of categories) {
          const categoryKey = `${evalType.value}/${category.value}`;
          const providers = await this.getEvalProviders(evalType.value, category.value);
          evalProviders[categoryKey] = providers;
        }
      }

      this.cache = {
        evalTypes,
        evalCategories,
        evalProviders
      };
      this.cacheTimestamp = now;

      return this.cache;
    } catch (error) {
      console.error('Error fetching full eval structure:', error);
      throw new Error('Failed to fetch eval structure');
    }
  }

  /**
   * Clear the cache (useful for testing or forced refresh)
   */
  clearCache(): void {
    this.cache = null;
    this.cacheTimestamp = 0;
  }
}

// Export a singleton instance
export const evalService = new EvalService();