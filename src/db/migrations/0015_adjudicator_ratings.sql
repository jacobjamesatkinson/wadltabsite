CREATE TABLE "adjudicator_photos" (
	"adjudicator_id" text PRIMARY KEY NOT NULL,
	"image" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DROP INDEX "adj_availability_unique";--> statement-breakpoint
ALTER TABLE "adjudicator_assignments" ADD COLUMN "overridden" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "adjudicator_availability" ADD COLUMN "venue_id" text;--> statement-breakpoint
-- An answer used to cover every venue in the round, so copy it to each of them.
INSERT INTO "adjudicator_availability" ("id", "adjudicator_id", "round_id", "timeslot_id", "available", "venue_id")
SELECT a."id" || '_' || v."id", a."adjudicator_id", a."round_id", a."timeslot_id", a."available", v."id"
FROM "adjudicator_availability" a CROSS JOIN "venues" v;--> statement-breakpoint
DELETE FROM "adjudicator_availability" WHERE "venue_id" IS NULL;--> statement-breakpoint
ALTER TABLE "adjudicator_availability" ALTER COLUMN "venue_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "adjudicator_profiles" ADD COLUMN "rating" integer;--> statement-breakpoint
ALTER TABLE "adjudicator_photos" ADD CONSTRAINT "adjudicator_photos_adjudicator_id_adjudicator_profiles_id_fk" FOREIGN KEY ("adjudicator_id") REFERENCES "public"."adjudicator_profiles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "adjudicator_availability" ADD CONSTRAINT "adjudicator_availability_venue_id_venues_id_fk" FOREIGN KEY ("venue_id") REFERENCES "public"."venues"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "adj_availability_unique" ON "adjudicator_availability" USING btree ("adjudicator_id","round_id","venue_id","timeslot_id");--> statement-breakpoint
ALTER TABLE "adjudicator_profiles" ADD CONSTRAINT "adjudicator_rating_range" CHECK ("adjudicator_profiles"."rating" between 0 and 100);