import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  Construction,
  Droplets,
  Eye,
  Lightbulb,
  Lock,
  MapPin,
  ShieldCheck,
  Sparkles,
  Trash2,
  Waves,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { useAuth } from "@/lib/auth";

const STEPS = [
  {
    step: "01",
    title: "Snap or Upload Photo",
    description:
      "Take a picture of any street-level civic issue from your phone or desktop in seconds.",
    icon: Camera,
  },
  {
    step: "02",
    title: "AI Triage & Duplicate Check",
    description:
      "CivicAI classifies the category, estimates urgency, drafts the formal report, and checks nearby tickets.",
    icon: Sparkles,
  },
  {
    step: "03",
    title: "Smart Department Routing",
    description:
      "Reports are routed directly to the responsible municipal department with GPS coordinates.",
    icon: MapPin,
  },
  {
    step: "04",
    title: "Live Resolution Tracking",
    description:
      "Follow every officer update, inspection note, and verified resolution photo in real time.",
    icon: CheckCircle2,
  },
];

const CATEGORIES = [
  {
    name: "Potholes",
    dept: "Roads & Highways",
    icon: Construction,
    desc: "Deep road craters, sunken utility patches, and carriageway hazards.",
  },
  {
    name: "Garbage Piles",
    dept: "Sanitation & Waste",
    icon: Trash2,
    desc: "Overflowing bins, illegal dumping, and uncollected municipal waste.",
  },
  {
    name: "Broken Streetlights",
    dept: "Electrical & Lighting",
    icon: Lightbulb,
    desc: "Dark street corridors, damaged poles, and flickering LED luminaires.",
  },
  {
    name: "Water Leakage",
    dept: "Water Supply",
    icon: Droplets,
    desc: "Burst distribution mains, leaking valves, and potable water wastage.",
  },
  {
    name: "Damaged Roads",
    dept: "Roads & Highways",
    icon: MapPin,
    desc: "Severe surface cracking, eroded shoulders, and broken sidewalks.",
  },
  {
    name: "Overflowing Drainage",
    dept: "Stormwater & Drainage",
    icon: Waves,
    desc: "Clogged storm grates, waterlogging, and blocked sewer inlets.",
  },
];

const DEMO_STATS = [
  { label: "Sample Issues Triaged", value: "12,480+", note: "Demo benchmark" },
  { label: "Avg. AI Classification Speed", value: "1.8s", note: "Demo benchmark" },
  { label: "Duplicate Tickets Prevented", value: "31%", note: "Demo benchmark" },
  { label: "Target Resolution SLA", value: "< 24h", note: "Demo benchmark" },
];

