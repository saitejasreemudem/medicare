import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { Check, X, FileText, CheckCircle2 } from "lucide-react";

export const Route = createFileRoute("/_authenticated/doctor/requests")({
  head: () => ({ meta: [{ title: "Appointment Requests — MediCareConnect" }] }),
  component: Requests,
});

function Requests() {
  const { user } = useSession();
  const qc = useQueryClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [prescFor, setPrescFor] = useState<any | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ["doc-appts", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("appointments")
        .select("id, status, appointment_date, appointment_time, reason, patient_id, profiles!appointments_patient_id_fkey_profiles(name, email, phone)")
        .eq("doctor_id", user!.id)
        .order("appointment_date", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  useEffect(() => {
    if (!user) return;
    const ch = supabase.channel("d-appts").on("postgres_changes", { event: "*", schema: "public", table: "appointments", filter: `doctor_id=eq.${user.id}` }, () => qc.invalidateQueries({ queryKey: ["doc-appts", user.id] })).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user, qc]);

  const setStatus = useMutation({
    mutationFn: async ({ id, status, patient_id }: { id: string; status: "approved" | "rejected" | "completed"; patient_id: string }) => {
      const { error } = await supabase.from("appointments").update({ status }).eq("id", id);
      if (error) throw error;
      await supabase.from("notifications").insert({ user_id: patient_id, title: `Appointment ${status}`, body: `Your appointment was ${status}.` });
    },
    onSuccess: () => { toast.success("Updated"); qc.invalidateQueries({ queryKey: ["doc-appts"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const groups = {
    pending: (data ?? []).filter((a) => a.status === "pending"),
    approved: (data ?? []).filter((a) => a.status === "approved"),
    completed: (data ?? []).filter((a) => a.status === "completed"),
    other: (data ?? []).filter((a) => ["rejected", "cancelled"].includes(a.status)),
  };

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold">Appointment requests</h1><p className="text-sm text-muted-foreground">Approve, reject, complete, or write a prescription.</p></div>
      <Tabs defaultValue="pending">
        <TabsList>
          <TabsTrigger value="pending">Pending ({groups.pending.length})</TabsTrigger>
          <TabsTrigger value="approved">Approved ({groups.approved.length})</TabsTrigger>
          <TabsTrigger value="completed">Completed ({groups.completed.length})</TabsTrigger>
          <TabsTrigger value="other">Other ({groups.other.length})</TabsTrigger>
        </TabsList>
        {(["pending", "approved", "completed", "other"] as const).map((k) => (
          <TabsContent key={k} value={k} className="mt-4 space-y-3">
            {isLoading ? <Skeleton className="h-24" /> : groups[k].length === 0 ? <Card className="p-8 text-center text-sm text-muted-foreground">Nothing here.</Card> :
              groups[k].map((a) => (
                <Card key={a.id} className="flex flex-wrap items-center justify-between gap-4 p-4 shadow-card">
                  <div>
                    {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
                    <p className="font-semibold">{(a as any).profiles?.name}</p>
                    <p className="text-xs text-muted-foreground">{a.appointment_date} at {a.appointment_time.slice(0, 5)}{a.reason ? ` · ${a.reason}` : ""}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="secondary" className="capitalize">{a.status}</Badge>
                    {a.status === "pending" && <>
                      <Button size="sm" onClick={() => setStatus.mutate({ id: a.id, status: "approved", patient_id: a.patient_id })}><Check className="h-4 w-4" /> Approve</Button>
                      <Button size="sm" variant="destructive" onClick={() => setStatus.mutate({ id: a.id, status: "rejected", patient_id: a.patient_id })}><X className="h-4 w-4" /> Reject</Button>
                    </>}
                    {a.status === "approved" && <>
                      <Button size="sm" variant="outline" onClick={() => setStatus.mutate({ id: a.id, status: "completed", patient_id: a.patient_id })}><CheckCircle2 className="h-4 w-4" /> Complete</Button>
                      <Button size="sm" onClick={() => setPrescFor(a)}><FileText className="h-4 w-4" /> Prescribe</Button>
                    </>}
                    {a.status === "completed" && <Button size="sm" onClick={() => setPrescFor(a)}><FileText className="h-4 w-4" /> Prescribe</Button>}
                  </div>
                </Card>
              ))}
          </TabsContent>
        ))}
      </Tabs>
      <PrescribeDialog appt={prescFor} onClose={() => setPrescFor(null)} />
    </div>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function PrescribeDialog({ appt, onClose }: { appt: any | null; onClose: () => void }) {
  const { user } = useSession();
  const qc = useQueryClient();
  const [meds, setMeds] = useState("");
  const [notes, setNotes] = useState("");

  const save = useMutation({
    mutationFn: async () => {
      if (!user || !appt) throw new Error("missing");
      const medicines = meds.split(",").map((s) => s.trim()).filter(Boolean);
      const { error } = await supabase.from("prescriptions").insert({
        appointment_id: appt.id, doctor_id: user.id, patient_id: appt.patient_id, medicines, notes,
      });
      if (error) throw error;
      await supabase.from("notifications").insert({ user_id: appt.patient_id, title: "New prescription", body: "Your doctor added a prescription." });
    },
    onSuccess: () => { toast.success("Prescription saved"); qc.invalidateQueries(); setMeds(""); setNotes(""); onClose(); },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <Dialog open={!!appt} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add prescription</DialogTitle>
          <DialogDescription>For {appt?.profiles?.name} · {appt?.appointment_date}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-2"><Label>Medicines (comma-separated)</Label><Input value={meds} onChange={(e) => setMeds(e.target.value)} placeholder="Paracetamol 500mg, Vitamin C" /></div>
          <div className="space-y-2"><Label>Notes</Label><Textarea rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Take after food..." /></div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={() => save.mutate()} disabled={save.isPending || !meds.trim()}>{save.isPending ? "Saving..." : "Save prescription"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
