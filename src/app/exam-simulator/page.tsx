import { Suspense } from "react";
import { ProtectedLayoutShell } from "@/components/auth/auth-guard-view";
import { ExamSimulatorClient } from "@/components/exam-simulator/exam-simulator-client";
import { LoadingSkeleton } from "@/components/ui/primitives";

export default function ExamSimulatorPage() {
  return (
    <ProtectedLayoutShell>
      {() => (
        <Suspense fallback={<LoadingSkeleton rows={4} />}>
          <ExamSimulatorClient />
        </Suspense>
      )}
    </ProtectedLayoutShell>
  );
}
