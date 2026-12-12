import { ProtectedLayoutShell } from "@/components/auth/auth-guard-view";
import { DashboardClient } from "@/components/dashboard/dashboard-client";

export default function DashboardPage() {
  return (
    <ProtectedLayoutShell>
      {() => <DashboardClient />}
    </ProtectedLayoutShell>
  );
}
