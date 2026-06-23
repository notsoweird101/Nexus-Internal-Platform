/**
 * PURPOSE: Handle link preview extraction and storage using Microlink API
 * FEATURES: Extract metadata, download and store screenshots, cache results
 * FIXED: Proper Firebase imports, undefined value handling, error handling, rate limiting
 */

import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage';
import { ref as dbRef, set, get } from 'firebase/database';
import { database, storage } from '../../utils/init-firebase'; // Make sure storage is properly exported
import { LinkPreview } from '../_types/board.types';

// Microlink API response structure
interface MicrolinkResponse {
  status: 'success' | 'error';
  data?: {
    title?: string;
    description?: string;
    url?: string;
    image?: { url: string };
    logo?: { url: string };
    screenshot?: { url: string; width: number; height: number };
  };
  error?: {
    message: string;
    code: string;
  };
}

// Rate limiting configuration
const RATE_LIMIT = {
  maxRequestsPerMinute: 30,
  requests: new Map<string, number[]>()
};

// Clean object by removing undefined values
const cleanObject = (obj: any): any => {
  if (obj === null || obj === undefined) return null;
  if (typeof obj !== 'object') return obj;
  if (Array.isArray(obj)) return obj.map(cleanObject).filter(item => item !== undefined);
  
  const cleaned: any = {};
  for (const [key, value] of Object.entries(obj)) {
    if (value !== undefined) {
      const cleanedValue = cleanObject(value);
      if (cleanedValue !== undefined) {
        cleaned[key] = cleanedValue;
      }
    }
  }
  return cleaned;
};

/**
 * Check rate limit for API requests
 */
function checkRateLimit(identifier: string = 'default'): boolean {
  const now = Date.now();
  const requests = RATE_LIMIT.requests.get(identifier) || [];
  
  // Remove requests older than 1 minute
  const recentRequests = requests.filter(time => now - time < 60000);
  
  if (recentRequests.length >= RATE_LIMIT.maxRequestsPerMinute) {
    console.log('⚠️ Rate limit exceeded for:', identifier);
    return false;
  }
  
  recentRequests.push(now);
  RATE_LIMIT.requests.set(identifier, recentRequests);
  return true;
}

/**
 * Generate safe cache key for URL
 */
function generateCacheKey(url: string): string {
  try {
    // Create a safe key for Firebase by encoding the URL
    return btoa(url).replace(/[^a-zA-Z0-9]/g, '').substring(0, 20);
  } catch {
    // Fallback for problematic URLs
    return url.replace(/[^a-zA-Z0-9]/g, '').substring(0, 20);
  }
}

/**
 * Create fallback preview for failed extractions
 */
function createFallbackPreview(url: string): LinkPreview {
  try {
    const domain = new URL(url).hostname.replace('www.', '');
    return {
      url,
      title: domain.charAt(0).toUpperCase() + domain.slice(1),
      description: 'Preview not available',
      domain,
      favicon: `https://www.google.com/s2/favicons?domain=${domain}&sz=64`,
      extractedAt: new Date(),
      cached: false
    };
  } catch {
    return {
      url,
      title: 'Invalid URL',
      description: 'Could not parse URL',
      domain: 'unknown',
      extractedAt: new Date(),
      cached: false
    };
  }
}

/**
 * Download and upload image to Firebase Storage
 */
