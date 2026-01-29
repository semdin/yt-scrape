'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { 
  CheckCircle2, 
  Circle, 
  Loader2, 
  XCircle, 
  Download, 
  Sparkles, 
  Video, 
  FileText, 
  Scissors 
} from 'lucide-react';
import { ProcessingJob } from '@/lib/types';

const STEPS = [
  { id: 'downloading', label: 'Video İndiriliyor', icon: Download },
  { id: 'transcribing', label: 'Transkript Alınıyor', icon: FileText },
  { id: 'analyzing', label: 'AI Analizi Yapılıyor', icon: Sparkles },
  { id: 'cutting', label: 'Kesitler Oluşturuluyor', icon: Scissors },
  { id: 'completed', label: 'Tamamlandı', icon: CheckCircle2 },
];

export default function ProcessPage() {
  const params = useParams();
  const router = useRouter();
  const jobId = params.jobId as string;
  
  const [job, setJob] = useState<ProcessingJob | null>(null);
  const [error, setError] = useState<string | null>(null);

  const fetchJobStatus = useCallback(async () => {
    try {
      const response = await fetch(`/api/process?jobId=${jobId}`);
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to fetch job status');
      }

      setJob(data);

      // If completed, redirect to results page after a short delay
      if (data.status === 'completed') {
        setTimeout(() => {
          router.push(`/results/${jobId}`);
        }, 2000);
      }

      return data.status;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      return 'failed';
    }
  }, [jobId, router]);

  useEffect(() => {
    // Initial fetch
    fetchJobStatus();

    // Poll for updates every 2 seconds
    const interval = setInterval(async () => {
      const status = await fetchJobStatus();
      if (status === 'completed' || status === 'failed') {
        clearInterval(interval);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [fetchJobStatus]);

  const getStepStatus = (stepId: string) => {
    if (!job) return 'pending';
    
    const stepOrder = ['downloading', 'transcribing', 'analyzing', 'cutting', 'completed'];
    const currentIndex = stepOrder.indexOf(job.status);
    const stepIndex = stepOrder.indexOf(stepId);

    if (job.status === 'failed') {
      if (stepIndex <= currentIndex) return 'failed';
      return 'pending';
    }

    if (stepIndex < currentIndex) return 'completed';
    if (stepIndex === currentIndex) return 'active';
    return 'pending';
  };

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-16 h-16 rounded-full bg-destructive/10 flex items-center justify-center">
          <XCircle className="w-8 h-8 text-destructive" />
        </div>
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

  return (
    <div className="max-w-3xl mx-auto py-12">
      {/* Header */}
      <div className="text-center mb-12">
        <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6">
          {job?.status === 'completed' ? (
            <CheckCircle2 className="w-10 h-10 text-primary" />
          ) : job?.status === 'failed' ? (
            <XCircle className="w-10 h-10 text-destructive" />
          ) : (
            <Loader2 className="w-10 h-10 text-primary animate-spin" />
          )}
        </div>
        <h1 className="text-3xl font-bold mb-2">
          {job?.status === 'completed' 
            ? 'İşlem Tamamlandı!' 
            : job?.status === 'failed'
            ? 'İşlem Başarısız'
            : 'Video İşleniyor...'}
        </h1>
        <p className="text-muted-foreground">
          {job?.currentStep || 'Başlatılıyor...'}
        </p>
      </div>

      {/* Video Info */}
      {job?.videoMetadata && (
        <div className="mb-8 p-4 rounded-xl border border-border bg-card/50 flex gap-4">
          {job.videoMetadata.thumbnail && (
            <img
              src={job.videoMetadata.thumbnail}
              alt={job.videoMetadata.title}
              className="w-40 h-24 object-cover rounded-lg"
            />
          )}
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold truncate">{job.videoMetadata.title}</h3>
            <p className="text-sm text-muted-foreground">{job.videoMetadata.channel}</p>
            <p className="text-sm text-muted-foreground">
              {Math.floor(job.videoMetadata.duration / 60)}:{(job.videoMetadata.duration % 60).toString().padStart(2, '0')} dakika
            </p>
          </div>
        </div>
      )}

      {/* Progress Bar */}
      <div className="mb-8">
        <div className="flex justify-between text-sm mb-2">
          <span className="text-muted-foreground">İlerleme</span>
          <span className="font-medium">{Math.round(job?.progress || 0)}%</span>
        </div>
        <div className="h-3 bg-muted rounded-full overflow-hidden">
          <div
            className="h-full bg-primary rounded-full transition-all duration-500 ease-out"
            style={{ width: `${job?.progress || 0}%` }}
          />
        </div>
      </div>

      {/* Steps */}
      <div className="space-y-4">
        {STEPS.map((step, index) => {
          const status = getStepStatus(step.id);
          const Icon = step.icon;
          
          return (
            <div
              key={step.id}
              className={`flex items-center gap-4 p-4 rounded-xl border transition-all ${
                status === 'active'
                  ? 'border-primary bg-primary/5'
                  : status === 'completed'
                  ? 'border-border bg-card/30'
                  : status === 'failed'
                  ? 'border-destructive/30 bg-destructive/5'
                  : 'border-border/50 bg-transparent'
              }`}
            >
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center ${
                  status === 'active'
                    ? 'bg-primary text-primary-foreground'
                    : status === 'completed'
                    ? 'bg-primary/10 text-primary'
                    : status === 'failed'
                    ? 'bg-destructive/10 text-destructive'
                    : 'bg-muted text-muted-foreground'
                }`}
              >
                {status === 'active' ? (
                  <Loader2 className="w-5 h-5 animate-spin" />
                ) : status === 'completed' ? (
                  <CheckCircle2 className="w-5 h-5" />
                ) : status === 'failed' ? (
                  <XCircle className="w-5 h-5" />
                ) : (
                  <Circle className="w-5 h-5" />
                )}
              </div>
              <div className="flex-1">
                <p
                  className={`font-medium ${
                    status === 'pending' ? 'text-muted-foreground' : ''
                  }`}
                >
                  {step.label}
                </p>
                {status === 'active' && job?.currentStep && (
                  <p className="text-sm text-muted-foreground">{job.currentStep}</p>
                )}
              </div>
              {index < STEPS.length - 1 && (
                <Icon className={`w-5 h-5 ${
                  status === 'pending' ? 'text-muted-foreground/50' : 'text-muted-foreground'
                }`} />
              )}
            </div>
          );
        })}
      </div>

      {/* Error Message */}
      {job?.status === 'failed' && job.error && (
        <div className="mt-8 p-4 bg-destructive/10 border border-destructive/20 rounded-lg">
          <p className="text-destructive font-medium mb-1">Hata Detayı:</p>
          <p className="text-sm text-destructive/80">{job.error}</p>
        </div>
      )}

      {/* Completed Actions */}
      {job?.status === 'completed' && (
        <div className="mt-8 text-center">
          <p className="text-muted-foreground mb-4">Sonuçlar sayfasına yönlendiriliyorsunuz...</p>
          <button
            onClick={() => router.push(`/results/${jobId}`)}
            className="px-6 py-2 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors"
          >
            Sonuçları Görüntüle
          </button>
        </div>
      )}
    </div>
  );
}
