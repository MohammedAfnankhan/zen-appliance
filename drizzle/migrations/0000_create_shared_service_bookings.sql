CREATE TABLE public.rapidrepair_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reference text NOT NULL UNIQUE,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  address text NOT NULL,
  landmark text NOT NULL DEFAULT '',
  appliance text NOT NULL,
  problems text[] NOT NULL DEFAULT ARRAY[]::text[],
  service_date date NOT NULL,
  time_slot text NOT NULL,
  express boolean NOT NULL DEFAULT false,
  latitude double precision,
  longitude double precision,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT ALL ON TABLE public.rapidrepair_bookings TO service_role;

ALTER TABLE public.rapidrepair_bookings ENABLE ROW LEVEL SECURITY;

CREATE INDEX rapidrepair_bookings_date_slot_idx
  ON public.rapidrepair_bookings (service_date, time_slot);

CREATE OR REPLACE FUNCTION public.reserve_rapidrepair_booking(
  p_name text,
  p_phone text,
  p_address text,
  p_landmark text,
  p_appliance text,
  p_problems text[],
  p_service_date date,
  p_time_slot text,
  p_express boolean,
  p_latitude double precision,
  p_longitude double precision
)
RETURNS jsonb
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_count integer;
  v_id uuid;
  v_reference text;
BEGIN
  IF pg_catalog.length(pg_catalog.btrim(p_name)) = 0
     OR pg_catalog.length(p_name) > 100
     OR p_phone !~ '^[6-9][0-9]{9}$'
     OR pg_catalog.length(pg_catalog.btrim(p_address)) = 0
     OR pg_catalog.length(p_address) > 500
     OR pg_catalog.length(p_landmark) > 200
     OR p_appliance NOT IN ('Air Conditioner', 'Washing Machine', 'Air Cooler')
     OR pg_catalog.cardinality(p_problems) < 1
     OR pg_catalog.cardinality(p_problems) > 8
     OR p_time_slot NOT IN (
       '08:00 – 10:00 AM', '10:00 – 12:00 PM', '12:00 – 02:00 PM',
       '02:00 – 04:00 PM', '04:00 – 06:00 PM', '06:00 – 08:00 PM'
     )
     OR p_service_date < (pg_catalog.now() AT TIME ZONE 'Asia/Kolkata')::date
     OR ((p_latitude IS NULL) <> (p_longitude IS NULL))
     OR (p_latitude IS NOT NULL AND (p_latitude < -90 OR p_latitude > 90))
     OR (p_longitude IS NOT NULL AND (p_longitude < -180 OR p_longitude > 180))
  THEN
    RAISE EXCEPTION 'Invalid booking details' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_service_date::text || '|' || p_time_slot, 0)
  );

  SELECT pg_catalog.count(*)
    INTO v_count
    FROM public.rapidrepair_bookings
   WHERE service_date = p_service_date
     AND time_slot = p_time_slot;

  IF v_count >= 2 THEN
    RETURN pg_catalog.jsonb_build_object('ok', false, 'reason', 'slot_full');
  END IF;

  v_id := pg_catalog.gen_random_uuid();
  v_reference := 'RR-' || pg_catalog.upper(pg_catalog.substr(pg_catalog.replace(v_id::text, '-', ''), 1, 8));

  INSERT INTO public.rapidrepair_bookings (
    id, reference, customer_name, customer_phone, address, landmark,
    appliance, problems, service_date, time_slot, express, latitude, longitude
  ) VALUES (
    v_id, v_reference, pg_catalog.btrim(p_name), p_phone,
    pg_catalog.btrim(p_address), pg_catalog.btrim(p_landmark),
    p_appliance, p_problems, p_service_date, p_time_slot, p_express,
    p_latitude, p_longitude
  );

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'booking', pg_catalog.jsonb_build_object('id', v_id, 'reference', v_reference)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_rapidrepair_booking(
  text, text, text, text, text, text[], date, text, boolean, double precision, double precision
) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_rapidrepair_booking(
  text, text, text, text, text, text[], date, text, boolean, double precision, double precision
) TO service_role;