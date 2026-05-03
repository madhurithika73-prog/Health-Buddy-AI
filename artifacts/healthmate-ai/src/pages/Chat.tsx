import { useState, useRef, useEffect, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useGetChatHistory,
  getGetChatHistoryQueryKey,
  useSendChatMessage,
  useClearChatHistory,
  useTextToSpeech,
} from "@workspace/api-client-react";
import { Send, Mic, MicOff, Trash2, Volume2, Bot, User, Play } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@workspace/replit-auth-web";

const LANGUAGES: Record<string, { label: string; full: string; color: string; speechCode: string }> = {
  en: { label: "EN", full: "English", color: "bg-blue-500/20 text-blue-300 border-blue-500/30", speechCode: "en-US" },
  hi: { label: "HI", full: "Hindi", color: "bg-orange-500/20 text-orange-300 border-orange-500/30", speechCode: "hi-IN" },
  te: { label: "TE", full: "Telugu", color: "bg-green-500/20 text-green-300 border-green-500/30", speechCode: "te-IN" },
  ta: { label: "TA", full: "Tamil", color: "bg-purple-500/20 text-purple-300 border-purple-500/30", speechCode: "ta-IN" },
  kn: { label: "KN", full: "Kannada", color: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30", speechCode: "kn-IN" },
  ml: { label: "ML", full: "Malayalam", color: "bg-pink-500/20 text-pink-300 border-pink-500/30", speechCode: "ml-IN" },
};

declare global {
  interface Window {
    SpeechRecognition: typeof SpeechRecognition;
    webkitSpeechRecognition: typeof SpeechRecognition;
  }
}

function timeLabel(ts: string) {
  return new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
}

function VoiceBubble({ onPlay, isPlaying }: { onPlay: () => void; isPlaying: boolean }) {
  return (
    <div className="flex items-center gap-2 py-1">
      <button
        onClick={onPlay}
        className={`w-7 h-7 rounded-full flex items-center justify-center transition-all flex-shrink-0 ${
          isPlaying ? "bg-white/30" : "bg-white/20 hover:bg-white/30"
        }`}
      >
        {isPlaying ? (
          <div className="flex gap-0.5 items-center h-3">
            <div className="w-0.5 bg-white rounded-full animate-bounce h-full" style={{ animationDelay: "0ms" }} />
            <div className="w-0.5 bg-white rounded-full animate-bounce" style={{ height: "60%", animationDelay: "150ms" }} />
            <div className="w-0.5 bg-white rounded-full animate-bounce h-full" style={{ animationDelay: "300ms" }} />
            <div className="w-0.5 bg-white rounded-full animate-bounce" style={{ height: "40%", animationDelay: "100ms" }} />
            <div className="w-0.5 bg-white rounded-full animate-bounce h-full" style={{ animationDelay: "250ms" }} />
          </div>
        ) : (
          <Play className="w-3 h-3 text-white fill-white" />
        )}
      </button>
      <div className="flex items-center gap-0.5">
        {Array.from({ length: 18 }).map((_, i) => (
          <div
            key={i}
            className="w-0.5 rounded-full bg-white/50"
            style={{ height: `${4 + Math.sin(i * 0.8) * 6 + Math.random() * 4}px` }}
          />
        ))}
      </div>
      <span className="text-[10px] text-white/70 flex-shrink-0">Voice</span>
    </div>
  );
}

export default function Chat() {
  const [input, setInput] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [detectedLang, setDetectedLang] = useState("en");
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
    if (audioRef.current) {
      audioRef.current.pause();
    }
    const audio = new Audio(`data:${contentType};base64,${base64}`);
    audioRef.current = audio;
    setPlayingId(id);
    audio.onended = () => setPlayingId(null);
    audio.onerror = () => setPlayingId(null);
    audio.play().catch(() => setPlayingId(null));
  }, []);

  const handleSend = useCallback(async (text: string, isVoice = false) => {
    if (!text.trim() || sendMessage.isPending) return;
    setInput("");
    sendMessage.mutate(
      { data: { message: text.trim(), isVoice, language: detectedLang } },
      {
        onSuccess: (res) => {
          const lang = res.detectedLanguage || "en";
          setDetectedLang(lang);
          queryClient.invalidateQueries({ queryKey: getGetChatHistoryQueryKey() });
          if (isVoice) {
            tts.mutate(
              { data: { text: res.response, language: lang } },
              {
                onSuccess: (ttsRes) => {
                  playAudio(ttsRes.audioBase64, ttsRes.contentType, -1);
                },
              }
            );
          }
        },
        onError: () => {
          toast({ title: "Failed to send message", description: "Please try again.", variant: "destructive" });
        },
      }
    );
  }, [sendMessage, detectedLang, queryClient, tts, toast, playAudio]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSend(input, false);
    }
  };

  const startVoice = useCallback(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      toast({ title: "Voice not supported", description: "Your browser doesn't support speech recognition.", variant: "destructive" });
      return;
    }
    const recognition = new SR();
    recognitionRef.current = recognition;
    recognition.continuous = false;
    recognition.interimResults = false;
    recognition.lang = LANGUAGES[detectedLang]?.speechCode ?? "en-US";
    recognition.start();
    setIsRecording(true);
    recognition.onresult = (e) => {
      const transcript = e.results[0]?.[0]?.transcript ?? "";
      if (transcript.trim()) handleSend(transcript, true);
      setIsRecording(false);
    };
    recognition.onerror = () => {
      setIsRecording(false);
      toast({ title: "Voice error", description: "Could not capture audio.", variant: "destructive" });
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
        toast({ title: "Chat cleared" });
      },
    });
  };

  const handlePlayTts = (content: string, id: number) => {
    tts.mutate(
      { data: { text: content, language: detectedLang } },
      {
        onSuccess: (res) => playAudio(res.audioBase64, res.contentType, id),
        onError: () => setPlayingId(null),
      }
    );
    setPlayingId(id);
  };

  const langMeta = LANGUAGES[detectedLang] ?? LANGUAGES.en;
  const userInitials = [user?.firstName, user?.lastName].filter(Boolean).join(" ").split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2) || "U";

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-white/5"
        style={{ background: "rgba(10,12,22,0.8)", backdropFilter: "blur(12px)" }}>
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl gradient-purple-blue flex items-center justify-center">
            <Bot className="w-4 h-4 text-white" />
          </div>
          <div>
            <h1 className="text-sm font-semibold text-foreground">HealthMate AI Chat</h1>
            <p className="text-[11px] text-muted-foreground">General health guidance — not medical diagnosis</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <span
            data-testid="badge-language"
            className={`text-[10px] font-semibold px-2.5 py-1 rounded-full border cursor-default ${langMeta.color}`}
            title={`Detected: ${langMeta.full}`}
          >
            {langMeta.label}
          </span>
          <button
            data-testid="button-clear-chat"
            onClick={handleClear}
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-white/5 transition-colors"
            title="Clear history"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
        {isLoading ? (
          <div className="space-y-3">
            {[1, 2, 3].map(i => <div key={i} className="h-16 bg-white/5 rounded-2xl animate-pulse" />)}
          </div>
        ) : !history || history.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center py-16">
            <div className="w-16 h-16 rounded-2xl gradient-purple-blue flex items-center justify-center glow-purple mb-4">
              <Bot className="w-8 h-8 text-white" />
            </div>
            <h2 className="text-lg font-semibold text-foreground mb-2">Welcome to HealthMate AI</h2>
            <p className="text-sm text-muted-foreground max-w-sm leading-relaxed">
              Ask health questions in English, Hindi, Telugu, Tamil, Kannada, or Malayalam — use the mic for voice interaction.
            </p>
            <div className="mt-6 grid grid-cols-1 gap-2 w-full max-w-sm">
              {["What are the symptoms of dehydration?", "How can I improve my sleep quality?", "Tips for managing stress naturally"].map(q => (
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
              return (
                <div key={msg.id} data-testid={`message-${msg.id}`}
                  className={`flex gap-3 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0 mt-1 ${
                    isUser ? "gradient-purple-blue" : "bg-white/8 border border-white/10"
                  }`}>
                    {isUser ? (
                      <span className="text-[10px] font-bold text-white">{userInitials}</span>
                    ) : (
                      <Bot className="w-3.5 h-3.5 text-blue-300" />
                    )}
                  </div>
                  <div className={`max-w-[75%] ${isUser ? "items-end" : "items-start"} flex flex-col gap-1`}>
                    {/* Voice bubble for voice messages */}
                    {isVoiceMsg && isUser ? (
                      <div className="gradient-purple-blue rounded-2xl rounded-tr-sm px-4 py-2.5">
                        <VoiceBubble
                          onPlay={() => {
                            tts.mutate(
                              { data: { text: msg.content, language: detectedLang } },
                              { onSuccess: (res) => playAudio(res.audioBase64, res.contentType, msg.id) }
                            );
                          }}
                          isPlaying={playingId === msg.id}
                        />
                      </div>
                    ) : (
                      <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                        isUser
                          ? "gradient-purple-blue text-white rounded-tr-sm"
                          : "glass text-foreground rounded-tl-sm"
                      }`}>
                        {msg.content}
                      </div>
                    )}
                    <div className={`flex items-center gap-2 ${isUser ? "flex-row-reverse" : "flex-row"}`}>
                      <span className="text-[10px] text-muted-foreground/60">{timeLabel(msg.timestamp)}</span>
                      {!isUser && (
                        <button
                          data-testid={`button-tts-${msg.id}`}
                          onClick={() => handlePlayTts(msg.content, msg.id)}
                          className={`p-1 rounded-md transition-colors ${
                            playingId === msg.id ? "text-purple-400" : "text-muted-foreground/40 hover:text-muted-foreground"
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
                    <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: "0ms" }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: "150ms" }} />
                    <span className="w-1.5 h-1.5 rounded-full bg-purple-400 animate-bounce" style={{ animationDelay: "300ms" }} />
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </>
        )}
      </div>

      {/* Input Area */}
      <div className="px-6 py-4 border-t border-white/5" style={{ background: "rgba(10,12,22,0.8)", backdropFilter: "blur(12px)" }}>
        {isRecording && (
          <div className="flex items-center gap-2 mb-3 px-4 py-2 glass rounded-xl">
            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            <span className="text-xs text-muted-foreground">Listening in {langMeta.full}... Speak now</span>
            <div className="flex gap-0.5 items-center ml-auto">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="w-0.5 bg-red-400 rounded-full animate-bounce"
                  style={{ height: `${6 + Math.random() * 10}px`, animationDelay: `${i * 80}ms` }} />
              ))}
            </div>
          </div>
        )}
        <div className="flex items-end gap-3">
          <div className="flex-1 glass rounded-2xl px-4 py-3 flex items-end gap-3">
            <textarea
              data-testid="input-chat-message"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a health question or use voice..."
              rows={1}
              className="flex-1 bg-transparent text-sm text-foreground placeholder:text-muted-foreground/50 resize-none outline-none max-h-32"
              style={{ lineHeight: "1.5" }}
            />
            <button
              data-testid="button-send-message"
              onClick={() => handleSend(input, false)}
              disabled={!input.trim() || sendMessage.isPending}
              className="flex-shrink-0 w-8 h-8 rounded-xl gradient-purple-blue flex items-center justify-center disabled:opacity-40 transition-opacity hover:opacity-90"
            >
              <Send className="w-3.5 h-3.5 text-white" />
            </button>
          </div>

          {/* Floating Mic Button */}
          <button
            data-testid="button-voice-input"
            onClick={isRecording ? stopVoice : startVoice}
            className={`w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0 transition-all duration-200 ${
              isRecording
                ? "bg-red-500 scale-105"
                : "gradient-purple-blue glow-purple hover:opacity-90"
            }`}
            title={isRecording ? "Stop recording" : "Start voice input"}
            style={isRecording ? { boxShadow: "0 0 20px rgba(239,68,68,0.4)" } : undefined}
          >
            {isRecording ? <MicOff className="w-5 h-5 text-white" /> : <Mic className="w-5 h-5 text-white" />}
          </button>
        </div>
        <p className="text-[10px] text-muted-foreground/40 mt-2 text-center">
          Not a substitute for professional medical advice. Always consult your doctor.
        </p>
      </div>
    </div>
  );
}
