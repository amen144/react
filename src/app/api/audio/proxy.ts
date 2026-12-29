import { NextResponse } from "next/server";

const AUDIO_RESPONSE_HEADERS = [
  "accept-ranges",
  "cache-control",
  "content-disposition",
  "content-length",
  "content-range",
  "content-type",
];

export async function proxyAudioRequest(
  path: string,
  request: Request,
  method: "GET" | "DELETE" = "GET"
): Promise<Response> {
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl) {
    return NextResponse.json(
      { error: "Audio service URL is not configured" },
      { status: 500 }
    );
  }

  try {
    const requestHeaders = new Headers();
    const range = request.headers.get("range");
    if (range) requestHeaders.set("Range", range);
    const authorization = request.headers.get("authorization");
    if (method === "DELETE" && authorization) {
      requestHeaders.set("Authorization", authorization);
    }

    const response = await fetch(
      `${apiUrl.replace(/\/$/, "")}/api/audio/${path}`,
      { method, headers: requestHeaders, cache: "no-store" }
    );
    const responseHeaders = new Headers();
    for (const name of AUDIO_RESPONSE_HEADERS) {
      const value = response.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    if (method === "DELETE" && !responseHeaders.has("content-type")) {
      responseHeaders.set("Content-Type", "application/json");
    }

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error("Audio API proxy failed:", error);
    return NextResponse.json(
      { error: "Unable to reach the audio service" },
      { status: 502 }
    );
  }
}
