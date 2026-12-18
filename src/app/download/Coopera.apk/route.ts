import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

/** APK built by `tools/android/build-apk.ps1`, served from the laptop to phones on the same Wi-Fi. */
export async function GET(): Promise<NextResponse> {
  try {
    const file = await readFile(join(process.cwd(), 'dist', 'Coopera.apk'));
    return new NextResponse(new Uint8Array(file), {
      headers: {
        'Content-Type': 'application/vnd.android.package-archive',
        'Content-Disposition': 'attachment; filename="Coopera.apk"',
        'Content-Length': String(file.length),
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return NextResponse.json({ error: 'The APK has not been built on this laptop.' }, { status: 404 });
  }
}
