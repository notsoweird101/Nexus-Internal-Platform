/**
 * Compatibility reader for the original FB_ base64/URI encoding.
 * It was obfuscation, NOT encryption. New writes remain canonical so Firebase
 * rules, queries and Timestamp values work. Keep these export names for callers.
 * Real confidentiality is enforced by backend authorization and TLS, not base64.
 */
export async function encryptText(plaintext: string): Promise<string> { return plaintext; }
export async function encryptObject<T>(value: T): Promise<T> { return value; }

export async function decryptText(value: string): Promise<string> {
  if (typeof value !== 'string' || !value.startsWith('FB_')) return value;
  try { return decodeURIComponent(atob(value.slice(3))); }
  catch { return value; }
}

export async function decryptObject(value: any): Promise<any> {
  if (typeof value === 'string') return decryptText(value);
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) return Promise.all(value.map(decryptObject));
  // Preserve Firebase Timestamp, FieldValue, Date, File and other SDK objects.
  if (Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null) return value;
  return Object.fromEntries(await Promise.all(Object.entries(value).map(async ([key, item]) => [key, await decryptObject(item)])));
}
