CREATE TABLE "word_decisions" (
	"word" varchar(32) PRIMARY KEY NOT NULL,
	"decision" varchar(10) NOT NULL,
	"note" varchar(200),
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "word_decisions_word_lowercase" CHECK ("word_decisions"."word" ~ '^[a-z]+$'),
	CONSTRAINT "word_decisions_decision_known" CHECK ("word_decisions"."decision" IN ('target', 'bonus', 'dirty', 'remove'))
);
