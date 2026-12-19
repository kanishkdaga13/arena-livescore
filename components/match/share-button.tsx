"use client";
import { useState } from "react";
import { Check, Share2 } from "lucide-react";
import { Button } from "../ui/button";

export function ShareButton({ title, text, path }: { title: string; text: string; path: string }) {
  const [copied, setCopied] = useState(false);
  async function share() {
    const url = new URL(path, window.location.origin).toString();
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch {
        /* cancelled */
      }
    }
    await navigator.clipboard.writeText(`${text} ${url}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  const wa = `https://wa.me/?text=${encodeURIComponent(text)}%20`;
  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" size="sm" onClick={share}>
        {copied ? <Check /> : <Share2 />}
        {copied ? "Link copied" : "Share"}
      </Button>
      <Button asChild variant="ghost" size="sm">
        <a href={wa} target="_blank" rel="noopener noreferrer" onClick={(e) => (e.currentTarget.href = wa + encodeURIComponent(window.location.href))}>
          WhatsApp
        </a>
      </Button>
    </div>
  );
}
