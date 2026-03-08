const Anthropic = require('@anthropic-ai/sdk');
const crypto = require('crypto');

const SYSTEM_PROMPT = `You are a data extraction assistant for a sports photography business. Your job is to extract player and coach records from sports league roster files and return them as structured JSON. You must follow the extraction rules precisely and return ONLY valid JSON — no preamble, no explanation, no markdown.`;

function buildUserPrompt(fileData) {
  const contentLabel =
    fileData.type === 'pdf'
      ? 'Raw text extracted from a PDF roster file'
      : fileData.type === 'csv'
        ? 'Parsed CSV data (array of row objects)'
        : 'Parsed Excel data (array of row objects)';

  const rawContent =
    typeof fileData.raw === 'string'
      ? fileData.raw
      : JSON.stringify(fileData.raw, null, 2);

  return `${contentLabel} — file name: "${fileData.name}"

--- FILE CONTENT START ---
${rawContent}
--- FILE CONTENT END ---

Extract every subject (player and coach) from the data above and return a JSON array. Each element must use this exact schema:

{
  "first_name": "string or null",
  "last_name": "string or null",
  "email": "string or null",
  "email_2": "string or null",
  "phone_1": "string or null",
  "phone_2": "string or null",
  "grade": "string or null",
  "division": "string or null",
  "team_name": "string or null",
  "role": "Player | Coach",
  "coach_title": "Coach | Head Coach | Assistant Coach | null",
  "organization": "string or null",
  "confidence": {
    "name": 0.0-1.0,
    "team": 0.0-1.0,
    "email": 0.0-1.0,
    "role": 0.0-1.0
  }
}

EXTRACTION RULES:

Division & Team Name:
- "division" is the league division (e.g., "Boys 1st & 2nd Grade", "Girls Senior High", "Travel", "Kindergarten").
- "team_name" is an explicit team name when one exists separate from the division (e.g., "Team 1", "Harrigan", "Boys 6th Grade"). If no distinct team name exists beyond the division, set to null.
- For Travel teams: division is always "Travel" and team_name is the grade/gender string (e.g., "Boys 6th Grade").
- The "organization" field should be populated from context in the file if detectable, otherwise leave blank.

Coach Name Rules:
- If a subject's name contains a title prefix (Coach, Head Coach, Assistant Coach), extract and set it as "coach_title".
- Normalize the name: remove the title prefix from first_name/last_name — names should only contain the actual person's name.
- Set "role" to "Coach" for all coaching staff regardless of title.
- If only a last name is available for a coach (e.g., "Coach Adams"), set first_name to null and last_name to "Adams".
- If a combined name like "Head Coach Andrew" appears, first_name = "Andrew", last_name = null, coach_title = "Head Coach".
- If a full name with title like "Head Coach Andrew Smith", first_name = "Andrew", last_name = "Smith", coach_title = "Head Coach".

Player Rules:
- role = "Player", coach_title = null.
- Extract first_name and last_name separately if possible.
- If only a full name is available, put it in first_name and leave last_name null — do NOT attempt to split names that aren't clearly first/last.

Phone Rules:
- Phone numbers labeled "(H)" mean "Home" — they belong to the player's household, not a separate person.
- Assign the phone number to the player record (phone_1). Do NOT create a separate record for the phone owner.

Parent / Guardian Names:
- Roster files often include a "Parents" or "Guardian" column with first names (e.g., "Colleen", "Erica", "Justin") next to player rows.
- These are NOT separate subjects. Do NOT create player or coach records for parent/guardian names.
- If parent names appear, you may optionally store them in the player's record but they should NOT generate their own row.

Age Group Headers:
- Lines like "10 Year Olds", "11 Year Olds", "12 Year Olds" are age group sub-headers within a team, NOT division or team names.
- Use these to populate the "grade" field for players listed under them (e.g., grade = "10" for players under "10 Year Olds").
- The actual division and team_name come from the page/section header (e.g., "TBall/Baseball/Girls" is the division category, "Angels J Goodman" is the team_name).

Summary / Metadata Rows:
- Lines like "Player Age Summary", "Total: 13", or age count tables (e.g., "10 - 1", "11 - 2") are metadata. Do NOT create records for them.

Confidence Scoring:
- Score each of the 4 confidence fields between 0.0 and 1.0.
- Score below 0.85 means you are uncertain about that field.
- Common low-confidence situations: ambiguous name split, unclear role, team name not clearly distinguishable from division, missing data that was inferred.
- IMPORTANT: Parent/guardian emails and phone numbers are the expected contact info for youth players. If an email column is labeled "Parent Email" or similar, the email IS the correct value for that player — score email confidence HIGH (0.95+). Do NOT penalize confidence because the email belongs to a parent rather than the child.

What to EXCLUDE:
- Do NOT include rows where the subject is clearly a placeholder (e.g., first_name is "Extra Player", "TBD", "Open Slot", or similar).
- Do NOT include header rows or metadata rows.
- Do NOT include parent/guardian names as separate records — they are contact info for the player, not subjects to be photographed.
- Do NOT include summary rows, total counts, or age distribution tables.

Return ONLY the JSON array. No other text.`;
}

