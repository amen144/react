import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl) {
    return NextResponse.json(
      { error: "Audio service URL is not configured" },
      { status: 500 }
    );
  }

  try {
    const headers = new Headers();
    const authorization = request.headers.get("authorization");
    if (authorization) headers.set("authorization", authorization);

    const response = await fetch(`${apiUrl.replace(/\/$/, "")}/api/audio`, {
      headers,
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
