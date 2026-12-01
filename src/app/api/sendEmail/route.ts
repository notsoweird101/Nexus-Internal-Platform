import type { NextRequest } from 'next/server';
import nodemailer from 'nodemailer';
import { requireApiUser } from '@/app/lib/api-guard';
import {
  ApiError, INTEGRATION_TIMEOUT_MS, apiErrorResponse, apiJson, configurationError,
  configuredHttpsUrl, inputEmail, isEmail, isRecord, readJsonBody, requireIntegration, withTimeout,
} from '@/app/lib/integration-runtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]!);
}

export async function POST(request: NextRequest) {
  try {
    await requireApiUser(request, { admin: true, mutating: true });
    const body = await readJsonBody(request);
    const email = inputEmail(body.email);
    if (body.access !== 'Forum' && body.access !== 'Trainee') {
      throw new ApiError(400, 'INVALID_INPUT', 'Access must be Forum or Trainee.');
    }
    // access selects the invitation template; it and userType never authorize the sender.
    const linkVariable = body.access === 'Forum' ? 'INVITATION_FORUM_URL' : 'INVITATION_TRAINING_URL';
    requireIntegration('Invitation email', 'EMAIL_ENABLED', [
      'SMTP_HOST', 'SMTP_PORT', 'SMTP_SECURE', 'SMTP_USER', 'SMTP_PASSWORD', 'SMTP_FROM', linkVariable,
    ]);
    const port = Number(process.env.SMTP_PORT);
    const host = process.env.SMTP_HOST!;
    const secure = process.env.SMTP_SECURE === 'true';
    if (!['true', 'false'].includes(process.env.SMTP_SECURE!) ||
        !/^\d{1,5}$/.test(process.env.SMTP_PORT!) || !Number.isInteger(port) || port < 1 || port > 65535 ||
        !/^(?=.{1,253}$)[A-Za-z0-9](?:[A-Za-z0-9.-]*[A-Za-z0-9])?$/.test(host) ||
        !isEmail(process.env.SMTP_FROM)) throw configurationError();
    const link = configuredHttpsUrl(linkVariable).href;
    const destination = body.access === 'Forum' ? 'Nexus Forums' : 'Nexus Training Portal';
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure,
      requireTLS: !secure,
      auth: { user: process.env.SMTP_USER!, pass: process.env.SMTP_PASSWORD! },
      tls: { minVersion: 'TLSv1.2' },
      connectionTimeout: INTEGRATION_TIMEOUT_MS,
      greetingTimeout: INTEGRATION_TIMEOUT_MS,
      socketTimeout: INTEGRATION_TIMEOUT_MS,
      dnsTimeout: INTEGRATION_TIMEOUT_MS,
      disableFileAccess: true,
      disableUrlAccess: true,
      logger: false,
      debug: false,
    });
    try {
      const result = await withTimeout(transporter.sendMail({
        from: process.env.SMTP_FROM!,
        to: email,
        subject: "You're Invited - Nexus",
        text: `You have been invited to ${destination}. Sign in at ${link}. If you did not expect this invitation, ignore this email.`,
        html: `<p>You have been invited to <strong>${destination}</strong>.</p><p><a href="${escapeHtml(link)}">Sign in</a></p><p>If you did not expect this invitation, ignore this email.</p>`,
      }), INTEGRATION_TIMEOUT_MS, new ApiError(504, 'EMAIL_TIMEOUT',
        'Email confirmation timed out. Check delivery before retrying.'));
      const accepted: unknown[] = Array.isArray(result.accepted) ? result.accepted : [];
      if (!accepted.some(address =>
        (typeof address === 'string' ? address.toLowerCase() : isRecord(address) && typeof address.address === 'string' ? address.address.toLowerCase() : '') === email)) {
        throw new ApiError(502, 'EMAIL_FAILED', 'The mail provider did not accept the invitation.');
      }
    } catch (error) {
      if (error instanceof ApiError) throw error;
      throw new ApiError(502, 'EMAIL_FAILED', 'The mail provider could not send the invitation.');
    } finally {
      transporter.close();
    }
    // Acceptance by SMTP is not proof of final delivery to the inbox.
    return apiJson({ message: 'Invitation email sent successfully!' });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
