import type { Metadata } from "next";
import { RepoLensView } from "@/features/repolens/repolens-view";

export const metadata: Metadata = {
  title: "RepoLens",
};

export default function RepoLensPage() {
  return <RepoLensView />;
}
