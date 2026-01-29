import { ProcessingJob } from './types';

// In-memory job storage (in production, use Redis or a database)
const jobs = new Map<string, ProcessingJob>();

export function createJob(id: string, videoUrl: string): ProcessingJob {
  const job: ProcessingJob = {
    id,
    videoUrl,
    status: 'pending',
    progress: 0,
    currentStep: 'Initializing...',
    createdAt: new Date(),
    updatedAt: new Date()
  };
  
  jobs.set(id, job);
  return job;
}

export function getJob(id: string): ProcessingJob | undefined {
  return jobs.get(id);
}

export function updateJob(id: string, updates: Partial<ProcessingJob>): ProcessingJob | undefined {
  const job = jobs.get(id);
  if (!job) return undefined;
  
  const updatedJob = {
    ...job,
    ...updates,
    updatedAt: new Date()
  };
  
  jobs.set(id, updatedJob);
  return updatedJob;
}

export function deleteJob(id: string): boolean {
  return jobs.delete(id);
}

export function getAllJobs(): ProcessingJob[] {
  return Array.from(jobs.values()).sort(
    (a, b) => b.createdAt.getTime() - a.createdAt.getTime()
  );
}
