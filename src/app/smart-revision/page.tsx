import { ProtectedLayoutShell } from "@/components/auth/auth-guard-view";
import { SmartRevisionClient } from "@/components/smart-revision/smart-revision-client";

export default function SmartRevisionPage() {
  return (
    <ProtectedLayoutShell>
      {() => <SmartRevisionClient />}
    </ProtectedLayoutShell>
  );
}
