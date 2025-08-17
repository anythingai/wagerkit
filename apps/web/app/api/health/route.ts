import { NextResponse } from 'next/server';

export async function GET() {
  try {
    const healthData = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      service: 'web-frontend',
      version: '1.0.0',
      environment: process.env.NODE_ENV || 'development',
      checks: {
        server: 'ok',
        frontend: 'ok',
      }
    };

    return NextResponse.json(healthData, { status: 200 });
  } catch (error) {
    const errorData = {
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      service: 'web-frontend',
      error: error instanceof Error ? error.message : 'Unknown error'
    };

    return NextResponse.json(errorData, { status: 503 });
  }
}