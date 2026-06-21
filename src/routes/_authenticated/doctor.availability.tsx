import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { Trash2, Plus } from "lucide-react";

export const Route = createFileRoute("/_authenticated/doctor/availability")({
  head: () => ({ meta: [{ title: "Availability — MediCareConnect" }] }),
  component: Availability,
});

function Availability() {
  const { user } = useSession();
  const qc = useQueryClient();
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [time, setTime] = useState("10:00");
  const [bio, setBio] = useState("");
  const [spec, setSpec] = useState("");

  useQuery({
    queryKey: ["doc-self", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase.from("doctors").select("specialization, bio").eq("user_id", user!.id).maybeSingle();
      if (data) { setBio(data.bio ?? ""); setSpec(data.specialization); }
      return data;
    },
  });

  const { data: slots, isLoading } = useQuery({
    queryKey: ["doc-slots", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase.from("doctor_availability").select("*").eq("doctor_id", user!.id).order("available_date").order("available_time");
      if (error) throw error;
      return data ?? [];
    },
  });

  const addSlot = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("doctor_availability").insert({ doctor_id: user!.id, available_date: date, available_time: time });
      if (error) throw error;
    },
    onSuccess: () => { toast.success("Slot added"); qc.invalidateQueries({ queryKey: ["doc-slots"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  const delSlot = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from("doctor_availability").delete().eq("id", id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["doc-slots"] }),
  });

  const saveProf = useMutation({
    mutationFn: async () => { const { error } = await supabase.from("doctors").update({ bio, specialization: spec }).eq("user_id", user!.id); if (error) throw error; },
    onSuccess: () => toast.success("Profile updated"),
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div className="space-y-6">
      <div><h1 className="text-2xl font-bold">Availability & profile</h1><p className="text-sm text-muted-foreground">Open slots and your public profile.</p></div>

      <Card className="p-6 shadow-card">
        <h3 className="mb-4 font-semibold">Your public profile</h3>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2"><Label>Specialization</Label><Input value={spec} onChange={(e) => setSpec(e.target.value)} /></div>
        </div>
        <div className="mt-4 space-y-2"><Label>Bio</Label><Textarea rows={3} value={bio} onChange={(e) => setBio(e.target.value)} /></div>
        <Button className="mt-4" onClick={() => saveProf.mutate()} disabled={saveProf.isPending}>{saveProf.isPending ? "Saving..." : "Save profile"}</Button>
      </Card>

      <Card className="p-6 shadow-card">
        <h3 className="mb-4 font-semibold">Add a slot</h3>
        <div className="flex flex-wrap gap-3">
          <div className="space-y-2"><Label>Date</Label><Input type="date" value={date} onChange={(e) => setDate(e.target.value)} /></div>
          <div className="space-y-2"><Label>Time</Label><Input type="time" value={time} onChange={(e) => setTime(e.target.value)} /></div>
          <div className="flex items-end"><Button onClick={() => addSlot.mutate()} disabled={addSlot.isPending}><Plus /> Add slot</Button></div>
        </div>
      </Card>

      <Card className="p-6 shadow-card">
        <h3 className="mb-4 font-semibold">Open slots</h3>
        {isLoading ? <Skeleton className="h-20" /> : (slots ?? []).length === 0 ? <p className="text-sm text-muted-foreground">No slots yet.</p> : (
          <div className="flex flex-wrap gap-2">
            {slots!.map((s) => (
              <Badge key={s.id} variant="secondary" className="gap-2 py-1.5 pl-3 pr-1.5 text-xs">
                {s.available_date} · {s.available_time.slice(0, 5)}
                <button onClick={() => delSlot.mutate(s.id)} className="rounded p-0.5 hover:bg-destructive/20 hover:text-destructive"><Trash2 className="h-3 w-3" /></button>
              </Badge>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
