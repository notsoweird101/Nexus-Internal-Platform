import { apiJson } from '@/app/lib/integration-runtime';

export const dynamic = 'force-dynamic';

/** Removed rather than turning a public debug endpoint into an employee-creation probe. */
export async function POST() {
  return apiJson({
    success: false,
    code: 'ENDPOINT_RETIRED',
    message: 'The provider debug endpoint has been retired. Use the authenticated employee API.',
  }, 410);
}

export const GET = POST;
