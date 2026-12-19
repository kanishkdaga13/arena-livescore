"use client";
import { Moon, Sun } from "lucide-react";
import { useBrowserValue } from "@/hooks/use-now";
import { Button } from "./ui/button";

const subscribe = (cb: () => void) => {
  const mo = new MutationObserver(cb);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  return () => mo.disconnect();
};

/** Light (daylight) is the default; dark is for evenings. Persists to localStorage; an inline script in <head> applies it before paint. */
export function ThemeToggle() {
  const dark = useBrowserValue(() => document.documentElement.classList.contains("dark"), subscribe, false);
  const toggle = () => {
    const next = !dark;
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("arena-theme", next ? "dark" : "light");
    } catch {}
  };
  return (
    <Button variant="ghost" size="icon" onClick={toggle} aria-label={dark ? "Switch to daylight mode" : "Switch to dark mode"} aria-pressed={dark}>
      {dark ? <Sun /> : <Moon />}
    </Button>
  );
}

export const themeScript = `try{if(localStorage.getItem('arena-theme')==='dark')document.documentElement.classList.add('dark')}catch(e){}`;
