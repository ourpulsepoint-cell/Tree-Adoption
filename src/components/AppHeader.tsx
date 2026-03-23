import { Link, useLocation } from "react-router-dom";
import { TreePine, LayoutDashboard, Map, UserCircle, Shield, BarChart3, LogOut, Building2, FileText } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import logoOPP from "@/assets/Logo-AI.png";

export default function AppHeader() {
  const { pathname } = useLocation();
  const { user, signOut, isAdmin } = useAuth();

  const userLinks = [
    { to: "/", label: "Home", icon: LayoutDashboard },
    { to: "/plant", label: "Plant", icon: TreePine },
    { to: "/map", label: "Map", icon: Map },
    { to: "/profile", label: "Profile", icon: UserCircle },
  ];

  const adminLinks = [
    { to: "/admin", label: "Admin", icon: Shield },
    { to: "/national", label: "National", icon: BarChart3 },
    { to: "/sponsors", label: "Sponsors", icon: Building2 },
    { to: "/reports", label: "Reports", icon: FileText },
  ];

  const links = isAdmin ? [...userLinks, ...adminLinks] : userLinks;

  return (
    <header className="bg-primary text-primary-foreground sticky top-0 z-50 shadow-md">
      <div className="max-w-4xl mx-auto px-3 py-2 flex items-center justify-between gap-1">
        <Link to="/" className="shrink-0">
          <img src={logoOPP} alt="Our Pulse Point" className="h-8 w-auto object-contain" />
        </Link>

        <nav className="flex items-center gap-0.5 overflow-x-auto scrollbar-hide">
          {links.map(({ to, label, icon: Icon }) => {
            const active = pathname === to;
            return (
              <Link
                key={to}
                to={to}
                className={`flex flex-col items-center gap-0.5 px-2 py-1 rounded-md min-w-[44px] transition-colors ${
                  active ? "bg-primary-foreground/20" : "hover:bg-primary-foreground/10"
                }`}
              >
                <Icon size={18} strokeWidth={active ? 2.5 : 2} />
                <span className="text-[9px] font-medium leading-tight whitespace-nowrap">{label}</span>
              </Link>
            );
          })}
        </nav>

        {user && (
          <button onClick={signOut} className="shrink-0 p-1.5 rounded-lg hover:bg-primary-foreground/10 transition-colors" title="Sign out">
            <LogOut size={18} />
          </button>
        )}
      </div>
    </header>
  );
}