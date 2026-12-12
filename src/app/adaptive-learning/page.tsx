import { ProtectedLayoutShell } from "@/components/auth/auth-guard-view";
import { AdaptiveLearningClient } from "@/components/adaptive-learning/adaptive-learning-client";

export default function AdaptiveLearningPage() {
  return (
    <ProtectedLayoutShell>
      {() => <AdaptiveLearningClient />}
    </ProtectedLayoutShell>
  );
}
