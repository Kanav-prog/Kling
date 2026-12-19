import { Suspense } from "react";
import type { Metadata } from "next";
import { ArchitectView } from "@/features/architect/architect-view";
import { LoadingState } from "@/components/ui/state-panel";

export const metadata: Metadata = {
  title: "Cloud Architect",
};

export default function ArchitectPage() {
  return (
    <Suspense fallback={<LoadingState title="Loading Cloud Architect workspace" />}>
      <ArchitectView />
    </Suspense>
  );
}
