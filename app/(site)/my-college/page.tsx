import type { Metadata } from "next";
import { getColleges } from "@/lib/queries";
import { PageShell, PageTitle } from "@/components/section";
import { CollegePicker } from "@/components/college-picker";

export const revalidate = 300;
export const metadata: Metadata = { title: "My college" };

export default async function MyCollegePage() {
  const colleges = await getColleges();
  return (
    <PageShell className="max-w-2xl">
      <PageTitle title="Pick your college" />
      <p className="mb-4 max-w-prose text-[15px] text-muted-foreground">
        Its live matches and next fixture will lead the Live page, and this tab will open its fixtures, results and championship points. The choice stays on this phone.
      </p>
      <CollegePicker colleges={colleges.map((c) => ({ id: c.id, short_name: c.short_name, color: c.color, name: c.name }))} />
    </PageShell>
  );
}
