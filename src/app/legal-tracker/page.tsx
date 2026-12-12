import { ProtectedLayoutShell } from "@/components/auth/auth-guard-view";
import { LegalTrackerClient } from "@/components/legal-tracker/legal-tracker-client";

export default function LegalTrackerPage() {
  return (
    <ProtectedLayoutShell>
      {() => <LegalTrackerClient />}
    </ProtectedLayoutShell>
  );
}
