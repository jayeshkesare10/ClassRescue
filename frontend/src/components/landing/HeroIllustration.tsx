import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Clock, Sparkles, UserCheck } from 'lucide-react';

export function HeroIllustration() {
  return (
    <motion.div
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.55, delay: 0.1 }}
      className="relative mx-auto w-full max-w-xl"
    >
      {/* Subtle decorative glow */}
      <div className="pointer-events-none absolute -top-6 -right-6 h-40 w-40 rounded-full bg-[#CFE4FF]/70 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-8 -left-6 h-44 w-44 rounded-full bg-[#78AEE8]/25 blur-3xl" />

      <div className="cr-card relative overflow-hidden p-5 sm:p-6">
        {/* Top bar */}
        <div className="flex items-center justify-between border-b border-[#EAF3FF] pb-4">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-[#CFE4FF]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#78AEE8]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#397FC1]" />
            <span className="ml-2 text-xs font-semibold text-[#71839B]">Live Schedule Recovery</span>
          </div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[#DDF5E8] px-2.5 py-0.5 text-[11px] font-semibold text-[#166534]">
            <CheckCircle2 className="h-3 w-3" /> 0 Clashes
          </span>
        </div>

        {/* Disruption Prompt Bubble */}
        <div className="mt-4 rounded-2xl border border-[#CFE4FF] bg-[#F4F8FF] p-3.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#397FC1]">
            <Sparkles className="h-3.5 w-3.5" /> Coordinator Input
          </div>
          <p className="mt-1 text-sm font-medium text-[#193451]">
            “Patil sir is on leave after 11 AM.”
          </p>
        </div>

        {/* Mini Timetable Rows */}
        <div className="mt-4 space-y-2.5">
          <div className="flex items-center justify-between rounded-xl border border-[#EAF3FF] bg-white px-3.5 py-2.5">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#F4F8FF] px-2 py-1 text-xs font-semibold text-[#71839B]">
                <Clock className="h-3 w-3" /> 10–11
              </span>
              <div>
                <p className="text-sm font-semibold text-[#193451]">SY-A · DSA</p>
                <p className="text-xs text-[#71839B]">Patil · Room 301</p>
              </div>
            </div>
            <span className="rounded-full bg-[#F4F8FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#71839B]">
              Unchanged
            </span>
          </div>

          <motion.div
            animate={{ borderColor: ['rgba(57,127,193,0.35)', 'rgba(57,127,193,0.18)', 'rgba(57,127,193,0.35)'] }}
            transition={{ duration: 3, repeat: Infinity }}
            className="flex flex-col gap-2 rounded-xl border bg-[#EAF3FF]/65 px-3.5 py-3 sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-xs font-semibold text-[#397FC1]">
                <Clock className="h-3 w-3" /> 11–12
              </span>
              <div>
                <p className="text-sm font-bold text-[#193451]">SY-B · DSA</p>
                <div className="mt-0.5 flex items-center gap-1.5 text-xs">
                  <span className="text-[#991B1B] line-through">Patil</span>
                  <ArrowRight className="h-3 w-3 text-[#397FC1]" />
                  <span className="font-semibold text-[#166534]">Deshmukh</span>
                  <span className="text-[#71839B]">· Room 302</span>
                </div>
              </div>
            </div>
            <span className="inline-flex w-fit items-center gap-1 rounded-full bg-[#DDF5E8] px-2.5 py-0.5 text-[11px] font-semibold text-[#166534]">
              <UserCheck className="h-3 w-3" /> Rescheduled
            </span>
          </motion.div>

          <div className="flex items-center justify-between rounded-xl border border-[#EAF3FF] bg-white px-3.5 py-2.5">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1 rounded-lg bg-[#F4F8FF] px-2 py-1 text-xs font-semibold text-[#71839B]">
                <Clock className="h-3 w-3" /> 12–1
              </span>
              <div>
                <p className="text-sm font-semibold text-[#193451]">SY-B · Maths</p>
                <p className="text-xs text-[#71839B]">Joshi · Room 302</p>
              </div>
            </div>
            <span className="rounded-full bg-[#F4F8FF] px-2.5 py-0.5 text-[11px] font-semibold text-[#71839B]">
              Unchanged
            </span>
          </div>
        </div>

        {/* Footer note */}
        <div className="mt-4 flex items-center justify-between rounded-xl bg-[#DDF5E8]/60 px-3.5 py-2 text-xs text-[#166534]">
          <span className="font-medium">Verified by deterministic scheduling engine</span>
          <span className="font-bold">Notice Ready</span>
        </div>
      </div>
    </motion.div>
  );
}

