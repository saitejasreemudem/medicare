import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export const Route = createFileRoute("/_authenticated/doctor/patients")({
  head: () => ({ meta: [{ title: "Patients — MediCareConnect" }] }),
  component: Patients,
});

function Patients() {
  const { user } = useSession();
  const { data, isLoading } = useQuery({
    queryKey: ["doc-patients", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("appointments")
        .select("patient_id, appointment_date, profiles!appointments_patient_id_fkey_profiles(name, email, phone)")
        .eq("doctor_id", user!.id);
      if (error) throw error;
      const map = new Map<string, { id: string; name: string; email: string; phone: string | null; visits: number; last: string }>();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (data ?? []).forEach((a: any) => {
        const ex = map.get(a.patient_id);
        if (ex) { ex.visits++; if (a.appointment_date > ex.last) ex.last = a.appointment_date; }
        else map.set(a.patient_id, { id: a.patient_id, name: a.profiles?.name ?? "—", email: a.profiles?.email ?? "", phone: a.profiles?.phone ?? null, visits: 1, last: a.appointment_date });
      });
      return Array.from(map.values()).sort((x, y) => (y.last > x.last ? 1 : -1));
    },
  });

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold">Your patients</h1><p className="text-sm text-muted-foreground">Everyone you've seen.</p></div>
      {isLoading ? <Skeleton className="h-32" /> : (data ?? []).length === 0 ? (
        <Card className="p-10 text-center text-sm text-muted-foreground">No patients yet.</Card>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {data!.map((p) => (
            <Card key={p.id} className="flex items-center gap-3 p-4 shadow-card">
              <Avatar><AvatarFallback className="bg-primary text-primary-foreground">{p.name.slice(0, 2).toUpperCase()}</AvatarFallback></Avatar>
              <div className="flex-1">
                <p className="font-semibold">{p.name}</p>
                <p className="text-xs text-muted-foreground">{p.email}{p.phone && ` · ${p.phone}`}</p>
              </div>
              <div className="text-right">
                <p className="text-sm font-medium">{p.visits} visits</p>
                <p className="text-xs text-muted-foreground">Last: {p.last}</p>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
