import { ProtectedLayoutShell } from "@/components/auth/auth-guard-view";
import { GamificationClient } from "@/components/gamification/gamification-client";

export default function GamificationPage() {
  return (
    <ProtectedLayoutShell>
      {() => <GamificationClient />}
    </ProtectedLayoutShell>
  );
}
