import { Router } from "express";
import { db } from "@workspace/db";
import { remindersTable, chatMessagesTable, activityTable } from "@workspace/db";
import { eq, and, gte } from "drizzle-orm";

const router = Router();

router.get("/dashboard/summary", async (req, res) => {
  try {
    const reminders = await db.select().from(remindersTable);
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const totalReminders = reminders.length;
    const activeReminders = reminders.filter(r => r.status === "active").length;
    const takenToday = reminders.filter(r => r.status === "taken" && r.lastTaken && r.lastTaken >= today).length;
    const missedReminders = reminders.filter(r => r.status === "missed").length;
    const totalDoses = reminders.reduce((acc, r) => acc + r.takenCount + r.missedCount, 0);
    const totalTaken = reminders.reduce((acc, r) => acc + r.takenCount, 0);
    const adherenceRate = totalDoses > 0 ? Math.round((totalTaken / totalDoses) * 100) : 100;

    const chatCount = await db.select().from(chatMessagesTable);
    const totalChats = chatCount.filter(m => m.role === "user").length;

    const upcomingReminders = reminders
      .filter(r => r.status === "active")
      .slice(0, 3)
      .map(r => ({
        ...r,
        scheduledTimes: r.scheduledTimes as string[],
        lastTaken: r.lastTaken?.toISOString() ?? null,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      }));

    res.json({
      totalReminders,
      activeReminders,
      takenToday,
      missedToday: missedReminders,
      adherenceRate,
      totalChats,
      upcomingReminders,
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to fetch dashboard summary" });
  }
});

router.get("/dashboard/activity", async (req, res) => {
  try {
    const activities = await db.select().from(activityTable).orderBy(activityTable.createdAt);
    const recent = activities.slice(-20).reverse();
    res.json(recent.map(a => ({
      id: a.id,
      type: a.type,
      description: a.description,
      timestamp: a.createdAt.toISOString(),
      metadata: a.metadata ?? null,
    })));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to fetch activity" });
  }
});

export default router;
