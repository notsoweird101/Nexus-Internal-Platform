import { apiJson } from '@/app/lib/integration-runtime';

export const dynamic = 'force-dynamic';

/** Intentionally retired. Never read Firestore/configuration or return OAuth credentials. */
export async function GET() {
  return apiJson({
    success: false,
    code: 'ENDPOINT_RETIRED',
    message: 'Token access is not available. Provider credentials are server-only.',
  }, 410);
}
