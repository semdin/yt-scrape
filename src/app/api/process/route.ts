import { NextRequest, NextResponse } from 'next/server';
import { v4 as uuidv4 } from 'uuid';
import { createJob, updateJob, getJob } from '@/lib/store';
import { getVideoMetadata, downloadVideo, extractVideoId } from '@/lib/services/downloader';
import { getTranscript } from '@/lib/services/transcript';
import { analyzeTranscript } from '@/lib/services/analyzer';
import { processClips } from '@/lib/services/cutter';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { videoUrl } = body;

    if (!videoUrl) {
      return NextResponse.json(
        { error: 'Video URL is required' },
        { status: 400 }
      );
    }

    // Validate YouTube URL
    const videoId = extractVideoId(videoUrl);
    if (!videoId) {
      return NextResponse.json(
        { error: 'Invalid YouTube URL' },
        { status: 400 }
      );
    }

    // Create a new job
    const jobId = uuidv4();
    createJob(jobId, videoUrl);

    // Start processing in the background
    processVideoAsync(jobId, videoUrl, videoId);

    return NextResponse.json({
      success: true,
      jobId,
      message: 'Processing started'
    });

  } catch (error) {
    console.error('Process API error:', error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Internal server error' },
      { status: 500 }
    );
  }
}

async function processVideoAsync(jobId: string, videoUrl: string, videoId: string) {
  try {
    // Step 1: Get video metadata
    updateJob(jobId, {
      status: 'downloading',
      progress: 5,
      currentStep: 'Video bilgileri alınıyor...'
    });

    const videoMetadata = await getVideoMetadata(videoUrl);
    
    updateJob(jobId, {
      videoMetadata,
      status: 'transcribing',
      progress: 10,
      currentStep: 'Transkript alınıyor...'
    });

    // Step 2: Get transcript FIRST (before downloading video)
    const transcript = await getTranscript(videoId);
    
    updateJob(jobId, {
      transcript,
      progress: 30,
      currentStep: 'Video indiriliyor...'
    });

    // Step 3: Download video (only if transcript was successful)
    const videoPath = await downloadVideo(videoUrl, videoId, (progress) => {
      updateJob(jobId, {
        progress: 30 + (progress * 0.2), // 30-50%
        currentStep: `Video indiriliyor... ${progress}%`
      });
    });

    updateJob(jobId, {
      status: 'analyzing',
      progress: 50,
      currentStep: 'AI ile içerik analiz ediliyor...'
    });

    // Step 4: Analyze transcript with AI
    const clipSuggestions = await analyzeTranscript(transcript, videoMetadata);
    
    updateJob(jobId, {
      clipSuggestions,
      status: 'cutting',
      progress: 70,
      currentStep: 'Kesitler oluşturuluyor...'
    });

    // Step 5: Cut video into clips
    const generatedClips = await processClips(
      videoPath,
      videoId,
      clipSuggestions,
      (clipIndex, total) => {
        const clipProgress = 70 + ((clipIndex / total) * 25);
        updateJob(jobId, {
          progress: clipProgress,
          currentStep: `Kesit ${clipIndex}/${total} oluşturuluyor...`
        });
      }
    );

    // Complete!
    updateJob(jobId, {
      status: 'completed',
      progress: 100,
      currentStep: 'İşlem tamamlandı!',
      generatedClips
    });

    console.log(`Job ${jobId} completed successfully with ${generatedClips.length} clips`);

  } catch (error) {
    console.error(`Job ${jobId} failed:`, error);
    updateJob(jobId, {
      status: 'failed',
      error: error instanceof Error ? error.message : 'Unknown error occurred',
      currentStep: 'İşlem başarısız oldu'
    });
  }
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const jobId = searchParams.get('jobId');

  if (!jobId) {
    return NextResponse.json(
      { error: 'Job ID is required' },
      { status: 400 }
    );
  }

  const job = getJob(jobId);
  
  if (!job) {
    return NextResponse.json(
      { error: 'Job not found' },
      { status: 404 }
    );
  }

  return NextResponse.json(job);
}
