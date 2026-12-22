import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { FacultyRecord, ParsedDisruption, RoomRecord } from '../types/index.js';
import { getTodayISODate, normalizeTime } from '../scheduling/timeUtils.js';

const GeminiOutputSchema = z.object({
  resourceType: z.enum(['faculty', 'room', 'unknown']),
  resourceName: z.string().nullable(),
  additionalResources: z
    .array(
      z.object({
        resourceType: z.enum(['faculty', 'room']),
        resourceName: z.string().min(1),
      })
    )
    .optional(),
  date: z.string().nullable().optional(),
  unavailableFrom: z.string().nullable(),
  unavailableUntil: z.string().nullable(),
  reason: z.string().min(1),
  requiresClarification: z.boolean(),
  clarificationQuestion: z.string().nullable().optional(),
  clarificationOptions: z.array(z.string()).optional(),
});

const RESPONSE_JSON_SCHEMA = {
  type: 'object',
  properties: {
    resourceType: {
      type: 'string',
      enum: ['faculty', 'room', 'unknown'],
      description: 'Whether the disruption affects a faculty member, a room/lab, or is ambiguous/unknown.',
    },
    resourceName: {
      type: ['string', 'null'],
      description: 'Exact matching faculty name or room display name from the provided lists, or null if ambiguous/unknown.',
    },
    additionalResources: {
      type: 'array',
      description: 'If more than one faculty or room is unavailable in the same message (e.g. "Lab 1 and Lab 2 are down"), put the extra ones here.',
      items: {
        type: 'object',
        properties: {
          resourceType: { type: 'string', enum: ['faculty', 'room'] },
          resourceName: { type: 'string' },
        },
        required: ['resourceType', 'resourceName'],
      },
    },
    date: {
      type: ['string', 'null'],
      description: 'ISO date YYYY-MM-DD in Asia/Kolkata if specified, or null for today.',
    },
    unavailableFrom: {
      type: ['string', 'null'],
      description: '24-hour HH:MM start time of unavailability within 10:00-13:00 (e.g. "11:00"), or null if unspecified/ambiguous.',
    },
    unavailableUntil: {
      type: ['string', 'null'],
      description: '24-hour HH:MM end time of unavailability within 10:00-13:00 (e.g. "13:00"), or null if unspecified/ambiguous.',
    },
    reason: {
      type: 'string',
      description: 'Short clear summary of the disruption reason.',
    },
    requiresClarification: {
      type: 'boolean',
      description: 'True if resource name, resource type, or time period is missing, ambiguous, or does not match any known resource.',
    },
    clarificationQuestion: {
      type: ['string', 'null'],
      description: 'If requiresClarification is true, a concise question to ask the coordinator.',
    },
    clarificationOptions: {
      type: 'array',
      items: { type: 'string' },
      description: 'Optional 2-4 concise clickable reply suggestions if clarification is needed.',
    },
  },
  required: [
    'resourceType',
    'resourceName',
    'unavailableFrom',
    'unavailableUntil',
    'reason',
    'requiresClarification',
  ],
};

export async function parseWithGemini(
  message: string,
  faculty: FacultyRecord[],
  rooms: RoomRecord[]
): Promise<ParsedDisruption> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.8-flash';
  const ai = new GoogleGenAI({ apiKey });

  const facultyNames = faculty.map((f) => f.name).join(', ');
  const roomNames = rooms.map((r) => `${r.displayName} (${r.roomType.replace('_', ' ')})`).join(', ');

  const systemInstruction = `You are the structured language parser for ClassRescue, a college timetable recovery system.
Your ONLY job is to convert the coordinator's disruption message into strict JSON. Do NOT propose replacement schedules or invent resources.

Academic schedule window today: 10:00 to 13:00 (10 AM to 1 PM).
Known faculty members: ${facultyNames}.
Known rooms and laboratories: ${roomNames}.

Rules:
1. "after 11" or "after 11 AM" means unavailableFrom="11:00", unavailableUntil="13:00".
2. "today" or "all day" or "not working today" or "whole day" means unavailableFrom="10:00", unavailableUntil="13:00".
3. "before 12" means unavailableFrom="10:00", unavailableUntil="12:00".
4. Explicit ranges like "11 AM to 1 PM" or "11-1" mean "11:00" to "13:00".
5. Strip honorifics like "sir", "madam", "ma'am", "Prof.", "Dr." when matching faculty names.
6. NEVER guess if the resource name is unknown, ambiguous, or missing (e.g. "someone is absent", "a room is down", "the lab has issues"). Set requiresClarification=true and ask a helpful clarificationQuestion.
7. NEVER guess the time if a faculty member is mentioned as "on leave" or "unavailable" with NO time clue (e.g. "Patil sir is on leave"). Set requiresClarification=true and ask which time period is affected (e.g. options: ["Full day (10 AM – 1 PM)", "After 11 AM (11 AM – 1 PM)", "10 AM – 11 AM"]).
8. Return ONLY valid JSON complying with the schema.`;

  const interaction = await ai.interactions.create({
    model,
    system_instruction: systemInstruction,
    input: message,
    response_format: {
      type: 'text',
      mime_type: 'application/json',
      schema: RESPONSE_JSON_SCHEMA,
    },
    store: false,
  });

  const rawText = interaction.output_text;
  if (!rawText) {
    throw new Error('Gemini returned an empty response');
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch {
    throw new Error('Gemini returned invalid JSON');
  }

  const validated = GeminiOutputSchema.parse(parsedJson);

  // Normalize times strictly
  let unavailableFrom: string | null = null;
  let unavailableUntil: string | null = null;
  if (validated.unavailableFrom) {
    try {
      unavailableFrom = normalizeTime(validated.unavailableFrom);
    } catch {
      unavailableFrom = null;
    }
  }
  if (validated.unavailableUntil) {
    try {
      unavailableUntil = normalizeTime(validated.unavailableUntil);
    } catch {
      unavailableUntil = null;
    }
  }

  return {
    resourceType: validated.resourceType,
    resourceName: validated.resourceName,
    ...(validated.additionalResources && validated.additionalResources.length > 0
      ? { additionalResources: validated.additionalResources }
      : {}),
    unavailableFrom,
    unavailableUntil,
    date: validated.date && /^\d{4}-\d{2}-\d{2}$/.test(validated.date) ? validated.date : getTodayISODate(),
    reason: validated.reason,
    requiresClarification: validated.requiresClarification,
    clarificationQuestion: validated.clarificationQuestion ?? null,
    clarificationOptions: validated.clarificationOptions ?? [],
    parserSource: 'gemini',
  };
}

