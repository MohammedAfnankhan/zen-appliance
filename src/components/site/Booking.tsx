import { useEffect, useState } from "react";
import {
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Loader2,
  MapPin,
  MessageCircle,
  Phone,
  X,
  Zap,
} from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  APPLIANCES,
  BUSINESS,
  SHEETS_WEBHOOK,
  TIME_SLOTS,
  type ApplianceKey,
} from "@/lib/business";
import { getServiceDateToday, getSlotStatus, isSlotPast } from "@/lib/booking-domain";
import { getSlotAvailability, reserveServiceBooking } from "@/lib/bookings.functions";

const STEPS = ["Details", "Address", "Appliance", "Issue", "Time"] as const;
type BookingStep = 1 | 2 | 3 | 4 | 5;

type SavedBooking = {
  id: string;
  reference: string;
  name: string;
  phone: string;
  address: string;
  landmark: string;
  appliance: string;
  problems: string[];
  date: string;
  slot: string;
  express: boolean;
};

type Availability = {
  counts: Record<string, number>;
  loading: boolean;
  error: boolean;
};

export function Booking({
  preset,
  area,
  detecting,
  onDetect,
  coords,
}: {
  preset: { appliance: ApplianceKey; service: string } | null;
  area: string;
  detecting: boolean;
  onDetect: () => void;
  coords: { lat: number; lng: number } | null;
}) {
  const fetchAvailability = useServerFn(getSlotAvailability);
  const saveBooking = useServerFn(reserveServiceBooking);
  const today = getServiceDateToday();
  const [step, setStep] = useState<BookingStep>(1);
  const [furthestStep, setFurthestStep] = useState<BookingStep>(1);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [landmark, setLandmark] = useState("");
  const [landmarkTouched, setLandmarkTouched] = useState(false);
  const [appliance, setAppliance] = useState<ApplianceKey>("ac");
  const [problems, setProblems] = useState<string[]>([]);
  const [other, setOther] = useState("");
  const [date, setDate] = useState(today);
  const [slot, setSlot] = useState("");
  const [express, setExpress] = useState(false);
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [success, setSuccess] = useState<SavedBooking | null>(null);
  const [availability, setAvailability] = useState<Availability>({
    counts: {},
    loading: true,
    error: false,
  });
  const [availabilityRefresh, setAvailabilityRefresh] = useState(0);
  const [currentTime, setCurrentTime] = useState<Date | null>(null);

  useEffect(() => {
    if (area && !landmarkTouched) setLandmark(area);
  }, [area, landmarkTouched]);

  useEffect(() => {
    const updateTime = () => setCurrentTime(new Date());
    updateTime();
    const timer = window.setInterval(updateTime, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    let active = true;
    setAvailability({ counts: {}, loading: true, error: false });
    void fetchAvailability({ data: { date } })
      .then(({ counts }) => {
        if (active) setAvailability({ counts, loading: false, error: false });
      })
      .catch(() => {
        if (active) setAvailability({ counts: {}, loading: false, error: true });
      });
    return () => {
      active = false;
    };
  }, [date, availabilityRefresh, fetchAvailability]);

  useEffect(() => {
    if (!preset) return;
    setAppliance(preset.appliance);
    setProblems((selected) => (selected.includes(preset.service) ? selected : [...selected, preset.service]));
  }, [preset]);

  const currentAppliance = APPLIANCES.find((item) => item.key === appliance);
  if (!currentAppliance) return null;

  const nextFree = TIME_SLOTS.find((time) => {
    const full = getSlotStatus(availability.counts[time] ?? 0).full;
    const past = currentTime ? isSlotPast(date, time, currentTime) : false;
    return !full && !past;
  });

  const toggleProblem = (problem: string) => {
    setProblems((selected) =>
      selected.includes(problem)
        ? selected.filter((item) => item !== problem)
        : [...selected, problem],
    );
    setError("");
  };

  const continueStep = () => {
    if (step === 1) {
      if (!name.trim()) return setError("Please enter your full name.");
      if (!/^[6-9]\d{9}$/.test(phone)) return setError("Enter a valid 10-digit mobile number.");
    }
    if (step === 2 && !address.trim()) return setError("Please enter your service address.");
    if (step === 4 && problems.length === 0 && !other.trim()) {
      return setError("Choose at least one issue or describe the problem.");
    }

    setError("");
    const next = Math.min(step + 1, 5) as BookingStep;
    setStep(next);
    setFurthestStep((furthest) => (furthest > next ? furthest : next));
  };

  const goBack = () => {
    setError("");
    setStep((current) => Math.max(current - 1, 1) as BookingStep);
  };

  const submitBooking = async () => {
    if (!slot || availability.loading || availability.error) return;
    setError("");
    setSaving(true);
    const whatsappWindow = window.open("about:blank", "_blank");
    const allProblems = [...problems, ...(other.trim() ? [`Other: ${other.trim()}`] : [])];

    try {
      const result = await saveBooking({
        data: {
          name: name.trim(),
          phone,
          address: address.trim(),
          landmark: landmark.trim(),
          appliance: currentAppliance.label,
          problems: allProblems,
          date,
          slot,
          express,
          latitude: coords?.lat ?? null,
          longitude: coords?.lng ?? null,
        },
      });

      if (!result.ok) {
        whatsappWindow?.close();
        if (result.reason === "slot_full") {
          setSlot("");
          setError("That time slot just filled. Choose another available time.");
          setAvailabilityRefresh((value) => value + 1);
        } else {
          setError("We couldn’t save your request. Please try again or call the technician.");
        }
        return;
      }

      const booking: SavedBooking = {
        id: result.booking.id,
        reference: result.booking.reference,
        name: name.trim(),
        phone,
        address: address.trim(),
        landmark: landmark.trim(),
        appliance: currentAppliance.label,
        problems: allProblems,
        date,
        slot,
        express,
      };

      setAvailability((current) => ({
        ...current,
        counts: { ...current.counts, [slot]: (current.counts[slot] ?? 0) + 1 },
      }));

      void fetch(SHEETS_WEBHOOK, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({
          name: booking.name,
          phone: booking.phone,
          location: [booking.address, booking.landmark]
            .filter(Boolean)
            .join(", ")
            .concat(coords ? ` (https://maps.google.com/?q=${coords.lat},${coords.lng})` : ""),
          appliance: booking.appliance,
          issue: booking.problems.join(", "),
          slot: `${booking.date} ${booking.slot}${booking.express ? " (Express +₹40)" : ""}`,
        }),
      }).catch(() => {});

      const message =
        `*New Booking — ${BUSINESS.name}*\n` +
        `Ref: ${booking.reference}\n` +
        `Name: ${booking.name}\n` +
        `Phone: ${booking.phone}\n` +
        `Address: ${booking.address}\n` +
        `Landmark: ${booking.landmark || "-"}\n` +
        (coords ? `Map: https://maps.google.com/?q=${coords.lat},${coords.lng}\n` : "") +
        `Appliance: ${booking.appliance}\n` +
        `Issue: ${booking.problems.join(", ")}\n` +
        `Date: ${booking.date}\n` +
        `Slot: ${booking.slot}\n` +
        `Express same-day (+₹40): ${booking.express ? "Yes" : "No"}`;
      const whatsappUrl = `https://wa.me/${BUSINESS.whatsapp}?text=${encodeURIComponent(message)}`;

      if (whatsappWindow) {
        whatsappWindow.opener = null;
        whatsappWindow.location.href = whatsappUrl;
      }
      setSuccess(booking);
    } catch {
      whatsappWindow?.close();
      setError("We couldn’t save your request. Please try again or call the technician.");
    } finally {
      setSaving(false);
    }
  };

  const fieldClass = "h-12 rounded-md border-border bg-background text-foreground focus-visible:ring-cyan";
  const stepTitle = ["Your details", "Service address", "Choose an appliance", "What needs fixing?", "Pick a date & time"][step - 1];

  return (
    <section id="book" className="scroll-mt-24 py-14 sm:py-16">
      <div className="mx-auto max-w-3xl px-4">
        <div className="max-w-2xl">
          <p className="text-xs font-bold uppercase text-cyan">A few quick details</p>
          <h2 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Book a home visit
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Choose a time and share where your technician should come.
          </p>
          {preset && (
            <p className="mt-3 inline-flex items-center gap-2 rounded-sm bg-cyan/10 px-3 py-2 text-sm font-semibold text-ink">
              <Check className="h-4 w-4 text-cyan" />
              {currentAppliance.label} · {preset.service}
            </p>
          )}
        </div>

        <form
          className="mt-7 rounded-md border border-border bg-card p-4 shadow-[var(--shadow-soft)] sm:p-7"
          onSubmit={(event) => {
            event.preventDefault();
            void submitBooking();
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-sm font-bold text-ink" aria-live="polite">
              Step {step} of {STEPS.length} <span className="font-medium text-muted-foreground">· {stepTitle}</span>
            </p>
            <p className="text-xs font-medium text-muted-foreground">About 1 minute</p>
          </div>
          <div className="mt-3 grid grid-cols-5 gap-1" aria-hidden="true">
            {STEPS.map((label, index) => (
              <span
                key={label}
                className={`h-1 rounded-full ${index + 1 <= step ? "bg-cyan" : "bg-border"}`}
              />
            ))}
          </div>
          <nav aria-label="Booking progress" className="mt-2 grid grid-cols-5 gap-1">
            {STEPS.map((label, index) => {
              const number = (index + 1) as BookingStep;
              const active = step === number;
              const complete = step > number;
              return (
                <Button
                  key={label}
                  type="button"
                  variant="ghost"
                  disabled={number > furthestStep}
                  aria-label={`Step ${number}: ${label}`}
                  aria-current={active ? "step" : undefined}
                  onClick={() => {
                    setError("");
                    setStep(number);
                  }}
                  className={`h-10 min-w-0 flex-col gap-1 rounded-sm px-1 text-[10px] sm:flex-row sm:gap-1.5 sm:text-xs ${
                    active ? "bg-cyan/10 text-ink" : complete ? "text-cyan" : "text-muted-foreground"
                  }`}
                >
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full border border-current text-[10px]">
                    {complete ? <Check className="h-3 w-3" /> : number}
                  </span>
                  <span className="truncate">{label}</span>
                </Button>
              );
            })}
          </nav>

          <div className="motion-enter mt-7 min-h-56" key={step}>
            {step === 1 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label htmlFor="booking-name" className="text-sm font-semibold text-ink">Full name</label>
                  <Input
                    id="booking-name"
                    name="name"
                    autoComplete="name"
                    maxLength={100}
                    className={fieldClass}
                    placeholder="Your name"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="booking-phone" className="text-sm font-semibold text-ink">Mobile number</label>
                  <Input
                    id="booking-phone"
                    name="tel"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    maxLength={10}
                    className={fieldClass}
                    placeholder="10-digit mobile number"
                    value={phone}
                    onChange={(event) => setPhone(event.target.value.replace(/\D/g, "").slice(0, 10))}
                    required
                  />
                  <p className="text-xs text-muted-foreground">We’ll use this number if the technician needs to reach you.</p>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <label htmlFor="booking-address" className="text-sm font-semibold text-ink">Home address</label>
                  <Textarea
                    id="booking-address"
                    name="street-address"
                    autoComplete="street-address"
                    rows={3}
                    maxLength={500}
                    className="min-h-24 rounded-md border-border bg-background text-foreground focus-visible:ring-cyan"
                    placeholder="House / flat, street, area"
                    value={address}
                    onChange={(event) => setAddress(event.target.value)}
                    required
                  />
                </div>
                <div className="grid gap-3 sm:grid-cols-[auto_minmax(0,1fr)]">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={onDetect}
                    disabled={detecting}
                    className="h-12 rounded-md border-border px-4 text-sm font-semibold text-ink"
                  >
                    {detecting ? <Loader2 className="animate-spin" /> : <MapPin />}
                    {detecting ? "Finding your area…" : "Use my live location"}
                  </Button>
                  <div className="space-y-2">
                    <label htmlFor="booking-landmark" className="text-sm font-semibold text-ink">Nearby landmark</label>
                    <Input
                      id="booking-landmark"
                      name="landmark"
                      maxLength={200}
                      className={fieldClass}
                      placeholder="Apartment, shop or landmark"
                      value={landmark}
                      onChange={(event) => {
                        setLandmarkTouched(true);
                        setLandmark(event.target.value);
                      }}
                    />
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">Your exact location is only saved when you choose the live-location option.</p>
              </div>
            )}

            {step === 3 && (
              <div className="space-y-3">
                <p className="text-sm text-muted-foreground">Choose the appliance that needs attention.</p>
                <div className="grid gap-2 sm:grid-cols-3">
                  {APPLIANCES.map((item) => (
                    <Button
                      key={item.key}
                      type="button"
                      variant="outline"
                      aria-pressed={appliance === item.key}
                      onClick={() => {
                        setAppliance(item.key);
                        setProblems([]);
                        setOther("");
                        setError("");
                      }}
                      className={`h-auto min-h-24 flex-col rounded-md p-3 text-center whitespace-normal ${
                        appliance === item.key
                          ? "border-cyan bg-cyan/10 text-ink ring-2 ring-cyan/25"
                          : "border-border text-ink hover:bg-accent"
                      }`}
                    >
                      <span className="text-2xl" aria-hidden="true">{item.emoji}</span>
                      <span className="text-xs font-semibold">{item.label}</span>
                    </Button>
                  ))}
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">Select all that apply, or describe something else.</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {currentAppliance.services.map((service) => (
                    <label
                      key={service}
                      className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-sm border px-3 py-2 text-sm transition-colors ${
                        problems.includes(service) ? "border-cyan bg-cyan/10" : "border-border hover:bg-accent"
                      }`}
                    >
                      <input
                        type="checkbox"
                        className="h-4 w-4 shrink-0 accent-cyan"
                        checked={problems.includes(service)}
                        onChange={() => toggleProblem(service)}
                      />
                      <span className="text-ink">{service}</span>
                    </label>
                  ))}
                </div>
                <div className="space-y-2">
                  <label htmlFor="booking-other" className="text-sm font-semibold text-ink">Something else?</label>
                  <Textarea
                    id="booking-other"
                    rows={2}
                    maxLength={160}
                    className="min-h-20 rounded-md border-border bg-background text-foreground focus-visible:ring-cyan"
                    placeholder="Describe the problem"
                    value={other}
                    onChange={(event) => setOther(event.target.value)}
                  />
                </div>
              </div>
            )}

            {step === 5 && (
              <div className="space-y-5">
                <div className="space-y-2">
                  <label htmlFor="booking-date" className="flex items-center gap-2 text-sm font-semibold text-ink">
                    <CalendarDays className="h-4 w-4 text-cyan" /> Service date
                  </label>
                  <Input
                    id="booking-date"
                    type="date"
                    name="date"
                    className={fieldClass}
                    value={date}
                    min={today}
                    onChange={(event) => {
                      setDate(event.target.value);
                      setSlot("");
                      if (event.target.value !== today) setExpress(false);
                    }}
                  />
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                      <Clock3 className="h-4 w-4 text-cyan" /> Available time slots
                    </p>
                    {availability.loading && <Loader2 className="h-4 w-4 animate-spin text-cyan" aria-label="Checking times" />}
                  </div>

                  {availability.error ? (
                    <div className="flex flex-wrap items-center justify-between gap-3 border border-destructive/30 bg-destructive/5 p-3">
                      <p className="text-sm text-destructive">Could not check availability.</p>
                      <Button type="button" variant="outline" onClick={() => setAvailabilityRefresh((value) => value + 1)}>
                        Try again
                      </Button>
                    </div>
                  ) : (
                    <div className="grid gap-2 sm:grid-cols-2">
                      {TIME_SLOTS.map((time) => {
                        const status = getSlotStatus(availability.counts[time] ?? 0);
                        const past = currentTime ? isSlotPast(date, time, currentTime) : false;
                        const disabled = availability.loading || status.full || past;
                        return (
                          <Button
                            key={time}
                            type="button"
                            variant="outline"
                            disabled={disabled}
                            aria-pressed={slot === time}
                            onClick={() => {
                              setSlot(time);
                              setError("");
                            }}
                            className={`h-12 justify-between rounded-sm px-3 text-left text-xs font-semibold whitespace-normal sm:text-sm ${
                              status.full
                                ? "border-destructive/30 bg-destructive/5 text-muted-foreground"
                                : past
                                  ? "border-border bg-muted/50 text-muted-foreground"
                                  : slot === time
                                    ? "border-cyan bg-cyan/10 text-ink ring-2 ring-cyan/25"
                                    : "border-border text-ink hover:bg-accent"
                            }`}
                          >
                            <span>{time}</span>
                            {status.full ? (
                              <span className="shrink-0 rounded-sm bg-destructive px-2 py-1 text-[10px] font-bold text-destructive-foreground">Full</span>
                            ) : past ? (
                              <span className="shrink-0 text-[10px] text-muted-foreground">Passed</span>
                            ) : (
                              <span className="shrink-0 text-[10px] text-muted-foreground">{status.remaining} left</span>
                            )}
                          </Button>
                        );
                      })}
                    </div>
                  )}

                  {!availability.loading && !availability.error && TIME_SLOTS.some((time) => getSlotStatus(availability.counts[time] ?? 0).full) && (
                    <p className="text-xs font-medium text-muted-foreground">
                      {nextFree ? `Next available: ${nextFree}` : "No times remain for this date. Please choose another."}
                    </p>
                  )}
                </div>

                <label className="flex cursor-pointer items-start gap-3 border border-amber/50 bg-amber/10 p-3 text-sm">
                  <input
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 shrink-0 accent-cyan"
                    checked={express}
                    onChange={(event) => setExpress(event.target.checked)}
                  />
                  <span className="font-medium text-ink">
                    <Zap className="mr-1 inline h-4 w-4 text-amber" />
                    Express same-day emergency visit within 60 mins (+₹40)
                  </span>
                </label>

                <div className="border-t border-border pt-4">
                  <p className="text-xs font-bold uppercase text-cyan">Your request</p>
                  <p className="mt-2 text-sm font-semibold text-ink">
                    {currentAppliance.label} · {[...problems, ...(other.trim() ? [`Other: ${other.trim()}`] : [])].join(", ") || "Choose an issue"}
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {address.trim() || "Add your address"}{landmark.trim() ? ` · ${landmark.trim()}` : ""}
                  </p>
                </div>
              </div>
            )}
          </div>

          {error && (
            <p className="mt-5 rounded-sm bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive" role="alert">
              {error}
            </p>
          )}

          <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
            {step > 1 ? (
              <Button type="button" variant="ghost" onClick={goBack} className="rounded-sm px-2 text-ink">
                <ChevronLeft /> Back
              </Button>
            ) : (
              <span />
            )}
            {step < 5 ? (
              <Button type="button" onClick={continueStep} className="h-11 min-w-32 rounded-sm bg-brand px-5 font-bold text-brand-foreground">
                Continue <ChevronRight />
              </Button>
            ) : (
              <Button
                type="submit"
                disabled={saving || !slot || availability.loading || availability.error}
                className="h-12 w-full rounded-sm bg-brand px-5 font-bold text-brand-foreground sm:w-auto"
              >
                {saving ? <Loader2 className="animate-spin" /> : <CheckCircle2 />}
                {saving ? "Saving request…" : "Save & open WhatsApp"}
              </Button>
            )}
          </div>
          <p className="mt-4 flex items-start justify-center gap-2 text-center text-xs text-muted-foreground">
            <MessageCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan" />
            Your request is saved securely. WhatsApp opens with the details; tap Send there.
          </p>
        </form>
      </div>

      {success && (
        <div className="fixed inset-0 z-[60] grid place-items-center overflow-y-auto bg-ink/70 p-4" role="presentation">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="booking-success-title"
            className="my-auto w-full max-w-md rounded-md bg-card p-5 shadow-[var(--shadow-lift)] sm:p-7"
          >
            <div className="flex items-start justify-between gap-3">
              <CheckCircle2 className="h-10 w-10 shrink-0 text-cyan" />
              <Button type="button" variant="ghost" size="icon" onClick={() => setSuccess(null)} aria-label="Close confirmation">
                <X className="text-muted-foreground" />
              </Button>
            </div>
            <h3 id="booking-success-title" className="mt-3 text-xl font-extrabold text-ink">Request saved</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Reference <span className="font-bold text-cyan">{success.reference}</span>
            </p>
            <dl className="mt-5 divide-y divide-border border-y border-border text-sm">
              {[
                ["Name", success.name],
                ["Phone", success.phone],
                ["Appliance", success.appliance],
                ["Issue", success.problems.join(", ")],
                ["Address", [success.address, success.landmark].filter(Boolean).join(" · ") || "—"],
                ["Date", success.date],
                ["Time", success.slot],
                ["Express", success.express ? "Yes (+₹40)" : "No"],
              ].map(([label, value]) => (
                <div key={label} className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-3 py-2">
                  <dt className="text-muted-foreground">{label}</dt>
                  <dd className="break-words font-semibold text-ink">{value}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-sm text-muted-foreground">Continue in WhatsApp and tap Send to share your request with the technician.</p>
            <div className="mt-5 flex flex-wrap gap-2">
              <Button asChild className="min-h-11 flex-1 rounded-sm bg-cyan px-4 font-bold text-cyan-foreground">
                <a
                  href={`https://wa.me/${BUSINESS.whatsapp}?text=${encodeURIComponent(
                    `*New Booking — ${BUSINESS.name}*\nRef: ${success.reference}\nName: ${success.name}\nPhone: ${success.phone}\nAddress: ${success.address}\nLandmark: ${success.landmark || "-"}\nAppliance: ${success.appliance}\nIssue: ${success.problems.join(", ")}\nDate: ${success.date}\nSlot: ${success.slot}\nExpress same-day (+₹40): ${success.express ? "Yes" : "No"}`,
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <MessageCircle /> Open WhatsApp
                </a>
              </Button>
              <Button type="button" variant="outline" onClick={() => setSuccess(null)} className="min-h-11 rounded-sm px-5">
                Done
              </Button>
            </div>
            <a href={`tel:${BUSINESS.phoneIntl}`} className="mt-4 inline-flex items-center gap-2 text-sm font-semibold text-muted-foreground hover:text-ink">
              <Phone className="h-4 w-4" /> Need help? Call {BUSINESS.phone}
            </a>
          </div>
        </div>
      )}
    </section>
  );
}
