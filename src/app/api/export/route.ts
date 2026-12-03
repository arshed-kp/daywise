import { NextResponse } from "next/server";
import { exportDataAction } from "@/actions/data-export";

export async function GET() {
  try {
    const data = await exportDataAction();
    
    return new NextResponse(JSON.stringify(data, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="daywise-export-${new Date().toISOString().split("T")[0]}.json"`
      }
    });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Export failed" },
      { status: 500 }
    );
  }
}