import Link from "next/link";
import { StepNav } from "./StepNav";

export function SiteHeader() {
  return (
    <header className="border-line bg-ivory border-b">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="text-ink font-serif text-lg tracking-tight">
          Dear Future
        </Link>
        <div className="hidden md:block">
          <StepNav />
        </div>
      </div>
      <div className="md:hidden">
        <StepNav />
      </div>
    </header>
  );
}