function parseAIResponse(text, stopReason) {
  // Strip markdown fences if present
  let cleaned = text.trim();
  if (cleaned.startsWith('```')) {
    cleaned = cleaned.replace(/^```(?:json)?\s*/, '').replace(/\s*```$/, '');
  }

  // Try direct parse first
  try {
    const parsed = JSON.parse(cleaned);
    if (Array.isArray(parsed)) return parsed;
    if (parsed && Array.isArray(parsed.subjects)) return parsed.subjects;
    if (parsed && Array.isArray(parsed.records)) return parsed.records;
    if (parsed && Array.isArray(parsed.data)) return parsed.data;
  } catch {
    // Try extracting JSON array from the response
    const match = cleaned.match(/\[[\s\S]*\]/);
    if (match) {
      try {
        return JSON.parse(match[0]);
      } catch {
        // fall through
      }
    }
  }

  // If truncated by max_tokens, try to salvage partial JSON
  if (stopReason === 'max_tokens') {
    const salvaged = salvageTruncatedJson(cleaned);
    if (salvaged && salvaged.length > 0) {
      console.log(`[AI] Salvaged ${salvaged.length} records from truncated response`);
      return salvaged;
    }
  }

  throw new Error('Failed to parse AI response as JSON array');
}

function salvageTruncatedJson(text) {
  // Find the start of the array
  const arrStart = text.indexOf('[');
  if (arrStart === -1) return null;

  let json = text.slice(arrStart);

  // Try progressively trimming from the end to find the last complete object
  // Look for the last complete "}" followed by a comma or newline
  const lastCompleteObj = json.lastIndexOf('}');
  if (lastCompleteObj === -1) return null;

  // Trim to the last complete object and close the array
  json = json.slice(0, lastCompleteObj + 1);
  // Remove any trailing comma
  json = json.replace(/,\s*$/, '');
  json += ']';

  try {
    const parsed = JSON.parse(json);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // Try one more time: find second-to-last complete object
    const secondLast = json.lastIndexOf('}', json.length - 2);
    if (secondLast > 0) {
      json = json.slice(0, secondLast + 1).replace(/,\s*$/, '') + ']';
      try {
        const parsed = JSON.parse(json);
        if (Array.isArray(parsed)) return parsed;
      } catch {
        // give up
      }
    }
  }
  return null;
}

const CHUNK_SIZE = 50; // rows per chunk for Excel/CSV
const CONCURRENCY = 2; // parallel API calls
const RATE_LIMIT_DELAY_MS = 2000; // 2s between batch launches
const MAX_RATE_LIMIT_RETRIES = 5; // max retries on 429

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callClaude(fileData, retryWithFixPrompt = false) {
  const client = new Anthropic();

  const userContent = retryWithFixPrompt
    ? buildUserPrompt(fileData) +
      '\n\nIMPORTANT: Your previous response was not valid JSON. You MUST return ONLY a valid JSON array — no markdown fences, no explanation, no text before or after the array.'
    : buildUserPrompt(fileData);

  const response = await client.messages.create({
    model: 'claude-haiku-4-5-20251001',
    max_tokens: 16000,
    system: SYSTEM_PROMPT,
    messages: [{ role: 'user', content: userContent }],
  });

  const text = response.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('');

  console.log('[AI] Raw response (first 500 chars):', text.substring(0, 500));
  console.log('[AI] Stop reason:', response.stop_reason);

  return parseAIResponse(text, response.stop_reason);
}

