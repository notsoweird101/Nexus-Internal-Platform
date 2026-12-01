import type { NextRequest } from 'next/server';
import { requireApiUser } from '@/app/lib/api-guard';
import { ApiError, apiErrorResponse, apiJson, readJsonBody } from '@/app/lib/integration-runtime';
import { fetchMetabaseQuestion, metabaseConfiguration, testMetabaseConnection } from '@/app/lib/integration-metabase';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    await requireApiUser(request, { admin: true, mutating: true });
    const body = await readJsonBody(request);
    const config = metabaseConfiguration();
    if (body.testConnection === true) {
      await testMetabaseConnection(config);
      return apiJson({ connected: true, message: 'Connection successful' });
    }
    if (body.testConnection !== undefined && body.testConnection !== false) {
      throw new ApiError(400, 'INVALID_INPUT', 'testConnection must be a boolean.');
    }
    return apiJson(await fetchMetabaseQuestion(config, body.questionId));
  } catch (error) {
    return apiErrorResponse(error);
  }
}

export async function GET(request: NextRequest) {
  try {
    await requireApiUser(request, { admin: true });
    metabaseConfiguration();
    return apiJson({ message: 'Metabase API endpoint. Use POST with questionId.' });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
