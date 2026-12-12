import { ProtectedLayoutShell } from "@/components/auth/auth-guard-view";
import { SmartTestClient } from "@/components/smart-test/smart-test-client";

export default function SmartTestPage() {
  return (
    <ProtectedLayoutShell>
      {() => <SmartTestClient />}
    </ProtectedLayoutShell>
  );
}
