import type { Metadata } from "next";
import { ElasticityView } from "@/features/elasticity/elasticity-view";

export const metadata: Metadata = {
  title: "Elasticity Lab",
};

export default function ElasticityPage() {
  return <ElasticityView />;
}