async function downloadAndStoreImage(imageUrl: string, path: string): Promise<string | null> {
  try {
    console.log('📸 Downloading image:', imageUrl);
    
    // Check if storage is properly initialized
    if (!storage) {
      console.error('❌ Firebase Storage not initialized');
      return null;
    }
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000); // 10 second timeout
    
    const response = await fetch(imageUrl, {
      signal: controller.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; BoardManagement/1.0)'
      }
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      throw new Error(`Failed to download image: ${response.status} ${response.statusText}`);
    }

    const blob = await response.blob();
    
    // Validate blob size (max 5MB for images)
    if (blob.size > 5 * 1024 * 1024) {
      throw new Error('Image too large (max 5MB)');
    }
    
    try {
      const imageRef = storageRef(storage, path);
      
      console.log('☁️ Uploading to Firebase Storage:', path);
      await uploadBytes(imageRef, blob);
      const downloadURL = await getDownloadURL(imageRef);
      
      console.log('✅ Image stored successfully');
      return downloadURL;
    } catch (storageError) {
      console.error('❌ Firebase Storage error:', storageError);
      return null;
    }
  } catch (error) {
    console.error('❌ Error downloading and storing image:', error);
    return null;
  }
}

/**
 * Get cached link preview if available and valid
 */
async function getCachedPreview(url: string): Promise<LinkPreview | null> {
  try {
    const urlHash = generateCacheKey(url);
    const cacheRef = dbRef(database, `linkPreviews/${urlHash}`);
    const cachedData = await get(cacheRef);
    
    if (cachedData.exists()) {
      const cached = cachedData.val();
      
      // Check if cache is still valid (24 hours)
      const cacheAge = Date.now() - new Date(cached.extractedAt).getTime();
      const maxAge = 24 * 60 * 60 * 1000; // 24 hours
      
      if (cacheAge < maxAge) {
        console.log('💾 Using cached preview for:', url);
        return {
          ...cached,
          extractedAt: new Date(cached.extractedAt),
          cached: true
        };
      } else {
        console.log('🕒 Cache expired for:', url);
      }
    }
    
    return null;
  } catch (error) {
    console.error('❌ Error getting cached preview:', error);
    return null;
  }
}

/**
 * Cache preview result to Firebase Database
 */
async function cachePreview(url: string, preview: LinkPreview): Promise<void> {
  try {
    const urlHash = generateCacheKey(url);
    const cacheRef = dbRef(database, `linkPreviews/${urlHash}`);
    
    // Create cache data with only defined properties
    const cacheData: any = {
      url: preview.url,
      extractedAt: preview.extractedAt.toISOString(),
      cached: true
    };
    
    // Only add properties if they're defined and not null
    if (preview.title) cacheData.title = preview.title;
    if (preview.description) cacheData.description = preview.description;
    if (preview.domain) cacheData.domain = preview.domain;
    if (preview.logo) cacheData.logo = preview.logo;
    if (preview.screenshot) cacheData.screenshot = preview.screenshot;
    if (preview.image) cacheData.image = preview.image;
    if (preview.favicon) cacheData.favicon = preview.favicon;
    
    await set(cacheRef, cacheData);
    console.log('💾 Preview cached successfully for:', url);
  } catch (error) {
    console.error('❌ Failed to cache preview:', error);
    // Don't throw - caching failure shouldn't break the main flow
  }
}

/**
 * Fetch link preview from Microlink API
 */
async function fetchMicrolinkPreview(url: string): Promise<LinkPreview | null> {
  try {
    // Check rate limit
    if (!checkRateLimit('microlink')) {
      throw new Error('Rate limit exceeded for Microlink API');
    }
    
    console.log('🔍 Fetching preview for:', url);
    
    const apiUrl = `https://api.microlink.io/?url=${encodeURIComponent(url)}&screenshot=true&meta=false&waitFor=2000`;
    
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000); // 15 second timeout
    
    const response = await fetch(apiUrl, {
      signal: controller.signal,
      headers: {
        'Accept': 'application/json',
        'User-Agent': 'BoardManagement/1.0'
      }
    });
    
    clearTimeout(timeoutId);
    
    if (!response.ok) {
      throw new Error(`Microlink API error: ${response.status} ${response.statusText}`);
    }
    
    const data: MicrolinkResponse = await response.json();
    
    if (data.status !== 'success' || !data.data) {
      console.error('❌ Microlink API returned error:', data.error?.message || 'Unknown error');
      return null;
    }

    const { title, description, url: resolvedUrl, image, logo, screenshot } = data.data;
    const domain = new URL(resolvedUrl || url).hostname.replace('www.', '');
    
    const preview: LinkPreview = {
      url: resolvedUrl || url,
      title: title || domain.charAt(0).toUpperCase() + domain.slice(1),
      description: description || 'No description available',
      domain,
      logo: logo?.url || undefined,
      screenshot: screenshot?.url || undefined,
      image: image?.url || undefined,
      favicon: `https://www.google.com/s2/favicons?domain=${domain}&sz=64`,
      extractedAt: new Date(),
      cached: false
    };
    
    console.log('✅ Microlink preview extracted successfully:', preview.title);
    return preview;
  } catch (error) {
    console.error('❌ Microlink preview extraction failed:', error);
    return null;
  }
}

