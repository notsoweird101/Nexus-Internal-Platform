import 'server-only';

import {
  ApiError, configurationError, configuredHttpsUrl, fetchProviderJson, isRecord, providerError, requireIntegration,
} from './integration-runtime';

export interface ZohoEmployee {
  emailId: string;
  firstName: string;
  lastName?: string;
  employeeId?: string;
}

function configuration() {
  requireIntegration('Zoho People', 'ZOHO_ENABLED', [
    'ZOHO_ACCOUNTS_URL', 'ZOHO_PEOPLE_URL', 'ZOHO_CLIENT_ID', 'ZOHO_CLIENT_SECRET', 'ZOHO_REFRESH_TOKEN',
  ]);
  const accounts = configuredHttpsUrl('ZOHO_ACCOUNTS_URL', true);
  const people = configuredHttpsUrl('ZOHO_PEOPLE_URL', true);
  const region = /^accounts\.zoho\.(com|in|eu|com\.au|jp|ca|com\.cn|sa)$/.exec(accounts.hostname)?.[1];
  if (!region || people.hostname !== `people.zoho.${region}` || accounts.port || people.port) {
    throw configurationError();
  }
  return { accounts, people };
}

/** Server-only adapter. Tokens are neither accepted from API callers nor returned to them. */
export default class ZohoAuth {
  async createEmployee(employee: ZohoEmployee): Promise<{ employeeId: string }> {
    const config = configuration();
    const tokenResponse = await fetchProviderJson(new URL('/oauth/v2/token', config.accounts), {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({
        grant_type: 'refresh_token',
        client_id: process.env.ZOHO_CLIENT_ID!,
        client_secret: process.env.ZOHO_CLIENT_SECRET!,
        refresh_token: process.env.ZOHO_REFRESH_TOKEN!,
      }),
    }, 64 * 1024);
    if (!isRecord(tokenResponse) || tokenResponse.error !== undefined ||
        typeof tokenResponse.access_token !== 'string' ||
        !/^[\x21-\x7e]{1,4096}$/.test(tokenResponse.access_token)) throw providerError();

    // A single documented insert, not probes against multiple write endpoints. Never auto-retry.
    const data = await fetchProviderJson(new URL('/people/api/forms/json/employee/insertRecord', config.people), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json',
        Authorization: `Zoho-oauthtoken ${tokenResponse.access_token}`,
      },
      body: new URLSearchParams({ inputData: JSON.stringify({
        FirstName: employee.firstName,
        EmailID: employee.emailId,
        ...(employee.lastName ? { LastName: employee.lastName } : {}),
        ...(employee.employeeId ? { EmployeeID: employee.employeeId } : {}),
      }) }),
    }, 64 * 1024);
    const response = isRecord(data) && isRecord(data.response) ? data.response : null;
    const result = response && isRecord(response.result) ? response.result : null;
    if (!response || response.status !== 0 || !result ||
        typeof result.pkId !== 'string' || !/^\d{1,30}$/.test(result.pkId)) {
      throw new ApiError(502, 'ZOHO_CREATE_FAILED',
        'Zoho did not confirm employee creation. Check required employee form fields in your tenant before retrying.');
    }
    return { employeeId: result.pkId };
  }
}
