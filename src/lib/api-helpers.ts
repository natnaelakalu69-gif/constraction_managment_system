import { NextResponse } from "next/server";

export function handleApiError(error: unknown, fallback = "Internal server error") {
  console.error("[API Error]", error);
  if (error && typeof error === "object") {
    const err = error as {
      code?: string;
      cause?: { code?: string };
      message?: string;
    };
    const pgCode = err.code ?? err.cause?.code;
    if (pgCode === "23505") {
      return NextResponse.json(
        { error: "A record with this unique code, SKU, ID, or email already exists." },
        { status: 409 }
      );
    }
    if (pgCode === "23503") {
      return NextResponse.json(
        {
          error:
            "Referenced record does not exist or is still linked to existing records.",
        },
        { status: 400 }
      );
    }
    if (pgCode === "22P02") {
      return NextResponse.json(
        { error: "Invalid input data format." },
        { status: 400 }
      );
    }
  }
  return NextResponse.json({ error: fallback }, { status: 500 });
}

export function generateCode(prefix: string): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${y}${m}-${rand}`;
}
