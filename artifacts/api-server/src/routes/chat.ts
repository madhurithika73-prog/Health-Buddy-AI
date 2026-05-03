import { Router } from "express";
import { db } from "@workspace/db";
import { chatMessagesTable, activityTable } from "@workspace/db";
import { SendChatMessageBody, TextToSpeechBody } from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";
import { textToSpeech } from "@workspace/integrations-openai-ai-server/audio";

const router = Router();

const LANGUAGE_NAMES: Record<string, string> = {
  en: "English",
  hi: "Hindi",
  te: "Telugu",
  ta: "Tamil",
  ml: "Malayalam",
};

const SYSTEM_PROMPT = `You are HealthMate AI, a compassionate and knowledgeable AI health assistant. You provide general health information, wellness tips, and medical guidance.

IMPORTANT RULES:
1. You are NOT a doctor and NEVER diagnose conditions
2. Always recommend consulting a healthcare professional for serious concerns
3. Provide evidence-based, accurate health information
4. Be warm, empathetic, and supportive
5. For medication questions, provide general information only
6. If a user describes an emergency, immediately advise calling emergency services
7. LANGUAGE: Detect the user's language and respond in the SAME language. Supported: English, Hindi (हिंदी), Telugu (తెలుగు), Tamil (தமிழ்), Malayalam (മലയാളം)
8. Keep responses concise but helpful (2-4 paragraphs max)
9. Include practical, actionable advice when appropriate`;

async function detectLanguage(text: string): Promise<string> {
  const hindiPattern = /[\u0900-\u097F]/;
  const teluguPattern = /[\u0C00-\u0C7F]/;
  const tamilPattern = /[\u0B80-\u0BFF]/;
  const malayalamPattern = /[\u0D00-\u0D7F]/;

  if (teluguPattern.test(text)) return "te";
  if (tamilPattern.test(text)) return "ta";
  if (malayalamPattern.test(text)) return "ml";
  if (hindiPattern.test(text)) return "hi";
  return "en";
}

router.post("/chat/message", async (req, res) => {
  try {
    const body = SendChatMessageBody.parse(req.body);
    const detectedLanguage = body.language || await detectLanguage(body.message);
    const langName = LANGUAGE_NAMES[detectedLanguage] || "English";

    const history = await db.select().from(chatMessagesTable).orderBy(chatMessagesTable.createdAt);
    const recentHistory = history.slice(-10);

    const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
      { role: "system", content: `${SYSTEM_PROMPT}\n\nThe user is communicating in ${langName}. Respond in ${langName}.` },
      ...recentHistory.map(m => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
      { role: "user", content: body.message },
    ];

    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 8192,
      messages,
    });

    const responseText = completion.choices[0]?.message?.content ?? "I'm sorry, I couldn't process your request. Please try again.";

    const [userMsg] = await db.insert(chatMessagesTable).values({
      role: "user",
      content: body.message,
      detectedLanguage,
      isVoice: body.isVoice ?? false,
    }).returning();

    const [assistantMsg] = await db.insert(chatMessagesTable).values({
      role: "assistant",
      content: responseText,
      detectedLanguage,
      isVoice: false,
    }).returning();

    await db.insert(activityTable).values({
      type: "chat_session",
      description: `Health query in ${langName}`,
      metadata: { language: detectedLanguage, isVoice: body.isVoice ?? false },
    });

    res.json({
      id: assistantMsg.id,
      message: body.message,
      response: responseText,
      detectedLanguage,
      isVoice: body.isVoice ?? false,
      timestamp: assistantMsg.createdAt.toISOString(),
    });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to process message" });
  }
});

router.get("/chat/history", async (req, res) => {
  try {
    const messages = await db.select().from(chatMessagesTable).orderBy(chatMessagesTable.createdAt);
    res.json(messages.map(m => ({
      id: m.id,
      role: m.role,
      content: m.content,
      detectedLanguage: m.detectedLanguage,
      isVoice: m.isVoice,
      timestamp: m.createdAt.toISOString(),
    })));
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to fetch history" });
  }
});

router.delete("/chat/history", async (req, res) => {
  try {
    await db.delete(chatMessagesTable);
    res.json({ success: true, message: "Chat history cleared" });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to clear history" });
  }
});

router.post("/chat/tts", async (req, res) => {
  try {
    const body = TextToSpeechBody.parse(req.body);
    const audioBuffer = await textToSpeech(body.text, "nova", "mp3");
    const audioBase64 = audioBuffer.toString("base64");
    res.json({ audioBase64, contentType: "audio/mpeg" });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to generate speech" });
  }
});

export default router;
