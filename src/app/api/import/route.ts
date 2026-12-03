import { NextRequest, NextResponse } from "next/server";
import { importDataAction } from "@/actions/data-export";

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const result = await importDataAction(formData);
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json(
      { ok: false, message: error instanceof Error ? error.message : "Import failed" },
      { status: 500 }
    );
  }
}