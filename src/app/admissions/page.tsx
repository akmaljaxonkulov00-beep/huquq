import { ProtectedLayoutShell } from "@/components/auth/auth-guard-view";
import { AdmissionsClient } from "@/components/admissions/admissions-client";

export default function AdmissionsPage() {
  return (
    <ProtectedLayoutShell>
      {() => <AdmissionsClient />}
    </ProtectedLayoutShell>
  );
}
