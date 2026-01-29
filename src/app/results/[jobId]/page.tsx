'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { 
  ArrowLeft, 
  Copy, 
  Check, 
  Download, 
  Play, 
  Clock, 
  Hash,
  Video,
  Sparkles
} from 'lucide-react';
import { ProcessingJob, GeneratedClip } from '@/lib/types';

export default function ResultsPage() {
  const params = useParams();
  const router = useRouter();
  const jobId = params.jobId as string;
  
  const [job, setJob] = useState<ProcessingJob | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [playingClipId, setPlayingClipId] = useState<string | null>(null);

  const fetchJob = useCallback(async () => {
    try {
      const response = await fetch(`/api/process?jobId=${jobId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch job');
      }

      setJob(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
    }
  }, [jobId]);

  useEffect(() => {
    fetchJob();
  }, [fetchJob]);

  const copyToClipboard = (text: string, clipId: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(clipId);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <h1 className="text-2xl font-bold">Bir Hata Oluştu</h1>
        <p className="text-muted-foreground">{error}</p>
        <button
          onClick={() => router.push('/')}
          className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors"
        >
          Ana Sayfaya Dön
        </button>
      </div>
    );
  }

  if (!job) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const clips = job.generatedClips || [];

  return (
    <div className="max-w-6xl mx-auto py-8">
      {/* Header */}
      <div className="mb-8">
        <button
          onClick={() => router.push('/')}
          className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Ana Sayfa</span>
        </button>
        
        <div className="flex items-start gap-6">
          {job.videoMetadata?.thumbnail && (
            <img
              src={job.videoMetadata.thumbnail}
              alt={job.videoMetadata.title}
              className="w-48 h-28 object-cover rounded-lg"
            />
          )}
          <div className="flex-1">
            <h1 className="text-2xl font-bold mb-2">{job.videoMetadata?.title}</h1>
            <p className="text-muted-foreground">{job.videoMetadata?.channel}</p>
            <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground">
              <span className="flex items-center gap-1">
                <Clock className="w-4 h-4" />
                {formatTime(job.videoMetadata?.duration || 0)}
              </span>
              <span className="flex items-center gap-1">
                <Sparkles className="w-4 h-4" />
                {clips.length} kesit oluşturuldu
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Clips Grid */}
      {clips.length > 0 ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {clips.map((clip, index) => (
            <ClipCard
              key={clip.id}
              clip={clip}
              index={index}
              isPlaying={playingClipId === clip.id}
              onPlay={() => setPlayingClipId(playingClipId === clip.id ? null : clip.id)}
              copiedId={copiedId}
              onCopy={copyToClipboard}
              formatTime={formatTime}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-12 bg-card/50 rounded-xl border border-border">
          <Video className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
          <p className="text-muted-foreground">Henüz kesit oluşturulmamış</p>
        </div>
      )}
    </div>
  );
}

function ClipCard({
  clip,
  index,
  isPlaying,
  onPlay,
  copiedId,
  onCopy,
  formatTime,
}: {
  clip: GeneratedClip;
  index: number;
  isPlaying: boolean;
  onPlay: () => void;
  copiedId: string | null;
  onCopy: (text: string, id: string) => void;
  formatTime: (seconds: number) => string;
}) {
  const allHashtags = clip.hashtags.join(' ');
  const clipDescription = `${clip.title}\n\n${clip.description}\n\n${allHashtags}`;

  return (
    <div className="bg-card border border-border rounded-xl overflow-hidden hover:border-primary/30 transition-all">
      {/* Video Preview */}
      <div className="relative aspect-video bg-black">
        {isPlaying ? (
          <video
            src={clip.filePath}
            controls
            autoPlay
            className="w-full h-full object-contain"
          />
        ) : (
          <>
            {clip.thumbnailPath ? (
              <img
                src={clip.thumbnailPath}
                alt={clip.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center bg-muted">
                <Video className="w-12 h-12 text-muted-foreground" />
              </div>
            )}
            <button
              onClick={onPlay}
              className="absolute inset-0 flex items-center justify-center bg-black/30 hover:bg-black/40 transition-colors group"
            >
              <div className="w-16 h-16 rounded-full bg-primary flex items-center justify-center group-hover:scale-110 transition-transform">
                <Play className="w-6 h-6 text-primary-foreground ml-1" />
              </div>
            </button>
          </>
        )}
        {/* Duration badge */}
        <div className="absolute bottom-2 right-2 px-2 py-1 bg-black/70 rounded text-xs text-white">
          {formatTime(clip.duration)}
        </div>
        {/* Clip number */}
        <div className="absolute top-2 left-2 w-8 h-8 rounded-full bg-primary flex items-center justify-center text-sm font-bold text-primary-foreground">
          {index + 1}
        </div>
      </div>

      {/* Content */}
      <div className="p-4 space-y-4">
        {/* Title */}
        <div>
          <h3 className="font-semibold text-lg leading-tight">{clip.title}</h3>
          <p className="text-sm text-muted-foreground mt-1">
            {formatTime(clip.startTime)} - {formatTime(clip.endTime)}
          </p>
        </div>

        {/* Description */}
        <p className="text-sm text-muted-foreground line-clamp-2">{clip.description}</p>

        {/* Hashtags */}
        <div className="flex flex-wrap gap-1.5">
          {clip.hashtags.slice(0, 5).map((tag, i) => (
            <span
              key={i}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-primary/10 text-primary text-xs"
            >
              <Hash className="w-3 h-3" />
              {tag.replace('#', '')}
            </span>
          ))}
          {clip.hashtags.length > 5 && (
            <span className="text-xs text-muted-foreground self-center">
              +{clip.hashtags.length - 5} more
            </span>
          )}
        </div>

        {/* Actions */}
        <div className="flex gap-2 pt-2">
          <button
            onClick={() => onCopy(clipDescription, `desc-${clip.id}`)}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-secondary text-secondary-foreground rounded-lg hover:bg-secondary/80 transition-colors text-sm"
          >
            {copiedId === `desc-${clip.id}` ? (
              <>
                <Check className="w-4 h-4" />
                <span>Kopyalandı!</span>
              </>
            ) : (
              <>
                <Copy className="w-4 h-4" />
                <span>Açıklamayı Kopyala</span>
              </>
            )}
          </button>
          <a
            href={clip.filePath}
            download
            className="flex items-center justify-center gap-2 px-4 py-2 bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors text-sm"
          >
            <Download className="w-4 h-4" />
            <span>İndir</span>
          </a>
        </div>
      </div>
    </div>
  );
}
