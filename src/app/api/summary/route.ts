import { NextResponse } from "next/server";
import { getSalesSummary } from "@/lib/db";

export async function GET() {
  const summary = await getSalesSummary();
  return NextResponse.json(summary);
}
