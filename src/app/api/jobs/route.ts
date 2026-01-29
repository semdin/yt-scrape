import { NextResponse } from 'next/server';
import { getAllJobs } from '@/lib/store';

export async function GET() {
  try {
    const jobs = getAllJobs();
    return NextResponse.json({ jobs });
  } catch (error) {
    console.error('Jobs API error:', error);
    return NextResponse.json(
      { error: 'Failed to fetch jobs' },
      { status: 500 }
    );
  }
}
