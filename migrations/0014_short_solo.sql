CREATE TABLE "accounts" (
	"player_id" varchar(12) PRIMARY KEY NOT NULL,
	"email" varchar(254),
	"patreon_user_id" varchar(20),
	"name" varchar(100),
	"tier" varchar(4) DEFAULT 'free' NOT NULL,
	"marketing_opt_in" boolean DEFAULT false NOT NULL,
	"marketing_opt_in_at" timestamp with time zone,
	"settings" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "accounts_email_unique" UNIQUE("email"),
	CONSTRAINT "accounts_patreon_user_id_unique" UNIQUE("patreon_user_id")
);
--> statement-breakpoint
CREATE TABLE "login_codes" (
	"email" varchar(254) PRIMARY KEY NOT NULL,
	"code_hash" varchar(64) NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "wrapped" ADD COLUMN "viewed_at" timestamp with time zone;