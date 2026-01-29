// Type definitions for the yt-scrape application

export interface VideoMetadata {
  id: string;
  title: string;
  duration: number; // in seconds
  thumbnail: string;
  channel: string;
  uploadDate: string;
  description: string;
}

export interface TranscriptSegment {
  text: string;
  start: number; // in seconds
  duration: number;
}

export interface Transcript {
  segments: TranscriptSegment[];
  fullText: string;
  language: string;
}

export interface ClipSuggestion {
  title: string;
  description: string;
  hashtags: string[];
  keywords: string[];
  startTime: number; // in seconds
  endTime: number;
  reason: string; // Why this clip was selected
}

export interface GeneratedClip {
  id: string;
  videoId: string;
  title: string;
  description: string;
  hashtags: string[];
  keywords: string[];
  startTime: number;
  endTime: number;
  duration: number;
  filePath: string;
  thumbnailPath?: string;
  createdAt: Date;
}

export interface ProcessingJob {
  id: string;
  videoUrl: string;
  status:
    | "pending"
    | "downloading"
    | "transcribing"
    | "analyzing"
    | "cutting"
    | "completed"
    | "failed";
  progress: number; // 0-100
  currentStep: string;
  videoMetadata?: VideoMetadata;
  transcript?: Transcript;
  clipSuggestions?: ClipSuggestion[];
  generatedClips?: GeneratedClip[];
  error?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ProcessingUpdate {
  jobId: string;
  status: ProcessingJob["status"];
  progress: number;
  currentStep: string;
  data?: Partial<ProcessingJob>;
}
