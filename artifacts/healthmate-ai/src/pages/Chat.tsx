import { useState, useRef, useEffect, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetChatHistory,
  getGetChatHistoryQueryKey,
  useSendChatMessage,
  useClearChatHistory,
  useTextToSpeech,
} from "@workspace/api-client-react";
import { Send, Mic, MicOff, Trash2, Volume2, Bot, Play, Globe } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@workspace/replit-auth-web";

const LANG_META: Record<string, { label: string; full: string; speechCode: string; color: string }> = {
  en: { label: "EN", full: "English",   speechCode: "en-US", color: "bg-blue-500/20 text-blue-300 border-blue-500/30" },
  hi: { label: "HI", full: "Hindi",     speechCode: "hi-IN", color: "bg-orange-500/20 text-orange-300 border-orange-500/30" },
  te: { label: "TE", full: "Telugu",    speechCode: "te-IN", color: "bg-green-500/20 text-green-300 border-green-500/30" },
  ta: { label: "TA", full: "Tamil",     speechCode: "ta-IN", color: "bg-purple-500/20 text-purple-300 border-purple-500/30" },
  kn: { label: "KN", full: "Kannada",   speechCode: "kn-IN", color: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30" },
  ml: { label: "ML", full: "Malayalam", speechCode: "ml-IN", color: "bg-pink-500/20 text-pink-300 border-pink-500/30" },
};

function getBrowserLangCode(): string {
  const nav = navigator.language?.split("-")[0]?.toLowerCase() ?? "en";
  return LANG_META[nav] ? nav : "en";
}

function isNonLatinScript(text: string) {
  return /[\u0900-\u0E7F]/.test(text);
}

declare global {
  interface Window {
    SpeechRecognition: typeof SpeechRecognition;
    webkitSpeechRecognition: typeof SpeechRecognition;
  }
}

function timeLabel(ts: string) {
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function WaveformBars({ count = 18, animated = false }: { count?: number; animated?: boolean }) {
  const heights = Array.from({ length: count }, (_, i) => 4 + Math.sin(i * 0.9) * 5 + (i % 3) * 1.5);
  return (
    <div className="flex items-center gap-[2px]">
      {heights.map((h, i) =>
        animated ? (
          <div
            key={i}
            className="w-[2px] rounded-full bg-white/70 animate-bounce"
            style={{ height: `${h}px`, animationDelay: `${i * 50}ms`, animationDuration: "0.8s" }}
          />
        ) : (
          <div key={i} className="w-[2px] rounded-full bg-white/50" style={{ height: `${h}px` }} />
        )
      )}
    </div>
  );
}

function VoiceBubble({ onPlay, isPlaying }: { onPlay: () => void; isPlaying: boolean }) {
  return (
    <div className="flex items-center gap-2 py-0.5">
      <button
        onClick={onPlay}
        className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 transition-all ${
          isPlaying ? "bg-white/30" : "bg-white/20 hover:bg-white/30"
        }`}
      >
        {isPlaying ? (
          <div className="flex gap-[2px] items-center h-3">
            {[0, 150, 300, 100, 250].map((delay, i) => (
              <div
                key={i}
                className="w-[2px] bg-white rounded-full animate-bounce"
                style={{ height: i % 2 === 0 ? "12px" : "7px", animationDelay: `${delay}ms` }}
              />
            ))}
          </div>
        ) : (
          <Play className="w-3 h-3 text-white fill-white" />
        )}
      </button>
      <WaveformBars count={18} animated={isPlaying} />
      <span className="text-[10px] text-white/60 flex-shrink-0 ml-1">Voice</span>
    </div>
  );
}

function LangBadge({ code, detecting }: { code: string; detecting: boolean }) {
  const meta = LANG_META[code] ?? LANG_META.en;
  if (detecting) {
    return (
      <span className="flex items-center gap-1.5 text-[10px] font-semibold px-2.5 py-1 rounded-full border bg-white/5 text-white/50 border-white/10">
        <Globe className="w-3 h-3 animate-spin" style={{ animationDuration: "2s" }} />
        Detecting…
      </span>
    );
  }
  return (
    <span
      className={`flex items-center gap-1.5 text-[10px] font-semibold px-2.5 py-1 rounded-full border transition-all ${meta.color}`}
      title={`Detected language: ${meta.full}`}
    >
      <Globe className="w-3 h-3" />
      {meta.label} · {meta.full}
    </span>
  );
}

export default function Chat() {
  const [input, setInput] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [detectedLang, setDetectedLang] = useState<string>(() => getBrowserLangCode());
  const [detecting, setDetecting] = useState(false);
  const [playingId, setPlayingId] = useState<number | string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const { user } = useAuth();

  const { data: history, isLoading } = useGetChatHistory();
  const sendMessage = useSendChatMessage();
  const clearHistory = useClearChatHistory();
  const tts = useTextToSpeech();

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [history]);

  const playAudio = useCallback((base64: string, contentType: string, id: number | string) => {
    if (audioRef.current) audioRef.current.pause();
    const audio = new Audio(`data:${contentType};base64,${base64}`);
    audioRef.current = audio;
    setPlayingId(id);
    audio.onended = () => setPlayingId(null);
    audio.onerror = () => setPlayingId(null);
    audio.play().catch(() => setPlayingId(null));
  }, []);

  const handleSend = useCallback(
    async (text: string, isVoice = false) => {
      if (!text.trim() || sendMessage.isPending) return;
      setInput("");
      if (isVoice) setDetecting(true);

      sendMessage.mutate(
        { data: { message: text.trim(), isVoice, language: detectedLang } },
        {
          onSuccess: (res) => {
            const lang = res.detectedLanguage ?? detectedLang;
            setDetectedLang(lang);
            setDetecting(false);
            queryClient.invalidateQueries({ queryKey: getGetChatHistoryQueryKey() });
            if (isVoice) {
              tts.mutate(
                { data: { text: res.response, language: lang } },
                {
                  onSuccess: (ttsRes) => {
                    playAudio(ttsRes.audioBase64, ttsRes.contentType, "voice-reply");
                  },
                }
              );
            }
          },
          onError: () => {
            setDetecting(false);
            toast({
              title: "Failed to send message",
              description: "Please try again.",
              variant: "destructive",
            });
          },
        }
      );
    },
    [sendMessage, detectedLang, queryClient, tts, toast, playAudio]
  );

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend(input, false);
    }
  };

  const startVoice = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      toast({
        title: "Voice not supported",
        description: "Your browser doesn't support speech recognition.",
        variant: "destructive",
      });
      return;
    }
    const recognition = new SR();
    recognitionRef.current = recognition;
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = "en-US";
    recognition.start();
    setIsRecording(true);

    recognition.onresult = (e) => {
      const transcript = e.results[0]?.[0]?.transcript ?? "";
      if (transcript.trim()) handleSend(transcript, true);
      setIsRecording(false);
    };
    recognition.onerror = (err) => {
      setIsRecording(false);
      if (err.error !== "aborted") {
        toast({ title: "Voice error", description: "Could not capture audio.", variant: "destructive" });
      }
    };
    recognition.onend = () => setIsRecording(false);
  }, [detectedLang, handleSend, toast]);

  const stopVoice = useCallback(() => {
    recognitionRef.current?.stop();
    setIsRecording(false);
  }, []);

  const handleClear = () => {
    clearHistory.mutate(undefined, {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: getGetChatHistoryQueryKey() });
        setDetectedLang(getBrowserLangCode());
        toast({ title: "Chat cleared" });
      },
    });
  };

  const handlePlayTts = (content: string, id: number) => {
    if (playingId === id) {
      audioRef.current?.pause();
      setPlayingId(null);
      return;
    }
    tts.mutate(
      { data: { text: content, language: detectedLang } },
      {
        onSuccess: (res) => playAudio(res.audioBase64, res.contentType, id),
        onError: () => setPlayingId(null),
      }
    );
    setPlayingId(id);
  };

  const userInitials =
    [user?.firstName, user?.lastName]
      .filter(Boolean)
      .join(" ")
      .split(" ")
      .map((n: string) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "U";

  const langMeta = LANG_META[detectedLang] ?? LANG_META.en;

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div
        className="flex items-center justify-between px-6 py-4 border-b border-white/5 flex-shrink-0"
        style={{ background: "rgba(10,12,22,0.8)", backdropFilter: "blur(12px)" }}
      >
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl gradient-purple-blue flex items-center justify-center">
            <Bot className="w-4 h-4 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-foreground">HealthMate AI Chat</h1>
            <p className="text-[11px] text-muted-foreground">
              General health guidance — not medical diagnosis
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <LangBadge code={detectedLang} detecting={detecting} />
          <button
            onClick={handleClear}
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors"
            title="Clear history"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4 min-h-0">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-16 bg-white/5 rounded-2xl animate-pulse" />
            ))}
          </div>
        ) : !history || history.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-16">
            <div className="w-16 h-16 rounded-2xl gradient-purple-blue flex items-center justify-center glow-purple mb-4">
              <Bot className="w-8 h-8 text-white" />
            </div>
            <h2 className="text-lg font-semibold text-foreground mb-2">Welcome to HealthMate AI</h2>
            <p className="text-sm text-muted-foreground max-w-sm leading-relaxed">
              Ask health questions in{" "}
              <span className="text-foreground font-medium">
                English, Hindi, Telugu, Tamil, Kannada, or Malayalam
              </span>
              . Use the mic for voice — language is detected automatically.
            </p>
            <div className="mt-4 flex flex-wrap gap-1.5 justify-center">
              {Object.values(LANG_META).map((l) => (
                <span key={l.label} className={`text-[10px] px-2 py-0.5 rounded-full border font-medium ${l.color}`}>
                  {l.full}
                </span>
              ))}
            </div>
            <div className="mt-6 grid grid-cols-1 gap-2 w-full max-w-sm">
              {[
                "What are the symptoms of dehydration?",
                "How can I improve my sleep quality?",
                "Tips for managing stress naturally",
              ].map((q) => (
                <button
                  key={q}
                  onClick={() => handleSend(q, false)}
                  className="text-left text-xs text-muted-foreground px-4 py-3 rounded-xl glass hover:bg-white/8 transition-colors border border-white/5"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {history.map((msg) => {
              const isUser = msg.role === "user";
              const isVoiceMsg = msg.isVoice;
              const msgLang = (msg.detectedLanguage as string) ?? "en";
              const voiceOnly = isVoiceMsg && !isNonLatinScript(msg.content);
              return (
                <div
                  key={msg.id}
                  className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}
                >
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-1 ${
                      isUser
                        ? "gradient-purple-blue"
                        : "bg-white/8 border border-white/10"
                    }`}
                  >
                    {isUser ? (
                      <span className="text-[10px] font-bold text-white">{userInitials}</span>
                    ) : (
                      <Bot className="w-3.5 h-3.5 text-blue-300" />
                    )}
                  </div>
                  <div className={`max-w-[75%] flex flex-col gap-1 ${isUser ? "items-end" : "items-start"}`}>
                    {voiceOnly && isUser ? (
                      <div className="gradient-purple-blue rounded-2xl rounded-tr-sm px-4 py-2.5">
                        <VoiceBubble
                          onPlay={() => {
                            tts.mutate(
                              { data: { text: msg.content, language: msgLang } },
                              {
                                onSuccess: (res) =>
                                  playAudio(res.audioBase64, res.contentType, msg.id),
                              }
                            );
                          }}
                          isPlaying={playingId === msg.id}
                        />
                      </div>
                    ) : (
                      <div
                        className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                          isUser
                            ? "gradient-purple-blue text-white rounded-tr-sm"
                            : "glass text-foreground rounded-tl-sm"
                        }`}
                      >
                        {msg.content}
                      </div>
                    )}
                    <div
                      className={`flex items-center gap-2 ${
                        isUser ? "flex-row-reverse" : "flex-row"
                      }`}
                    >
                      <span className="text-[10px] text-muted-foreground/50">
                        {timeLabel(msg.timestamp)}
                      </span>
                      {msgLang && msgLang !== "en" && (
                        <span className={`text-[9px] px-1.5 py-0.5 rounded-full border font-medium ${LANG_META[msgLang]?.color ?? ""}`}>
                          {LANG_META[msgLang]?.label}
                        </span>
                      )}
                      {!isUser && (
                        <button
                          onClick={() => handlePlayTts(msg.content, msg.id)}
                          className={`p-1 rounded-md transition-colors ${
                            playingId === msg.id
                              ? "text-purple-400"
                              : "text-muted-foreground/40 hover:text-muted-foreground"
                          }`}
                          title="Play response"
                        >
                          <Volume2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}

            {sendMessage.isPending && (
              <div className="flex gap-3">
                <div className="w-7 h-7 rounded-full bg-white/8 border border-white/10 flex items-center justify-center flex-shrink-0 mt-1">
                  <Bot className="w-3.5 h-3.5 text-blue-300" />
                </div>
                <div className="glass px-4 py-3 rounded-2xl rounded-tl-sm">
                  <div className="flex gap-1 items-center h-5">
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce"
                      style={{ animationDelay: "0ms" }}
                    />
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce"
                      style={{ animationDelay: "150ms" }}
                    />
                    <span
                      className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce"
                      style={{ animationDelay: "300ms" }}
                    />
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </>
        )}
      </div>

      {/* Input Area */}
      <div
        className="px-6 py-4 border-t border-white/5 flex-shrink-0"
        style={{ background: "rgba(10,12,22,0.8)", backdropFilter: "blur(12px)" }}
      >
        {isRecording && (
          <div className="flex items-center gap-3 mb-3 px-4 py-2.5 glass rounded-xl border border-red-500/20">
            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse flex-shrink-0" />
            <span className="text-xs text-muted-foreground flex-1">
              Listening in <span className="text-foreground font-medium">{langMeta.full}</span>…
            </span>
            <WaveformBars count={10} animated />
          </div>
        )}

        <div className="flex items-end gap-3">
          <div className="flex-1 glass rounded-2xl px-4 py-3 flex items-end gap-3">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a health question or use the mic…"
              rows={1}
              className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/50 resize-none outline-none max-h-32"
              style={{ lineHeight: "1.5" }}
            />
            <button
              onClick={() => handleSend(input, false)}
              disabled={!input.trim() || sendMessage.isPending}
              className="flex-shrink-0 w-8 h-8 rounded-xl gradient-purple-blue flex items-center justify-center disabled:opacity-40 transition-opacity hover:opacity-90"
            >
              <Send className="w-3.5 h-3.5 text-white" />
            </button>
          </div>

          <button
            onClick={isRecording ? stopVoice : startVoice}
            className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 transition-all duration-200 ${
              isRecording
                ? "bg-red-500 scale-105"
                : "gradient-purple-blue glow-purple hover:opacity-90"
            }`}
            title={isRecording ? "Stop recording" : `Speak in any language — auto-detected`}
            style={isRecording ? { boxShadow: "0 0 20px rgba(239,68,68,0.4)" } : undefined}
          >
            {isRecording ? (
              <MicOff className="w-5 h-5 text-white" />
            ) : (
              <Mic className="w-5 h-5 text-white" />
            )}
          </button>
        </div>

        <p className="text-[10px] text-muted-foreground/40 mt-2 text-center">
          Not a substitute for professional medical advice. Always consult your doctor.
        </p>
      </div>
    </div>
  );
}
