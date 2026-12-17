import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "wouter";
import { Brand } from "./Brand";
import { Button } from "./ui/button";

export function PublicHeader({ children, home = false }: { children: ReactNode; home?: boolean }) {
  return (
    <header className="border-b border-border">
      <div className="public-wrap flex min-h-18 flex-wrap items-center justify-between gap-x-3 gap-y-4 py-4 sm:min-h-20">
        {home ? <a href="#top"><Brand /></a> : <Link href="/"><Brand /></Link>}
        {home && (
          <nav aria-label="Product" className="order-last flex w-full justify-between gap-4 text-sm font-medium text-muted-foreground sm:justify-center sm:gap-9 lg:order-none lg:w-auto">
            <a href="#coverage">What we check</a>
            <a href="#workflow">How it works</a>
            <a href="#faq">FAQ</a>
          </nav>
        )}
        <nav aria-label="Account" className="flex items-center gap-3 text-sm font-semibold sm:gap-6">
          {children}
        </nav>
      </div>
    </header>
  );
}

export function DemoLink() {
  return <Button asChild size="lg"><Link href="/demo">Explore the demo <ArrowRight /></Link></Button>;
}
