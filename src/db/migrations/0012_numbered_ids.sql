CREATE SEQUENCE "public"."adjudicator_profiles_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE SEQUENCE "public"."ballots_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE SEQUENCE "public"."debates_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE SEQUENCE "public"."divisions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE SEQUENCE "public"."institutions_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE SEQUENCE "public"."postponement_requests_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE SEQUENCE "public"."rooms_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE SEQUENCE "public"."rounds_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE SEQUENCE "public"."speakers_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE SEQUENCE "public"."teams_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE SEQUENCE "public"."competition_timeslots_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
CREATE SEQUENCE "public"."venues_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1;--> statement-breakpoint
-- Replace random IDs ("team_l1_jGWSxA-_cuweU") with numbers ("1") everywhere they are stored:
-- primary keys, every *_id column, and inside JSON (audit details, draw snapshots, ballots).
DO $$
DECLARE
  spec record;
  col record;
  fk record;
BEGIN
  CREATE TEMP TABLE _id_map (old text PRIMARY KEY, new text NOT NULL) ON COMMIT DROP;

  -- Numbered in the order people would expect; mostly oldest first.
  FOR spec IN SELECT * FROM (VALUES
    ('institutions', 'created_at, name, id'),
    ('divisions', 'sort_order, created_at, id'),
    ('venues', 'created_at, name, id'),
    ('rooms', 'created_at, venue_id, length(identifier), identifier, id'),
    ('rounds', 'number, created_at, id'),
    ('competition_timeslots', 'sort_order, starts_at, id'),
    ('teams', 'created_at, identifier, id'),
    ('speakers', 'created_at, name, id'),
    ('debates', 'created_at, venue_id, timeslot_id, room_rank, id'),
    ('ballots', 'created_at, version, id'),
    ('adjudicator_profiles', 'created_at, id'),
    ('postponement_requests', 'created_at, id')
  ) AS s(tbl, ordering)
  LOOP
    EXECUTE format('ALTER SEQUENCE %I OWNED BY %I.id', spec.tbl || '_id_seq', spec.tbl);
    EXECUTE format(
      'INSERT INTO _id_map SELECT id, row_number() OVER (ORDER BY %s)::text FROM %I',
      spec.ordering, spec.tbl
    );
    EXECUTE format(
      'SELECT setval(%L, greatest(count(*), 1), count(*) > 0) FROM %I',
      spec.tbl || '_id_seq', spec.tbl
    );
  END LOOP;

  -- Foreign keys come off while both ends change; adding them back re-checks every row.
  CREATE TEMP TABLE _fks ON COMMIT DROP AS
    SELECT conrelid::regclass::text AS tbl, conname, pg_get_constraintdef(oid) AS def
    FROM pg_constraint
    WHERE contype = 'f' AND connamespace = 'public'::regnamespace;
  FOR fk IN SELECT * FROM _fks LOOP
    EXECUTE format('ALTER TABLE %s DROP CONSTRAINT %I', fk.tbl, fk.conname);
  END LOOP;

  FOR col IN
    SELECT c.table_name, c.column_name, c.data_type
    FROM information_schema.columns c
    JOIN information_schema.tables t USING (table_schema, table_name)
    WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE'
      AND (
        (c.data_type = 'text' AND (c.column_name = 'id' OR c.column_name LIKE '%\_id'))
        OR c.data_type = 'jsonb'
      )
  LOOP
    IF col.data_type = 'text' THEN
      EXECUTE format(
        'UPDATE %1$I t SET %2$I = m.new FROM _id_map m WHERE t.%2$I = m.old',
        col.table_name, col.column_name
      );
    ELSE
      -- Swap whole ID-shaped words, so values, keys and paths ("/admin/teams/<id>") all convert.
      EXECUTE format(
        $q$
        UPDATE %1$I t SET %2$I = (
          SELECT string_agg(coalesce(m.new, w.part[1]), '' ORDER BY w.n)
          FROM regexp_matches(t.%2$I::text, '[A-Za-z0-9_-]+|[^A-Za-z0-9_-]+', 'g')
            WITH ORDINALITY AS w(part, n)
          LEFT JOIN _id_map m ON m.old = w.part[1]
        )::jsonb
        WHERE t.%2$I::text ~ '(inst|div|ven|room|rnd|cts|team|spk|deb|bal|adj|pp)_'
        $q$,
        col.table_name, col.column_name
      );
    END IF;
  END LOOP;

  FOR fk IN SELECT * FROM _fks LOOP
    EXECUTE format('ALTER TABLE %s ADD CONSTRAINT %I %s', fk.tbl, fk.conname, fk.def);
  END LOOP;
END $$;
