import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { CalendarX, Stethoscope, PlusCircle } from "lucide-react";

export const Route = createFileRoute("/_authenticated/appointments/")({
  head: () => ({ meta: [{ title: "My Appointments — MediCareConnect" }] }),
  component: Appts,
});

const STATUS_VARIANT: Record<string, "default" | "secondary" | "destructive" | "outline"> = {
  pending: "secondary", approved: "default", completed: "outline", rejected: "destructive", cancelled: "destructive",
};

function Appts() {
  const { user } = useSession();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["patient-appts", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("appointments")
        .select("id, status, appointment_date, appointment_time, reason, doctor_id, doctors!inner(specialization, profiles!inner(name))")
        .eq("patient_id", user!.id)
        .order("appointment_date", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });

  useEffect(() => {
    if (!user) return;
    const ch = supabase.channel("p-appts").on("postgres_changes", { event: "*", schema: "public", table: "appointments", filter: `patient_id=eq.${user.id}` }, () => qc.invalidateQueries({ queryKey: ["patient-appts", user.id] })).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user, qc]);

  const cancel = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("appointments").update({ status: "cancelled" }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Appointment cancelled"); qc.invalidateQueries({ queryKey: ["patient-appts"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const today = new Date().toISOString().slice(0, 10);
  const upcoming = (data ?? []).filter((a) => a.appointment_date >= today && !["cancelled", "rejected", "completed"].includes(a.status));
  const history = (data ?? []).filter((a) => !upcoming.includes(a));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div><h1 className="text-2xl font-bold">My appointments</h1><p className="text-sm text-muted-foreground">Track and manage your visits.</p></div>
        <Button asChild><Link to="/appointments/book"><PlusCircle /> Book new</Link></Button>
      </div>
      <Tabs defaultValue="upcoming">
        <TabsList><TabsTrigger value="upcoming">Upcoming ({upcoming.length})</TabsTrigger><TabsTrigger value="history">History ({history.length})</TabsTrigger></TabsList>
        <TabsContent value="upcoming" className="mt-4 space-y-3">
          {isLoading ? <Skeleton className="h-24" /> : upcoming.length === 0 ? <EmptyState text="No upcoming appointments." /> : upcoming.map((a) => <ApptCard key={a.id} a={a} onCancel={() => cancel.mutate(a.id)} />)}
        </TabsContent>
        <TabsContent value="history" className="mt-4 space-y-3">
          {isLoading ? <Skeleton className="h-24" /> : history.length === 0 ? <EmptyState text="No past appointments." /> : history.map((a) => <ApptCard key={a.id} a={a} />)}
        </TabsContent>
      </Tabs>
    </div>
  );
}

function EmptyState({ text }: { text: string }) {
  return <Card className="p-8 text-center text-sm text-muted-foreground"><CalendarX className="mx-auto mb-2 h-8 w-8" />{text}</Card>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function ApptCard({ a, onCancel }: { a: any; onCancel?: () => void }) {
  return (
    <Card className="flex items-center justify-between gap-4 p-4 shadow-card">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-accent text-accent-foreground"><Stethoscope className="h-5 w-5" /></div>
        <div>
          <p className="font-semibold">Dr. {a.doctors.profiles.name}</p>
          <p className="text-xs text-muted-foreground">{a.doctors.specialization} · {a.appointment_date} at {a.appointment_time.slice(0, 5)}</p>
          {a.reason && <p className="mt-1 text-xs">{a.reason}</p>}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <Badge variant={STATUS_VARIANT[a.status]} className="capitalize">{a.status}</Badge>
        {onCancel && a.status !== "cancelled" && <Button size="sm" variant="outline" onClick={onCancel}>Cancel</Button>}
      </div>
    </Card>
  );
}
