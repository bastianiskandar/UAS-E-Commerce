import { NextResponse } from 'next/server';

import { readImage } from '@/lib/uploads';

export const runtime = 'nodejs';

/** Serves product photos. Names are random UUIDs checked against a strict pattern, so no path tricks. */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }): Promise<NextResponse> {
  const { file } = await params;
  const image = await readImage(file);
  if (!image) return new NextResponse('Not found', { status: 404 });
  return new NextResponse(new Uint8Array(image.bytes), {
    headers: {
      'Content-Type': image.contentType,
      'Cache-Control': 'public, max-age=31536000, immutable',
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