/**
 * Extract link preview using Microlink API and store assets
 */
export async function extractAndStoreLinkPreview(url: string, taskId: string): Promise<LinkPreview> {
  try {
    console.log('🔗 Processing link preview for:', url);
    
    // Validate URL first
    try {
      new URL(url);
    } catch {
      console.log('❌ Invalid URL, creating fallback preview');
      return createFallbackPreview(url);
    }
    
    // Check cache first
    const cachedPreview = await getCachedPreview(url);
    if (cachedPreview) {
      return cachedPreview;
    }
    
    // Try to fetch fresh preview from Microlink
    let preview = await fetchMicrolinkPreview(url);
    
    // If Microlink fails, create fallback
    if (!preview) {
      console.log('🔄 Microlink failed, creating fallback preview');
      preview = createFallbackPreview(url);
    }
    
    // Store assets if available (only for successful Microlink responses)
    if (preview.screenshot || preview.logo || preview.image) {
      const urlHash = generateCacheKey(url);
      const basePath = `Board Management/link-previews/${taskId}/${urlHash}`;
      
      // Download and store assets in parallel
      const downloadPromises: Array<Promise<string | null>> = [];
      
      // Screenshot (priority)
      if (preview.screenshot) {
        downloadPromises.push(
          downloadAndStoreImage(preview.screenshot, `${basePath}/screenshot.jpg`)
        );
      } else {
        downloadPromises.push(Promise.resolve(null));
      }
      
      // Logo
      if (preview.logo) {
        const logoExt = preview.logo.split('.').pop() || 'png';
        downloadPromises.push(
          downloadAndStoreImage(preview.logo, `${basePath}/logo.${logoExt}`)
        );
      } else {
        downloadPromises.push(Promise.resolve(null));
      }
      
      // Original image (if no screenshot)
      if (preview.image && !preview.screenshot) {
        const imageExt = preview.image.split('.').pop() || 'jpg';
        downloadPromises.push(
          downloadAndStoreImage(preview.image, `${basePath}/image.${imageExt}`)
        );
      } else {
        downloadPromises.push(Promise.resolve(null));
      }
      
      try {
        const [screenshotUrl, logoUrl, imageUrl] = await Promise.allSettled(downloadPromises);
        
        // Update preview with stored URLs
        if (screenshotUrl.status === 'fulfilled' && screenshotUrl.value) {
          preview.screenshot = screenshotUrl.value;
        }
        if (logoUrl.status === 'fulfilled' && logoUrl.value) {
          preview.logo = logoUrl.value;
        }
        if (imageUrl.status === 'fulfilled' && imageUrl.value) {
          preview.image = imageUrl.value;
        }
      } catch (error) {
        console.error('❌ Error storing preview assets:', error);
        // Continue without stored assets
      }
    }
    
    // Cache the result for future use
    await cachePreview(url, preview);
    
    console.log('✅ Link preview processed successfully:', preview.title);
    return preview;
  } catch (error) {
    console.error('❌ Link preview extraction failed:', error);
    return createFallbackPreview(url);
  }
}

