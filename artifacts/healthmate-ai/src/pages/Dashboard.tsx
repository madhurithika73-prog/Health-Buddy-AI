import { useGetDashboardSummary, useGetRecentActivity, useListReminders } from "@workspace/api-client-react";
import { Bell, MessageSquare, CheckCircle, TrendingUp, Clock, AlertCircle, Activity, ArrowRight } from "lucide-react";
import { Link } from "wouter";

const FREQ_LABEL: Record<string, string> = {
  once_daily: "Once daily",
  twice_daily: "Twice daily",
  three_times_daily: "3x daily",
  weekly: "Weekly",
  as_needed: "As needed",
};

const STATUS_COLORS: Record<string, string> = {
  active: "text-blue-400 bg-blue-400/10 border-blue-400/20",
  taken: "text-green-400 bg-green-400/10 border-green-400/20",
  missed: "text-red-400 bg-red-400/10 border-red-400/20",
  paused: "text-yellow-400 bg-yellow-400/10 border-yellow-400/20",
};

const ACTIVITY_ICONS: Record<string, { icon: typeof Bell; color: string }> = {
  reminder_taken: { icon: CheckCircle, color: "text-green-400" },
  reminder_missed: { icon: AlertCircle, color: "text-red-400" },
  reminder_created: { icon: Bell, color: "text-blue-400" },
  chat_session: { icon: MessageSquare, color: "text-purple-400" },
  reminder_updated: { icon: Activity, color: "text-yellow-400" },
};

