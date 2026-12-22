import { FacultyRecord, ParsedDisruption, RoomRecord } from '../types/index.js';
import { parseWithFallback } from './fallbackParser.js';
import { parseWithGemini } from './geminiParser.js';

/**
 * Parses a natural-language disruption using Google Gemini API first,
 * validates the result strictly against database records, and falls back
 * transparently to the deterministic parser if Gemini is unavailable or unconfigured.
 */
export async function parseDisruptionMessage(
  message: string,
  faculty: FacultyRecord[],
  rooms: RoomRecord[]
): Promise<ParsedDisruption> {
  let parsed: ParsedDisruption;

  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY?.trim());
  if (hasGeminiKey) {
    try {
      parsed = await parseWithGemini(message, faculty, rooms);
    } catch (err) {
      const errMsg = err instanceof Error ? err.message : 'Gemini API call failed';
      console.warn(`[ClassRescue AI] Gemini unavailable (${errMsg}). Using transparent fallback parser.`);
      parsed = parseWithFallback(
        message,
        faculty,
        rooms,
        'Gemini API was unavailable; interpreted using the deterministic fallback parser.'
      );
    }
  } else {
    parsed = parseWithFallback(
      message,
      faculty,
      rooms,
      'GEMINI_API_KEY is not configured; interpreted using the deterministic fallback parser.'
    );
  }

  // Independent database cross-validation (AI never bypasses DB truth)
  if (!parsed.requiresClarification) {
    if (parsed.resourceType === 'faculty') {
      const match = faculty.find(
        (f) => f.name.toLowerCase() === (parsed.resourceName ?? '').toLowerCase()
      );
      if (!match) {
        return {
          ...parsed,
          requiresClarification: true,
          clarificationQuestion: `We couldn't find a faculty member named "${parsed.resourceName ?? 'unknown'}" in the database. Which faculty member is unavailable?`,
          clarificationOptions: faculty.map((f) => `${f.name} sir is on leave after 11 AM`),
        };
      }
      parsed.resourceName = match.name;
    } else if (parsed.resourceType === 'room') {
      const normName = (parsed.resourceName ?? '').toLowerCase().trim();
      const match = rooms.find(
        (r) =>
          r.displayName.toLowerCase() === normName ||
          r.roomNumber.toLowerCase() === normName ||
          `room ${r.roomNumber}`.toLowerCase() === normName
      );
      if (!match) {
        return {
          ...parsed,
          requiresClarification: true,
          clarificationQuestion: `We couldn't find a room named "${parsed.resourceName ?? 'unknown'}" in the database. Which room or lab is unavailable?`,
          clarificationOptions: rooms.map((r) => `${r.displayName} is unavailable today`),
        };
      }
      parsed.resourceName = match.displayName;
    } else {
      return {
        ...parsed,
        requiresClarification: true,
        clarificationQuestion:
          parsed.clarificationQuestion ||
          'Please specify which faculty member or room is unavailable and the affected time window.',
      };
    }

    if (!parsed.unavailableFrom || !parsed.unavailableUntil || parsed.unavailableFrom >= parsed.unavailableUntil) {
      return {
        ...parsed,
        requiresClarification: true,
        clarificationQuestion: `Please specify a valid time range during which ${parsed.resourceName} is unavailable (e.g., "after 11 AM", "11 AM to 1 PM", or "today").`,
        clarificationOptions: [
          `${parsed.resourceName} is unavailable after 11 AM`,
          `${parsed.resourceName} is unavailable from 11 AM to 1 PM`,
          `${parsed.resourceName} is unavailable today`,
        ],
      };
    }

    if (parsed.additionalResources && parsed.additionalResources.length > 0) {
      const normalizedExtras = [];
      for (const extra of parsed.additionalResources) {
        if (extra.resourceType === 'faculty') {
          const match = faculty.find(
            (f) => f.name.toLowerCase() === extra.resourceName.toLowerCase().trim()
          );
          if (match) {
            normalizedExtras.push({ resourceType: 'faculty' as const, resourceName: match.name });
          }
        } else if (extra.resourceType === 'room') {
          const normName = extra.resourceName.toLowerCase().trim();
          const match = rooms.find(
            (r) =>
              r.displayName.toLowerCase() === normName ||
              r.roomNumber.toLowerCase() === normName ||
              `room ${r.roomNumber}`.toLowerCase() === normName
          );
          if (match) {
            normalizedExtras.push({ resourceType: 'room' as const, resourceName: match.displayName });
          }
        }
      }
      parsed.additionalResources = normalizedExtras;
    }
  }

  return parsed;
}

