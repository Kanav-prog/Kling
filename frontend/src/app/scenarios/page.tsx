import { Suspense } from "react";
import { ScenariosView } from "@/features/scenarios/scenarios-view";
import { LoadingState } from "@/components/ui/state-panel";

export default function ScenariosPage() {
  return (
    <Suspense fallback={<LoadingState title="Loading Scenario Studio" />}>
      <ScenariosView />
    </Suspense>
  );
}
