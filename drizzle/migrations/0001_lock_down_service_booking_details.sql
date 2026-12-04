REVOKE ALL ON TABLE public.rapidrepair_bookings FROM PUBLIC, anon, authenticated;
GRANT ALL ON TABLE public.rapidrepair_bookings TO service_role;

CREATE POLICY rapidrepair_bookings_service_access
  ON public.rapidrepair_bookings
  FOR ALL
  TO service_role
  USING (true)
  WITH CHECK (true);