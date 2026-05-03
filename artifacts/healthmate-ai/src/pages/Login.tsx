import { Activity, Shield, MessageSquare, Bell } from "lucide-react";
import { useAuth } from "@workspace/replit-auth-web";

const FEATURES = [
  { icon: MessageSquare, title: "AI Medical Chat", desc: "Ask health questions in 6 languages with voice support" },
  { icon: Bell, title: "Smart Reminders", desc: "AI-powered medication scheduling and adherence tracking" },
  { icon: Shield, title: "Private & Secure", desc: "Your health data is protected and never shared" },
];

const LANGUAGES = ["English", "Hindi", "Telugu", "Tamil", "Kannada", "Malayalam"];

export default function Login() {
  const { login, isLoading } = useAuth();

  return (
    <div className="min-h-screen bg-background flex items-center justify-center p-4">
      {/* Background glow orbs */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute -top-40 -left-40 w-96 h-96 rounded-full opacity-20"
          style={{ background: "radial-gradient(circle, hsl(258 90% 66%), transparent 70%)" }} />
        <div className="absolute -bottom-40 -right-40 w-96 h-96 rounded-full opacity-15"
          style={{ background: "radial-gradient(circle, hsl(220 80% 60%), transparent 70%)" }} />
      </div>

      <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-2 gap-8 items-center relative z-10">
        {/* Left — Branding */}
        <div className="space-y-8">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl gradient-purple-blue flex items-center justify-center glow-purple">
              <Activity className="w-7 h-7 text-white" />
            </div>
            <div>
              <h1 className="text-2xl font-bold gradient-text">HealthMate AI</h1>
              <p className="text-xs text-muted-foreground tracking-widest uppercase">Your personal health companion</p>
            </div>
          </div>

          <div className="space-y-2">
            <h2 className="text-3xl font-bold text-foreground leading-tight">
              Intelligent health guidance,<br />always within reach.
            </h2>
            <p className="text-muted-foreground leading-relaxed">
              AI-powered medical chatbot with voice support, smart medication reminders, and multi-language assistance.
            </p>
          </div>

          <div className="space-y-3">
            {FEATURES.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-lg gradient-purple-blue flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Icon className="w-4 h-4 text-white" />
                </div>
                <div>
                  <p className="text-sm font-medium text-foreground">{title}</p>
                  <p className="text-xs text-muted-foreground">{desc}</p>
                </div>
              </div>
            ))}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {LANGUAGES.map(lang => (
              <span key={lang}
                className="text-[10px] px-2.5 py-1 rounded-full bg-purple-500/10 text-purple-300 border border-purple-500/20">
                {lang}
              </span>
            ))}
          </div>
        </div>

        {/* Right — Login Card */}
        <div className="glass-strong rounded-3xl p-8 text-center space-y-6">
          <div className="w-20 h-20 rounded-2xl gradient-purple-blue flex items-center justify-center mx-auto glow-purple">
            <Activity className="w-10 h-10 text-white" />
          </div>

          <div>
            <h3 className="text-xl font-semibold text-foreground mb-1.5">Welcome back</h3>
            <p className="text-sm text-muted-foreground">
              Sign in to access your personalized health dashboard, reminders, and AI chat.
            </p>
          </div>

          <button
            data-testid="button-login"
            onClick={login}
            disabled={isLoading}
            className="w-full gradient-purple-blue text-white font-semibold py-3.5 rounded-xl hover:opacity-90 transition-opacity glow-purple disabled:opacity-50 text-sm"
          >
            {isLoading ? "Loading..." : "Sign In to HealthMate AI"}
          </button>

          <p className="text-[11px] text-muted-foreground leading-relaxed">
            By signing in, you agree that HealthMate AI provides general health guidance only and is not a substitute for professional medical advice.
          </p>

          <div className="flex items-center gap-2 justify-center">
            <Shield className="w-3.5 h-3.5 text-muted-foreground/60" />
            <span className="text-[10px] text-muted-foreground/60">Your data is private and secure</span>
          </div>
        </div>
      </div>
    </div>
  );
}
