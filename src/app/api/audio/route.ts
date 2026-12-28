import { NextResponse } from "next/server";

export async function GET() {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl) {
    return NextResponse.json(
      { error: "Audio service URL is not configured" },
      { status: 500 }
    );
  }

  try {
    const response = await fetch(`${apiUrl.replace(/\/$/, "")}/api/audio`, {
      cache: "no-store",
    });
    const data: unknown = await response.json();

    return NextResponse.json(data, {
      status: response.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    console.error("Audio API proxy failed:", error);
    return NextResponse.json(
      { error: "Unable to reach the audio service" },
      { status: 502 }
    );
  }
}
