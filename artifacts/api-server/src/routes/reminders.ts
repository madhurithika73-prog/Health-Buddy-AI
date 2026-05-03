import { Router } from "express";
import { db } from "@workspace/db";
import { remindersTable } from "@workspace/db";
import { activityTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import {
  CreateReminderBody,
  UpdateReminderBody,
  GetReminderParams,
  UpdateReminderParams,
  DeleteReminderParams,
  MarkReminderTakenParams,
  MarkReminderMissedParams,
} from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";

const router = Router();

async function generateAiSuggestion(medicationName: string, frequency: string, times: string[]): Promise<string> {
  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-5-mini",
      max_completion_tokens: 150,
      messages: [
        {
          role: "system",
          content: "You are a helpful health assistant. Provide a brief, practical tip (1-2 sentences) for taking medication consistently. Be specific to the medication frequency and timing.",
        },
        {
          role: "user",
          content: `Medication: ${medicationName}, Frequency: ${frequency}, Times: ${times.join(", ")}. Give a practical tip for adherence.`,
        },
      ],
    });
    return completion.choices[0]?.message?.content ?? "Take with water and track your doses daily.";
  } catch {
    return "Take with water and track your doses daily.";
  }
}

router.get("/reminders", async (req, res) => {
  try {
    const reminders = await db.select().from(remindersTable).orderBy(remindersTable.createdAt);
    const formatted = reminders.map(r => ({
      ...r,
      scheduledTimes: r.scheduledTimes as string[],
      lastTaken: r.lastTaken?.toISOString() ?? null,
      createdAt: r.createdAt.toISOString(),
      updatedAt: r.updatedAt.toISOString(),
    }));
    res.json(formatted);
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to fetch reminders" });
  }
});

router.post("/reminders", async (req, res) => {
  try {
    const body = CreateReminderBody.parse(req.body);
    const aiSuggestion = await generateAiSuggestion(body.medicationName, body.frequency, body.scheduledTimes);
    const [reminder] = await db.insert(remindersTable).values({
      medicationName: body.medicationName,
      dosage: body.dosage,
      frequency: body.frequency,
      scheduledTimes: body.scheduledTimes,
      instructions: body.instructions,
      aiSuggestion,
      status: "active",
    }).returning();
    await db.insert(activityTable).values({
      type: "reminder_created",
      description: `Added reminder for ${body.medicationName} (${body.dosage})`,
      metadata: { reminderId: reminder.id },
    });
    res.status(201).json({
      ...reminder,
      scheduledTimes: reminder.scheduledTimes as string[],
      lastTaken: reminder.lastTaken?.toISOString() ?? null,
      createdAt: reminder.createdAt.toISOString(),
      updatedAt: reminder.updatedAt.toISOString(),
    });
  } catch (err) {
    req.log.error(err);
    res.status(400).json({ error: "Failed to create reminder" });
  }
});

router.get("/reminders/:id", async (req, res) => {
  try {
    const { id } = GetReminderParams.parse(req.params);
    const [reminder] = await db.select().from(remindersTable).where(eq(remindersTable.id, id));
    if (!reminder) return res.status(404).json({ error: "Not found" });
    res.json({
      ...reminder,
      scheduledTimes: reminder.scheduledTimes as string[],
      lastTaken: reminder.lastTaken?.toISOString() ?? null,
      createdAt: reminder.createdAt.toISOString(),
      updatedAt: reminder.updatedAt.toISOString(),
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to fetch reminder" });
  }
});

router.put("/reminders/:id", async (req, res) => {
  try {
    const { id } = UpdateReminderParams.parse(req.params);
    const body = UpdateReminderBody.parse(req.body);
    const [reminder] = await db.update(remindersTable)
      .set({ ...body, updatedAt: new Date() })
      .where(eq(remindersTable.id, id))
      .returning();
    if (!reminder) return res.status(404).json({ error: "Not found" });
    await db.insert(activityTable).values({
      type: "reminder_updated",
      description: `Updated reminder for ${reminder.medicationName}`,
      metadata: { reminderId: id },
    });
    res.json({
      ...reminder,
      scheduledTimes: reminder.scheduledTimes as string[],
      lastTaken: reminder.lastTaken?.toISOString() ?? null,
      createdAt: reminder.createdAt.toISOString(),
      updatedAt: reminder.updatedAt.toISOString(),
    });
  } catch (err) {
    req.log.error(err);
    res.status(400).json({ error: "Failed to update reminder" });
  }
});

router.delete("/reminders/:id", async (req, res) => {
  try {
    const { id } = DeleteReminderParams.parse(req.params);
    await db.delete(remindersTable).where(eq(remindersTable.id, id));
    res.json({ success: true, message: "Deleted" });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to delete reminder" });
  }
});

router.post("/reminders/:id/taken", async (req, res) => {
  try {
    const { id } = MarkReminderTakenParams.parse(req.params);
    const [existing] = await db.select().from(remindersTable).where(eq(remindersTable.id, id));
    if (!existing) return res.status(404).json({ error: "Not found" });
    const [reminder] = await db.update(remindersTable)
      .set({ status: "taken", lastTaken: new Date(), takenCount: existing.takenCount + 1, updatedAt: new Date() })
      .where(eq(remindersTable.id, id))
      .returning();
    await db.insert(activityTable).values({
      type: "reminder_taken",
      description: `Marked ${reminder.medicationName} as taken`,
      metadata: { reminderId: id },
    });
    res.json({
      ...reminder,
      scheduledTimes: reminder.scheduledTimes as string[],
      lastTaken: reminder.lastTaken?.toISOString() ?? null,
      createdAt: reminder.createdAt.toISOString(),
      updatedAt: reminder.updatedAt.toISOString(),
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to mark as taken" });
  }
});

router.post("/reminders/:id/missed", async (req, res) => {
  try {
    const { id } = MarkReminderMissedParams.parse(req.params);
    const [existing] = await db.select().from(remindersTable).where(eq(remindersTable.id, id));
    if (!existing) return res.status(404).json({ error: "Not found" });
    const [reminder] = await db.update(remindersTable)
      .set({ status: "missed", missedCount: existing.missedCount + 1, updatedAt: new Date() })
      .where(eq(remindersTable.id, id))
      .returning();
    await db.insert(activityTable).values({
      type: "reminder_missed",
      description: `Missed dose of ${reminder.medicationName}`,
      metadata: { reminderId: id },
    });
    res.json({
      ...reminder,
      scheduledTimes: reminder.scheduledTimes as string[],
      lastTaken: reminder.lastTaken?.toISOString() ?? null,
      createdAt: reminder.createdAt.toISOString(),
      updatedAt: reminder.updatedAt.toISOString(),
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to mark as missed" });
  }
});

export default router;