function timeAgo(ts: string) {
  const diff = Date.now() - new Date(ts).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function Dashboard() {
  const { data: summary, isLoading: summaryLoading } = useGetDashboardSummary();
  const { data: activity, isLoading: activityLoading } = useGetRecentActivity();
  const { data: reminders, isLoading: remindersLoading } = useListReminders();

  const stats = [
    {
      label: "Total Reminders",
      value: summary?.totalReminders ?? 0,
      icon: Bell,
      color: "from-purple-600 to-purple-800",
      glow: "rgba(147,87,230,0.3)",
      sub: `${summary?.activeReminders ?? 0} active`,
    },
    {
      label: "Taken Today",
      value: summary?.takenToday ?? 0,
      icon: CheckCircle,
      color: "from-green-600 to-emerald-800",
      glow: "rgba(52,211,153,0.3)",
      sub: "doses completed",
    },
    {
      label: "Missed Doses",
      value: summary?.missedToday ?? 0,
      icon: AlertCircle,
      color: "from-red-600 to-rose-800",
      glow: "rgba(248,113,113,0.3)",
      sub: "need attention",
    },
    {
      label: "Adherence Rate",
      value: `${summary?.adherenceRate ?? 100}%`,
      icon: TrendingUp,
      color: "from-blue-600 to-indigo-800",
      glow: "rgba(96,165,250,0.3)",
      sub: "medication consistency",
    },
  ];

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-foreground">Dashboard</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            {new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
          </p>
        </div>
        <Link href="/chat">
          <button
            data-testid="button-start-chat"
            className="flex items-center gap-2 px-4 py-2 rounded-xl gradient-purple-blue text-white text-sm font-medium hover:opacity-90 transition-opacity glow-purple"
          >
            <MessageSquare className="w-4 h-4" />
            Ask HealthMate AI
          </button>
        </Link>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((stat) => (
          <div
            key={stat.label}
            data-testid={`card-stat-${stat.label.toLowerCase().replace(/ /g, "-")}`}
            className="glass rounded-2xl p-4 relative overflow-hidden"
            style={{ boxShadow: `0 0 30px ${stat.glow}` }}
          >
            <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${stat.color} flex items-center justify-center mb-3`}>
              <stat.icon className="w-4.5 h-4.5 text-white" style={{ width: '18px', height: '18px' }} />
            </div>
            {summaryLoading ? (
              <div className="h-8 w-16 bg-white/10 rounded animate-pulse mb-1" />
            ) : (
              <div className="text-3xl font-bold text-foreground mb-0.5">{stat.value}</div>
            )}
            <div className="text-xs text-muted-foreground">{stat.label}</div>
            <div className="text-[11px] text-muted-foreground/60 mt-0.5">{stat.sub}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Upcoming Reminders */}
        <div className="glass rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
              <Clock className="w-4 h-4 text-purple-400" />
              Upcoming Reminders
            </h2>
            <Link href="/reminders">
              <button className="text-xs text-purple-400 hover:text-purple-300 flex items-center gap-1 transition-colors">
                View all <ArrowRight className="w-3 h-3" />
              </button>
            </Link>
          </div>
          {remindersLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map(i => <div key={i} className="h-14 bg-white/5 rounded-xl animate-pulse" />)}
            </div>
          ) : !reminders || reminders.length === 0 ? (
            <div className="text-center py-8">
              <Bell className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No reminders yet</p>
              <Link href="/reminders">
                <button className="mt-2 text-xs text-purple-400 hover:underline">Add your first reminder</button>
              </Link>
            </div>
          ) : (
            <div className="space-y-2">
              {reminders.slice(0, 4).map((r) => (
                <div
                  key={r.id}
                  data-testid={`card-reminder-${r.id}`}
                  className="flex items-center gap-3 p-3 rounded-xl bg-white/3 hover:bg-white/5 transition-colors border border-white/5"
                >
                  <div className="w-8 h-8 rounded-lg gradient-purple-blue flex items-center justify-center flex-shrink-0">
                    <Bell className="w-3.5 h-3.5 text-white" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-foreground truncate">{r.medicationName}</p>
                    <p className="text-xs text-muted-foreground">{r.dosage} · {FREQ_LABEL[r.frequency]}</p>
                  </div>
                  <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border capitalize ${STATUS_COLORS[r.status]}`}>
                    {r.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="glass rounded-2xl p-5">
          <h2 className="text-sm font-semibold text-foreground flex items-center gap-2 mb-4">
            <Activity className="w-4 h-4 text-blue-400" />
            Recent Activity
          </h2>
          {activityLoading ? (
            <div className="space-y-3">
              {[1, 2, 3, 4].map(i => <div key={i} className="h-10 bg-white/5 rounded-xl animate-pulse" />)}
            </div>
          ) : !activity || activity.length === 0 ? (
            <div className="text-center py-8">
              <Activity className="w-8 h-8 text-muted-foreground/30 mx-auto mb-2" />
              <p className="text-sm text-muted-foreground">No activity yet</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
              {activity.map((item) => {
                const meta = ACTIVITY_ICONS[item.type] ?? { icon: Activity, color: "text-muted-foreground" };
                return (
                  <div
                    key={item.id}
                    data-testid={`activity-item-${item.id}`}
                    className="flex items-start gap-3 py-2 px-3 rounded-xl hover:bg-white/3 transition-colors"
                  >
                    <meta.icon className={`w-4 h-4 mt-0.5 flex-shrink-0 ${meta.color}`} />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs text-foreground leading-relaxed">{item.description}</p>
                    </div>
                    <span className="text-[10px] text-muted-foreground/60 flex-shrink-0">{timeAgo(item.timestamp)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* AI Chat Prompt */}
      <div className="glass-strong rounded-2xl p-5 flex items-center gap-4"
        style={{ borderImage: "linear-gradient(135deg, rgba(147,87,230,0.3), rgba(74,144,226,0.3)) 1" }}>
        <div className="w-12 h-12 rounded-2xl gradient-purple-blue flex items-center justify-center flex-shrink-0 glow-purple">
          <MessageSquare className="w-6 h-6 text-white" />
        </div>
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-foreground">Have a health question?</h3>
          <p className="text-xs text-muted-foreground mt-0.5">HealthMate AI can answer in English, Hindi, Telugu, Tamil, and Malayalam — with voice support.</p>
        </div>
        <Link href="/chat">
          <button
            data-testid="button-open-chat"
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl gradient-purple-blue text-white text-sm font-medium hover:opacity-90 transition-opacity flex-shrink-0"
          >
            Start Chat <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </Link>
      </div>
    </div>
  );
}
