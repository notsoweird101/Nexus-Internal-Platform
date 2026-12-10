import type { NextRequest } from 'next/server';
import { requireApiUser } from '@/app/lib/api-guard';
import {
  ApiError, apiErrorResponse, apiJson, fetchProviderJson, isRecord, providerError, requireIntegration,
} from '@/app/lib/integration-runtime';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

function youtubeVideoId(value: string | null): string {
  const invalid = () => new ApiError(400, 'INVALID_INPUT', 'Provide a valid HTTPS YouTube video URL.');
  if (!value || value.length > 2048) throw invalid();
  let url: URL;
  try { url = new URL(value); } catch { throw invalid(); }
  if (url.protocol !== 'https:' || url.username || url.password || url.port ||
      !['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be'].includes(url.hostname)) throw invalid();
  let id: string | null = null;
  if (url.hostname === 'youtu.be') id = /^\/([A-Za-z0-9_-]{11})\/?$/.exec(url.pathname)?.[1] ?? null;
  else if (url.pathname === '/watch' && url.searchParams.getAll('v').length === 1) id = url.searchParams.get('v');
  else id = /^\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{11})\/?$/.exec(url.pathname)?.[1] ?? null;
  if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) throw invalid();
  return id;
}

export async function GET(request: NextRequest) {
  try {
    await requireApiUser(request);
    if (request.nextUrl.searchParams.getAll('url').length !== 1) {
      throw new ApiError(400, 'INVALID_INPUT', 'Provide exactly one YouTube URL.');
    }
    const videoId = youtubeVideoId(request.nextUrl.searchParams.get('url'));
    requireIntegration('YouTube metadata', 'YOUTUBE_METADATA_ENABLED');
    // Only the validated ID leaves the server. Never fetch a caller's URL or follow redirects.
    const endpoint = new URL('https://www.youtube.com/oembed');
    endpoint.searchParams.set('url', `https://www.youtube.com/watch?v=${videoId}`);
    endpoint.searchParams.set('format', 'json');
    const data = await fetchProviderJson(endpoint, { headers: { Accept: 'application/json' } }, 64 * 1024);
    if (!isRecord(data) || typeof data.title !== 'string' || !data.title.trim() || data.title.length > 512 ||
        (data.author_name !== undefined && (typeof data.author_name !== 'string' || data.author_name.length > 512))) {
      throw providerError();
    }
    return apiJson({
      title: data.title,
      author: data.author_name || 'YouTube Channel',
      thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
    });
  } catch (error) {
    return apiErrorResponse(error);
  }
}
