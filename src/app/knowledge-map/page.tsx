import { ProtectedLayoutShell } from "@/components/auth/auth-guard-view";
import { KnowledgeMapClient } from "@/components/knowledge-map/knowledge-map-client";

export default function KnowledgeMapPage() {
  return (
    <ProtectedLayoutShell>
      {() => <KnowledgeMapClient />}
    </ProtectedLayoutShell>
  );
}
