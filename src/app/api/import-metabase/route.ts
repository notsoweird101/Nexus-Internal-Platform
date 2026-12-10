import type { NextRequest } from 'next/server';
import { requireApiUser } from '@/app/lib/api-guard';
import { initializeFirebaseAdmin } from '@/app/lib/firebase-admin';
import { parseWorkSessionsCsv } from '@/app/lib/integration-metabase';
import {
  ApiError, INTEGRATION_TIMEOUT_MS, apiErrorResponse, apiJson, configuredHttpsUrl,
  fetchProviderText, requireIntegration, withTimeout,
} from '@/app/lib/integration-runtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    await requireApiUser(request, { admin: true, mutating: true });
    requireIntegration('Metabase CSV import', 'METABASE_IMPORT_ENABLED', ['METABASE_IMPORT_CSV_URL']);
    // There is intentionally no request-supplied URL, destination collection, or credentials.
    const csv = await fetchProviderText(configuredHttpsUrl('METABASE_IMPORT_CSV_URL'));
    const records = parseWorkSessionsCsv(csv); // Validate the entire input before the first write.
    const admin = initializeFirebaseAdmin();
    const db = admin.firestore();
    const collection = db.collection('work_sessions');
    for (let offset = 0; offset < records.length; offset += 500) {
      const batch = db.batch();
      for (const record of records.slice(offset, offset + 500)) {
        batch.set(collection.doc(record.id), {
          ...record.data, imported_at: admin.firestore.Timestamp.now(),
        }, { merge: true });
      }
      try {
        await withTimeout(batch.commit(), INTEGRATION_TIMEOUT_MS,
          new ApiError(504, 'IMPORT_TIMEOUT', 'Import confirmation timed out. Check stored records before retrying.'));
      } catch (error) {
        if (error instanceof ApiError) throw error;
        throw new ApiError(503, 'IMPORT_FAILED', 'Import could not be completed. Earlier batches may have been saved.');
      }
    }
    return apiJson({
      success: true,
      imported: records.length,
      message: `Successfully imported ${records.length} work session records`,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
