// app/api/youtube-metadata/route.ts
import { NextRequest, NextResponse } from 'next/server';
import axios from 'axios';

export async function GET(request: NextRequest) {
  // Get URL parameter
  const { searchParams } = new URL(request.url);
  const url = searchParams.get('url');
  
  if (!url) {
    return NextResponse.json({ error: 'No URL provided' }, { status: 400 });
  }
  
  // Extract video ID from the URL
  let videoId: string | null = null;
  
  try {
    if (url.includes('youtube.com/watch')) {
      const urlObj = new URL(url);
      videoId = urlObj.searchParams.get('v');
    } else if (url.includes('youtu.be/')) {
      const parts = url.split('youtu.be/');
      if (parts.length > 1) {
        videoId = parts[1].split('?')[0];
      }
    } else if (url.includes('youtube.com/embed/')) {
      const parts = url.split('youtube.com/embed/');
      if (parts.length > 1) {
        videoId = parts[1].split('?')[0];
      }
    }
    
    if (!videoId) {
      return NextResponse.json({ error: 'Invalid YouTube URL' }, { status: 400 });
    }
    
    // Clean up the video ID
    videoId = videoId.replace(/[^a-zA-Z0-9\-_]/g, '');
    
    // Use noembed.com to fetch video metadata (no API key required)
   const response = await axios.get(
      `https://www.youtube.com/oembed?url=https://www.youtube.com/watch?v=${videoId}&format=json`
    );
    
    if (response.data && response.data.title) {
      // Return the metadata
      return NextResponse.json({
        title: response.data.title,
        author: response.data.author_name || 'YouTube Channel',
        thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
      });
    } else {
      // Fallback if noembed fails to provide data
      return NextResponse.json({
        title: 'YouTube Video',
        author: 'YouTube Channel',
        thumbnailUrl: `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
      });
    }
  } catch (error) {
    console.error('Error fetching YouTube metadata:', error);
    
    // Return error with fallback data
    return NextResponse.json({ 
      error: 'Failed to fetch video metadata',
      fallback: {
        title: 'YouTube Video',
        author: 'YouTube Channel',
        thumbnailUrl: videoId ? `https://img.youtube.com/vi/${videoId}/hqdefault.jpg` : ''
      }
    }, { status: 500 });
  }
}