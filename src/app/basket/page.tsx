import type { Metadata } from "next";
import { RoomPage } from "@/components/RoomPage";

export const metadata: Metadata = {
  title: "Basket",
  description: "Collect photos, screenshots, notes and wishes for your vision board.",
};

export default function BasketPage() {
  return <RoomPage step="basket" />;
}
