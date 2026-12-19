import { Suspense } from "react";
import type { Metadata } from "next";
import { ScenariosView } from "@/features/scenarios/scenarios-view";
import { LoadingState } from "@/components/ui/state-panel";

export const metadata: Metadata = {
  title: "Scenario Studio",
};

export default function ScenariosPage() {
  return (
    <Suspense fallback={<LoadingState title="Loading Scenario Studio" />}>
      <ScenariosView />
    </Suspense>
  );
}
