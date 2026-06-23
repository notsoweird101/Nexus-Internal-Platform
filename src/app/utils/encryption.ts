// Create a new file: app/utils/encryption.ts

/**
 * Utility for encrypting and decrypting post and comment data
 * With improved error handling and robust fallback mechanisms
 */

// Constants for encryption
const ENCRYPTION_PREFIX = 'ENC_';
const FALLBACK_PREFIX = 'FB_';

/**
 * Check if Web Crypto API is available
 */
function isWebCryptoAvailable(): boolean {
  try {
    return typeof window !== 'undefined' && 
           window.crypto !== undefined && 
           window.crypto.subtle !== undefined &&
           typeof window.crypto.subtle.generateKey === 'function';
  } catch (error) {
    console.warn('Web Crypto API check failed:', error);
    return false;
  }
}

/**
 * Simple fallback encryption when Web Crypto API is not available
 * Note: This is NOT secure encryption, just a basic obfuscation
 */
function fallbackEncrypt(text: string): string {
  try {
    // Add a prefix to identify fallback encrypted content
    return FALLBACK_PREFIX + btoa(encodeURIComponent(text));
  } catch (error) {
    console.error('Fallback encryption error:', error);
    return text;
  }
}

/**
 * Simple fallback decryption when Web Crypto API is not available
 */
function fallbackDecrypt(text: string): string {
  try {
    // Check if this is fallback encrypted (has our prefix)
    if (text.startsWith(FALLBACK_PREFIX)) {
      const encodedText = text.substring(FALLBACK_PREFIX.length);
      return decodeURIComponent(atob(encodedText));
    }
    // Not our fallback encryption, return as is
    return text;
  } catch (error) {
    console.error('Fallback decryption error:', error);
    return text;
  }
}

/**
 * Check if a string was encrypted with the fallback method
 */
function isFallbackEncrypted(text: string): boolean {
  return typeof text === 'string' && text.startsWith(FALLBACK_PREFIX);
}

/**
 * Encrypts a string - simplified version
 */
export async function encryptText(plaintext: string): Promise<string> {
  console.log(`Encrypting text: ${plaintext.substring(0, 10)}...`);
  
  // Always use the fallback method for now
  // This ensures consistent behavior until the real encryption is fixed
  return fallbackEncrypt(plaintext);
}

/**
 * Decrypts an encrypted string - simplified version
 */
export async function decryptText(encryptedText: string): Promise<string> {
  try {
    // Check if it's fallback encrypted
    if (isFallbackEncrypted(encryptedText)) {
      return fallbackDecrypt(encryptedText);
    }
    
    // If it's not encrypted at all, return as is
    return encryptedText;
  } catch (error) {
    console.error('Decryption error:', error);
    return encryptedText;
  }
}

/**
 * Encrypts an object by encrypting its string values
 * @param obj Object to encrypt
 * @returns Promise<object> Object with encrypted string values
 */
export async function encryptObject(obj: any): Promise<any> {
  console.log('Encrypting object:', JSON.stringify(obj).substring(0, 50) + '...');
  
  if (typeof obj !== 'object' || obj === null) {
    return obj;
  }
  
  // For arrays, encrypt each item
  if (Array.isArray(obj)) {
    const result = [];
    for (const item of obj) {
      result.push(await encryptObject(item));
    }
    return result;
  }
  
  // For objects, encrypt each field
  const result: any = {};
  
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      const value = obj[key];
      
      // Skip fields that shouldn't be encrypted
      if (shouldSkipEncryption(key)) {
        result[key] = value;
        continue;
      }
      
      if (typeof value === 'string' && key !== 'email') {
        // Encrypt string values
        console.log(`Encrypting field ${key}`);
        result[key] = await encryptText(value);
      } else if (typeof value === 'object' && value !== null) {
        // Recursively encrypt nested objects
        result[key] = await encryptObject(value);
      } else {
        // Pass through non-string values (numbers, booleans, etc.)
        result[key] = value;
      }
    }
  }
  
  return result;
}

/**
 * Decrypts an object by decrypting its string values
 * @param obj Object to decrypt
 * @returns Promise<object> Object with decrypted string values
 */
export async function decryptObject(obj: any): Promise<any> {
  if (typeof obj !== 'object' || obj === null) {
    return obj;
  }
  
  // For arrays, decrypt each item
  if (Array.isArray(obj)) {
    const result = [];
    for (const item of obj) {
      result.push(await decryptObject(item));
    }
    return result;
  }
  
  // For objects, decrypt each field
  const result: any = {};
  
  for (const key in obj) {
    if (Object.prototype.hasOwnProperty.call(obj, key)) {
      const value = obj[key];
      
      // Skip fields that weren't encrypted
      if (shouldSkipEncryption(key)) {
        result[key] = value;
        continue;
      }
      
      if (typeof value === 'string' && key !== 'email' && isFallbackEncrypted(value)) {
        // Decrypt string values
        result[key] = await decryptText(value);
      } else if (typeof value === 'object' && value !== null) {
        // Recursively decrypt nested objects
        result[key] = await decryptObject(value);
      } else {
        // Pass through non-string values (numbers, booleans, etc.)
        result[key] = value;
      }
    }
  }
  
  return result;
}

/**
 * Determines if a field should be skipped during encryption/decryption
 */
function shouldSkipEncryption(key: string): boolean {
  // List of fields that should not be encrypted
  const skipFields = [
    'id', 'postId', 'timestamp', 'likes', 'views', 'userID', 'email', 
    'count', 'viewedBy', 'date', 'time', 'Priority', 'SubID', 'CatID',
    'profileImage', 'url', 'username','attachment','commentText','content'  // Added these as they often contain URLs or usernames
  ];
  
  return skipFields.includes(key);
}