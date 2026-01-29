'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { 
  Clock, 
  CheckCircle2, 
  XCircle, 
  Loader2, 
  Video,
  ArrowRight,
  Trash2
} from 'lucide-react';
import { ProcessingJob } from '@/lib/types';

export default function JobsPage() {
  const router = useRouter();
  const [jobs, setJobs] = useState<ProcessingJob[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const fetchJobs = useCallback(async () => {
    try {
      const response = await fetch('/api/jobs');
      const data = await response.json();
      setJobs(data.jobs || []);
    } catch (error) {
      console.error('Failed to fetch jobs:', error);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchJobs();
    
    // Poll for updates every 5 seconds
    const interval = setInterval(fetchJobs, 5000);
    return () => clearInterval(interval);
  }, [fetchJobs]);

  const formatDate = (date: Date | string) => {
    const d = new Date(date);
    return d.toLocaleDateString('tr-TR', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getStatusInfo = (status: ProcessingJob['status']) => {
    switch (status) {
      case 'completed':
        return { icon: CheckCircle2, color: 'text-green-500', bg: 'bg-green-500/10', label: 'Tamamlandı' };
      case 'failed':
        return { icon: XCircle, color: 'text-destructive', bg: 'bg-destructive/10', label: 'Başarısız' };
      case 'pending':
        return { icon: Clock, color: 'text-muted-foreground', bg: 'bg-muted', label: 'Bekliyor' };
      default:
        return { icon: Loader2, color: 'text-primary', bg: 'bg-primary/10', label: 'İşleniyor' };
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto py-8">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-bold">İşlem Geçmişi</h1>
          <p className="text-muted-foreground mt-1">Tüm video işleme görevleriniz</p>
        </div>
        <button
          onClick={() => router.push('/')}
          className="px-4 py-2 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors"
        >
          + Yeni Video
        </button>
      </div>

      {jobs.length === 0 ? (
        <div className="text-center py-16 bg-card/50 rounded-xl border border-border">
          <Video className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium mb-2">Henüz işlem yok</h3>
          <p className="text-muted-foreground mb-6">
            İlk videonuzu işlemek için ana sayfaya gidin
          </p>
          <button
            onClick={() => router.push('/')}
            className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors"
          >
            Başla
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {jobs.map((job) => {
            const statusInfo = getStatusInfo(job.status);
            const StatusIcon = statusInfo.icon;
            const isProcessing = !['completed', 'failed', 'pending'].includes(job.status);
            
            return (
              <div
                key={job.id}
                className="p-4 bg-card border border-border rounded-xl hover:border-primary/30 transition-all cursor-pointer group"
                onClick={() => {
                  if (job.status === 'completed') {
                    router.push(`/results/${job.id}`);
                  } else if (!['failed', 'pending'].includes(job.status)) {
                    router.push(`/process/${job.id}`);
                  }
                }}
              >
                <div className="flex items-center gap-4">
                  {/* Thumbnail or placeholder */}
                  <div className="w-24 h-16 rounded-lg bg-muted overflow-hidden flex-shrink-0">
                    {job.videoMetadata?.thumbnail ? (
                      <img
                        src={job.videoMetadata.thumbnail}
                        alt={job.videoMetadata.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Video className="w-6 h-6 text-muted-foreground" />
                      </div>
                    )}
                  </div>

                  {/* Content */}
                  <div className="flex-1 min-w-0">
                    <h3 className="font-medium truncate">
                      {job.videoMetadata?.title || 'Video işleniyor...'}
                    </h3>
                    <p className="text-sm text-muted-foreground truncate">
                      {job.videoMetadata?.channel || job.videoUrl}
                    </p>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-xs text-muted-foreground">
                        {formatDate(job.createdAt)}
                      </span>
                      {job.generatedClips && job.generatedClips.length > 0 && (
                        <span className="text-xs text-muted-foreground">
                          {job.generatedClips.length} kesit
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Status */}
                  <div className="flex items-center gap-3">
                    <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full ${statusInfo.bg}`}>
                      <StatusIcon className={`w-4 h-4 ${statusInfo.color} ${isProcessing ? 'animate-spin' : ''}`} />
                      <span className={`text-sm font-medium ${statusInfo.color}`}>
                        {statusInfo.label}
                      </span>
                    </div>
                    {job.status === 'completed' && (
                      <ArrowRight className="w-5 h-5 text-muted-foreground group-hover:text-primary transition-colors" />
                    )}
                  </div>
                </div>

                {/* Progress bar for processing jobs */}
                {isProcessing && (
                  <div className="mt-3">
                    <div className="flex justify-between text-xs text-muted-foreground mb-1">
                      <span>{job.currentStep}</span>
                      <span>{Math.round(job.progress)}%</span>
                    </div>
                    <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full transition-all duration-500"
                        style={{ width: `${job.progress}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Error message */}
                {job.status === 'failed' && job.error && (
                  <p className="mt-2 text-sm text-destructive">{job.error}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
