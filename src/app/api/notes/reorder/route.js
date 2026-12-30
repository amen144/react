import { NextResponse } from "next/server";

export async function PUT(req) {
  try {
    const body = await req.json();
    const authHeader = req.headers.get("authorization");

    const backendResponse = await fetch(
      `${process.env.NEXT_PUBLIC_API_URL}/notes/reorder`,
      {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          ...(authHeader ? { Authorization: authHeader } : {}),
        },
        body: JSON.stringify(body),
      }
    );

    const data = await backendResponse.json();
    return NextResponse.json(data, { status: backendResponse.status });
  } catch (error) {
    console.error("Failed to proxy note reorder", error);
    return NextResponse.json({ error: "Proxy error" }, { status: 500 });
  }
}
