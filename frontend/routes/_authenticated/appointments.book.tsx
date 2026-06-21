import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
import { Search, Stethoscope } from "lucide-react";

export const Route = createFileRoute("/_authenticated/appointments/book")({
  head: () => ({ meta: [{ title: "Book Appointment — MediCareConnect" }] }),
  component: Book,
});

interface DoctorRow { user_id: string; specialization: string; bio: string | null; consultation_fee: number | null; profiles: { name: string; email: string } | null }

function Book() {
  const { user } = useSession();
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [spec, setSpec] = useState<string>("all");
  const [selected, setSelected] = useState<DoctorRow | null>(null);
  const [date, setDate] = useState<string>(new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState("10:00");
  const [reason, setReason] = useState("");

  const { data: doctors, isLoading } = useQuery({
    queryKey: ["doctors-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("doctors")
        .select("user_id, specialization, bio, consultation_fee, profiles!inner(name, email)");
      if (error) throw error;
      return (data ?? []) as unknown as DoctorRow[];
    },
  });

  const specs = Array.from(new Set((doctors ?? []).map((d) => d.specialization))).sort();
  const filtered = (doctors ?? []).filter((d) => {
    const matchSpec = spec === "all" || d.specialization === spec;
    const q = search.toLowerCase();
    const matchQ = !q || d.profiles?.name.toLowerCase().includes(q) || d.specialization.toLowerCase().includes(q);
    return matchSpec && matchQ;
  });

  const book = useMutation({
    mutationFn: async () => {
      if (!user || !selected) throw new Error("Missing selection");
      const { error } = await supabase.from("appointments").insert({
        patient_id: user.id, doctor_id: selected.user_id,
        appointment_date: date, appointment_time: time, reason, status: "pending",
      });
      if (error) throw error;
      await supabase.from("notifications").insert({
        user_id: user.id, title: "Appointment requested", body: `With Dr. ${selected.profiles?.name} on ${date} at ${time}`,
      });
    },
    onSuccess: () => {
      toast.success("Appointment requested!");
      qc.invalidateQueries({ queryKey: ["patient-appts"] });
      navigate({ to: "/appointments" });
    },
    onError: (e: Error) => toast.error(e.message),
  });

  if (isLoading) return <div className="grid gap-3 md:grid-cols-3">{[...Array(6)].map((_, i) => <Skeleton key={i} className="h-32" />)}</div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Book an appointment</h1>
        <p className="text-sm text-muted-foreground">Choose a doctor and a time that works for you.</p>
      </div>
      <Card className="p-4 shadow-card">
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input placeholder="Search by name or specialization" value={search} onChange={(e) => setSearch(e.target.value)} className="pl-9" />
          </div>
          <Select value={spec} onValueChange={setSpec}>
            <SelectTrigger className="md:w-64"><SelectValue placeholder="Specialization" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All specializations</SelectItem>
              {specs.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {filtered.map((d) => (
          <Card key={d.user_id} className={`p-5 shadow-card cursor-pointer transition ${selected?.user_id === d.user_id ? "ring-2 ring-primary shadow-elegant" : "hover:shadow-elegant"}`} onClick={() => setSelected(d)}>
            <div className="flex items-start gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-lg bg-accent text-accent-foreground"><Stethoscope className="h-5 w-5" /></div>
              <div className="flex-1">
                <h3 className="font-semibold">Dr. {d.profiles?.name}</h3>
                <Badge variant="secondary" className="mt-1">{d.specialization}</Badge>
                {d.bio && <p className="mt-2 text-xs text-muted-foreground line-clamp-2">{d.bio}</p>}
              </div>
            </div>
          </Card>
        ))}
        {filtered.length === 0 && <Card className="col-span-full p-8 text-center text-sm text-muted-foreground">No doctors found.</Card>}
      </div>

      {selected && (
        <Card className="p-6 shadow-elegant">
          <h3 className="font-semibold">Schedule with Dr. {selected.profiles?.name}</h3>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            <div className="space-y-2"><Label>Date</Label><Input type="date" min={new Date().toISOString().slice(0, 10)} value={date} onChange={(e) => setDate(e.target.value)} /></div>
            <div className="space-y-2"><Label>Time</Label><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></div>
            <div className="space-y-2 md:col-span-1"><Label>Reason</Label><Input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Short note" /></div>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <Button variant="ghost" onClick={() => setSelected(null)}>Cancel</Button>
            <Button onClick={() => book.mutate()} disabled={book.isPending}>{book.isPending ? "Booking..." : "Confirm booking"}</Button>
          </div>
        </Card>
      )}
    </div>
  );
}
