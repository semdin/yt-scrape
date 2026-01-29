'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, Scissors, Sparkles, Video, Zap } from 'lucide-react';

export default function Home() {
  const router = useRouter();
  const [videoUrl, setVideoUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      const response = await fetch('/api/process', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ videoUrl }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Something went wrong');
      }

      // Redirect to processing page
      router.push(`/process/${data.jobId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred');
      setIsLoading(false);
    }
  };

  const isValidYouTubeUrl = (url: string) => {
    const patterns = [
      /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/v\/)([a-zA-Z0-9_-]{11})/,
      /^([a-zA-Z0-9_-]{11})$/
    ];
    return patterns.some(pattern => pattern.test(url));
  };

  return (
    <div className="flex flex-col items-center justify-center min-h-[calc(100vh-12rem)]">
      {/* Hero Section */}
      <div className="text-center mb-12 space-y-4">
        <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium mb-4">
          <Sparkles className="w-4 h-4" />
          <span>AI-Powered Video Clipping</span>
        </div>
        <h1 className="text-4xl md:text-6xl font-bold tracking-tight">
          YouTube Videolarından
          <br />
          <span className="text-primary">Viral Kesitler</span> Oluştur
        </h1>
        <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
          Herhangi bir YouTube videosunu yapay zeka ile analiz et, en ilgi çekici anları bul
          ve otomatik olarak kesitlere ayır.
        </p>
      </div>

      {/* URL Input Form */}
      <form onSubmit={handleSubmit} className="w-full max-w-2xl space-y-4">
        <div className="relative group">
          <div className="absolute -inset-1 bg-gradient-to-r from-primary/50 to-primary/30 rounded-xl blur opacity-25 group-hover:opacity-50 transition duration-500" />
          <div className="relative">
            <input
              type="text"
              value={videoUrl}
              onChange={(e) => setVideoUrl(e.target.value)}
              placeholder="YouTube video linkini yapıştır..."
              className="w-full px-6 py-4 text-lg bg-card border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all placeholder:text-muted-foreground/50"
              disabled={isLoading}
            />
            <button
              type="submit"
              disabled={isLoading || !videoUrl || !isValidYouTubeUrl(videoUrl)}
              className="absolute right-2 top-1/2 -translate-y-1/2 px-6 py-2 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed transition-all flex items-center gap-2"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>İşleniyor...</span>
                </>
              ) : (
                <>
                  <Scissors className="w-4 h-4" />
                  <span>Kesitlere Ayır</span>
                </>
              )}
            </button>
          </div>
        </div>

        {error && (
          <div className="p-4 bg-destructive/10 border border-destructive/20 rounded-lg text-destructive text-sm">
            {error}
          </div>
        )}

        {videoUrl && !isValidYouTubeUrl(videoUrl) && (
          <p className="text-sm text-muted-foreground text-center">
            Geçerli bir YouTube linki girin (örn: https://youtube.com/watch?v=...)
          </p>
        )}
      </form>

      {/* Features Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mt-16 w-full max-w-4xl">
        <FeatureCard
          icon={<Video className="w-6 h-6" />}
          title="Video İndirme"
          description="YouTube videolarını yüksek kalitede indir"
        />
        <FeatureCard
          icon={<Sparkles className="w-6 h-6" />}
          title="AI Analiz"
          description="Gemini AI ile viral anları otomatik tespit et"
        />
        <FeatureCard
          icon={<Zap className="w-6 h-6" />}
          title="Otomatik Kesit"
          description="Başlık, açıklama ve hashtaglerle birlikte"
        />
      </div>
    </div>
  );
}

function FeatureCard({
  icon,
  title,
  description,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
}) {
  return (
    <div className="p-6 rounded-xl border border-border/50 bg-card/50 backdrop-blur-sm hover:border-primary/30 transition-all group">
      <div className="w-12 h-12 rounded-lg bg-primary/10 flex items-center justify-center text-primary mb-4 group-hover:bg-primary/20 transition-colors">
        {icon}
      </div>
      <h3 className="font-semibold mb-2">{title}</h3>
      <p className="text-sm text-muted-foreground">{description}</p>
    </div>
  );
}
