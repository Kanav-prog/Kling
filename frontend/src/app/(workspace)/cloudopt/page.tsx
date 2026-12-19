import type { Metadata } from "next";
import { CloudOptView } from "@/features/cloudopt/cloudopt-view";

export const metadata: Metadata = {
  title: "CloudOpt",
};

export default function CloudOptPage() {
  return <CloudOptView />;
}
