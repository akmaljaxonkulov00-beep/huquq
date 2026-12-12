import { ProtectedLayoutShell } from "@/components/auth/auth-guard-view";
import { MaterialsClient } from "@/components/materials/materials-client";

export default function MaterialsPage() {
  return (
    <ProtectedLayoutShell>
      {() => <MaterialsClient />}
    </ProtectedLayoutShell>
  );
}
