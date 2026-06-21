import { createFileRoute } from "@tanstack/react-router";
import { useEffect } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Download, FileText } from "lucide-react";

export const Route = createFileRoute("/_authenticated/prescriptions")({
  head: () => ({ meta: [{ title: "Prescriptions — MediCareConnect" }] }),
  component: Prescriptions,
});

function Prescriptions() {
  const { user } = useSession();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["my-prescriptions", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("prescriptions")
        .select("id, medicines, notes, created_at, doctor_id, profiles!prescriptions_doctor_id_fkey_profiles(name)")
        .eq("patient_id", user!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  useEffect(() => {
    if (!user) return;
    const ch = supabase.channel("p-rx").on("postgres_changes", { event: "*", schema: "public", table: "prescriptions", filter: `patient_id=eq.${user.id}` }, () => qc.invalidateQueries({ queryKey: ["my-prescriptions", user.id] })).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user, qc]);

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const download = async (p: any) => {
    const { jsPDF } = await import("jspdf");
    const doc = new jsPDF();
    doc.setFontSize(20); doc.text("MediCareConnect — Prescription", 20, 25);
    doc.setFontSize(11); doc.setTextColor(120);
    doc.text(`Date: ${new Date(p.created_at).toLocaleString()}`, 20, 35);
    doc.text(`Doctor: Dr. ${p.profiles?.name ?? ""}`, 20, 42);
    doc.setTextColor(0); doc.setFontSize(14); doc.text("Medicines", 20, 60);
    doc.setFontSize(11);
    (p.medicines ?? []).forEach((m: string, i: number) => doc.text(`• ${m}`, 24, 70 + i * 7));
    const yAfter = 70 + (p.medicines?.length ?? 0) * 7 + 10;
    doc.setFontSize(14); doc.text("Notes", 20, yAfter);
    doc.setFontSize(11); doc.text(doc.splitTextToSize(p.notes ?? "—", 170), 20, yAfter + 8);
    doc.save(`prescription-${p.id.slice(0, 8)}.pdf`);
  };

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold">Prescriptions</h1><p className="text-sm text-muted-foreground">All prescriptions issued to you.</p></div>
      {isLoading ? <Skeleton className="h-32" /> : (data ?? []).length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground"><FileText className="mx-auto mb-2 h-8 w-8" />No prescriptions yet.</Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {data!.map((p) => (
            <Card key={p.id} className="p-5 shadow-card">
              <div className="flex items-start justify-between">
                <div>
                  {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                  <p className="font-semibold">Dr. {(p as any).profiles?.name ?? "—"}</p>
                  <p className="text-xs text-muted-foreground">{new Date(p.created_at).toLocaleDateString()}</p>
                </div>
                <Button size="sm" variant="outline" onClick={() => download(p)}><Download className="h-4 w-4" /> PDF</Button>
              </div>
              <div className="mt-4 flex flex-wrap gap-1.5">
                {(p.medicines ?? []).map((m, i) => <Badge key={i} variant="secondary">{m}</Badge>)}
              </div>
              {p.notes && <p className="mt-3 text-sm text-muted-foreground">{p.notes}</p>}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
