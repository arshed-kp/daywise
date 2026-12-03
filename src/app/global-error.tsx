"use client";

import { useEffect } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Home, RefreshCw } from "lucide-react";

export default function GlobalError({
  error,
  reset
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global application error:", error);
  }, [error]);

  return (
    <html lang="en">
      <body>
        <div className="flex min-h-screen items-center justify-center px-4">
          <div className="text-center space-y-4">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-rose-100 text-rose-600">
              <Home className="h-8 w-8" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold text-navy-950">A critical error occurred</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                The application failed to load. Please refresh the page.
              </p>
            </div>
            <div className="flex items-center justify-center gap-3">
              <Button onClick={reset}>
                <RefreshCw className="h-4 w-4 mr-2" />
                Refresh page
              </Button>
              <Button variant="outline" asChild>
                <Link href="/dashboard">Go to dashboard</Link>
              </Button>
            </div>
            {error.digest && (
              <p className="text-xs text-muted-foreground font-mono">Error ID: {error.digest}</p>
            )}
          </div>
        </div>
      </body>
    </html>
  );
}