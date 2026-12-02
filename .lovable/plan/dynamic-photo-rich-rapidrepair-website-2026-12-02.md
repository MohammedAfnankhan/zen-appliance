# Dynamic, photo-rich RapidRepair website

## What will change
- Add a cohesive set of appliance-repair photos and use them in the opening view and interactive service choices.
- Refine the existing one-page experience with clear active states, smoother transitions, and responsive layouts while keeping the current business identity and contact details.
- Make bookings and appointment availability shared across visitors, validate requests on the server, and keep the existing WhatsApp and Google Sheets handoff.
- Verify the booking flow in the live preview on desktop and mobile, then check the production build and current diagnostics.

## Technical approach
- Use Lovable Cloud for durable booking records and server-checked capacity, with private booking details and a two-bookings-per-slot limit.
- Keep browser-only location detection in the interface and use the existing TanStack Start server-function pattern for booking operations.
- Store generated app imagery through Lovable Assets and use semantic design tokens for visual styling.
