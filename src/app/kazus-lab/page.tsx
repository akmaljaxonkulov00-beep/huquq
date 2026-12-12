import { ProtectedLayoutShell } from "@/components/auth/auth-guard-view";
import { KazusLabClient } from "@/components/kazus-lab/kazus-lab-client";

export default function KazusLabPage() {
  return (
    <ProtectedLayoutShell>
      {() => <KazusLabClient />}
    </ProtectedLayoutShell>
  );
}
