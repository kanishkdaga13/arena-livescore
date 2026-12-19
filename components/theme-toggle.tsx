"use client";
import { Moon, Sun } from "lucide-react";
import { useBrowserValue } from "@/hooks/use-now";
import { Button } from "./ui/button";

const subscribe = (cb: () => void) => {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => mo.disconnect();
};

/** Dark is the default. Persists to localStorage; an inline script in <head> applies it before paint. */
export function ThemeToggle() {
  const light = useBrowserValue(() => document.documentElement.classList.contains("light"), subscribe, false);
  const toggle = () => {
    const next = !light;
    document.documentElement.classList.toggle("light", next);
    document.documentElement.classList.toggle("dark", !next);
    try {
      localStorage.setItem("arena-theme", next ? "light" : "dark");
    } catch {}
  };
  return (
    <Button variant="ghost" size="icon" onClick={toggle} aria-label={light ? "Switch to dark mode" : "Switch to light mode"} aria-pressed={light}>
      {light ? <Moon /> : <Sun />}
    </Button>
  );
}

export const themeScript = `try{var t=localStorage.getItem('arena-theme');var l=t==='light';document.documentElement.classList.add(l?'light':'dark')}catch(e){document.documentElement.classList.add('dark')}`;
