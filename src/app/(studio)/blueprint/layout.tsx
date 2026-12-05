import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Vision Blueprint | Dear Future",
  description:
    "Turn your vision board themes and notes into a Markdown file you can give to any AI assistant for a reality check or an action plan.",
};

export default function BlueprintLayout({ children }: { children: React.ReactNode }) {
  return children;
}
