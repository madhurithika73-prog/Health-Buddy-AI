import { Link, useLocation } from "wouter";
import { LayoutDashboard, MessageSquare, Bell, Activity, User } from "lucide-react";
import { useAuth } from "@workspace/replit-auth-web";

const navItems = [
  { href: "/", icon: LayoutDashboard, label: "Dashboard" },
  { href: "/chat", icon: MessageSquare, label: "AI Chat" },
  { href: "/reminders", icon: Bell, label: "Reminders" },
  { href: "/profile", icon: User, label: "Profile" },
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { user } = useAuth();

  const fullName = [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "User";
  const initials = fullName.split(" ").map((n: string) => n[0]).join("").toUpperCase().slice(0, 2);

  return (
    <div className="flex h-screen bg-background overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 flex-shrink-0 flex flex-col h-full"
        style={{ background: "rgba(10,12,22,0.95)", borderRight: "1px solid rgba(255,255,255,0.06)" }}>
        {/* Logo */}
        <div className="px-6 py-6 border-b border-white/5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl gradient-purple-blue flex items-center justify-center glow-purple flex-shrink-0">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-semibold text-sm gradient-text">HealthMate</span>
              <span className="block text-[10px] text-muted-foreground tracking-widest uppercase">AI Assistant</span>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav className="flex-1 px-3 py-4 space-y-1">
          {navItems.map(({ href, icon: Icon, label }) => {
            const isActive = location === href;
            return (
              <Link key={href} href={href}>
                <div
                  data-testid={`nav-${label.toLowerCase().replace(" ", "-")}`}
                  className={`flex items-center gap-3 px-3 py-2.5 rounded-xl cursor-pointer transition-all duration-200 group ${
                    isActive
                      ? "gradient-purple-blue text-white shadow-lg"
                      : "text-muted-foreground hover:text-foreground hover:bg-white/5"
                  }`}
                >
                  <Icon
                    className={`flex-shrink-0 ${isActive ? "text-white" : "text-muted-foreground group-hover:text-foreground"}`}
                    style={{ width: '18px', height: '18px' }}
                  />
                  <span className="text-sm font-medium">{label}</span>
                  {isActive && (
                    <div className="ml-auto w-1.5 h-1.5 rounded-full bg-white/70" />
                  )}
                </div>
              </Link>
            );
          })}
        </nav>

        {/* User footer */}
        <div className="px-4 py-4 border-t border-white/5 space-y-3">
          {user && (
            <Link href="/profile">
              <div className="flex items-center gap-2.5 p-2.5 rounded-xl hover:bg-white/5 transition-colors cursor-pointer">
                <div className="w-8 h-8 rounded-full gradient-purple-blue flex items-center justify-center flex-shrink-0">
                  {user.profileImageUrl ? (
                    <img src={user.profileImageUrl} alt={fullName} className="w-full h-full rounded-full object-cover" />
                  ) : (
                    <span className="text-xs font-bold text-white">{initials}</span>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium text-foreground truncate">{fullName}</p>
                  <p className="text-[10px] text-muted-foreground truncate">{user.email ?? "Signed in"}</p>
                </div>
              </div>
            </Link>
          )}
          <div className="glass rounded-xl px-3 py-2.5">
            <p className="text-[10px] text-muted-foreground/70 leading-relaxed">
              Not a substitute for professional medical advice.
            </p>
          </div>
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-y-auto">
        {children}
      </main>
    </div>
  );
}
