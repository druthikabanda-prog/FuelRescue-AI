import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Menu, Moon, Sun, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LogoMark } from "@/components/shared/StatusBadges";
import { useTheme } from "@/lib/theme";
import { useAuth } from "@/lib/auth";

export function PublicNavbar() {
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/80 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2.5">
          <LogoMark size="md" />
          <div>
            <div className="text-base font-bold leading-none tracking-tight">
              FuelRescue <span className="text-cyan-400">AI</span>
            </div>
            <div className="mt-0.5 text-[10px] font-medium tracking-wider text-muted-foreground">
              NIAT TRILIGHT PROTOTYPE
            </div>
          </div>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium text-muted-foreground md:flex">
          <a href="#overview" className="hover:text-foreground">Overview</a>
          <a href="#workflow" className="hover:text-foreground">Workflow</a>
          <a href="#architecture" className="hover:text-foreground">Architecture</a>
          <a href="#faq" className="hover:text-foreground">FAQ</a>
          <a href="#team" className="hover:text-foreground">Team</a>
        </nav>

        <div className="hidden items-center gap-2 md:flex">
          <Button size="icon" variant="ghost" onClick={toggleTheme} aria-label="Toggle theme">
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
          {user ? (
            <Button onClick={() => navigate(user.role === "admin" ? "/admin" : user.role === "provider" ? "/provider" : "/traveller")}>
              Open Dashboard
            </Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => navigate("/auth")}>Sign In</Button>
              <Button variant="warning" onClick={() => navigate("/auth?demo=1")}>Launch Demo</Button>
            </>
          )}
        </div>

        <Button size="icon" variant="ghost" className="md:hidden" onClick={() => setOpen((o) => !o)} aria-label="Menu">
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </Button>
      </div>

      {open && (
        <div className="border-t border-border bg-card px-4 py-4 md:hidden">
          <div className="flex flex-col gap-3 text-sm font-medium">
            <a href="#overview" onClick={() => setOpen(false)}>Overview</a>
            <a href="#workflow" onClick={() => setOpen(false)}>Workflow</a>
            <a href="#architecture" onClick={() => setOpen(false)}>Architecture</a>
            <a href="#faq" onClick={() => setOpen(false)}>FAQ</a>
            <a href="#team" onClick={() => setOpen(false)}>Team</a>
            <div className="mt-2 flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => navigate("/auth")}>Sign In</Button>
              <Button variant="warning" className="flex-1" onClick={() => navigate("/auth?demo=1")}>Launch Demo</Button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
