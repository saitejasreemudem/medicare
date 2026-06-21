import { createFileRoute } from "@tanstack/react-router";
import { SiteFooter, SiteHeader } from "@/components/site-header";
import { Card } from "@/components/ui/card";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — MediCareConnect" },
      { name: "description", content: "Learn how MediCareConnect helps clinics and patients coordinate care." },
    ],
  }),
  component: About,
});

function About() {
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="container mx-auto max-w-4xl px-4 py-16">
        <h1 className="text-4xl font-bold tracking-tight">About MediCareConnect</h1>
        <p className="mt-4 text-lg text-muted-foreground">
          We're on a mission to remove friction from healthcare. MediCareConnect unifies appointment scheduling, prescriptions, and follow-ups in a single secure platform that doctors and patients actually enjoy using.
        </p>
        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {[
            { title: "Patient-first", text: "Designed around the real workflows of seeking care." },
            { title: "Doctor-friendly", text: "Built-in tools to manage availability, requests and prescriptions." },
            { title: "Modern & secure", text: "Real-time updates with row-level security on every record." },
          ].map((b) => (
            <Card key={b.title} className="p-6 shadow-card">
              <h3 className="font-semibold">{b.title}</h3>
              <p className="mt-2 text-sm text-muted-foreground">{b.text}</p>
            </Card>
          ))}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
