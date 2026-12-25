import {
    integer,
    pgTable,
    varchar,
    jsonb,
    boolean,
    timestamp,
    index,
    primaryKey,
    check,
} from "drizzle-orm/pg-core"
import { sql } from "drizzle-orm"
import type { AccountSettings } from "../src/lib/account/settings"

export const boards = pgTable("boards", {
    dateKey: varchar("date_key", { length: 10 }).primaryKey(), // YYYY-MM-DD
    size: integer("size").notNull(),
    letters: jsonb("letters").$type<string[]>().notNull(),
    time: integer("time").notNull(),
    totalWords: jsonb("total_words").$type<string[]>().notNull(),
    seedWord: varchar("seed_word", { length: 20 }),
    ladder: jsonb("ladder").$type<string[]>(),
    generator: varchar("generator", { length: 20 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

export const avasWords = pgTable("avas_words", {
    dateKey: varchar("date_key", { length: 10 }).primaryKey(), // YYYY-MM-DD
    words: jsonb("words").$type<string[]>().notNull(),
    // this has moved to boards, so it has since been dropped
    totalWords: jsonb("total_words").$type<string[]>(),
})

export const PLAY_MODES = ["daily", "archive", "challenge"] as const
export type PlayMode = (typeof PLAY_MODES)[number]

export const playerWords = pgTable("player_words", {
    id: integer("id").primaryKey().generatedAlwaysAsIdentity(),
    dateKey: varchar("date_key", { length: 10 }).notNull(),
    words: jsonb("words").$type<string[]>().notNull(),
    score: integer("score").notNull().default(-1),
    fairFight: boolean("fair_fight").notNull().default(false),
    hardMode: boolean("hard_mode").notNull().default(false),
    country: varchar("country", { length: 100 }),
    city: varchar("city", { length: 100 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    challengedBy: varchar("challenged_by", { length: 12 }),
    playerId: varchar("player_id", { length: 12 }),
    // daily: played on the board's own day. archive and challenge rows are kept out of the daily stats
    mode: varchar("mode", { length: 10 }).$type<PlayMode>().notNull().default("daily"),
}, (table) => [
    index("player_words_date_key_idx").on(table.dateKey),
    index("player_words_date_key_player_id_idx").on(table.dateKey, table.playerId),
    index("player_words_player_id_idx").on(table.playerId),
])

export const wrapped = pgTable("wrapped", {
    year: integer("year").notNull(),
    subject: varchar("subject", { length: 12 }).notNull(),
    data: jsonb("data").notNull(),
    viewedAt: timestamp("viewed_at", { withTimezone: true }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
    primaryKey({ columns: [table.year, table.subject] }),
])

export const accounts = pgTable("accounts", {
    playerId: varchar("player_id", { length: 12 }).primaryKey(),
    email: varchar("email", { length: 254 }).unique(),
    patreonUserId: varchar("patreon_user_id", { length: 20 }).unique(),
    name: varchar("name", { length: 100 }),
    tier: varchar("tier", { length: 4 }).$type<"free" | "paid">().notNull().default("free"),
    marketingOptIn: boolean("marketing_opt_in").notNull().default(false),
    marketingOptInAt: timestamp("marketing_opt_in_at", { withTimezone: true }),
    settings: jsonb("settings").$type<AccountSettings>(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

export const loginCodes = pgTable("login_codes", {
    email: varchar("email", { length: 254 }).primaryKey(),
    codeHash: varchar("code_hash", { length: 64 }).notNull(),
    attempts: integer("attempts").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
})

export const WORD_DECISIONS = ["target", "bonus", "dirty", "remove"] as const
export type WordDecision = (typeof WORD_DECISIONS)[number]

export const wordDecisions = pgTable("word_decisions", {
    word: varchar("word", { length: 32 }).primaryKey(),
    decision: varchar("decision", { length: 10 }).$type<WordDecision>().notNull(),
    note: varchar("note", { length: 200 }),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (table) => [
    check("word_decisions_word_lowercase", sql`${table.word} ~ '^[a-z]+$'`),
    check("word_decisions_decision_known", sql`${table.decision} IN ('target', 'bonus', 'dirty', 'remove')`),
])
