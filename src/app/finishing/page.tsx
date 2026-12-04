import type { Metadata } from "next";
import { RoomPage } from "@/components/RoomPage";

export const metadata: Metadata = {
  title: "Finishing",
  description: "Preview, print and export your vision board, Blueprint and backup.",
};

export default function FinishingPage() {
  return <RoomPage step="finishing" />;
}
