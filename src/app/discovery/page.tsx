import type { Metadata } from "next";
import { RoomPage } from "@/components/RoomPage";

export const metadata: Metadata = {
  title: "Discovery",
  description: "Group your inspiration into themes.",
};

export default function DiscoveryPage() {
  return <RoomPage step="discovery" />;
}
