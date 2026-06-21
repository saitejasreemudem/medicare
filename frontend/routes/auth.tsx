import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { toast } from "sonner";
import { Stethoscope } from "lucide-react";

const searchSchema = z.object({ tab: z.enum(["login", "register"]).optional() });

export const Route = createFileRoute("/auth")({
  validateSearch: (s: Record<string, unknown>) => searchSchema.parse(s),
  head: () => ({ meta: [{ title: "Sign in — MediCareConnect" }] }),
  component: AuthPage,
});

const SPECIALIZATIONS = ["General Practice","Cardiology","Dermatology","Pediatrics","Neurology","Orthopedics","Psychiatry","Gynecology","Oncology","Ophthalmology"];

function AuthPage() {
  const { tab } = Route.useSearch();
  const navigate = useNavigate();
  const [active, setActive] = useState<"login" | "register">(tab ?? "login");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-soft p-4">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-gradient-hero text-primary-foreground shadow-elegant">
            <Stethoscope className="h-5 w-5" />
          </div>
          <span className="text-xl font-semibold tracking-tight">MediCareConnect</span>
        </div>
        <Card className="p-6 shadow-elegant">
          <Tabs value={active} onValueChange={(v) => setActive(v as "login" | "register")}>
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="login">Sign in</TabsTrigger>
              <TabsTrigger value="register">Register</TabsTrigger>
            </TabsList>
            <TabsContent value="login" className="mt-6">
              <LoginForm onDone={() => navigate({ to: "/dashboard", replace: true })} />
            </TabsContent>
            <TabsContent value="register" className="mt-6">
              <RegisterForm onDone={() => setActive("login")} />
            </TabsContent>
          </Tabs>
        </Card>
      </div>
    </div>
  );
}

function GoogleButton() {
  const onClick = async () => {
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin + "/dashboard" });
    if (result.error) toast.error(result.error.message ?? "Google sign-in failed");
  };
  return (
    <Button type="button" variant="outline" className="w-full" onClick={onClick}>
      <svg viewBox="0 0 24 24" className="mr-2 h-4 w-4"><path fill="#EA4335" d="M12 10.2v3.9h5.5c-.2 1.4-1.6 4.1-5.5 4.1-3.3 0-6-2.7-6-6.1s2.7-6.1 6-6.1c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.4 14.6 2.5 12 2.5 6.8 2.5 2.6 6.7 2.6 12s4.2 9.5 9.4 9.5c5.4 0 9-3.8 9-9.2 0-.6-.1-1.1-.2-1.6H12z"/></svg>
      Continue with Google
    </Button>
  );
}

function LoginForm({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    setLoading(false);
    if (error) {
      const msg = /invalid login/i.test(error.message)
        ? "User not registered or wrong password. Please register first."
        : error.message;
      toast.error(msg);
      return;
    }
    toast.success("Welcome back!");
    onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2"><Label htmlFor="l-email">Email</Label><Input id="l-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
      <div className="space-y-2"><Label htmlFor="l-pw">Password</Label><Input id="l-pw" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
      <Button type="submit" className="w-full" disabled={loading}>{loading ? "Signing in..." : "Sign in"}</Button>
      <div className="relative my-2 text-center text-xs text-muted-foreground"><span className="bg-card px-2 relative z-10">or</span><div className="absolute inset-x-0 top-1/2 h-px bg-border" /></div>
      <GoogleButton />
    </form>
  );
}

const registerSchema = z.object({
  name: z.string().trim().min(2, "Name is required").max(100),
  email: z.string().trim().email().max(255),
  password: z.string().min(8, "At least 8 characters").max(72),
  phone: z.string().trim().min(7, "Valid phone required").max(20),
  role: z.enum(["patient", "doctor"]),
  specialization: z.string().optional(),
});

function RegisterForm({ onDone }: { onDone: () => void }) {
  const [form, setForm] = useState({ name: "", email: "", password: "", phone: "", role: "patient" as "patient" | "doctor", specialization: "General Practice" });
  const [loading, setLoading] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = registerSchema.safeParse(form);
    if (!parsed.success) { toast.error(parsed.error.issues[0].message); return; }
    setLoading(true);
    const { error } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        emailRedirectTo: window.location.origin + "/dashboard",
        data: {
          name: parsed.data.name,
          phone: parsed.data.phone,
          role: parsed.data.role,
          specialization: parsed.data.role === "doctor" ? parsed.data.specialization : undefined,
        },
      },
    });
    setLoading(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Account created — you can now sign in.");
    onDone();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2"><Label>Full name</Label><Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required /></div>
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-2"><Label>Email</Label><Input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required /></div>
        <div className="space-y-2"><Label>Phone</Label><Input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} required /></div>
      </div>
      <div className="space-y-2"><Label>Password</Label><Input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required minLength={8} /></div>
      <div className="space-y-2">
        <Label>I am a</Label>
        <RadioGroup value={form.role} onValueChange={(v) => setForm({ ...form, role: v as "patient" | "doctor" })} className="grid grid-cols-2 gap-2">
          <Label className="flex cursor-pointer items-center gap-2 rounded-md border p-3 hover:bg-accent has-[input:checked]:border-primary has-[input:checked]:bg-accent"><RadioGroupItem value="patient" />Patient</Label>
          <Label className="flex cursor-pointer items-center gap-2 rounded-md border p-3 hover:bg-accent has-[input:checked]:border-primary has-[input:checked]:bg-accent"><RadioGroupItem value="doctor" />Doctor</Label>
        </RadioGroup>
      </div>
      {form.role === "doctor" && (
        <div className="space-y-2">
          <Label>Specialization</Label>
          <Select value={form.specialization} onValueChange={(v) => setForm({ ...form, specialization: v })}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>{SPECIALIZATIONS.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      )}
      <Button type="submit" className="w-full" disabled={loading}>{loading ? "Creating..." : "Create account"}</Button>
      <div className="relative my-2 text-center text-xs text-muted-foreground"><span className="bg-card px-2 relative z-10">or</span><div className="absolute inset-x-0 top-1/2 h-px bg-border" /></div>
      <GoogleButton />
    </form>
  );
}
