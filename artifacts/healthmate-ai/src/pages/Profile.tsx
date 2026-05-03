import { useAuth } from "@workspace/replit-auth-web";
import { useGetDashboardSummary, useGetChatHistory } from "@workspace/api-client-react";
import { User, Mail, LogOut, Activity, MessageSquare, Bell, CheckCircle, TrendingUp } from "lucide-react";

const LANG_SUPPORT = [
  { code: "EN", name: "English", color: "bg-blue-500/20 text-blue-300 border-blue-500/30" },
  { code: "HI", name: "Hindi", color: "bg-orange-500/20 text-orange-300 border-orange-500/30" },
  { code: "TE", name: "Telugu", color: "bg-green-500/20 text-green-300 border-green-500/30" },
  { code: "TA", name: "Tamil", color: "bg-purple-500/20 text-purple-300 border-purple-500/30" },
  { code: "KN", name: "Kannada", color: "bg-yellow-500/20 text-yellow-300 border-yellow-500/30" },
  { code: "ML", name: "Malayalam", color: "bg-pink-500/20 text-pink-300 border-pink-500/30" },
];

export default function Profile() {
  const { user, logout } = useAuth();
  const { data: summary } = useGetDashboardSummary();
  const { data: chatHistory } = useGetChatHistory();

  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "Health User";
  const initials = fullName.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2);

  const stats = [
    { label: "Total Reminders", value: summary?.totalReminders ?? 0, icon: Bell, color: "text-purple-400" },
    { label: "Taken Today", value: summary?.takenToday ?? 0, icon: CheckCircle, color: "text-green-400" },
    { label: "Adherence Rate", value: `${summary?.adherenceRate ?? 100}%`, icon: TrendingUp, color: "text-blue-400" },
    { label: "Chat Messages", value: chatHistory?.length ?? 0, icon: MessageSquare, color: "text-pink-400" },
  ];

  return (
    <div className="p-6 max-w-3xl mx-auto space-y-6">
      <h1 className="text-2xl font-semibold text-foreground">Profile</h1>

      {/* User Card */}
      <div className="glass rounded-2xl p-6">
        <div className="flex items-start gap-5">
          <div className="w-20 h-20 rounded-2xl gradient-purple-blue flex items-center justify-center flex-shrink-0 glow-purple">
            {user?.profileImageUrl ? (
              <img src={user.profileImageUrl} alt={fullName} className="w-full h-full rounded-2xl object-cover" />
            ) : (
              <span className="text-2xl font-bold text-white">{initials}</span>
            )}
          </div>
          <div className="flex-1 min-w-0">
            <h2 className="text-xl font-semibold text-foreground">{fullName}</h2>
            {user?.email && (
              <div className="flex items-center gap-1.5 mt-1">
                <Mail className="w-3.5 h-3.5 text-muted-foreground/60" />
                <span className="text-sm text-muted-foreground">{user.email}</span>
              </div>
            )}
            <div className="flex items-center gap-1.5 mt-2">
              <Activity className="w-3.5 h-3.5 text-purple-400" />
              <span className="text-xs text-purple-400">HealthMate AI Member</span>
            </div>
          </div>
          <button
            data-testid="button-logout"
            onClick={logout}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm text-red-400 border border-red-500/20 bg-red-500/10 hover:bg-red-500/20 transition-colors flex-shrink-0"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Health Stats */}
      <div className="glass rounded-2xl p-5">
        <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
          <Activity className="w-4 h-4 text-purple-400" />
          Your Health Stats
        </h3>
        <div className="grid grid-cols-2 gap-3">
          {stats.map(({ label, value, icon: Icon, color }) => (
            <div key={label} className="glass rounded-xl p-3.5 flex items-center gap-3">
              <Icon className={`w-5 h-5 ${color} flex-shrink-0`} />
              <div>
                <div className="text-lg font-bold text-foreground">{value}</div>
                <div className="text-xs text-muted-foreground">{label}</div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Language Support */}
      <div className="glass rounded-2xl p-5">
        <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-blue-400" />
          Supported Languages
        </h3>
        <div className="grid grid-cols-3 gap-2">
          {LANG_SUPPORT.map(({ code, name, color }) => (
            <div key={code} className={`flex items-center gap-2 px-3 py-2.5 rounded-xl border ${color}`}>
              <span className="text-xs font-bold">{code}</span>
              <span className="text-xs">{name}</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground mt-3">
          HealthMate AI automatically detects your language and responds in kind — including full voice support.
        </p>
      </div>

      {/* Account Info */}
      <div className="glass rounded-2xl p-5">
        <h3 className="text-sm font-semibold text-foreground mb-4 flex items-center gap-2">
          <User className="w-4 h-4 text-muted-foreground" />
          Account
        </h3>
        <div className="space-y-3">
          {user?.id && (
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">User ID</span>
              <span className="text-foreground font-mono text-xs bg-white/5 px-2 py-0.5 rounded">{user.id.slice(0, 16)}...</span>
            </div>
          )}
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Plan</span>
            <span className="text-purple-400 text-xs font-medium px-2 py-0.5 rounded-full bg-purple-500/10 border border-purple-500/20">Free</span>
          </div>
        </div>
        <div className="mt-4 pt-4 border-t border-white/5">
          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-sm text-red-400 border border-red-500/20 hover:bg-red-500/10 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out of HealthMate AI
          </button>
        </div>
      </div>
    </div>
  );
}
