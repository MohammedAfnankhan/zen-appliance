REVOKE ALL ON FUNCTION public.reserve_rapidrepair_booking(
  text, text, text, text, text, text[], date, text, boolean, double precision, double precision
) FROM PUBLIC, anon, authenticated, service_role;
COMMENT ON FUNCTION public.reserve_rapidrepair_booking(
  text, text, text, text, text, text[], date, text, boolean, double precision, double precision
) IS 'DEPRECATED: replaced by reserve_rapidrepair_booking_request(jsonb) to preserve optional booking coordinates safely.';

CREATE OR REPLACE FUNCTION public.reserve_rapidrepair_booking_request(p_booking jsonb)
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
  v_name text;
  v_phone text;
  v_address text;
  v_landmark text;
  v_appliance text;
  v_problems text[];
  v_service_date date;
  v_time_slot text;
  v_express boolean;
  v_latitude double precision;
  v_longitude double precision;
BEGIN
  IF p_booking IS NULL OR pg_catalog.jsonb_typeof(p_booking) IS DISTINCT FROM 'object' THEN
    RAISE EXCEPTION 'Invalid booking details' USING ERRCODE = '22023';
  END IF;

  v_name := pg_catalog.btrim(coalesce(p_booking ->> 'name', ''));
  v_phone := coalesce(p_booking ->> 'phone', '');
  v_address := pg_catalog.btrim(coalesce(p_booking ->> 'address', ''));
  v_landmark := pg_catalog.btrim(coalesce(p_booking ->> 'landmark', ''));
  v_appliance := coalesce(p_booking ->> 'appliance', '');
  v_service_date := nullif(p_booking ->> 'date', '')::date;
  v_time_slot := p_booking ->> 'slot';
  v_latitude := nullif(p_booking ->> 'latitude', '')::double precision;
  v_longitude := nullif(p_booking ->> 'longitude', '')::double precision;

  IF pg_catalog.jsonb_typeof(p_booking -> 'express') IS DISTINCT FROM 'boolean' THEN
    RAISE EXCEPTION 'Invalid booking details' USING ERRCODE = '22023';
  END IF;
  v_express := (p_booking ->> 'express')::boolean;

  IF pg_catalog.jsonb_typeof(p_booking -> 'problems') IS DISTINCT FROM 'array' THEN
    RAISE EXCEPTION 'Invalid booking details' USING ERRCODE = '22023';
  END IF;
  v_problems := ARRAY(
    SELECT item.value
      FROM pg_catalog.jsonb_array_elements_text(p_booking -> 'problems') AS item(value)
  );

  IF pg_catalog.length(v_name) = 0
     OR pg_catalog.length(v_name) > 100
     OR v_phone !~ '^[6-9][0-9]{9}$'
     OR pg_catalog.length(v_address) = 0
     OR pg_catalog.length(v_address) > 500
     OR pg_catalog.length(v_landmark) > 200
     OR v_appliance NOT IN ('Air Conditioner', 'Washing Machine', 'Air Cooler')
     OR pg_catalog.cardinality(v_problems) < 1
     OR pg_catalog.cardinality(v_problems) > 8
     OR v_service_date IS NULL
     OR v_time_slot NOT IN (
       '08:00 – 10:00 AM', '10:00 – 12:00 PM', '12:00 – 02:00 PM',
       '02:00 – 04:00 PM', '04:00 – 06:00 PM', '06:00 – 08:00 PM'
     )
     OR v_service_date < (pg_catalog.now() AT TIME ZONE 'Asia/Kolkata')::date
     OR ((v_latitude IS NULL) <> (v_longitude IS NULL))
     OR (v_latitude IS NOT NULL AND (v_latitude < -90 OR v_latitude > 90))
     OR (v_longitude IS NOT NULL AND (v_longitude < -180 OR v_longitude > 180))
  THEN
    RAISE EXCEPTION 'Invalid booking details' USING ERRCODE = '22023';
  END IF;

  PERFORM pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(v_service_date::text || '|' || v_time_slot, 0)
  );

  SELECT pg_catalog.count(*)
    INTO v_count
    FROM public.rapidrepair_bookings
   WHERE service_date = v_service_date
     AND time_slot = v_time_slot;

  IF v_count >= 2 THEN
    RETURN pg_catalog.jsonb_build_object('ok', false, 'reason', 'slot_full');
  END IF;

  v_id := pg_catalog.gen_random_uuid();
  v_reference := 'RR-' || pg_catalog.upper(pg_catalog.substr(pg_catalog.replace(v_id::text, '-', ''), 1, 8));

  INSERT INTO public.rapidrepair_bookings (
    id, reference, customer_name, customer_phone, address, landmark,
    appliance, problems, service_date, time_slot, express, latitude, longitude
  ) VALUES (
    v_id, v_reference, v_name, v_phone, v_address, v_landmark,
    v_appliance, v_problems, v_service_date, v_time_slot, v_express,
    v_latitude, v_longitude
  );

  RETURN pg_catalog.jsonb_build_object(
    'ok', true,
    'booking', pg_catalog.jsonb_build_object('id', v_id, 'reference', v_reference)
  );
END;
$$;

REVOKE ALL ON FUNCTION public.reserve_rapidrepair_booking_request(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reserve_rapidrepair_booking_request(jsonb) TO service_role;