import { ArrowDown, Loader2, MapPin, Phone, Star, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BUSINESS } from "@/lib/business";
import heroImage from "@/assets/rapidrepair-hero.webp";

export function Hero({
  area,
  detecting,
  onDetect,
}: {
  area: string;
  detecting: boolean;
  onDetect: () => void;
}) {
  return (
    <section id="top" className="relative isolate min-h-[32rem] overflow-hidden bg-ink text-brand-foreground md:min-h-[37rem]">
      <img
        src={heroImage}
        alt="A local technician carefully inspecting an air conditioner at home"
        fetchPriority="high"
        className="absolute inset-0 h-full w-full object-cover object-right"
      />
      <div className="absolute inset-0 bg-ink/70 md:bg-ink/65" aria-hidden="true" />
      <div className="relative mx-auto flex min-h-[32rem] max-w-6xl flex-col justify-center px-4 py-10 md:min-h-[37rem] md:py-14">
        <p className="text-xs font-bold uppercase text-cyan">Local technicians · Mysuru</p>
        <Button
          type="button"
          variant="outline"
          onClick={onDetect}
          disabled={detecting}
          className="mt-4 min-h-10 max-w-full justify-start rounded-md border-brand-foreground/35 bg-ink/35 px-3 text-sm text-brand-foreground hover:bg-ink/60 hover:text-brand-foreground"
        >
          {detecting ? <Loader2 className="animate-spin" /> : <MapPin />}
          <span className="truncate">Serving {area || BUSINESS.area}</span>
          <span className="shrink-0 text-cyan">{detecting ? "Finding area…" : "Use my location"}</span>
        </Button>

        <h1 className="mt-6 max-w-4xl text-4xl font-extrabold leading-tight sm:text-5xl lg:text-6xl">
          Fast & Reliable Doorstep Appliance Repair & Servicing
        </h1>
        <p className="mt-4 max-w-2xl text-base text-brand-foreground/85 sm:text-lg">
          Air conditioners, washing machines and air coolers repaired at your home across {BUSINESS.area}.
        </p>

        <div className="mt-7 flex flex-wrap gap-3">
          <Button asChild className="h-12 rounded-md bg-cyan px-6 text-sm font-bold text-cyan-foreground shadow-[var(--shadow-lift)] hover:bg-cyan/90">
            <a href="#book">Book a technician <ArrowDown /></a>
          </Button>
          <Button asChild variant="outline" className="h-12 rounded-md border-brand-foreground/35 bg-ink/35 px-5 text-sm font-bold text-brand-foreground hover:bg-ink/60 hover:text-brand-foreground">
            <a href={`tel:${BUSINESS.phoneIntl}`}><Phone /> Call {BUSINESS.phone}</a>
          </Button>
        </div>

        <div className="mt-7 flex max-w-2xl items-start gap-3 rounded-md border border-amber/50 bg-ink/70 p-4">
          <Zap className="mt-0.5 h-5 w-5 shrink-0 text-amber" />
          <p className="text-sm font-semibold">
            Need same-day emergency service? A technician within 60 mins.
            <span className="ml-2 inline-flex rounded-sm bg-amber px-2 py-1 text-xs font-bold text-amber-foreground">
              Express +₹40
            </span>
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-medium text-brand-foreground/80">
          <span className="flex items-center gap-1.5">
            <Star className="h-3.5 w-3.5 fill-amber text-amber" /> 4.8 rated by local customers
          </span>
          <span>Service hours {BUSINESS.hours}</span>
        </div>
      </div>
    </section>
  );
}
