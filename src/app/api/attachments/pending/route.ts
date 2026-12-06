import { NextResponse } from "next/server";
import { getPendingAttachments } from "@/lib/db";

export async function GET() {
  const attachments = await getPendingAttachments();
  return NextResponse.json({ attachments });
}
