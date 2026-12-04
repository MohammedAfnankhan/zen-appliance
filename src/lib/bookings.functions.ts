import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { APPLIANCES, TIME_SLOTS } from "@/lib/business";
import { getServiceDateToday } from "@/lib/booking-domain";

const serviceDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const timestamp = Date.parse(`${value}T00:00:00.000Z`);
    return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value;
  }, "Choose a valid date.");

const futureServiceDateSchema = serviceDateSchema.refine(
  (value) => value >= getServiceDateToday(),
  "Choose today or a future date.",
);

const timeSlotSchema = z.string().refine((value) => TIME_SLOTS.includes(value), "Choose a listed time.");

const bookingSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    phone: z.string().regex(/^[6-9]\d{9}$/),
    address: z.string().trim().min(1).max(500),
    landmark: z.string().trim().max(200),
    appliance: z.enum(["Air Conditioner", "Washing Machine", "Air Cooler"]),
    problems: z.array(z.string().trim().min(1).max(180)).min(1).max(8),
    date: futureServiceDateSchema,
    slot: timeSlotSchema,
    express: z.boolean(),
    latitude: z.number().min(-90).max(90).nullable(),
    longitude: z.number().min(-180).max(180).nullable(),
  })
  .superRefine((booking, context) => {
    const selectedAppliance = APPLIANCES.find((item) => item.label === booking.appliance);
    if (!selectedAppliance) return;

    for (const problem of booking.problems) {
      if (!selectedAppliance.services.includes(problem) && !problem.startsWith("Other: ")) {
        context.addIssue({ code: "custom", path: ["problems"], message: "Choose a valid repair service." });
        break;
      }
    }

    if ((booking.latitude === null) !== (booking.longitude === null)) {
      context.addIssue({ code: "custom", path: ["latitude"], message: "Location coordinates must be complete." });
    }
  });

export const getSlotAvailability = createServerFn({ method: "GET" })
  .inputValidator((input: { date: string }) => ({ date: futureServiceDateSchema.parse(input.date) }))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin
      .from("rapidrepair_bookings")
      .select("time_slot")
      .eq("service_date", data.date);

    if (error) {
      console.error("Could not load appointment availability", error.code);
      throw new Error("Availability is temporarily unavailable.");
    }

    const counts: Record<string, number> = {};
    for (const row of rows ?? []) counts[row.time_slot] = (counts[row.time_slot] ?? 0) + 1;
    return { counts };
  });

export const reserveServiceBooking = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => bookingSchema.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: result, error } = await supabaseAdmin.rpc("reserve_rapidrepair_booking", {
      p_name: data.name,
      p_phone: data.phone,
      p_address: data.address,
      p_landmark: data.landmark,
      p_appliance: data.appliance,
      p_problems: data.problems,
      p_service_date: data.date,
      p_time_slot: data.slot,
      p_express: data.express,
      p_latitude: data.latitude,
      p_longitude: data.longitude,
    });

    if (error) {
      console.error("Could not save appointment request", error.code);
      return { ok: false as const, reason: "unavailable" as const };
    }

    const saved = result as {
      ok?: unknown;
      reason?: unknown;
      booking?: { id?: unknown; reference?: unknown };
    } | null;

    if (saved?.reason === "slot_full") return { ok: false as const, reason: "slot_full" as const };
    if (
      saved?.ok === true &&
      typeof saved.booking?.id === "string" &&
      typeof saved.booking.reference === "string"
    ) {
      return {
        ok: true as const,
        booking: { id: saved.booking.id, reference: saved.booking.reference },
      };
    }

    return { ok: false as const, reason: "unavailable" as const };
  });