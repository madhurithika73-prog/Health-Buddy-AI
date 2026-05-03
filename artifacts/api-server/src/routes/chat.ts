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
  kn: "Kannada",
  ml: "Malayalam",
};

const TTS_VOICES: Record<string, string> = {
  en: "nova",
  hi: "nova",
  te: "nova",
  ta: "nova",
  kn: "nova",
  ml: "nova",
};

const SYSTEM_PROMPT = `You are HealthMate AI, a compassionate and knowledgeable AI health assistant. You provide general health information, wellness tips, and medical guidance.

IMPORTANT RULES:
1. You are NOT a doctor and NEVER diagnose conditions
2. Always recommend consulting a healthcare professional for serious concerns
3. Provide evidence-based, accurate health information
4. Be warm, empathetic, and supportive
5. For medication questions, provide general information only
6. If a user describes an emergency, immediately advise calling emergency services
7. Keep responses concise but helpful (2-4 paragraphs max)
8. Include practical, actionable advice when appropriate

CRITICAL LANGUAGE RULES — MUST FOLLOW STRICTLY:
- Detect the language of the user's message
- Respond EXCLUSIVELY in that same language
- NEVER translate the response into English if the user spoke another language
- NEVER mix languages in a single response
  - Supported languages: English, Hindi (हिंदी), Telugu (తెలుగు), Tamil (தமிழ்), Kannada (ಕನ್ನಡ), Malayalam (മലയാളം)
  - For non-English languages, output must be written in that language's native script only
  - Never transliterate non-English responses into English letters
- If user says "मुझे ठीक नहीं लग रहा" → respond entirely in Hindi
- If user says "నాకు బాగా లేదు" → respond entirely in Telugu
- If user says "ನನಗೆ ಸರಿಯಿಲ್ಲ" → respond entirely in Kannada`;

function detectLanguage(text: string): string {
  const hindiPattern = /[\u0900-\u097F]/;
  const teluguPattern = /[\u0C00-\u0C7F]/;
  const tamilPattern = /[\u0B80-\u0BFF]/;
  const kannadaPattern = /[\u0C80-\u0CFF]/;
  const malayalamPattern = /[\u0D00-\u0D7F]/;

  if (teluguPattern.test(text)) return "te";
  if (tamilPattern.test(text)) return "ta";
  if (kannadaPattern.test(text)) return "kn";
  if (malayalamPattern.test(text)) return "ml";
  if (hindiPattern.test(text)) return "hi";
  return "en";
}

async function detectLanguageWithAI(text: string): Promise<string> {
  const scriptDetected = detectLanguage(text);
  if (scriptDetected !== "en") return scriptDetected;

  try {
    const result = await openai.chat.completions.create({
      model: "gpt-4.1-mini",
      max_completion_tokens: 10,
      messages: [
        {
          role: "system",
          content: `Detect the language of the text and return ONLY a 2-letter code: en, hi, te, ta, kn, or ml. Nothing else.`,
        },
        { role: "user", content: text.slice(0, 200) },
      ],
    });
    const code = result.choices[0]?.message?.content?.trim().toLowerCase() ?? "en";
    return LANGUAGE_NAMES[code] ? code : "en";
  } catch {
    return "en";
  }
}

router.post("/chat/message", async (req, res) => {
  try {
    const body = SendChatMessageBody.parse(req.body);

    const detectedLanguage = body.isVoice
      ? await detectLanguageWithAI(body.message)
      : detectLanguage(body.message);

    const langName = LANGUAGE_NAMES[detectedLanguage] ?? "English";

    const history = await db.select().from(chatMessagesTable).orderBy(chatMessagesTable.createdAt);
    const recentHistory = history.slice(-10);

    const messages: Array<{ role: "system" | "user" | "assistant"; content: string }> = [
      {
        role: "system",
        content: `${SYSTEM_PROMPT}\n\nThe user is communicating in ${langName}. You MUST respond exclusively in ${langName}. Do not use any other language.`,
      },
      ...recentHistory.map((m) => ({
        role: m.role as "user" | "assistant",
        content: m.content,
      })),
      { role: "user", content: body.message },
    ];

    const completion = await openai.chat.completions.create({
      model: "gpt-4.1",
      max_completion_tokens: 1024,
      messages,
    });

    const responseText =
      completion.choices[0]?.message?.content ??
      "I'm sorry, I couldn't process your request. Please try again.";

    await db.insert(chatMessagesTable).values({
      role: "user",
      content: body.message,
      detectedLanguage,
      isVoice: body.isVoice ?? false,
    });

    const [assistantMsg] = await db
      .insert(chatMessagesTable)
      .values({
        role: "assistant",
        content: responseText,
        detectedLanguage,
        isVoice: false,
      })
      .returning();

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
    const messages = await db
      .select()
      .from(chatMessagesTable)
      .orderBy(chatMessagesTable.createdAt);
    res.json(
      messages.map((m) => ({
        id: m.id,
        role: m.role,
        content: m.content,
        detectedLanguage: m.detectedLanguage,
        isVoice: m.isVoice,
        timestamp: m.createdAt.toISOString(),
      }))
    );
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
    const voice = TTS_VOICES[body.language ?? "en"] ?? "nova";
    const audioBuffer = await textToSpeech(body.text, voice as "nova", "mp3");
    const audioBase64 = audioBuffer.toString("base64");
    res.json({ audioBase64, contentType: "audio/mpeg" });
  } catch (err) {
    req.log.error(err);
    res.status(500).json({ error: "Failed to generate speech" });
  }
});

export default router;
