import ffmpeg from 'fluent-ffmpeg';
import path from 'path';
import fs from 'fs/promises';
import { v4 as uuidv4 } from 'uuid';
import { ClipSuggestion, GeneratedClip } from '../types';

const CLIPS_DIR = path.join(process.cwd(), 'public', 'clips');

// Ensure clips directory exists
async function ensureClipsDir(): Promise<void> {
  try {
    await fs.access(CLIPS_DIR);
  } catch {
    await fs.mkdir(CLIPS_DIR, { recursive: true });
  }
}

/**
 * Cut a video segment using FFmpeg
 */
export async function cutVideoSegment(
  inputPath: string,
  startTime: number,
  endTime: number,
  outputFileName: string
): Promise<string> {
  await ensureClipsDir();
  
  const outputPath = path.join(CLIPS_DIR, outputFileName);
  const duration = endTime - startTime;

  return new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .setStartTime(startTime)
      .setDuration(duration)
      .output(outputPath)
      .outputOptions([
        '-c:v libx264',      // Video codec
        '-c:a aac',          // Audio codec
        '-preset fast',      // Encoding speed
        '-crf 23',           // Quality (lower = better, 18-28 is good)
        '-movflags +faststart' // Enable streaming
      ])
      .on('start', (command) => {
        console.log('FFmpeg command:', command);
      })
      .on('progress', (progress) => {
        if (progress.percent) {
          console.log(`Cutting progress: ${Math.round(progress.percent)}%`);
        }
      })
      .on('end', () => {
        console.log(`Clip created: ${outputPath}`);
        resolve(outputPath);
      })
      .on('error', (err) => {
        console.error('FFmpeg error:', err);
        reject(new Error(`Failed to cut video: ${err.message}`));
      })
      .run();
  });
}

/**
 * Generate thumbnail from video at specific time
 */
export async function generateThumbnail(
  inputPath: string,
  time: number,
  outputFileName: string
): Promise<string> {
  await ensureClipsDir();
  
  const outputPath = path.join(CLIPS_DIR, outputFileName);

  return new Promise((resolve, reject) => {
    ffmpeg(inputPath)
      .screenshots({
        timestamps: [time],
        filename: outputFileName,
        folder: CLIPS_DIR,
        size: '1280x720'
      })
      .on('end', () => {
        console.log(`Thumbnail created: ${outputPath}`);
        resolve(outputPath);
      })
      .on('error', (err) => {
        console.error('Thumbnail error:', err);
        reject(new Error(`Failed to generate thumbnail: ${err.message}`));
      });
  });
}

/**
 * Process all clip suggestions and generate clips
 */
export async function processClips(
  videoPath: string,
  videoId: string,
  clipSuggestions: ClipSuggestion[],
  onProgress?: (clipIndex: number, total: number) => void
): Promise<GeneratedClip[]> {
  const generatedClips: GeneratedClip[] = [];

  for (let i = 0; i < clipSuggestions.length; i++) {
    const suggestion = clipSuggestions[i];
    const clipId = uuidv4();
    
    if (onProgress) {
      onProgress(i + 1, clipSuggestions.length);
    }

    try {
      // Generate clip filename
      const clipFileName = `${videoId}_clip_${i + 1}_${clipId.substring(0, 8)}.mp4`;
      const thumbnailFileName = `${videoId}_thumb_${i + 1}_${clipId.substring(0, 8)}.jpg`;

      // Cut video segment
      const clipPath = await cutVideoSegment(
        videoPath,
        suggestion.startTime,
        suggestion.endTime,
        clipFileName
      );

      // Generate thumbnail at the start of the clip
      let thumbnailPath: string | undefined;
      try {
        thumbnailPath = await generateThumbnail(
          videoPath,
          suggestion.startTime + 1, // 1 second into the clip
          thumbnailFileName
        );
      } catch (thumbError) {
        console.warn('Failed to generate thumbnail:', thumbError);
      }

      const generatedClip: GeneratedClip = {
        id: clipId,
        videoId,
        title: suggestion.title,
        description: suggestion.description,
        hashtags: suggestion.hashtags,
        keywords: suggestion.keywords,
        startTime: suggestion.startTime,
        endTime: suggestion.endTime,
        duration: suggestion.endTime - suggestion.startTime,
        filePath: `/clips/${clipFileName}`,
        thumbnailPath: thumbnailPath ? `/clips/${thumbnailFileName}` : undefined,
        createdAt: new Date()
      };

      generatedClips.push(generatedClip);
      console.log(`Generated clip ${i + 1}/${clipSuggestions.length}: ${suggestion.title}`);

    } catch (error) {
      console.error(`Failed to process clip ${i + 1}:`, error);
      // Continue with other clips even if one fails
    }
  }

  return generatedClips;
}

/**
 * Delete a clip and its thumbnail
 */
export async function deleteClip(clipFilePath: string, thumbnailPath?: string): Promise<void> {
  const clipFullPath = path.join(process.cwd(), 'public', clipFilePath);
  
  try {
    await fs.unlink(clipFullPath);
  } catch (error) {
    console.warn('Failed to delete clip:', error);
  }

  if (thumbnailPath) {
    const thumbFullPath = path.join(process.cwd(), 'public', thumbnailPath);
    try {
      await fs.unlink(thumbFullPath);
    } catch (error) {
      console.warn('Failed to delete thumbnail:', error);
    }
  }
}

/**
 * Get video duration using FFprobe
 */
export function getVideoDuration(videoPath: string): Promise<number> {
  return new Promise((resolve, reject) => {
    ffmpeg.ffprobe(videoPath, (err, metadata) => {
      if (err) {
        reject(new Error(`Failed to get video duration: ${err.message}`));
        return;
      }
      
      const duration = metadata.format.duration || 0;
      resolve(duration);
    });
  });
}