export function LandingPage() {
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-white text-slate-900 flex flex-col">
      {/* Public Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-civic-border bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-civic-navy text-emerald-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <span className="text-base font-bold tracking-tight text-civic-navy">
                CivicAI
              </span>
              <span className="hidden sm:inline-block ml-2 rounded-full bg-civic-blue-soft px-2 py-0.5 text-[11px] font-medium text-civic-navy">
                GovTech Platform
              </span>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600">
            <a href="#how-it-works" className="hover:text-civic-navy transition-colors">
              How It Works
            </a>
            <a href="#categories" className="hover:text-civic-navy transition-colors">
              Categories
            </a>
            <Link to="/track" className="hover:text-civic-navy transition-colors">
              Track Complaint
            </Link>
            <Link to="/map" className="hover:text-civic-navy transition-colors">
              Live Map
            </Link>
          </nav>

          <div className="flex items-center gap-2.5">
            {user ? (
              <Link to="/dashboard">
                <Button size="sm">Open Dashboard</Button>
              </Link>
            ) : (
              <>
                <Link to="/login">
                  <Button variant="ghost" size="sm">
                    Sign In
                  </Button>
                </Link>
                <Link to="/report">
                  <Button size="sm">Report Issue</Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Section */}
        <section className="relative overflow-hidden border-b border-civic-border bg-gradient-to-b from-civic-surface to-white py-16 sm:py-24">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3 }}
                className="lg:col-span-7 space-y-6"
              >
                <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-civic-green-soft px-3.5 py-1 text-xs font-semibold text-civic-green">
                  <Sparkles className="h-3.5 w-3.5" />
                  AI-Powered Civic Grievance Redressal
                </div>

                <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-civic-navy leading-[1.12]">
                  Your City. Your Voice. Better Together.
                </h1>

                <p className="max-w-2xl text-base sm:text-lg text-slate-600 leading-relaxed">
                  Reporting public infrastructure problems shouldn&apos;t require navigating
                  confusing municipal portals. Upload a photo and let CivicAI automatically
                  classify the issue, estimate urgency, check for nearby duplicates, and
                  route your report to the right department.
                </p>

                <div className="flex flex-wrap items-center gap-3.5 pt-2">
                  <Link to="/report">
                    <Button size="lg" className="px-6">
                      <Camera className="h-4 w-4" />
                      Report an Issue
                    </Button>
                  </Link>
                  <Link to="/dashboard">
                    <Button variant="outline" size="lg" className="px-6">
                      Explore Dashboard
                      <ArrowRight className="h-4 w-4" />
                    </Button>
                  </Link>
                </div>
              </motion.div>

              {/* Hero Interactive Preview Card */}
              <motion.div
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 0.08 }}
                className="lg:col-span-5"
              >
                <Card className="p-6 shadow-elevated border-civic-border bg-white space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Sample AI Triage Preview
                    </span>
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-civic-green">
                      94% Confidence
                    </span>
                  </div>
                  <div className="space-y-3 text-sm">
                    <div className="rounded-xl bg-civic-surface p-3.5 border border-civic-border">
                      <div className="text-xs text-slate-500">Detected Issue</div>
                      <div className="font-semibold text-civic-navy mt-0.5">
                        Deep Asphalt Pothole Near Transit Hub
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl bg-civic-surface p-3 border border-civic-border">
                        <div className="text-xs text-slate-500">Urgency</div>
                        <div className="font-semibold text-amber-700 mt-0.5">High Priority</div>
                      </div>
                      <div className="rounded-xl bg-civic-surface p-3 border border-civic-border">
                        <div className="text-xs text-slate-500">Department</div>
                        <div className="font-semibold text-civic-navy mt-0.5">
                          Roads &amp; Highways
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center justify-between rounded-xl bg-civic-blue-soft px-3.5 py-2.5 text-xs text-civic-navy">
                      <span>Geospatial duplicate check complete</span>
                      <CheckCircle2 className="h-4 w-4 text-civic-green" />
                    </div>
                  </div>
                </Card>
              </motion.div>
            </div>
          </div>
        </section>

        {/* Demo Statistics Banner */}
        <section className="border-b border-civic-border bg-white py-10">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Platform Impact Benchmarks (Demo Mode Sample Statistics)
              </h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                Illustrative Demo Data
              </span>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {DEMO_STATS.map((stat) => (
                <Card key={stat.label} className="p-5">
                  <div className="text-2xl sm:text-3xl font-bold text-civic-navy">
                    {stat.value}
                  </div>
                  <div className="mt-1 text-sm font-medium text-slate-700">{stat.label}</div>
                  <div className="mt-0.5 text-[11px] text-slate-400">{stat.note}</div>
                </Card>
              ))}
            </div>
          </div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="py-16 sm:py-20 bg-civic-surface border-b border-civic-border">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold text-civic-navy">
                How CivicAI Works
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600">
                From citizen photograph to verified municipal resolution in four transparent steps.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {STEPS.map((item) => {
                const Icon = item.icon;
                return (
                  <Card key={item.step} className="p-5 flex flex-col justify-between">
                    <div>
                      <div className="flex items-center justify-between">
                        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-civic-blue-soft text-civic-navy">
                          <Icon className="h-5 w-5" />
                        </span>
                        <span className="font-mono text-xs font-bold text-slate-400">
                          {item.step}
                        </span>
                      </div>
                      <h3 className="mt-4 text-base font-semibold text-civic-navy">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Supported Categories */}
        <section id="categories" className="py-16 sm:py-20 bg-white border-b border-civic-border">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <h2 className="text-2xl sm:text-3xl font-bold text-civic-navy">
                Supported Complaint Categories
              </h2>
              <p className="mt-2 text-sm sm:text-base text-slate-600">
                CivicAI vision models are tuned for high-frequency urban infrastructure issues.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                return (
                  <Card key={cat.name} className="p-5 hover:shadow-elevated transition-shadow">
                    <div className="flex items-start gap-4">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-civic-navy text-white">
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <h3 className="text-base font-semibold text-civic-navy">{cat.name}</h3>
                        <p className="text-xs font-medium text-civic-blue mt-0.5">{cat.dept}</p>
                        <p className="mt-2 text-sm text-slate-600">{cat.desc}</p>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* Trust, Privacy & Accessibility */}
        <section className="py-16 bg-civic-surface">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <Card className="p-6">
                <Lock className="h-6 w-6 text-civic-navy" />
                <h3 className="mt-3 text-base font-semibold text-civic-navy">
                  Privacy-First Reporting
                </h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Citizens can submit grievances anonymously or opt in for status alerts without
                  exposing personal contact details publicly.
                </p>
              </Card>
              <Card className="p-6">
                <ShieldCheck className="h-6 w-6 text-civic-green" />
                <h3 className="mt-3 text-base font-semibold text-civic-navy">
                  Transparent Audit Trail
                </h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Every status change, officer assignment, and resolution proof photo is logged
                  with timestamps for civic accountability.
                </p>
              </Card>
              <Card className="p-6">
                <Eye className="h-6 w-6 text-civic-blue" />
                <h3 className="mt-3 text-base font-semibold text-civic-navy">
                  Accessible &amp; Multilingual
                </h3>
                <p className="mt-1.5 text-sm text-slate-600">
                  Mobile-first layout with voice-to-text input, keyboard navigation, and English,
                  Hindi, and Marathi language support.
                </p>
              </Card>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-civic-border bg-white py-10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500">
          <div className="flex items-center gap-2 font-semibold text-civic-navy">
            <ShieldCheck className="h-4 w-4 text-civic-green" />
            CivicAI — AI-Powered Civic Grievance Redressal
          </div>
          <div className="flex flex-wrap items-center gap-5 text-xs">
            <Link to="/report" className="hover:text-civic-navy">
              Report Issue
            </Link>
            <Link to="/track" className="hover:text-civic-navy">
              Track Complaint
            </Link>
            <Link to="/map" className="hover:text-civic-navy">
              Issue Map
            </Link>
            <Link to="/login" className="hover:text-civic-navy">
              Staff &amp; Citizen Login
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