/**
 * Extract previews for multiple links with rate limiting - FIRST LINK ONLY
 */
export async function extractMultipleLinkPreviews(
  urls: string[], 
  taskId: string,
  maxPreviews: number = 1 // Changed default to 1
): Promise<LinkPreview[]> {
  const validUrls = urls
    .filter(url => url.trim() && isValidUrl(url.trim()))
    .slice(0, 1); // Only take the first valid URL

  if (validUrls.length === 0) {
    console.log('ℹ️ No valid URLs provided for preview extraction');
    return [];
  }

  console.log('🔗 Extracting preview for first URL only:', validUrls[0]);

  try {
    const url = validUrls[0];
    
    try {
      console.log('🔄 Processing first URL:', url);
      const preview = await extractAndStoreLinkPreview(url, taskId);
      
      console.log('✅ Extracted preview for first link successfully');
      return [preview];
    } catch (error) {
      console.error(`❌ Failed to extract preview for ${url}:`, error);
      // Return fallback preview for the first URL
      const fallback = createFallbackPreview(url);
      return [fallback];
    }
  } catch (error) {
    console.error('❌ Error extracting link preview:', error);
    return [];
  }
}

/**
 * Get cached link preview if available
 */
export async function getCachedLinkPreview(url: string): Promise<LinkPreview | null> {
  try {
    const urlHash = generateCacheKey(url);
    const cacheRef = dbRef(database, `linkPreviews/${urlHash}`);
    const cachedData = await get(cacheRef);
    
    if (cachedData.exists()) {
      const cached = cachedData.val();
      return {
        ...cached,
        extractedAt: new Date(cached.extractedAt),
        cached: true
      };
    }
    
    return null;
  } catch (error) {
    console.error('❌ Error getting cached link preview:', error);
    return null;
  }
}

/**
 * Force refresh a cached preview
 */
export async function refreshLinkPreview(url: string, taskId: string): Promise<LinkPreview> {
  try {
    console.log('🔄 Force refreshing preview for:', url);
    
    // Remove from cache first
    const urlHash = generateCacheKey(url);
    const cacheRef = dbRef(database, `linkPreviews/${urlHash}`);
    await set(cacheRef, null);
    
    // Extract fresh preview
    return await extractAndStoreLinkPreview(url, taskId);
  } catch (error) {
    console.error('❌ Error refreshing link preview:', error);
    return createFallbackPreview(url);
  }
}

/**
 * Clean up old link preview cache (call this periodically)
 */
export async function cleanupOldPreviews(maxAge: number = 7): Promise<number> {
  try {
    console.log(`🧹 Cleaning up previews older than ${maxAge} days`);
    
    const previewsRef = dbRef(database, 'linkPreviews');
    const snapshot = await get(previewsRef);
    
    if (!snapshot.exists()) {
      console.log('ℹ️ No cached previews found');
      return 0;
    }
    
    const previews = snapshot.val();
    const cutoffDate = Date.now() - (maxAge * 24 * 60 * 60 * 1000);
    
    const deletePromises: Promise<void>[] = [];
    let deletedCount = 0;
    
    Object.entries(previews).forEach(([key, preview]: [string, any]) => {
      try {
        const extractedAt = new Date(preview.extractedAt).getTime();
        if (extractedAt < cutoffDate) {
          deletePromises.push(
            set(dbRef(database, `linkPreviews/${key}`), null)
          );
          deletedCount++;
        }
      } catch (error) {
        console.error('❌ Error processing preview for cleanup:', key, error);
      }
    });
    
    if (deletePromises.length > 0) {
      await Promise.allSettled(deletePromises);
      console.log(`✅ Cleaned up ${deletedCount} old link previews`);
    } else {
      console.log('ℹ️ No old previews found to clean up');
    }
    
    return deletedCount;
  } catch (error) {
    console.error('❌ Error cleaning up old previews:', error);
    return 0;
  }
}

