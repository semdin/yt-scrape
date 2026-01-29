import { exec } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import path from 'path';
import { Transcript, TranscriptSegment } from '../types';

const execAsync = promisify(exec);

const VIDEOS_DIR = path.join(process.cwd(), 'public', 'videos');

/**
 * Parse VTT subtitle file into transcript segments
 */
function parseVTT(vttContent: string): TranscriptSegment[] {
  const segments: TranscriptSegment[] = [];
  const lines = vttContent.split('\n');
  
  let i = 0;
  while (i < lines.length) {
    const line = lines[i].trim();
    
    // Look for timestamp lines like "00:00:00.000 --> 00:00:02.500"
    const timestampMatch = line.match(/(\d{2}:\d{2}:\d{2}\.\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}\.\d{3})/);
    
    if (timestampMatch) {
      const startTime = parseTimestamp(timestampMatch[1]);
      const endTime = parseTimestamp(timestampMatch[2]);
      
      // Get the text lines (may span multiple lines until empty line)
      i++;
      let text = '';
      while (i < lines.length && lines[i].trim() !== '') {
        // Remove HTML tags and position tags
        const cleanLine = lines[i]
          .replace(/<[^>]*>/g, '')
          .replace(/&nbsp;/g, ' ')
          .replace(/&amp;/g, '&')
          .replace(/&lt;/g, '<')
          .replace(/&gt;/g, '>')
          .trim();
        
        if (cleanLine) {
          text += (text ? ' ' : '') + cleanLine;
        }
        i++;
      }
      
      if (text) {
        segments.push({
          text,
          start: startTime,
          duration: endTime - startTime
        });
      }
    }
    i++;
  }
  
  // Remove duplicate consecutive segments (VTT often has overlapping segments)
  const uniqueSegments: TranscriptSegment[] = [];
  let lastText = '';
  for (const seg of segments) {
    if (seg.text !== lastText) {
      uniqueSegments.push(seg);
      lastText = seg.text;
    }
  }
  
  return uniqueSegments;
}

/**
 * Parse timestamp string to seconds
 */
function parseTimestamp(timestamp: string): number {
  const parts = timestamp.split(':');
  const hours = parseInt(parts[0], 10);
  const minutes = parseInt(parts[1], 10);
  const seconds = parseFloat(parts[2]);
  return hours * 3600 + minutes * 60 + seconds;
}

/**
 * Fetch YouTube subtitles using yt-dlp
 */
async function fetchSubtitlesWithYtDlp(videoId: string, videoUrl: string): Promise<Transcript | null> {
  try {
    // Ensure videos directory exists
    await fs.mkdir(VIDEOS_DIR, { recursive: true });
    
    // Clean up any existing subtitle files for this video
    const existingFiles = await fs.readdir(VIDEOS_DIR);
    for (const file of existingFiles) {
      if (file.startsWith(videoId) && file.endsWith('.vtt')) {
        await fs.unlink(path.join(VIDEOS_DIR, file)).catch(() => {});
      }
    }
    
    console.log('Fetching subtitles with yt-dlp...');
    
    // Output template - just the video ID
    const outputTemplate = path.join(VIDEOS_DIR, `${videoId}`);
    
    // Try to get Turkish subtitles first, then auto-generated
    const command = `yt-dlp --write-auto-sub --sub-lang "tr" --skip-download --sub-format vtt -o "${outputTemplate}" "${videoUrl}"`;
    
    console.log('Running:', command);
    
    try {
      const { stdout, stderr } = await execAsync(command, { maxBuffer: 10 * 1024 * 1024 });
      console.log('yt-dlp output:', stdout);
      if (stderr) console.log('yt-dlp stderr:', stderr);
    } catch (cmdError: unknown) {
      // yt-dlp may exit with error code even on partial success
      const execError = cmdError as { stdout?: string; stderr?: string };
      console.log('yt-dlp command output:', execError.stdout);
      console.log('yt-dlp command stderr:', execError.stderr);
    }
    
    // Find the downloaded subtitle file
    const files = await fs.readdir(VIDEOS_DIR);
    console.log('Files in directory after download:', files);
    
    const subtitleFile = files.find(f => f.startsWith(videoId) && f.endsWith('.vtt'));
    
    if (!subtitleFile) {
      console.log('No subtitle file found matching pattern:', `${videoId}*.vtt`);
      return null;
    }
    
    const fullPath = path.join(VIDEOS_DIR, subtitleFile);
    console.log('Found subtitle file:', fullPath);
    
    const vttContent = await fs.readFile(fullPath, 'utf-8');
    const segments = parseVTT(vttContent);
    
    if (segments.length === 0) {
      console.log('No segments parsed from VTT file');
      return null;
    }
    
    console.log(`✓ Parsed ${segments.length} subtitle segments`);
    
    // Keep the subtitle file for reference (optional: delete if not needed)
    // await fs.unlink(fullPath);
    
    const language = subtitleFile.includes('.tr.') ? 'tr' : 'en';
    
    return {
      segments,
      fullText: segments.map(s => s.text).join(' '),
      language
    };
    
  } catch (error) {
    console.error('yt-dlp subtitle error:', error);
    return null;
  }
}

/**
 * Get transcript for a video using yt-dlp (called BEFORE video download)
 */
export async function getTranscript(
  videoId: string,
  videoPath?: string  // Made optional since we don't need it for yt-dlp
): Promise<Transcript> {
  const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;
  
  console.log('=== Fetching transcript for video:', videoId, '===');
  const transcript = await fetchSubtitlesWithYtDlp(videoId, videoUrl);
  
  if (transcript && transcript.segments.length > 0) {
    console.log('✓ Successfully fetched YouTube subtitles');
    console.log(`  Language: ${transcript.language}`);
    console.log(`  Segments: ${transcript.segments.length}`);
    console.log(`  Full text length: ${transcript.fullText.length} chars`);
    return transcript;
  }

  throw new Error(
    `YouTube transkripti bulunamadı (Video ID: ${videoId}). ` +
    `Bu video için altyazı mevcut olmayabilir.`
  );
}

/**
 * Format transcript segments into readable text with timestamps
 */
export function formatTranscriptWithTimestamps(transcript: Transcript): string {
  return transcript.segments
    .map(seg => {
      const minutes = Math.floor(seg.start / 60);
      const seconds = Math.floor(seg.start % 60);
      const timestamp = `[${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}]`;
      return `${timestamp} ${seg.text}`;
    })
    .join('\n');
}
