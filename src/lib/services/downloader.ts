import { exec } from 'child_process';
import { promisify } from 'util';
import path from 'path';
import fs from 'fs/promises';
import { VideoMetadata } from '../types';

const execAsync = promisify(exec);

const VIDEOS_DIR = path.join(process.cwd(), 'public', 'videos');

// Ensure videos directory exists
async function ensureVideosDir(): Promise<void> {
  try {
    await fs.access(VIDEOS_DIR);
  } catch {
    await fs.mkdir(VIDEOS_DIR, { recursive: true });
  }
}

/**
 * Extract video ID from various YouTube URL formats
 */
export function extractVideoId(url: string): string | null {
  const patterns = [
    /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/)([a-zA-Z0-9_-]{11})/,
    /^([a-zA-Z0-9_-]{11})$/
  ];
  
  for (const pattern of patterns) {
    const match = url.match(pattern);
    if (match) return match[1];
  }
  
  return null;
}

/**
 * Get video metadata using yt-dlp
 */
export async function getVideoMetadata(url: string): Promise<VideoMetadata> {
  const videoId = extractVideoId(url);
  if (!videoId) {
    throw new Error('Invalid YouTube URL');
  }

  try {
    const { stdout } = await execAsync(
      `yt-dlp --dump-json --no-download "${url}"`,
      { maxBuffer: 10 * 1024 * 1024 }
    );
    
    const data = JSON.parse(stdout);
    
    return {
      id: videoId,
      title: data.title || 'Unknown Title',
      duration: data.duration || 0,
      thumbnail: data.thumbnail || '',
      channel: data.uploader || data.channel || 'Unknown Channel',
      uploadDate: data.upload_date || '',
      description: data.description || ''
    };
  } catch (error) {
    throw new Error(`Failed to get video metadata: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Download video using yt-dlp
 */
export async function downloadVideo(
  url: string,
  videoId: string,
  onProgress?: (progress: number) => void
): Promise<string> {
  await ensureVideosDir();
  
  const outputPath = path.join(VIDEOS_DIR, `${videoId}.mp4`);
  
  // Check if already downloaded
  try {
    await fs.access(outputPath);
    console.log(`Video already exists: ${outputPath}`);
    return outputPath;
  } catch {
    // File doesn't exist, proceed with download
  }

  try {
    // Download with best quality mp4
    const command = `yt-dlp -f "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best" -o "${outputPath}" --no-playlist "${url}"`;
    
    console.log(`Downloading video: ${url}`);
    
    await execAsync(command, { maxBuffer: 50 * 1024 * 1024 });
    
    // Verify the file exists
    await fs.access(outputPath);
    
    if (onProgress) {
      onProgress(100);
    }
    
    return outputPath;
  } catch (error) {
    throw new Error(`Failed to download video: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Get the local path for a video
 */
export function getVideoPath(videoId: string): string {
  return path.join(VIDEOS_DIR, `${videoId}.mp4`);
}

/**
 * Check if video exists locally
 */
export async function videoExists(videoId: string): Promise<boolean> {
  try {
    await fs.access(getVideoPath(videoId));
    return true;
  } catch {
    return false;
  }
}

/**
 * Delete a video file
 */
export async function deleteVideo(videoId: string): Promise<void> {
  const videoPath = getVideoPath(videoId);
  try {
    await fs.unlink(videoPath);
  } catch (error) {
    console.error(`Failed to delete video: ${error}`);
  }
}