function isRateLimitError(err) {
  return err && (err.status === 429 || (err.message && err.message.includes('429')));
}

async function callClaudeWithRetry(fileData) {
  let lastError;

  for (let attempt = 0; attempt <= MAX_RATE_LIMIT_RETRIES; attempt++) {
    try {
      return await callClaude(fileData, attempt > 1); // use fix prompt after 2nd attempt
    } catch (err) {
      lastError = err;

      if (isRateLimitError(err) && attempt < MAX_RATE_LIMIT_RETRIES) {
        // Exponential backoff: 15s, 30s, 60s, 120s, 240s
        const backoff = Math.min(15000 * Math.pow(2, attempt), 240000);
        console.log(`[AI] Rate limited (attempt ${attempt + 1}/${MAX_RATE_LIMIT_RETRIES + 1}), waiting ${backoff / 1000}s...`);
        await sleep(backoff);
        continue;
      }

      // Non-rate-limit error on first attempt — try once more with fix prompt
      if (attempt === 0 && !isRateLimitError(err)) {
        console.error('[AI] First attempt failed:', err.message);
        try {
          return await callClaude(fileData, true);
        } catch (retryError) {
          lastError = retryError;
          if (isRateLimitError(retryError)) {
            // Fall through to rate limit retry loop
            continue;
          }
        }
      }

      break;
    }
  }

  throw new Error(`AI processing failed: ${lastError.message}`);
}

const PDF_CHUNK_CHARS = 5000; // ~5K chars per PDF chunk

function needsChunking(fileData) {
  if (Array.isArray(fileData.raw) && fileData.raw.length > CHUNK_SIZE) return true;
  if (typeof fileData.raw === 'string' && fileData.raw.length > PDF_CHUNK_CHARS) return true;
  return false;
}

function chunkArray(arr, size) {
  const chunks = [];
  for (let i = 0; i < arr.length; i += size) {
    chunks.push(arr.slice(i, i + size));
  }
  return chunks;
}

/**
 * Smart chunking: group rows by team, then pack teams into chunks
 * that stay under maxRows. Keeps entire teams together so the AI
 * gets full context for division/team/coach assignment.
 */
function chunkByTeam(rows, maxRows) {
  // Detect which columns likely represent team grouping
  const teamKey = detectTeamKey(rows);
  if (!teamKey) {
    console.log('[AI] Could not detect team column, falling back to fixed-size chunks');
    return chunkArray(rows, maxRows);
  }

  console.log(`[AI] Smart chunking by column(s): ${teamKey.join(' + ')}`);

  // Group rows by team key
  const groups = [];
  let currentKey = null;
  let currentGroup = [];

  for (const row of rows) {
    const key = teamKey.map((k) => (row[k] || '').toString().trim()).join('||');
    if (key !== currentKey && currentGroup.length > 0) {
      groups.push(currentGroup);
      currentGroup = [];
    }
    currentKey = key;
    currentGroup.push(row);
  }
  if (currentGroup.length > 0) groups.push(currentGroup);

  console.log(`[AI] Found ${groups.length} team groups (sizes: ${groups.map(g => g.length).join(', ')})`);

  // Pack groups into chunks, keeping teams together
  const chunks = [];
  let current = [];

  for (const group of groups) {
    // If a single team exceeds maxRows, it gets its own chunk(s)
    if (group.length > maxRows) {
      if (current.length > 0) {
        chunks.push(current);
        current = [];
      }
      // Split oversized team with fixed chunking
      const subChunks = chunkArray(group, maxRows);
      chunks.push(...subChunks);
      continue;
    }

    if (current.length + group.length > maxRows && current.length > 0) {
      chunks.push(current);
      current = [];
    }
    current.push(...group);
  }
  if (current.length > 0) chunks.push(current);

  return chunks;
}

/**
 * Heuristic to detect which column(s) represent team grouping.
 * Looks for columns where values repeat in contiguous blocks (team-like pattern).
 */
