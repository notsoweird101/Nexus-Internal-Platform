import type { NextRequest } from 'next/server';
import { requireApiUser } from '@/app/lib/api-guard';
import ZohoAuth from '@/app/lib/zoho-auth';
import {
  ApiError, apiErrorResponse, apiJson, inputEmail, inputString, isRecord, readJsonBody,
} from '@/app/lib/integration-runtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest) {
  try {
    await requireApiUser(request, { admin: true, mutating: true });
    const body = await readJsonBody(request);
    if (Object.keys(body).some(key => key !== 'employeeData') || !isRecord(body.employeeData)) {
      throw new ApiError(400, 'INVALID_INPUT',
        'Send employeeData only. Provider tokens and domains are configured on the server.');
    }
    const employee = body.employeeData;
    if (Object.keys(employee).some(key => !['email', 'firstName', 'lastName', 'employeeId'].includes(key))) {
      throw new ApiError(400, 'INVALID_INPUT', 'employeeData accepts email, firstName, lastName and employeeId only.');
    }
    const result = await new ZohoAuth().createEmployee({
      emailId: inputEmail(employee.email),
      firstName: inputString(employee.firstName, 'firstName', 100),
      ...(employee.lastName !== undefined ? { lastName: inputString(employee.lastName, 'lastName', 100) } : {}),
      ...(employee.employeeId !== undefined ? { employeeId: inputString(employee.employeeId, 'employeeId', 100) } : {}),
    });
    return apiJson({
      success: true,
      message: 'Employee created successfully!',
      employeeId: result.employeeId,
      method: 'Zoho People employee form',
      totalAttempts: 1,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