/**
 * Get preview cache statistics
 */
export async function getPreviewStats(): Promise<{
  totalCached: number;
  oldestCache: Date | null;
  newestCache: Date | null;
  cacheSize: string;
}> {
  try {
    const previewsRef = dbRef(database, 'linkPreviews');
    const snapshot = await get(previewsRef);
    
    if (!snapshot.exists()) {
      return { 
        totalCached: 0, 
        oldestCache: null, 
        newestCache: null,
        cacheSize: '0 B'
      };
    }
    
    const previews = Object.values(snapshot.val()) as any[];
    const dates = previews
      .map(p => {
        try {
          return new Date(p.extractedAt);
        } catch {
          return null;
        }
      })
      .filter((date): date is Date => date !== null)
      .sort((a, b) => a.getTime() - b.getTime());
    
    // Estimate cache size (rough calculation)
    const estimatedSize = JSON.stringify(snapshot.val()).length;
    const sizeFormatted = estimatedSize > 1024 * 1024 
      ? `${(estimatedSize / 1024 / 1024).toFixed(2)} MB`
      : estimatedSize > 1024
      ? `${(estimatedSize / 1024).toFixed(2)} KB`
      : `${estimatedSize} B`;
    
    return {
      totalCached: previews.length,
      oldestCache: dates[0] || null,
      newestCache: dates[dates.length - 1] || null,
      cacheSize: sizeFormatted
    };
  } catch (error) {
    console.error('❌ Error getting preview stats:', error);
    return { 
      totalCached: 0, 
      oldestCache: null, 
      newestCache: null,
      cacheSize: '0 B'
    };
  }
}

/**
 * Validate URL before processing
 */
export function isValidUrl(url: string): boolean {
  try {
    const parsedUrl = new URL(url);
    return ['http:', 'https:'].includes(parsedUrl.protocol);
  } catch {
    return false;
  }
}

/**
 * Batch process multiple URLs efficiently
 */
export async function batchProcessPreviews(
  urls: string[],
  taskId: string,
  options: {
    maxConcurrent?: number;
    delayBetweenBatches?: number;
    skipCache?: boolean;
  } = {}
): Promise<LinkPreview[]> {
  const {
    maxConcurrent = 3,
    delayBetweenBatches = 2000,
    skipCache = false
  } = options;
  
  const validUrls = urls.filter(isValidUrl);
  
  if (validUrls.length === 0) {
    return [];
  }
  
  console.log(`🔗 Batch processing ${validUrls.length} URLs with max ${maxConcurrent} concurrent`);
  
  const results: LinkPreview[] = [];
  
  // Process URLs in batches
  for (let i = 0; i < validUrls.length; i += maxConcurrent) {
    const batch = validUrls.slice(i, i + maxConcurrent);
    
    console.log(`📦 Processing batch ${Math.floor(i / maxConcurrent) + 1}/${Math.ceil(validUrls.length / maxConcurrent)}`);
    
    const batchPromises = batch.map(async (url) => {
      try {
        if (skipCache) {
          return await refreshLinkPreview(url, taskId);
        } else {
          return await extractAndStoreLinkPreview(url, taskId);
        }
      } catch (error) {
        console.error(`❌ Failed to process ${url}:`, error);
        return createFallbackPreview(url);
      }
    });
    
    const batchResults = await Promise.allSettled(batchPromises);
    
    batchResults.forEach((result) => {
      if (result.status === 'fulfilled') {
        results.push(result.value);
      }
    });
    
    // Add delay between batches to avoid overwhelming the API
    if (i + maxConcurrent < validUrls.length) {
      console.log(`⏳ Waiting ${delayBetweenBatches}ms before next batch...`);
      await new Promise(resolve => setTimeout(resolve, delayBetweenBatches));
    }
  }
  
  console.log(`✅ Batch processing completed: ${results.length} previews processed`);
  return results;
}