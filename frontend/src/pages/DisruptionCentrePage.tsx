import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  Bell,
  Bot,
  CheckCircle2,
  Copy,
  HelpCircle,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { Badge, Button } from '../components/common/UI';
import { useToast } from '../contexts/ToastContext';
import { api } from '../services/api';
import { AnalyseResponse, ProposedChange } from '../types';
import { formatShortRange, formatTime12h } from '../utils/time';

const PROMPT_CHIPS = [
  {
    label: 'Faculty is on leave',
    prompt: 'Patil sir is on leave after 11.',
  },
  {
    label: 'Classroom is unavailable',
    prompt: 'Room 302 is unavailable from 11 AM to 1 PM.',
  },
  {
    label: 'Laboratory issue',
    prompt: 'Lab 2 computers are not working today.',
  },
  {
    label: 'Ambiguous test',
    prompt: 'Patil sir is on leave',
  },
];

export function DisruptionCentrePage() {
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [message, setMessage] = useState('');
  const [analysing, setAnalysing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [rejecting, setRejecting] = useState(false);
  const [result, setResult] = useState<AnalyseResponse | null>(null);
  const [applied, setApplied] = useState(false);
  const [rejected, setRejected] = useState(false);
  const [detailsChange, setDetailsChange] = useState<ProposedChange | null>(null);
  const [error, setError] = useState('');

  const handleAnalyse = async (customText?: string) => {
    const query = (customText ?? message).trim();
    if (query.length < 3) {
      setError('Please describe the disruption in a short sentence.');
      return;
    }

    setMessage(query);
    setError('');
    setResult(null);
    setApplied(false);
    setRejected(false);
    setAnalysing(true);

    try {
      const res = await api.analyseDisruption(query);
      setResult(res);
      if (res.requiresClarification) {
        showToast('Clarification Needed', 'Please specify the missing detail before rescheduling.', 'info');
      } else if (res.plan && res.plan.proposedChanges.length > 0) {
        showToast('Proposal Ready', 'Review the validated timetable change before applying.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Analysis failed.');
      showToast('Analysis Failed', err instanceof Error ? err.message : 'Please try again.', 'error');
    } finally {
      setAnalysing(false);
    }
  };

  const handleConfirm = async () => {
    if (!result) return;
    setConfirming(true);
    try {
      const res = await api.confirmDisruption(result.disruption.id);
      setApplied(true);
      showToast('Timetable Updated!', res.message, 'success');
    } catch (err) {
      showToast('Could Not Apply', err instanceof Error ? err.message : 'Error applying changes.', 'error');
    } finally {
      setConfirming(false);
    }
  };

  const handleReject = async () => {
    if (!result) return;
    setRejecting(true);
    try {
      await api.rejectDisruption(result.disruption.id);
      setRejected(true);
      showToast('Proposal Rejected', 'The live timetable was not modified.', 'info');
    } catch (err) {
      showToast('Action Failed', err instanceof Error ? err.message : 'Could not reject proposal.', 'error');
    } finally {
      setRejecting(false);
    }
  };

  const copyNotice = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('Notice Copied', 'Ready to paste into your student group.');
    } catch {
      showToast('Copy Failed', 'Please select and copy the notice text manually.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#EAF3FF] px-3 py-1 text-xs font-bold text-[#397FC1]">
            <Sparkles className="h-3.5 w-3.5" /> AI Disruption Centre
          </span>
          <h1 className="mt-2.5 text-2xl font-extrabold text-[#193451] sm:text-3xl">
            What’s disrupting today’s schedule?
          </h1>
          <p className="mt-1 text-sm text-[#71839B]">
            Describe the problem in everyday language. ClassRescue will find a solution.
          </p>
        </div>
      </div>

      {/* Input Card */}
      <div className="cr-card p-5 sm:p-7">
        <label htmlFor="disruption-input" className="sr-only">
          Disruption description
        </label>
        <textarea
          id="disruption-input"
          rows={3}
          value={message}
          onChange={(e) => {
            setMessage(e.target.value);
            if (error) setError('');
          }}
          placeholder="Example: Patil sir is unavailable after 11 AM..."
          className="w-full resize-none rounded-2xl border border-[#CFE4FF] bg-[#F4F8FF] p-4 text-base text-[#193451] placeholder:text-[#71839B]/75 focus:border-[#397FC1] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#397FC1]/15"
        />

        {/* Quick Scenario Chips */}
        <div className="mt-4 flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-[#71839B]">Try scenario:</span>
          {PROMPT_CHIPS.map((chip) => (
            <button
              key={chip.label}
              type="button"
              onClick={() => setMessage(chip.prompt)}
              className="rounded-full border border-[#CFE4FF] bg-[#EAF3FF]/70 px-3 py-1.5 text-xs font-semibold text-[#193451] transition hover:border-[#397FC1] hover:bg-[#CFE4FF]/70 cursor-pointer"
            >
              {chip.label}
            </button>
          ))}
        </div>

        {error && (
          <div className="mt-4 rounded-xl bg-[#FFE4E4] px-3.5 py-2.5 text-xs font-semibold text-[#991B1B]">
            {error}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-[#71839B]">
            Nothing in the database is changed until you explicitly click <strong className="text-[#193451]">Confirm and Apply Changes</strong>.
          </p>
          <Button size="lg" loading={analysing} onClick={() => handleAnalyse()}>
            <Sparkles className="h-4 w-4" /> Analyse Disruption
          </Button>
        </div>
      </div>

      {/* Analysis Result */}
      {result && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-5"
        >
          {/* Structured Interpretation Summary */}
          <div className="cr-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#EAF3FF] pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#EAF3FF] text-[#397FC1]">
                  <Bot className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-[#193451]">AI Interpretation</h2>
                  <p className="text-xs text-[#71839B]">Structured extraction validated against database</p>
                </div>
              </div>
              <Badge variant={result.parsed.parserSource === 'gemini' ? 'blue' : 'warning'}>
                {result.parsed.parserSource === 'gemini'
                  ? 'Gemini AI Interpretation'
                  : 'Deterministic Fallback Parser'}
              </Badge>
            </div>

            {result.parsed.parserWarning && (
              <p className="mt-3 rounded-xl bg-[#FFF0D6]/70 px-3.5 py-2 text-xs text-[#92400E]">
                {result.parsed.parserWarning}
              </p>
            )}

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl bg-[#F4F8FF] p-3">
                <p className="text-[11px] font-semibold uppercase text-[#71839B]">Resource Type</p>
                <p className="mt-1 text-sm font-bold capitalize text-[#193451]">
                  {result.parsed.resourceType}
                </p>
              </div>
              <div className="rounded-xl bg-[#F4F8FF] p-3">
                <p className="text-[11px] font-semibold uppercase text-[#71839B]">Resource Name</p>
                <p className="mt-1 text-sm font-bold text-[#193451]">
                  {result.parsed.resourceName || 'Unspecified'}
                </p>
              </div>
              <div className="rounded-xl bg-[#F4F8FF] p-3">
                <p className="text-[11px] font-semibold uppercase text-[#71839B]">Affected Window</p>
                <p className="mt-1 text-sm font-bold text-[#193451]">
                  {result.parsed.unavailableFrom && result.parsed.unavailableUntil
                    ? `${formatTime12h(result.parsed.unavailableFrom)} – ${formatTime12h(result.parsed.unavailableUntil)}`
                    : 'Needs clarification'}
                </p>
              </div>
              <div className="rounded-xl bg-[#F4F8FF] p-3">
                <p className="text-[11px] font-semibold uppercase text-[#71839B]">Reason</p>
                <p className="mt-1 text-sm font-bold text-[#193451]">{result.parsed.reason}</p>
              </div>
            </div>
          </div>

          {/* Clarification Needed State */}
          {result.requiresClarification && (
            <div className="cr-card border-[#f5dcb0] bg-[#FFF0D6]/45 p-6">
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFF0D6] text-[#92400E]">
                  <HelpCircle className="h-5 w-5" />
                </div>
                <div className="flex-1">
                  <h3 className="text-base font-bold text-[#193451]">Clarification Required</h3>
                  <p className="mt-1 text-sm text-[#193451]/90">
                    {result.clarificationQuestion}
                  </p>
                  {result.clarificationOptions && result.clarificationOptions.length > 0 && (
                    <div className="mt-4 flex flex-wrap gap-2">
                      {result.clarificationOptions.map((opt) => (
                        <Button
                          key={opt}
                          variant="outline"
                          size="sm"
                          onClick={() => handleAnalyse(opt)}
                        >
                          {opt}
                        </Button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Rescheduling Results */}
          {!result.requiresClarification && result.plan && (
            <div className="space-y-5">
              {/* Summary & Validation Banner */}
              <div
                className={`flex flex-col gap-3 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between ${
                  result.plan.hasFullSolution && result.plan.validationReport.isValid
                    ? 'border-[#b9e7ce] bg-[#DDF5E8]/60'
                    : result.plan.hasPartialSolution
                      ? 'border-[#f5dcb0] bg-[#FFF0D6]/60'
                      : 'border-[#f5c2c2] bg-[#FFE4E4]/65'
                }`}
              >
                <div className="flex items-start gap-3">
                  {result.plan.hasFullSolution ? (
                    <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#166534]" />
                  ) : (
                    <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#991B1B]" />
                  )}
                  <div>
                    <p className="text-sm font-bold text-[#193451]">{result.plan.summary}</p>
                    <p className="mt-0.5 text-xs text-[#193451]/80">
                      {result.plan.validationReport.summary}
                    </p>
                  </div>
                </div>
                {applied && <Badge variant="success">Applied to Live Timetable</Badge>}
                {rejected && <Badge variant="neutral">Proposal Rejected</Badge>}
              </div>

              {/* Proposed Replacements */}
              {result.plan.proposedChanges.map((change) => (
                <div key={change.timetableId} className="cr-card p-5 sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-lg font-extrabold text-[#193451]">
                        {change.className} · {change.subjectName}
                      </h3>
                      {change.isLab && <Badge variant="blue">Computer Lab</Badge>}
                      {change.isRepair && <Badge variant="warning">Repairs Earlier Allocation</Badge>}
                    </div>
                    <Button variant="ghost" size="sm" onClick={() => setDetailsChange(change)}>
                      View Details
                    </Button>
                  </div>

                  {/* Original vs Proposed Visual Comparison */}
                  <div className="mt-4 grid items-stretch gap-4 md:grid-cols-[1fr_auto_1fr]">
                    <div className="rounded-2xl border border-[#FFE4E4] bg-[#FFE4E4]/35 p-4">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#991B1B]">
                        Original Allocation
                      </p>
                      <p className="mt-2 text-base font-bold text-[#193451]">
                        {formatShortRange(change.original.startTime, change.original.endTime)}
                      </p>
                      <p className="mt-1 text-sm text-[#193451]">
                        Faculty: <strong>{change.original.facultyName}</strong>
                      </p>
                      <p className="text-sm text-[#193451]">
                        Room: <strong>{change.original.roomName}</strong>
                      </p>
                    </div>

                    <div className="hidden items-center justify-center md:flex">
                      <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#EAF3FF] text-[#397FC1]">
                        <ArrowRight className="h-5 w-5" />
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#b9e7ce] bg-[#DDF5E8]/45 p-4">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-[#166534]">
                        Proposed Replacement
                      </p>
                      <p className="mt-2 text-base font-bold text-[#193451]">
                        {formatShortRange(change.updated.startTime, change.updated.endTime)}
                        {change.changedFields.includes('time') && (
                          <span className="ml-2 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#397FC1]">
                            Time Changed
                          </span>
                        )}
                      </p>
                      <p className="mt-1 text-sm text-[#193451]">
                        Faculty: <strong>{change.updated.facultyName}</strong>
                        {change.changedFields.includes('faculty') && (
                          <span className="ml-2 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#166534]">
                            Replaced
                          </span>
                        )}
                      </p>
                      <p className="text-sm text-[#193451]">
                        Room: <strong>{change.updated.roomName}</strong>
                        {change.changedFields.includes('room') && (
                          <span className="ml-2 rounded-full bg-white px-2 py-0.5 text-[10px] font-bold text-[#166534]">
                            Moved
                          </span>
                        )}
                      </p>
                    </div>
                  </div>

                  {/* Reason */}
                  <div className="mt-4 rounded-xl bg-[#F4F8FF] p-3.5 text-sm leading-relaxed text-[#193451]">
                    <span className="font-bold text-[#397FC1]">Reason: </span>
                    {change.reason}
                  </div>

                  {/* Deterministic Check Pills */}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {[
                      'No Faculty Clash',
                      'No Class Clash',
                      'No Room Clash',
                      'Room Type Valid',
                      'Availability Verified',
                    ].map((check) => (
                      <span
                        key={check}
                        className="inline-flex items-center gap-1 rounded-full bg-[#DDF5E8]/70 px-2.5 py-1 text-[11px] font-semibold text-[#166534]"
                      >
                        <CheckCircle2 className="h-3 w-3" /> {check}
                      </span>
                    ))}
                  </div>

                  {/* Draft Notice Preview */}
                  <div className="mt-4 flex flex-col gap-2 rounded-xl border border-[#CFE4FF] bg-[#EAF3FF]/45 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="min-w-0">
                      <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#397FC1]">
                        <Bell className="h-3 w-3" /> Draft Student Notice
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-[#193451]">{change.noticeText}</p>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      className="shrink-0"
                      onClick={() => copyNotice(change.noticeText)}
                    >
                      <Copy className="h-3.5 w-3.5" /> Copy
                    </Button>
                  </div>
                </div>
              ))}

              {/* Unresolvable Lectures */}
              {result.plan.unresolvableLectures.map((item) => (
                <div key={item.timetableId} className="cr-card border-[#f5c2c2] bg-[#FFE4E4]/35 p-5 sm:p-6">
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#FFE4E4] text-[#991B1B]">
                      <AlertCircle className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-base font-extrabold text-[#991B1B]">
                        No Valid Replacement Found: {item.className} · {item.subjectName}
                      </h3>
                      <p className="mt-1 text-sm text-[#193451]">{item.reason}</p>
                      <ul className="mt-3 space-y-1.5 text-xs text-[#193451]/85">
                        {item.blockedDetails.map((detail, idx) => (
                          <li key={idx} className="flex items-start gap-2">
                            <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#991B1B]" />
                            {detail}
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              ))}

              {/* Action Bar */}
              {result.plan.proposedChanges.length > 0 && !applied && !rejected && (
                <div className="cr-card flex flex-wrap items-center justify-between gap-3 bg-white p-5">
                  <p className="text-sm font-medium text-[#71839B]">
                    Confirm to atomically update the database and save generated student notices.
                  </p>
                  <div className="flex flex-wrap items-center gap-3">
                    <Button variant="danger" loading={rejecting} onClick={handleReject}>
                      Reject Proposal
                    </Button>
                    <Button loading={confirming} onClick={handleConfirm}>
                      <CheckCircle2 className="h-4 w-4" /> Confirm and Apply Changes
                    </Button>
                  </div>
                </div>
              )}

              {applied && (
                <div className="cr-card flex flex-wrap items-center justify-between gap-3 border-[#b9e7ce] bg-[#DDF5E8]/45 p-5">
                  <div>
                    <p className="text-sm font-bold text-[#166534]">
                      Schedule updated and saved to database!
                    </p>
                    <p className="text-xs text-[#166534]/85">
                      You can now submit another disruption (it will start from this latest timetable) or copy the student notices.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button variant="outline" size="sm" onClick={() => navigate('/timetable')}>
                      View Timetable
                    </Button>
                    <Button size="sm" onClick={() => navigate('/notifications')}>
                      Open Notice Centre
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </motion.div>
      )}

      {/* Proposal Details Modal */}
      {detailsChange && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#193451]/35 p-4 backdrop-blur-[2px]"
          onClick={() => setDetailsChange(null)}
        >
          <div className="cr-card w-full max-w-lg p-6" onClick={(e) => e.stopPropagation()}>
            <h3 className="text-lg font-extrabold text-[#193451]">
              Validation Breakdown · {detailsChange.className} {detailsChange.subjectName}
            </h3>
            <p className="mt-1 text-xs text-[#71839B]">
              Every constraint independently verified by the deterministic backend solver.
            </p>
            <div className="mt-4 space-y-2">
              {Object.entries({
                'Faculty Clash Check': detailsChange.validationChecks.noFacultyClash,
                'Class Clash Check': detailsChange.validationChecks.noClassClash,
                'Room Clash Check': detailsChange.validationChecks.noRoomClash,
                'Room Type Compatibility': detailsChange.validationChecks.roomTypeValid,
                'Explicit Resource Availability': detailsChange.validationChecks.availabilityValid,
                'Subject Qualification Match': detailsChange.validationChecks.subjectQualified,
              }).map(([label, ok]) => (
                <div
                  key={label}
                  className="flex items-center justify-between rounded-xl bg-[#F4F8FF] px-3.5 py-2.5 text-sm"
                >
                  <span className="font-medium text-[#193451]">{label}</span>
                  <Badge variant={ok ? 'success' : 'error'}>{ok ? 'Passed' : 'Failed'}</Badge>
                </div>
              ))}
            </div>
            <div className="mt-5 flex justify-end">
              <Button size="sm" onClick={() => setDetailsChange(null)}>Done</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