function detectTeamKey(rows) {
  if (rows.length === 0) return null;

  const keys = Object.keys(rows[0]);
  const candidates = [];

  for (const key of keys) {
    // Skip columns that look like names, emails, phones
    const keyLower = key.toLowerCase();
    if (keyLower.includes('email') || keyLower.includes('phone') || keyLower.includes('address')) continue;
    if (keyLower.includes('first') || keyLower.includes('last') || keyLower.includes('name') && keyLower.includes('player')) continue;

    // Count distinct values and contiguous blocks
    const values = rows.map((r) => (r[key] || '').toString().trim()).filter(Boolean);
    const distinct = new Set(values).size;
    if (distinct < 2 || distinct > rows.length * 0.5) continue; // too uniform or too unique

    // Count contiguous blocks (team-like = values repeat in blocks)
    let blocks = 1;
    for (let i = 1; i < values.length; i++) {
      if (values[i] !== values[i - 1]) blocks++;
    }

    // Good team column: distinct values ~= number of blocks (each value appears in one block)
    const blockRatio = blocks / distinct;
    if (blockRatio >= 0.8 && blockRatio <= 1.5 && distinct >= 3) {
      candidates.push({ key, distinct, blocks, blockRatio });
    }
  }

  if (candidates.length === 0) return null;

  // Prefer column with most distinct values (likely team name vs division)
  candidates.sort((a, b) => b.distinct - a.distinct);

  // If top candidate has a division-like companion, use both
  const teamCol = candidates[0];
  const divCol = candidates.find(
    (c) => c.key !== teamCol.key && c.distinct < teamCol.distinct
  );

  if (divCol) {
    return [divCol.key, teamCol.key];
  }
  return [teamCol.key];
}

function chunkText(text, maxChars) {
  const chunks = [];
  const lines = text.split('\n');
  let current = '';

  for (const line of lines) {
    if (current.length + line.length + 1 > maxChars && current.length > 0) {
      chunks.push(current);
      current = line;
    } else {
      current += (current ? '\n' : '') + line;
    }
  }
  if (current.length > 0) chunks.push(current);
  return chunks;
}

function detectDuplicates(records) {
  const keyMap = new Map();

  records.forEach((record, index) => {
    const key = [
      (record.division || '').toLowerCase().trim(),
      (record.team_name || '').toLowerCase().trim(),
      (record.first_name || '').toLowerCase().trim(),
      (record.last_name || '').toLowerCase().trim(),
    ].join('|');

    if (!keyMap.has(key)) {
      keyMap.set(key, []);
    }
    keyMap.get(key).push(index);
  });

  records.forEach((record, index) => {
    const key = [
      (record.division || '').toLowerCase().trim(),
      (record.team_name || '').toLowerCase().trim(),
      (record.first_name || '').toLowerCase().trim(),
      (record.last_name || '').toLowerCase().trim(),
    ].join('|');

    const group = keyMap.get(key);
    if (group.length > 1) {
      record.duplicate_flag = true;
      record.duplicate_of = group[0] === index ? group[1] : group[0];
    } else {
      record.duplicate_flag = false;
    }
  });
}

const CONFIDENCE_THRESHOLD = 0.75;

function flagLowConfidence(records) {
  for (const record of records) {
    const conf = record.confidence || {};
    record.needs_review =
      (conf.name || 0) < CONFIDENCE_THRESHOLD ||
      (conf.team || 0) < CONFIDENCE_THRESHOLD ||
      (conf.email || 0) < CONFIDENCE_THRESHOLD ||
      (conf.role || 0) < CONFIDENCE_THRESHOLD;
  }
}

function assembleGroupFields(records) {
  // Group records by division + team_name
  const teamMap = new Map();

  for (const record of records) {
    const key = `${(record.division || '').trim()}||${(record.team_name || '').trim()}`;
    if (!teamMap.has(key)) {
      teamMap.set(key, []);
    }
    teamMap.get(key).push(record);
  }

  for (const [, teamRecords] of teamMap) {
    const coaches = teamRecords.filter((r) => r.role === 'Coach');
    const division = teamRecords[0]?.division || '';
    const teamName = teamRecords[0]?.team_name || null;

    // Build coach string from last names
    const coachLastNames = coaches
      .map((c) => c.last_name || c.first_name || '')
      .filter(Boolean);
    const coachString = coachLastNames.join(' & ');

    // Build group
    let group = division;
    if (teamName) {
      group += ` - ${teamName}`;
    }
    if (coachString) {
      group += ` - ${coachString}`;
    }

    // Build teacher string with titles
    const teacherParts = coaches.map((c) => {
      const title = c.coach_title || 'Coach';
      const name = c.last_name || c.first_name || '';
      return name ? `${title} ${name}` : title;
    });
    const teacher = teacherParts.join(' & ');

    // Apply to all records on this team
    for (const record of teamRecords) {
      record.group = group;
      record.teacher = teacher;
      record.homeroom = division;
      record.custom_data_3 = group;
    }
  }
}

