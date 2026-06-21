import { createFileRoute, Link } from "@tanstack/react-router";
import { Activity, CalendarCheck, FileText, ShieldCheck, Stethoscope, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { SiteFooter, SiteHeader } from "@/components/site-header";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "MediCareConnect — Book doctors, manage care" },
      { name: "description", content: "Book appointments with verified doctors, view prescriptions, and track your health in one secure portal." },
    ],
  }),
  component: Home,
});

const features = [
  { icon: CalendarCheck, title: "Smart booking", text: "Find specialists, pick a slot, and confirm in seconds." },
  { icon: FileText, title: "Digital prescriptions", text: "Receive prescriptions instantly and download as PDF." },
  { icon: Activity, title: "Live updates", text: "Status changes from your doctor reflect on your dashboard in real time." },
  { icon: ShieldCheck, title: "Private & secure", text: "Bank-grade encryption and row-level security on every record." },
  { icon: Users, title: "Two-sided portal", text: "Tailored dashboards for patients and doctors alike." },
  { icon: Stethoscope, title: "All specialties", text: "Cardiology, dermatology, pediatrics, and many more." },
];

function Home() {
  return (
    <div className="min-h-screen bg-gradient-soft">
      <SiteHeader />
      <main>
        <section className="container mx-auto px-4 py-20 text-center md:py-28">
          <div className="mx-auto inline-flex items-center gap-2 rounded-full border bg-card px-3 py-1 text-xs text-muted-foreground shadow-card">
            <span className="h-1.5 w-1.5 rounded-full bg-success animate-pulse" /> Live appointment status powered by realtime
          </div>
          <h1 className="mx-auto mt-6 max-w-3xl text-balance text-5xl font-bold tracking-tight md:text-6xl">
            Healthcare, beautifully <span className="bg-gradient-hero bg-clip-text text-transparent">connected.</span>
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-lg text-muted-foreground">
            MediCareConnect is the modern way for patients and doctors to coordinate appointments, prescriptions, and follow-ups.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Button asChild size="lg" className="shadow-elegant">
              <Link to="/auth" search={{ tab: "register" }}>Create account</Link>
            </Button>
            <Button asChild size="lg" variant="outline">
              <Link to="/auth">Sign in</Link>
            </Button>
          </div>
        </section>

        <section className="container mx-auto px-4 pb-20">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {features.map((f) => (
              <Card key={f.title} className="p-6 shadow-card transition hover:shadow-elegant">
                <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-accent-foreground">
                  <f.icon className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold">{f.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{f.text}</p>
              </Card>
            ))}
          </div>
        </section>

        <section className="container mx-auto px-4 pb-24">
          <Card className="overflow-hidden border-0 bg-gradient-hero p-10 text-center text-primary-foreground shadow-elegant md:p-16">
            <h2 className="text-3xl font-bold md:text-4xl">Ready to book your next visit?</h2>
            <p className="mx-auto mt-3 max-w-lg opacity-90">Join thousands of patients using MediCareConnect to simplify their healthcare journey.</p>
            <Button asChild variant="secondary" size="lg" className="mt-6">
              <Link to="/auth" search={{ tab: "register" }}>Get started — it's free</Link>
            </Button>
          </Card>
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
