// /boards/_services/evalService.ts

import { collection, getDocs, doc, getDoc } from 'firebase/firestore';
import { db } from '../../utils/init-firebase'; // Updated to match your import path
import { EvalOption } from '../_types/board.types';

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
      const categories: EvalOption[] = Object.keys(data)
        .filter(key => typeof data[key] === 'object' && data[key] !== null)
        .map(categoryKey => ({
          value: categoryKey,
          label: this.formatLabel(categoryKey)
        }));

      console.log(`Fetched categories for ${evalType}:`, categories);
      return categories;
    } catch (error) {
      console.error(`Error fetching categories for ${evalType}:`, error);
      throw new Error(`Failed to fetch categories for ${evalType}`);
    }
  }

  /**
   * Get all providers for a specific eval type and category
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
        console.warn(`Category '${evalCategory}' not found in '${evalType}'`);
        return [];
      }

      const providers: EvalOption[] = Object.keys(categoryData)
        .filter(key => typeof categoryData[key] === 'object' && categoryData[key] !== null)
        .map(providerKey => ({
          value: providerKey,
          label: this.formatLabel(providerKey)
        }));

      console.log(`Fetched providers for ${evalType}/${evalCategory}:`, providers);
      return providers;
    } catch (error) {
      console.error(`Error fetching providers for ${evalType}/${evalCategory}:`, error);
      throw new Error(`Failed to fetch providers for ${evalType}/${evalCategory}`);
    }
  }

  /**
   * Get the complete eval structure (cached for performance)
   */
  async getCompleteEvalStructure(): Promise<EvalStructure> {
    const now = Date.now();
    
    // Return cached data if available and not expired
    if (this.cache && (now - this.cacheTimestamp) < this.CACHE_DURATION) {
      console.log('Returning cached eval structure');
      return this.cache;
    }

    try {
      console.log('Fetching complete eval structure from Firestore...');
      
      // Get all eval types
      const evalTypes = await this.getEvalTypes();
      
      // Get categories for each eval type
      const evalCategories: { [evalType: string]: EvalOption[] } = {};
      const evalProviders: { [evalCategory: string]: EvalOption[] } = {};
      
      for (const evalType of evalTypes) {
        const categories = await this.getEvalCategories(evalType.value);
        evalCategories[evalType.value] = categories;
        
        // Get providers for each category
        for (const category of categories) {
          const providers = await this.getEvalProviders(evalType.value, category.value);
          evalProviders[category.value] = providers;
        }
      }

      const structure: EvalStructure = {
        evalTypes,
        evalCategories,
        evalProviders
      };

      // Cache the result
      this.cache = structure;
      this.cacheTimestamp = now;
      
      console.log('Complete eval structure fetched and cached:', structure);
      return structure;
    } catch (error) {
      console.error('Error fetching complete eval structure:', error);
      throw new Error('Failed to fetch eval structure');
    }
  }

  /**
   * Clear the cache (useful for debugging or force refresh)
   */
  clearCache(): void {
    this.cache = null;
    this.cacheTimestamp = 0;
    console.log('Eval structure cache cleared');
  }

  /**
   * Format a key into a human-readable label
   */
  private formatLabel(key: string): string {
    return key
      .replace(/[-_]/g, ' ')
      .replace(/\b\w/g, (char) => char.toUpperCase())
      .replace(/Op /g, 'Operation ')
      .replace(/Eval/g, 'Evaluation');
  }

  /**
   * Validate if an eval configuration exists in Firestore
   */
  async validateEvalConfig(evalType: string, evalCategory: string, evalProvider: string): Promise<boolean> {
    try {
      const evalDoc = doc(db, 'Evals', evalType);
      const docSnapshot = await getDoc(evalDoc);
      
      if (!docSnapshot.exists()) {
        return false;
      }

      const data = docSnapshot.data();
      const categoryData = data[evalCategory];
      
      if (!categoryData || typeof categoryData !== 'object') {
        return false;
      }

      const providerData = categoryData[evalProvider];
      return providerData && typeof providerData === 'object';
    } catch (error) {
      console.error('Error validating eval config:', error);
      return false;
    }
  }
}

export const evalService = new EvalService();