import { NextResponse } from "next/server";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ action: string }> }
) {
  const { action } = await params;
  if (action !== "scan" && action !== "import") {
    return NextResponse.json({ error: "Unknown audio import action" }, { status: 404 });
  }

  const authorization = request.headers.get("authorization");
  if (!authorization) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  if (!apiUrl) {
    return NextResponse.json(
      { error: "Audio service URL is not configured" },
      { status: 500 }
    );
  }

  try {
    const formData = await request.formData();
    const response = await fetch(
      `${apiUrl.replace(/\/$/, "")}/api/audio/import/${action}`,
      {
        method: "POST",
        headers: { authorization },
        body: formData,
        cache: "no-store",
      }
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
