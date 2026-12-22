import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  Cpu,
  Database,
  History,
  Menu,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { Logo } from '../components/common/Logo';
import { Button } from '../components/common/UI';
import { HeroIllustration } from '../components/landing/HeroIllustration';
import { useAuth } from '../contexts/AuthContext';
import { useToast } from '../contexts/ToastContext';

const FEATURES = [
  {
    icon: Sparkles,
    title: 'Natural-Language AI Understanding',
    description:
      'Describe disruptions in everyday English like "Patil sir is on leave after 11 AM." Gemini AI converts intent into structured scheduling rules.',
  },
  {
    icon: ShieldCheck,
    title: 'Deterministic Clash Prevention',
    description:
      'Every proposed change is independently verified against faculty, class, room, lab-type, and availability constraints before confirmation.',
  },
  {
    icon: Zap,
    title: 'Multi-Disruption Recovery',
    description:
      'Handle back-to-back disruptions throughout the day. Every new plan starts from the latest saved timetable and repairs impacted slots.',
  },
  {
    icon: BellRing,
    title: 'Instant Student Notices',
    description:
      'Automatically draft concise, accurate reschedule notices ready to copy and broadcast to students in a single click.',
  },
  {
    icon: History,
    title: 'Audit Trail & Safe Undo',
    description:
      'Track every disruption alongside original and updated allocations, and safely restore the previous valid schedule whenever needed.',
  },
  {
    icon: Users,
    title: 'Lab & Room Intelligence',
    description:
      'Protects specialized computer laboratories by ensuring lab lectures only move to compatible labs during explicitly available slots.',
  },
];

const STEPS = [
  {
    number: '01',
    title: 'Report the Disruption',
    description: 'Type a quick plain-English note about a faculty leave, classroom outage, or malfunctioning lab.',
  },
  {
    number: '02',
    title: 'AI Parses & Engine Verifies',
    description: 'Gemini extracts the resource and time window while the backend solver searches for conflict-free replacements.',
  },
  {
    number: '03',
    title: 'Review Side-by-Side',
    description: 'Inspect original vs. proposed allocations, validation checks, and exact reasoning before touching the schedule.',
  },
  {
    number: '04',
    title: 'Confirm & Notify',
    description: 'Apply the verified timetable atomically to the database and copy the ready-to-send student notice.',
  },
];

const TECH_STACK = [
  { name: 'React & TypeScript', desc: 'Responsive SaaS frontend with Vite & Tailwind CSS', icon: Cpu },
  { name: 'Google Gemini AI', desc: 'Structured natural-language disruption parsing', icon: Sparkles },
  { name: 'Express Solver Engine', desc: 'Deterministic interval-overlap validation backend', icon: ShieldCheck },
  { name: 'Supabase PostgreSQL', desc: 'Normalized relational schema, Auth & RLS', icon: Database },
];