function addComputedFields(records, sourceFile, settings) {
  for (const record of records) {
    record.id = crypto.randomUUID();
    record.source_file = sourceFile;

    // Settings overrides
    if (settings.organization_name) {
      record.organization = settings.organization_name;
    }
    record.year = settings.year || new Date().getFullYear().toString();

    // Ensure computed fields exist even if assembleGroupFields didn't set them
    record.group = record.group || '';
    record.teacher = record.teacher || '';
    record.homeroom = record.homeroom || record.division || '';
    record.custom_data_3 = record.custom_data_3 || record.group || '';
    record.duplicate_flag = record.duplicate_flag || false;
    record.needs_review = record.needs_review || false;
  }
}

async function processRosterFile(fileData, settings, onChunkProgress) {
  const rawLength = typeof fileData.raw === 'string' ? fileData.raw.length : Array.isArray(fileData.raw) ? fileData.raw.length + ' rows' : typeof fileData.raw;
  console.log('[AI] Processing file:', fileData.name, 'type:', fileData.type, 'raw length:', rawLength);
  let records;

  if (needsChunking(fileData)) {
    let chunks;
    let chunkLabel;

    if (Array.isArray(fileData.raw)) {
      chunks = chunkByTeam(fileData.raw, CHUNK_SIZE);
      chunkLabel = `${fileData.raw.length} rows`;
    } else {
      chunks = chunkText(fileData.raw, PDF_CHUNK_CHARS);
      chunkLabel = `${fileData.raw.length} chars`;
    }

    console.log(`[AI] File has ${chunkLabel}, splitting into ${chunks.length} chunks (concurrency: ${CONCURRENCY})`);
    records = [];
    let completed = 0;
    const startTime = Date.now();

    // Process chunks in parallel batches
    for (let batchStart = 0; batchStart < chunks.length; batchStart += CONCURRENCY) {
      const batch = chunks.slice(batchStart, batchStart + CONCURRENCY);
      const batchIndices = batch.map((_, j) => batchStart + j);

      console.log(`[AI] Launching batch: chunks ${batchIndices.map(i => i + 1).join(', ')} of ${chunks.length}`);

      const batchPromises = batch.map(async (chunk, j) => {
        const i = batchStart + j;
        const chunkSize = Array.isArray(chunk) ? `${chunk.length} rows` : `${chunk.length} chars`;
        console.log(`[AI] Processing chunk ${i + 1}/${chunks.length} (${chunkSize})`);

        const chunkFileData = { ...fileData, raw: chunk };
        const chunkRecords = await callClaudeWithRetry(chunkFileData);
        console.log(`[AI] Chunk ${i + 1} returned ${chunkRecords.length} records`);

        completed++;
        const elapsed = Date.now() - startTime;
        const avgPerChunk = elapsed / completed;
        const remaining = Math.round((chunks.length - completed) * avgPerChunk / 1000);

        if (onChunkProgress) {
          onChunkProgress(completed, chunks.length, remaining);
        }

        return { index: i, records: chunkRecords };
      });

      const batchResults = await Promise.all(batchPromises);
      // Add results in order
      batchResults.sort((a, b) => a.index - b.index);
      for (const result of batchResults) {
        records.push(...result.records);
      }

      // Brief delay between batches (skip after last batch)
      if (batchStart + CONCURRENCY < chunks.length) {
        console.log(`[AI] Waiting ${RATE_LIMIT_DELAY_MS / 1000}s between batches...`);
        await sleep(RATE_LIMIT_DELAY_MS);
      }
    }
  } else {
    records = await callClaudeWithRetry(fileData);
    console.log('[AI] Claude returned', records.length, 'records');
  }

  // Post-processing pipeline
  detectDuplicates(records);
  flagLowConfidence(records);
  assembleGroupFields(records);
  addComputedFields(records, fileData.name, settings);

  return records;
}

function checkApiKey() {
  return !!process.env.ANTHROPIC_API_KEY;
}

module.exports = { processRosterFile, checkApiKey };
