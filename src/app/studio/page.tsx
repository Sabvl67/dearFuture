import type { Metadata } from "next";
import { RoomPage } from "@/components/RoomPage";

export const metadata: Metadata = {
  title: "Studio",
  description: "Choose a format and layout and arrange your vision board or binder.",
};

export default function StudioPage() {
  return <RoomPage step="studio" />;
}
