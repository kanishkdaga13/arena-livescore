"use client";
import { useState, useTransition } from "react";
import Papa from "papaparse";
import { importRows, type ImportKind, type ImportResult } from "@/app/admin/_actions/import";
import { Button } from "../ui/button";
import { NativeSelect } from "../ui/native-select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../ui/table";

const TEMPLATES: Record<ImportKind, string> = {
  teams: "sport,category,college,team_name,group,seed\nfootball,Boys,BPHC,,A,1\nbadminton,Mixed Doubles,IITH,Rao / Iyer (IITH),,",
  players: "college,full_name,gender,sport,category,team_name,jersey_no,captain\nBPHC,Arjun Rao,men,football,Boys,,10,yes",
  fixtures: "sport,category,stage,title,group,round,home,away,venue,start\nfootball,Boys,group,\"Group A, match 1\",A,1,BPHC,IITH,Football Ground,2027-02-06 09:00",
};

export function CsvImport() {
  const [kind, setKind] = useState<ImportKind>("teams");
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [parseErr, setParseErr] = useState<string | null>(null);
  const [result, setResult] = useState<ImportResult | null>(null);
  const [pending, start] = useTransition();

  const onFile = (file: File) => {
    setResult(null);
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      transformHeader: (h) => h.trim().toLowerCase(),
      complete: (r) => {
        setParseErr(r.errors.length ? r.errors.slice(0, 3).map((e) => `Row ${(e.row ?? 0) + 2}: ${e.message}`).join("; ") : null);
        setRows(r.data);
      },
    });
  };

  const download = () => {
    const blob = new Blob([TEMPLATES[kind]], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `arena-${kind}-template.csv`;
    a.click();
  };

  const cols = rows[0] ? Object.keys(rows[0]) : [];
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1 text-sm font-medium">
          What are you importing?
          <NativeSelect value={kind} onChange={(e) => { setKind(e.target.value as ImportKind); setRows([]); setResult(null); }}>
            <option value="teams">Teams / entries</option>
            <option value="players">Players and squads</option>
            <option value="fixtures">Fixtures</option>
          </NativeSelect>
        </label>
        <Button variant="outline" onClick={download}>Download template</Button>
        <label className="flex flex-col gap-1 text-sm font-medium">
          CSV file
          <input type="file" accept=".csv,text/csv" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} className="text-sm file:mr-3 file:rounded-md file:border-0 file:bg-secondary file:px-3 file:py-2 file:font-semibold" />
        </label>
      </div>
      <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-xs">{TEMPLATES[kind]}</pre>
      {parseErr ? <p role="alert" className="text-sm text-destructive">{parseErr}</p> : null}
      {rows.length ? (
        <>
          <p className="text-sm font-semibold">{rows.length} rows ready. Preview:</p>
          <Table>
            <TableHeader><TableRow>{cols.map((c) => <TableHead key={c}>{c}</TableHead>)}</TableRow></TableHeader>
            <TableBody>
              {rows.slice(0, 8).map((r, i) => <TableRow key={i}>{cols.map((c) => <TableCell key={c}>{r[c]}</TableCell>)}</TableRow>)}
            </TableBody>
          </Table>
          <Button size="lg" disabled={pending} onClick={() => start(async () => setResult(await importRows(kind, rows)))}>
            {pending ? "Importing…" : `Import ${rows.length} rows`}
          </Button>
        </>
      ) : null}
      {result ? (
        <div role="status" className="rounded-lg border p-3 text-sm">
          <p className="font-semibold">Added {result.inserted} new {kind === "teams" ? "or updated teams" : kind}.</p>
          {result.errors.length ? (
            <ul className="mt-2 list-disc space-y-0.5 pl-5 text-destructive">
              {result.errors.slice(0, 50).map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          ) : null}
          {result.clashes?.length ? (
            <>
              <p className="mt-3 font-semibold">{result.clashes.length} double booking{result.clashes.length === 1 ? "" : "s"} to sort out:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {result.clashes.slice(0, 50).map((c, i) => <li key={i}>{c}</li>)}
              </ul>
            </>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
