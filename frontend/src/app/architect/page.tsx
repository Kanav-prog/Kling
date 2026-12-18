import { Suspense } from "react";
import { ArchitectView } from "@/features/architect/architect-view";
import { LoadingState } from "@/components/ui/state-panel";

export default function ArchitectPage() {
  return (
    <Suspense fallback={<LoadingState title="Loading Cloud Architect workspace" />}>
      <ArchitectView />
    </Suspense>
  );
}
