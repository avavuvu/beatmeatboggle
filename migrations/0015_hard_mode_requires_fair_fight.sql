UPDATE "accounts"
SET "settings" = jsonb_set("settings", '{fairFight}', 'true'::jsonb)
WHERE COALESCE(("settings"->>'hardMode')::boolean, false) IS TRUE
  AND COALESCE(("settings"->>'fairFight')::boolean, false) IS FALSE;--> statement-breakpoint
ALTER TABLE "accounts"
ADD CONSTRAINT "accounts_hard_mode_requires_fair_fight"
CHECK (
  "settings" IS NULL
  OR NOT COALESCE(("settings"->>'hardMode')::boolean, false)
  OR COALESCE(("settings"->>'fairFight')::boolean, false)
);--> statement-breakpoint
ALTER TABLE "player_words"
ADD CONSTRAINT "player_words_hard_mode_requires_fair_fight"
CHECK (NOT "hard_mode" OR "fair_fight") NOT VALID;
