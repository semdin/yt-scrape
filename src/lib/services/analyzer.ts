import { fal } from '@fal-ai/client';
import { Transcript, ClipSuggestion, VideoMetadata } from '../types';
import { formatTranscriptWithTimestamps } from './transcript';

// Configure fal client
fal.config({
  credentials: process.env.FAL_KEY || ''
});

interface LLMResponse {
  output: string;
}

// Model selection - can be changed easily
const AI_MODEL = 'anthropic/claude-sonnet-4.5';  // Options: anthropic/claude-sonnet-4.5, openai/gpt-4.1, google/gemini-2.5-flash

const ANALYSIS_PROMPT = `Sen bir profesyonel video editörü ve sosyal medya içerik stratejistisin. Sana bir YouTube videosunun transkriptini timestamp'lerle birlikte vereceğim.

## GÖREV
Transkripti dikkatlice analiz et ve viral potansiyeli yüksek kesitleri belirle.

## ÖNEMLİ KURALLAR

### Timestamp Kuralları (ÇOK ÖNEMLİ):
- Transkriptteki [MM:SS] formatındaki timestamp'lere DİKKATLE bak
- startTime ve endTime değerleri SANİYE cinsinden olmalı (örn: [02:15] = 135 saniye)
- Kesit başlangıcı, o konunun GERÇEKTEN başladığı yerden olmalı
- Kesit bitişi, konunun TAMAMLANDIĞI yerden olmalı - cümle ortasında kesme!
- Her kesitin içeriği, başlığıyla UYUMLU olmalı

### İçerik Kuralları:
- Kesit kendi başına anlaşılır olmalı (bağlamdan kopuk olmamalı)
- İlgi çekici, eğitici veya eğlendirici anları seç
- Tekrar eden veya boş konuşmaları DAHIL ETME
- Minimum 30 saniye, maksimum 180 saniye (3 dakika)

### Seçim Kriterleri:
- Hook/dikkat çekici açılış olan bölümler
- Önemli bilgi veya ipucu paylaşılan anlar  
- Duygusal tepki yaratabilecek bölümler
- "Aha!" anları veya sürpriz bilgiler
- Pratik, uygulanabilir tavsiyeler

## VİDEO BİLGİSİ
- Başlık: {videoTitle}
- Kanal: {channelName}  
- Toplam Süre: {duration} saniye

## TRANSKRİPT (timestamp formatı: [MM:SS])
{transcript}

## ÇIKTI FORMATI
Aşağıdaki JSON formatında SADECE JSON döndür, başka açıklama ekleme:

{
  "clips": [
    {
      "title": "Dikkat çekici, merak uyandıran Türkçe başlık",
      "description": "Kesitin içeriğini özetleyen 1-2 cümle açıklama",
      "hashtags": ["#ilgili", "#hashtagler", "#trending"],
      "keywords": ["anahtar", "kelimeler"],
      "startTime": 125,
      "endTime": 195,
      "reason": "Bu kesit neden viral olabilir - kısa açıklama"
    }
  ]
}

En az 3, en fazla 6 kesit öner. Kalite > Miktar.`;

/**
 * Analyze transcript and suggest viral clips using Claude Sonnet 4
 */
export async function analyzeTranscript(
  transcript: Transcript,
  videoMetadata: VideoMetadata
): Promise<ClipSuggestion[]> {
  const formattedTranscript = formatTranscriptWithTimestamps(transcript);
  
  // Truncate transcript if too long (to stay within token limits)
  const maxLength = 20000;  // Increased for Claude
  const truncatedTranscript = formattedTranscript.length > maxLength 
    ? formattedTranscript.substring(0, maxLength) + '\n... (transcript truncated)'
    : formattedTranscript;

  const prompt = ANALYSIS_PROMPT
    .replace('{videoTitle}', videoMetadata.title)
    .replace('{channelName}', videoMetadata.channel)
    .replace('{duration}', videoMetadata.duration.toString())
    .replace('{transcript}', truncatedTranscript);

  try {
    console.log(`Analyzing transcript with ${AI_MODEL}...`);
    console.log(`Transcript length: ${truncatedTranscript.length} chars`);
    
    const result = await fal.subscribe('openrouter/router', {
      input: {
        prompt,
        model: AI_MODEL,
        temperature: 0.5,  // Lower for more consistent/accurate results
        max_tokens: 4000
      }
    }) as { data: LLMResponse };

    const response = result.data.output;
    console.log('AI Response received, parsing...');
    
    // Parse JSON from response
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    if (!jsonMatch) {
      console.error('Raw response:', response);
      throw new Error('No valid JSON found in response');
    }

    const parsed = JSON.parse(jsonMatch[0]);
    
    if (!parsed.clips || !Array.isArray(parsed.clips)) {
      throw new Error('Invalid response format: missing clips array');
    }

    // Validate and clean up clip suggestions
    const clips: ClipSuggestion[] = parsed.clips.map((clip: ClipSuggestion) => ({
      title: clip.title || 'Untitled Clip',
      description: clip.description || '',
      hashtags: Array.isArray(clip.hashtags) ? clip.hashtags : [],
      keywords: Array.isArray(clip.keywords) ? clip.keywords : [],
      startTime: Math.max(0, Number(clip.startTime) || 0),
      endTime: Math.min(videoMetadata.duration, Number(clip.endTime) || 60),
      reason: clip.reason || ''
    }));

    // Filter out invalid clips
    const validClips = clips.filter(clip => 
      clip.endTime > clip.startTime && 
      (clip.endTime - clip.startTime) >= 15 && // At least 15 seconds
      (clip.endTime - clip.startTime) <= 300    // At most 5 minutes
    );

    console.log(`✓ Generated ${validClips.length} valid clip suggestions`);
    
    // Log clip summaries for debugging
    validClips.forEach((clip, i) => {
      const duration = clip.endTime - clip.startTime;
      console.log(`  Clip ${i + 1}: "${clip.title}" (${Math.floor(clip.startTime / 60)}:${(clip.startTime % 60).toString().padStart(2, '0')} - ${Math.floor(clip.endTime / 60)}:${(clip.endTime % 60).toString().padStart(2, '0')}, ${duration}s)`);
    });

    return validClips;

  } catch (error) {
    console.error('Analysis error:', error);
    throw new Error(`Failed to analyze transcript: ${error instanceof Error ? error.message : 'Unknown error'}`);
  }
}

/**
 * Generate metadata for a single clip
 */
export async function generateClipMetadata(
  clipContent: string,
  originalTitle: string
): Promise<{ title: string; description: string; hashtags: string[] }> {
  const prompt = `Bu video kesiti için viral bir başlık, açıklama ve hashtagler oluştur.

Orijinal video: ${originalTitle}
Kesit içeriği: ${clipContent}

JSON formatında döndür:
{
  "title": "Dikkat çekici başlık",
  "description": "Kısa açıklama (max 150 karakter)",
  "hashtags": ["#hashtag1", "#hashtag2", "#hashtag3"]
}`;

  try {
    const result = await fal.subscribe('openrouter/router', {
      input: {
        prompt,
        model: AI_MODEL,
        temperature: 0.7,
        max_tokens: 500
      }
    }) as { data: LLMResponse };

    const response = result.data.output;
    const jsonMatch = response.match(/\{[\s\S]*\}/);
    
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }

    return {
      title: originalTitle,
      description: '',
      hashtags: []
    };
  } catch (error) {
    console.error('Metadata generation error:', error);
    return {
      title: originalTitle,
      description: '',
      hashtags: []
    };
  }
}
