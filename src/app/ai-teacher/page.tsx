import { Suspense } from "react";
import { ProtectedLayoutShell } from "@/components/auth/auth-guard-view";
import { AITeacherClient } from "@/components/ai-teacher/ai-teacher-client";
import { LoadingSkeleton } from "@/components/ui/primitives";

export default function AITeacherPage() {
  return (
    <ProtectedLayoutShell>
      {() => (
        <Suspense fallback={<LoadingSkeleton rows={4} />}>
          <AITeacherClient />
        </Suspense>
      )}
    </ProtectedLayoutShell>
  );
}
