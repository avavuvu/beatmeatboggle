CREATE TABLE "wrapped" (
	"year" integer NOT NULL,
	"subject" varchar(12) NOT NULL,
	"data" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "wrapped_year_subject_pk" PRIMARY KEY("year","subject")
);
