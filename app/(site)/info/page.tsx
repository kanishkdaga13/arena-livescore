import type { Metadata } from "next";
import { Mail, Phone } from "lucide-react";
import { getContacts, getFaqs, getSettings, getSponsors } from "@/lib/queries";
import { PageShell, PageTitle, Section } from "@/components/section";
import { SportIcon } from "@/components/sport-icon";
import { Button } from "@/components/ui/button";
import { fmtDay } from "@/lib/format";

export const revalidate = 300;
export const metadata: Metadata = { title: "Registration, contacts & FAQ" };

export default async function InfoPage() {
  const [settings, contacts, faqs, sponsors] = await Promise.all([getSettings(), getContacts(), getFaqs(), getSponsors()]);
  return (
    <PageShell className="max-w-4xl">
      <PageTitle title="Info" kicker={settings?.edition ?? "Arena"} />
      <Section title="Registration">
        <div className="rounded-xl border bg-card p-4">
          {settings?.starts_on && settings.ends_on ? (
            <p className="font-display text-2xl font-bold">
              {fmtDay(`${settings.starts_on}T12:00:00+05:30`)} – {fmtDay(`${settings.ends_on}T12:00:00+05:30`)}
            </p>
          ) : null}
          <p className="mt-2 text-sm leading-relaxed">{settings?.registration_info}</p>
          {settings?.registration_open && settings.registration_url ? (
            <Button asChild className="mt-3">
              <a href={settings.registration_url} target="_blank" rel="noopener noreferrer">Register your college</a>
            </Button>
          ) : (
            <p className="mt-3 text-sm font-semibold text-muted-foreground">Registrations are closed.</p>
          )}
        </div>
      </Section>
      <Section title="Contacts">
        <ul className="grid gap-2 sm:grid-cols-2">
          {contacts.map((c) => (
            <li key={c.id} className="flex items-center gap-3 rounded-xl border bg-card p-3">
              {c.sport ? <SportIcon icon={c.sport.icon} color={c.sport.color} className="size-5" /> : null}
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{c.name}</p>
                <p className="truncate text-xs text-muted-foreground">{c.role}</p>
              </div>
              {c.phone ? (
                <Button asChild size="icon" variant="outline">
                  <a href={`tel:${c.phone.replace(/\s/g, "")}`} aria-label={`Call ${c.name}`}><Phone /></a>
                </Button>
              ) : null}
              {c.email ? (
                <Button asChild size="icon" variant="outline">
                  <a href={`mailto:${c.email}`} aria-label={`Email ${c.name}`}><Mail /></a>
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      </Section>
      <Section title="FAQ">
        <div className="space-y-2">
          {faqs.map((f) => (
            <details key={f.id} className="rounded-xl border bg-card p-4">
              <summary className="cursor-pointer font-semibold">{f.question}</summary>
              <p className="mt-2 text-sm text-muted-foreground">{f.answer}</p>
            </details>
          ))}
        </div>
      </Section>
      {sponsors.length ? (
        <Section title="Sponsors">
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {sponsors.map((s) => (
              <li key={s.id} className="grid h-24 place-items-center rounded-xl border bg-card p-3 text-center">
                <span className="text-[10px] font-bold uppercase tracking-widest text-primary">{s.tier}</span>
                <span className="font-display text-lg font-bold">{s.name}</span>
              </li>
            ))}
          </ul>
        </Section>
      ) : null}
    </PageShell>
  );
}
