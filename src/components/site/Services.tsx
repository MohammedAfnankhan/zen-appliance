import { useState } from "react";
import { ArrowUpRight, Check, Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import airConditionerImage from "@/assets/rapidrepair-air-conditioner.webp";
import washingMachineImage from "@/assets/rapidrepair-washing-machine.webp";
import airCoolerImage from "@/assets/rapidrepair-air-cooler.webp";
import { APPLIANCES, type ApplianceKey } from "@/lib/business";

const APPLIANCE_IMAGES: Record<ApplianceKey, { src: string; alt: string }> = {
  ac: {
    src: airConditionerImage,
    alt: "A technician cleaning and inspecting an open split air conditioner",
  },
  washing: {
    src: washingMachineImage,
    alt: "A technician diagnosing a front-loading washing machine",
  },
  cooler: {
    src: airCoolerImage,
    alt: "A technician repairing the motor and cooling pad inside an air cooler",
  },
};

export function Services({ onPick }: { onPick: (key: ApplianceKey, service: string) => void }) {
  const [active, setActive] = useState<ApplianceKey>("ac");
  const current = APPLIANCES.find((a) => a.key === active);

  if (!current) return null;

  return (
    <section id="services" className="bg-secondary/45 py-14 sm:py-16">
      <div className="mx-auto max-w-6xl px-4">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase text-cyan">Repairs that come to you</p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            What needs fixing?
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Choose an appliance to see the services available in Mysuru.
          </p>
        </div>

        <div role="tablist" aria-label="Choose an appliance" className="mt-7 grid gap-3 sm:grid-cols-3">
          {APPLIANCES.map((appliance) => (
            <Button
              key={appliance.key}
              type="button"
              role="tab"
              aria-selected={active === appliance.key}
              aria-controls="service-options"
              onClick={() => setActive(appliance.key)}
              variant="ghost"
              className={`group h-auto w-full flex-col overflow-hidden rounded-md border p-0 text-left whitespace-normal shadow-sm transition-all duration-300 hover:-translate-y-1 hover:bg-card ${
                active === appliance.key
                  ? "border-cyan bg-card ring-2 ring-cyan/30"
                  : "border-border bg-card hover:border-cyan/60"
              }`}
            >
              <span className="relative block aspect-[5/3] w-full overflow-hidden">
                <img
                  src={APPLIANCE_IMAGES[appliance.key].src}
                  alt={APPLIANCE_IMAGES[appliance.key].alt}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <span className="absolute inset-0 bg-ink/20" aria-hidden="true" />
                <span className="absolute bottom-3 left-3 rounded-sm bg-background/95 px-2.5 py-1 text-xs font-bold text-foreground">
                  {appliance.emoji} {appliance.label}
                </span>
              </span>
              <span className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-ink">{appliance.label}</span>
                  <span className="block text-xs font-medium text-muted-foreground">Explore repair services</span>
                </span>
                <ArrowUpRight className={`h-4 w-4 shrink-0 transition-transform ${active === appliance.key ? "text-cyan" : "text-muted-foreground group-hover:text-cyan"}`} />
              </span>
            </Button>
          ))}
        </div>

        <div id="service-options" role="tabpanel" aria-label={`${current.label} services`} className="motion-enter mt-9">
          <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-3">
            <div>
              <p className="text-xs font-bold uppercase text-cyan">{current.label}</p>
              <h3 className="mt-1 text-lg font-bold text-ink">Common repairs & servicing</h3>
            </div>
            <p className="text-xs text-muted-foreground">Select an issue to start booking</p>
          </div>
          <div className="mt-2 grid gap-x-3 sm:grid-cols-2 lg:grid-cols-3">
            {current.services.map((service) => (
              <Button
                key={service}
                type="button"
                variant="ghost"
                onClick={() => onPick(current.key, service)}
                className="group h-auto min-h-14 justify-start rounded-none border-b border-border px-2 py-3 text-left whitespace-normal hover:bg-background/70"
              >
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-sm bg-cyan/10 text-cyan">
                  <Check className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-ink">{service}</span>
                  <span className="block text-xs text-muted-foreground">Add to booking</span>
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground transition-colors group-hover:text-cyan" />
              </Button>
            ))}
          </div>
        </div>

        <div className="mt-8 flex items-start gap-3 border-l-4 border-amber bg-amber/10 px-4 py-3">
          <Info className="mt-0.5 h-5 w-5 shrink-0 text-amber" />
          <p className="text-sm font-medium text-ink">
            <span className="font-bold">Transparent pricing:</span> A nominal inspection fee applies.
            Your technician gives the exact repair quote after diagnosis.
          </p>
        </div>
      </div>
    </section>
  );
}
