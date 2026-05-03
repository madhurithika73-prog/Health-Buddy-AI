import { pgTable, text, serial, integer, timestamp, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const remindersTable = pgTable("reminders", {
  id: serial("id").primaryKey(),
  medicationName: text("medication_name").notNull(),
  dosage: text("dosage").notNull(),
  frequency: text("frequency").notNull(),
  scheduledTimes: jsonb("scheduled_times").notNull().$type<string[]>(),
  instructions: text("instructions"),
  status: text("status").notNull().default("active"),
  lastTaken: timestamp("last_taken"),
  missedCount: integer("missed_count").notNull().default(0),
  takenCount: integer("taken_count").notNull().default(0),
  aiSuggestion: text("ai_suggestion"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertReminderSchema = createInsertSchema(remindersTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertReminder = z.infer<typeof insertReminderSchema>;
export type Reminder = typeof remindersTable.$inferSelect;
