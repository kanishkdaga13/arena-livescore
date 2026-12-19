import type { Metadata } from "next";
import { FileText } from "lucide-react";
import { getSettings, getSports } from "@/lib/queries";
import { SimpleMarkdown } from "@/components/markdown";
import { SportIcon } from "@/components/sport-icon";
import { PageShell, PageTitle } from "@/components/section";
import { Button } from "@/components/ui/button";

export const revalidate = 300;
export const metadata: Metadata = { title: "Rules & rulebook" };

export default async function RulesPage() {
  const [sports, settings] = await Promise.all([getSports(), getSettings()]);
  return (
    <PageShell className="max-w-4xl">
      <PageTitle title="Rules" kicker="Rulebook">
        {settings?.rulebook_url ? (
          <Button asChild>
            <a href={settings.rulebook_url} target="_blank" rel="noopener noreferrer"><FileText />Download full rulebook</a>
          </Button>
        ) : null}
      </PageTitle>
      <div className="space-y-2">
        {sports.map((s) => (
          <details key={s.id} id={s.slug} className="group rounded-xl border bg-card open:border-primary/50">
            <summary className="flex cursor-pointer list-none items-center gap-3 p-4 font-display text-xl font-bold uppercase">
              <SportIcon icon={s.icon} color={s.color} className="size-5" />
              {s.name}
              <span aria-hidden className="ml-auto text-muted-foreground transition-transform group-open:rotate-45">+</span>
            </summary>
            <div className="border-t px-4 pb-4 text-sm">
              <SimpleMarkdown text={s.rules_md ?? "Rules will be published soon."} />
              <p className="text-muted-foreground">Categories: {s.categories.map((c) => c.name).join(", ")}</p>
              {s.rulebook_url ? <a className="mt-2 inline-block font-semibold text-primary hover:underline" href={s.rulebook_url} target="_blank" rel="noopener noreferrer">{s.name} rulebook →</a> : null}
            </div>
          </details>
        ))}
      </div>
    </PageShell>
  );
}
