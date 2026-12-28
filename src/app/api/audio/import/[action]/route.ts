import { NextResponse } from "next/server";

export const runtime = "nodejs";

const importActions = new Set([
  "scan",
  "import",
  "chunk",
  "cancel",
  "scan-complete",
  "import-complete",
]);

export async function POST(
  request: Request,
  { params }: { params: Promise<{ action: string }> }
) {
  const { action } = await params;
  if (!importActions.has(action)) {
    return NextResponse.json(
      { error: "Unknown audio import action" },
      { status: 404 }
    );
  }

  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl) {
    return NextResponse.json(
      { error: "Audio service URL is not configured" },
      { status: 500 }
    );
  }

  const authorization = request.headers.get("authorization");
  if (!authorization) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!request.body) {
    return NextResponse.json({ error: "Upload body is empty" }, { status: 400 });
  }

  const headers = new Headers();
  headers.set("authorization", authorization);
  const contentType = request.headers.get("content-type");
  if (contentType) headers.set("content-type", contentType);
  const contentLength = request.headers.get("content-length");
  if (contentLength) headers.set("content-length", contentLength);

  const init: RequestInit & { duplex: "half" } = {
    method: "POST",
    headers,
    body: request.body,
    cache: "no-store",
    duplex: "half",
  };

  try {
    const response = await fetch(
      `${apiUrl.replace(/\/$/, "")}/api/audio/import/${action}`,
      init
    );

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers: {
        "Content-Type": response.headers.get("content-type") ?? "application/json",
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Audio import proxy failed:", error);
    return NextResponse.json(
      { error: "Unable to reach the audio service" },
      { status: 502 }
    );
  }
}
