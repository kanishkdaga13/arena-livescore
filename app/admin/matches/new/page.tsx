import { requireStaff } from "@/lib/auth";
import { MatchForm } from "@/components/admin/match-form";
import { formData } from "../_form-data";

export const metadata = { title: "New fixture" };

export default async function NewMatch() {
  const staff = await requireStaff();
  const d = await formData(staff);
  return (
    <div className="max-w-3xl">
      <h1 className="mb-4 font-display text-4xl font-black uppercase">New fixture</h1>
      <MatchForm {...d} />
    </div>
  );
}
