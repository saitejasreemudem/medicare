import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSession, useRole } from "@/hooks/use-auth";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { BarChart, Bar, ResponsiveContainer, XAxis, YAxis, Tooltip, LineChart, Line, CartesianGrid } from "recharts";
import { CalendarCheck, Clock, CheckCircle2, Users, FileText, Activity } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Dashboard — MediCareConnect" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { user } = useSession();
  const { data: role } = useRole(user);
  if (!role) return <DashSkeleton />;
  return role === "doctor" ? <DoctorDashboard /> : <PatientDashboard />;
}

function DashSkeleton() {
  return <div className="grid gap-4 md:grid-cols-4">{[...Array(4)].map((_, i) => <Skeleton key={i} className="h-28" />)}</div>;
}

function StatCard({ icon: Icon, label, value, tone = "primary" }: { icon: React.ElementType; label: string; value: number | string; tone?: "primary" | "success" | "warning" | "accent" }) {
  const toneClass = {
    primary: "bg-primary/10 text-primary",
    success: "bg-success/10 text-success",
    warning: "bg-warning/15 text-warning-foreground",
    accent: "bg-accent text-accent-foreground",
  }[tone];
  return (
    <Card className="p-5 shadow-card">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
          <p className="mt-2 text-3xl font-bold">{value}</p>
        </div>
        <div className={`flex h-11 w-11 items-center justify-center rounded-lg ${toneClass}`}><Icon className="h-5 w-5" /></div>
      </div>
    </Card>
  );
}

function monthlyCounts(rows: { appointment_date: string }[]) {
  const labels = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(); d.setMonth(d.getMonth() - (5 - i));
    return { key: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`, label: d.toLocaleString("default", { month: "short" }), count: 0 };
  });
  rows.forEach((r) => {
    const k = r.appointment_date.slice(0, 7);
    const m = labels.find((x) => x.key === k); if (m) m.count++;
  });
  return labels;
}

function PatientDashboard() {
  const { user } = useSession();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["patient-dash", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const [appts, presc] = await Promise.all([
        supabase.from("appointments").select("id, status, appointment_date, appointment_time, reason, doctor_id").eq("patient_id", user!.id),
        supabase.from("prescriptions").select("id").eq("patient_id", user!.id),
      ]);
      return { appts: appts.data ?? [], presc: presc.data ?? [] };
    },
  });

  useEffect(() => {
    if (!user) return;
    const ch = supabase.channel("p-dash")
      .on("postgres_changes", { event: "*", schema: "public", table: "appointments", filter: `patient_id=eq.${user.id}` }, () => qc.invalidateQueries({ queryKey: ["patient-dash", user.id] }))
      .on("postgres_changes", { event: "*", schema: "public", table: "prescriptions", filter: `patient_id=eq.${user.id}` }, () => qc.invalidateQueries({ queryKey: ["patient-dash", user.id] }))
      .subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user, qc]);

  const stats = useMemo(() => {
    const a = data?.appts ?? [];
    const today = new Date().toISOString().slice(0, 10);
    return {
      total: a.length,
      upcoming: a.filter((x) => x.status === "approved" && x.appointment_date >= today).length,
      pending: a.filter((x) => x.status === "pending").length,
      completed: a.filter((x) => x.status === "completed").length,
      monthly: monthlyCounts(a),
    };
  }, [data]);

  if (isLoading) return <DashSkeleton />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Welcome back 👋</h1>
        <p className="text-sm text-muted-foreground">Here's a snapshot of your care.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-4">
        <StatCard icon={CalendarCheck} label="Total appointments" value={stats.total} />
        <StatCard icon={Clock} label="Upcoming" value={stats.upcoming} tone="accent" />
        <StatCard icon={Activity} label="Pending" value={stats.pending} tone="warning" />
        <StatCard icon={CheckCircle2} label="Completed" value={stats.completed} tone="success" />
      </div>
      <Card className="p-6 shadow-card">
        <h3 className="mb-4 font-semibold">Monthly appointments</h3>
        <div className="h-64">
          <ResponsiveContainer><BarChart data={stats.monthly}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis dataKey="label" stroke="var(--muted-foreground)" fontSize={12} />
            <YAxis stroke="var(--muted-foreground)" fontSize={12} allowDecimals={false} />
            <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} />
            <Bar dataKey="count" fill="var(--primary)" radius={[6, 6, 0, 0]} />
          </BarChart></ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}

function DoctorDashboard() {
  const { user } = useSession();
  const qc = useQueryClient();
  const { data, isLoading } = useQuery({
    queryKey: ["doctor-dash", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data: appts } = await supabase.from("appointments").select("id, status, appointment_date, patient_id").eq("doctor_id", user!.id);
      return { appts: appts ?? [] };
    },
  });
  useEffect(() => {
    if (!user) return;
    const ch = supabase.channel("d-dash").on("postgres_changes", { event: "*", schema: "public", table: "appointments", filter: `doctor_id=eq.${user.id}` }, () => qc.invalidateQueries({ queryKey: ["doctor-dash", user.id] })).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [user, qc]);

  const stats = useMemo(() => {
    const a = data?.appts ?? [];
    return {
      total: a.length,
      patients: new Set(a.map((x) => x.patient_id)).size,
      completed: a.filter((x) => x.status === "completed").length,
      pending: a.filter((x) => x.status === "pending").length,
      monthly: monthlyCounts(a),
    };
  }, [data]);

  if (isLoading) return <DashSkeleton />;
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Doctor dashboard</h1>
        <p className="text-sm text-muted-foreground">Manage requests, patients and prescriptions.</p>
      </div>
      <div className="grid gap-4 md:grid-cols-4">
        <StatCard icon={Users} label="Unique patients" value={stats.patients} />
        <StatCard icon={CalendarCheck} label="Total appointments" value={stats.total} />
        <StatCard icon={Activity} label="Pending requests" value={stats.pending} tone="warning" />
        <StatCard icon={CheckCircle2} label="Completed" value={stats.completed} tone="success" />
      </div>
      <Card className="p-6 shadow-card">
        <h3 className="mb-4 font-semibold">Monthly visits</h3>
        <div className="h-64">
          <ResponsiveContainer><LineChart data={stats.monthly}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
            <XAxis dataKey="label" stroke="var(--muted-foreground)" fontSize={12} />
            <YAxis stroke="var(--muted-foreground)" fontSize={12} allowDecimals={false} />
            <Tooltip contentStyle={{ background: "var(--popover)", border: "1px solid var(--border)", borderRadius: 8 }} />
            <Line type="monotone" dataKey="count" stroke="var(--primary)" strokeWidth={3} dot={{ r: 4 }} />
          </LineChart></ResponsiveContainer>
        </div>
      </Card>
    </div>
  );
}
