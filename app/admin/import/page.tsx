import { requireStaff } from "@/lib/auth";
import { CsvImport } from "@/components/admin/csv-import";

export const metadata = { title: "CSV import" };

export default async function ImportPage() {
  await requireStaff();
  return (
    <div className="max-w-4xl">
      <h1 className="mb-2 font-display text-4xl font-black uppercase">CSV import</h1>
      <p className="mb-6 text-sm text-muted-foreground">Import in this order: teams, then players, then fixtures. Colleges match on short name (e.g. BPHC), sports on slug, venues on name. Times are IST. Coordinators can only import into their own sport.</p>
      <CsvImport />
    </div>
  );
}