export function LandingPage() {
  const { user, loginWithDemo } = useAuth();
  const navigate = useNavigate();
  const { showToast } = useToast();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);

  const handleExploreDashboard = async () => {
    if (user) {
      navigate('/dashboard');
      return;
    }
    setDemoLoading(true);
    try {
      await loginWithDemo();
      showToast('Demo Mode Activated', 'Exploring ClassRescue with official sample timetable.');
      navigate('/dashboard');
    } catch (err) {
      showToast('Unable to start demo', err instanceof Error ? err.message : 'Please try again.', 'error');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div id="home" className="min-h-screen bg-[#F4F8FF] text-[#193451]">
      {/* Navbar */}
      <header className="sticky top-0 z-40 border-b border-[#CFE4FF]/70 bg-white/85 backdrop-blur-md">
        <div className="mx-auto flex h-18 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <a href="#home">
            <Logo />
          </a>

          <nav className="hidden items-center gap-7 text-sm font-semibold text-[#71839B] md:flex">
            <a href="#home" className="transition hover:text-[#193451]">Home</a>
            <a href="#features" className="transition hover:text-[#193451]">Features</a>
            <a href="#how-it-works" className="transition hover:text-[#193451]">How It Works</a>
            <a href="#about" className="transition hover:text-[#193451]">About</a>
          </nav>

          <div className="hidden items-center gap-3 md:flex">
            <Link to="/login">
              <Button variant="ghost" size="sm">Login</Button>
            </Link>
            <Link to="/register">
              <Button size="sm">Get Started</Button>
            </Link>
          </div>

          <button
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="rounded-xl p-2 text-[#193451] hover:bg-[#EAF3FF] md:hidden"
            aria-label="Toggle navigation"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[#EAF3FF] bg-white px-4 py-4 md:hidden">
            <div className="flex flex-col gap-3 text-sm font-semibold text-[#193451]">
              <a href="#home" onClick={() => setMobileMenuOpen(false)}>Home</a>
              <a href="#features" onClick={() => setMobileMenuOpen(false)}>Features</a>
              <a href="#how-it-works" onClick={() => setMobileMenuOpen(false)}>How It Works</a>
              <a href="#about" onClick={() => setMobileMenuOpen(false)}>About</a>
              <div className="mt-2 flex gap-2 border-t border-[#EAF3FF] pt-3">
                <Link to="/login" className="flex-1">
                  <Button variant="outline" className="w-full" size="sm">Login</Button>
                </Link>
                <Link to="/register" className="flex-1">
                  <Button className="w-full" size="sm">Get Started</Button>
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden py-14 sm:py-20 lg:py-24">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-6"
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-[#CFE4FF] bg-[#EAF3FF] px-3.5 py-1 text-xs font-bold text-[#397FC1]">
              <Sparkles className="h-3.5 w-3.5" /> AI-Powered Academic Scheduling
            </span>
            <h1 className="mt-5 text-4xl leading-[1.12] font-extrabold tracking-tight text-[#193451] sm:text-5xl lg:text-[54px]">
              Unexpected Changes.{' '}
              <span className="text-[#397FC1]">Intelligent Solutions.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-[#71839B] sm:text-lg">
              Manage timetable disruptions effortlessly with AI-powered scheduling and real-time
              conflict detection. Built for academic coordinators who need calm, verified answers in seconds.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3.5">
              <Link to="/register">
                <Button size="lg">
                  Get Started <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <Button
                variant="outline"
                size="lg"
                loading={demoLoading}
                onClick={handleExploreDashboard}
              >
                Explore Dashboard
              </Button>
            </div>

            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs font-semibold text-[#71839B]">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#166534]" /> Zero faculty, class & room clashes
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#166534]" /> Lab constraint protection
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-[#166534]" /> Instant student notices
              </span>
            </div>
          </motion.div>

          <div className="lg:col-span-6">
            <HeroIllustration />
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="bg-white py-20 border-y border-[#CFE4FF]/60">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-wider text-[#397FC1]">Features</span>
            <h2 className="mt-2 text-3xl font-extrabold text-[#193451] sm:text-4xl">
              Built for real-world campus disruptions
            </h2>
            <p className="mt-3 text-base text-[#71839B]">
              Combining conversational AI comprehension with strict algorithmic verification so every
              updated timetable is guaranteed clash-free.
            </p>
          </div>

          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, description }, idx) => (
              <motion.div
                key={title}
                initial={{ opacity: 0, y: 14 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.35, delay: idx * 0.05 }}
                className="cr-card cr-card-hover p-6"
              >
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[#EAF3FF] text-[#397FC1]">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="mt-4 text-lg font-bold text-[#193451]">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#71839B]">{description}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how-it-works" className="py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center">
            <span className="text-xs font-bold uppercase tracking-wider text-[#397FC1]">How It Works</span>
            <h2 className="mt-2 text-3xl font-extrabold text-[#193451] sm:text-4xl">
              From disruption to verified schedule in four steps
            </h2>
          </div>

          <div className="mt-14 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((step) => (
              <div key={step.number} className="cr-card p-6">
                <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF3FF] text-sm font-extrabold text-[#397FC1]">
                  {step.number}
                </span>
                <h3 className="mt-4 text-base font-bold text-[#193451]">{step.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#71839B]">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Benefits & About */}
      <section id="about" className="bg-[#EAF3FF]/60 py-20 border-t border-[#CFE4FF]/70">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-10 lg:grid-cols-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#397FC1]">Why ClassRescue</span>
              <h2 className="mt-2 text-3xl font-extrabold text-[#193451] sm:text-4xl">
                AI understands language. Algorithms guarantee correctness.
              </h2>
              <p className="mt-4 text-base leading-relaxed text-[#71839B]">
                Unlike generic chatbots that hallucinate rooms or double-book teachers, ClassRescue
                separates language parsing from scheduling logic. Every proposed replacement passes
                independent overlap checks, room-type matching, and availability verification before
                a coordinator clicks Confirm.
              </p>
              <ul className="mt-6 space-y-3 text-sm font-medium text-[#193451]">
                {[
                  'Saves 20–40 minutes of manual phone calls per disruption',
                  'Never modifies the live schedule without coordinator approval',
                  'Asks clarifying questions instead of guessing ambiguous inputs',
                  'Transparently distinguishes live AI parsing from fallback mode',
                ].map((item) => (
                  <li key={item} className="flex items-center gap-2.5">
                    <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#DDF5E8] text-[#166534]">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {TECH_STACK.map(({ name, desc, icon: Icon }) => (
                <div key={name} className="cr-card p-5">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#397FC1]">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-3 text-sm font-bold text-[#193451]">{name}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#71839B]">{desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="py-16">
        <div className="mx-auto max-w-5xl px-4 sm:px-6">
          <div className="cr-card flex flex-col items-center justify-between gap-6 bg-white p-8 text-center sm:flex-row sm:p-10 sm:text-left">
            <div>
              <h3 className="text-2xl font-extrabold text-[#193451]">
                Ready to see ClassRescue recover a live timetable?
              </h3>
              <p className="mt-1.5 text-sm text-[#71839B]">
                Launch the interactive coordinator workspace in one click with zero setup required.
              </p>
            </div>
            <Button size="lg" loading={demoLoading} onClick={handleExploreDashboard}>
              Launch Demo Workspace <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-[#CFE4FF]/80 bg-white py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 sm:flex-row sm:px-6 lg:px-8">
          <Logo size="sm" />
          <p className="text-xs text-[#71839B]">
            ClassRescue · AI-Powered Smart Timetable Recovery System · AIgnite 2026
          </p>
          <div className="flex items-center gap-5 text-xs font-semibold text-[#71839B]">
            <Link to="/login" className="hover:text-[#193451]">Login</Link>
            <Link to="/register" className="hover:text-[#193451]">Register</Link>
            <button onClick={handleExploreDashboard} className="hover:text-[#397FC1]">Demo</button>
          </div>
        </div>
      </footer>
    </div>
  );
}

