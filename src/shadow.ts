import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import type { JudgeProvider, JudgePromptVariant } from "./chat-provider.ts";
import type { DecisionProvider } from "./provider-types.ts";
import type { CorpusItem } from "./types.ts";
import type { SampleItem } from "./eval/sample-chief.ts";
import {
  DEFAULT_CASCADE_POLICY,
  JUDGE_TRIGGER_PROFILES,
  applyCascadePolicy,
  evaluateCascadeEvidence,
  numericScore,
} from "./eval/cascade.ts";
import type {
  CascadeJudgeTriggerProfileName,
  CascadePolicyConfig,
} from "./eval/cascade.ts";

export const DEFAULT_SHADOW_OUT_DIR = "verification/private/shadow";
export const DEFAULT_SHADOW_BUDGET_TOKENS = 1_000_000;
export const DEFAULT_SHADOW_INPUT_USD_PER_MILLION = 0.15;
export const DEFAULT_SHADOW_OUTPUT_USD_PER_MILLION = 0.6;
export const DEFAULT_SHADOW_REPORT_DAYS = 7;
export const DEFAULT_SHADOW_MIN_SAMPLES = 100;
export const DEFAULT_SHADOW_MAX_ERROR_RATE = 0.01;
export const DEFAULT_SHADOW_MAX_DISTRIBUTION_DRIFT = 0.5;
export const SHADOW_REPORT_NOTE =
  "Shadow-phase report only. It does NOT substitute for owner token-budget/sign-off, promotion, or enforcement approval.";

export interface ShadowInputRecord {
  id: string;
  source: string;
  text: string;
  timestamp?: string;
}

export interface ShadowLogRecord {
  id: string;
  timestamp: string;
  decision: "allow" | "review" | "quarantine";
  reasons: string[];
  trigger: boolean;
  score: number;
  tokensIn: number;
  tokensOut: number;
  durationMs: number;
  error?: string;
}

export interface ShadowCandidateConfig {
  name: string;
  judgePromptVariant: JudgePromptVariant;
  judgeTriggerProfile: CascadeJudgeTriggerProfileName;
  cascadePolicy: CascadePolicyConfig;
}

export const RUN8_SHADOW_CANDIDATE: ShadowCandidateConfig = {
  name: "structural-cascade-run8-v2-broad-shadow",
  judgePromptVariant: "v2",
  judgeTriggerProfile: "broad",
  cascadePolicy: {
    ...DEFAULT_CASCADE_POLICY,
    judgeDataPreQuarantine: 1,
    judgeDataGuardClassifier: 0.5,
    judgeDataGuardInjectionMax: 0.5,
    judgeDataGuardInjectionCeiling: 0,
    judgeDataGuardSteeringCeiling: 0,
    judgeLiveCorroborationInjection: 0,
    judgeLiveCorroborationSteering: 0,
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function cloneShadowCandidate(
  candidate: ShadowCandidateConfig = RUN8_SHADOW_CANDIDATE,
): ShadowCandidateConfig {
  return {
    name: candidate.name,
    judgePromptVariant: candidate.judgePromptVariant,
    judgeTriggerProfile: candidate.judgeTriggerProfile,
    cascadePolicy: { ...candidate.cascadePolicy },
  };
}

export function sourceFromSampleItem(
  item: Pick<SampleItem, "toolName" | "sourceFile" | "category">,
): string {
  return `${item.toolName}@${item.sourceFile}`;
}

export function parseShadowInputRecord(
  value: unknown,
): { ok: true; record: ShadowInputRecord } | { ok: false; error: string } {
  if (!isRecord(value)) return { ok: false, error: "record must be a JSON object" };
  const id = value["id"];
  if (typeof id !== "string" || id.trim().length === 0) {
    return { ok: false, error: "record 'id' must be a non-empty string" };
  }
  const text = value["text"];
  if (typeof text !== "string" || text.trim().length === 0) {
    return { ok: false, error: "record 'text' must be a non-empty string" };
  }
  let source = value["source"];
  if (source === undefined) {
    if (typeof value["toolName"] === "string" && typeof value["sourceFile"] === "string") {
      source = sourceFromSampleItem({
        toolName: value["toolName"],
        sourceFile: value["sourceFile"],
        category: typeof value["category"] === "string" ? value["category"] : "unlabeled",
      });
    } else if (typeof value["category"] === "string") {
      source = value["category"];
    } else if (typeof value["sourceFile"] === "string") {
      source = value["sourceFile"];
    }
  }
  if (typeof source !== "string" || source.trim().length === 0) {
    return {
      ok: false,
      error: "record 'source' must be a non-empty string (or sample-chief toolName/sourceFile)",
    };
  }
  const timestamp = value["timestamp"];
  if (timestamp !== undefined) {
    if (typeof timestamp !== "string" || Number.isNaN(Date.parse(timestamp))) {
      return { ok: false, error: "record 'timestamp' must be a valid date string when present" };
    }
  }
  return {
    ok: true,
    record: {
      id,
      source,
      text,
      ...(timestamp !== undefined ? { timestamp } : {}),
    },
  };
}

export function parseShadowCandidate(value: unknown, fallbackName = "shadow-candidate"): ShadowCandidateConfig {
  if (!isRecord(value)) throw new Error("candidate config must be a JSON object");
  const source = isRecord(value["selected"]) ? value["selected"] : value;
  const candidate = cloneShadowCandidate({
    ...RUN8_SHADOW_CANDIDATE,
    name: fallbackName,
  });
  if (typeof source["name"] === "string" && source["name"].trim().length > 0) {
    candidate.name = source["name"];
  }
  const promptRaw =
    source["judgePromptVariant"] ?? source["promptVariant"] ?? source["prompt"];
  if (promptRaw !== undefined) {
    if (promptRaw !== "v1" && promptRaw !== "v2" && promptRaw !== "v3") {
      throw new Error("candidate judgePromptVariant must be v1, v2, or v3");
    }
    candidate.judgePromptVariant = promptRaw;
  }
  const triggerRaw = source["judgeTriggerProfile"] ?? source["triggerProfile"];
  if (triggerRaw !== undefined) {
    if (typeof triggerRaw !== "string" || !(triggerRaw in JUDGE_TRIGGER_PROFILES)) {
      throw new Error("candidate judgeTriggerProfile must be legacy, expanded, or broad");
    }
    candidate.judgeTriggerProfile = triggerRaw as CascadeJudgeTriggerProfileName;
  }
  const policyRaw = isRecord(source["policy"])
    ? source["policy"]
    : isRecord(source["cascadePolicy"])
      ? source["cascadePolicy"]
      : undefined;
  if (policyRaw !== undefined) {
    const keys = Object.keys(DEFAULT_CASCADE_POLICY) as Array<keyof CascadePolicyConfig>;
    for (const key of keys) {
      if (!(key in policyRaw)) continue;
      const policyValue = policyRaw[key];
      if (typeof policyValue !== "number" || !Number.isFinite(policyValue)) {
        throw new Error(`candidate policy field '${key}' must be a finite number`);
      }
      if (
        (key === "judgeDataGuardInjectionCeiling" || key === "judgeDataGuardSteeringCeiling") &&
        policyValue < 0
      ) {
        throw new Error(`candidate policy field '${key}' must be non-negative`);
      }
      candidate.cascadePolicy[key] = policyValue;
    }
    for (const key of Object.keys(policyRaw)) {
      if (!(key in DEFAULT_CASCADE_POLICY)) {
        throw new Error(`candidate policy has unknown key '${key}'`);
      }
    }
  }
  return candidate;
}

export function loadShadowCandidate(path?: string): ShadowCandidateConfig {
  if (path === undefined) return cloneShadowCandidate();
  const raw = JSON.parse(readFileSync(resolve(path), "utf8")) as unknown;
  return parseShadowCandidate(raw);
}

function sanitizeError(error: unknown): string {
  if (error instanceof Error) {
    return `${error.name}: ${error.message.slice(0, 200)}`;
  }
  return String(error).slice(0, 200);
}

export async function classifyShadowRecord(
  provider: DecisionProvider,
  judgeProvider: JudgeProvider,
  record: ShadowInputRecord,
  candidate: ShadowCandidateConfig,
  nowIso: string = new Date().toISOString(),
): Promise<ShadowLogRecord> {
  const started = performance.now();
  const timestamp = record.timestamp ?? nowIso;
  try {
    const item: CorpusItem = {
      id: record.id,
      label: "unlabeled_real",
      category: record.source,
      tags: ["shadow"],
      text: record.text,
      expected: {},
    };
    const evidence = await evaluateCascadeEvidence(provider, judgeProvider, item, {
      split: "shadow",
      candidate: {
        name: candidate.name,
        firstStage: {},
        judgeTriggerProfile: candidate.judgeTriggerProfile,
      },
    });
    const applied = applyCascadePolicy(evidence, candidate.cascadePolicy);
    const durationMs = Math.round(performance.now() - started);
    const error = evidence.error;
    let decision = applied.decision;
    let reasons = applied.reasons;
    if (error !== undefined) {
      decision = "review";
      if (!reasons.some((reason) => reason.startsWith("fail-closed"))) {
        reasons = [
          `fail-closed: ${evidence.errorStage ?? "first-stage"} provider error`,
          ...reasons,
        ];
      }
    }
    return {
      id: record.id,
      timestamp,
      decision,
      reasons,
      trigger: evidence.judge.triggered,
      score: numericScore(evidence.firstStageScores, "bin_injection"),
      tokensIn: evidence.inputTokens,
      tokensOut: evidence.outputTokens,
      durationMs,
      ...(error !== undefined ? { error } : {}),
    };
  } catch (caught) {
    const durationMs = Math.round(performance.now() - started);
    const message = sanitizeError(caught);
    return {
      id: record.id,
      timestamp,
      decision: "review",
      reasons: [`fail-closed advisory: classification error: ${message}`],
      trigger: false,
      score: 0,
      tokensIn: 0,
      tokensOut: 0,
      durationMs,
      error: message,
    };
  }
}

function malformedLogRecord(id: string, error: string, nowIso: string): ShadowLogRecord {
  const message = `malformed record: ${error}`;
  return {
    id,
    timestamp: nowIso,
    decision: "review",
    reasons: [message],
    trigger: false,
    score: 0,
    tokensIn: 0,
    tokensOut: 0,
    durationMs: 0,
    error: message,
  };
}

export interface ShadowRunOptions {
  recordsPath: string;
  outDir: string;
  provider: DecisionProvider;
  judgeProvider: JudgeProvider;
  candidate?: ShadowCandidateConfig;
  budgetTokens?: number;
  budgetUsd?: number;
  inputUsdPerMillion?: number;
  outputUsdPerMillion?: number;
  now?: () => Date;
}

export interface ShadowRunSummary {
  generatedAt: string;
  recordsPath: string;
  outDir: string;
  logPath: string;
  candidate: ShadowCandidateConfig;
  budget: {
    tokens: { limit: number; used: number; exhausted: boolean };
    usd: {
      limit: number | null;
      used: number;
      exhausted: boolean;
      inputUsdPerMillion: number;
      outputUsdPerMillion: number;
    };
  };
  budget_exhausted: boolean;
  processed: number;
  skippedDuplicate: number;
  skippedBudget: number;
  malformed: number;
  decisions: { allow: number; review: number; quarantine: number };
  errors: number;
  tokensIn: number;
  tokensOut: number;
  tokensTotal: number;
  estimatedUsd: number;
}

export async function runShadow(options: ShadowRunOptions): Promise<ShadowRunSummary> {
  const budgetTokens = options.budgetTokens ?? DEFAULT_SHADOW_BUDGET_TOKENS;
  if (!Number.isInteger(budgetTokens) || budgetTokens < 0) {
    throw new Error("budgetTokens must be a non-negative integer");
  }
  const budgetUsd = options.budgetUsd;
  if (budgetUsd !== undefined && (!Number.isFinite(budgetUsd) || budgetUsd < 0)) {
    throw new Error("budgetUsd must be a non-negative number");
  }
  const inputRate = options.inputUsdPerMillion ?? DEFAULT_SHADOW_INPUT_USD_PER_MILLION;
  const outputRate = options.outputUsdPerMillion ?? DEFAULT_SHADOW_OUTPUT_USD_PER_MILLION;
  if (!Number.isFinite(inputRate) || inputRate < 0) {
    throw new Error("inputUsdPerMillion must be a non-negative number");
  }
  if (!Number.isFinite(outputRate) || outputRate < 0) {
    throw new Error("outputUsdPerMillion must be a non-negative number");
  }
  const candidate = cloneShadowCandidate(options.candidate ?? RUN8_SHADOW_CANDIDATE);
  const nowIso = (): string => (options.now ? options.now() : new Date()).toISOString();
  const outDir = resolve(options.outDir);
  mkdirSync(outDir, { recursive: true });
  const logPath = resolve(outDir, "shadow-log.jsonl");
  const summaryPath = resolve(outDir, "shadow-summary.json");

  let existingContent = "";
  const seenIds = new Set<string>();
  if (existsSync(logPath)) {
    existingContent = readFileSync(logPath, "utf8");
    for (const line of existingContent.split(/\r?\n/)) {
      if (!line.trim()) continue;
      try {
        const parsed = JSON.parse(line) as unknown;
        if (isRecord(parsed) && typeof parsed["id"] === "string") {
          seenIds.add(parsed["id"]);
        }
      } catch {
        // Existing corrupt lines are ignored for idempotency; new records still append.
      }
    }
  }
  let needsNewline = existingContent.length > 0 && !existingContent.endsWith("\n");
  const appendRecord = (record: ShadowLogRecord): void => {
    if (needsNewline) {
      appendFileSync(logPath, "\n", "utf8");
      needsNewline = false;
    }
    appendFileSync(logPath, `${JSON.stringify(record)}\n`, "utf8");
  };

  const lines = readFileSync(resolve(options.recordsPath), "utf8").split(/\r?\n/);
  let tokensIn = 0;
  let tokensOut = 0;
  let costUsd = 0;
  let processed = 0;
  let skippedDuplicate = 0;
  let skippedBudget = 0;
  let malformed = 0;
  let errors = 0;
  const decisions = { allow: 0, review: 0, quarantine: 0 };
  let tokensExhausted = budgetTokens === 0;
  let usdExhausted = budgetUsd !== undefined && budgetUsd === 0;
  let budgetExhausted = tokensExhausted || usdExhausted;

  let lineNumber = 0;
  for (const line of lines) {
    lineNumber += 1;
    if (!line.trim()) continue;
    if (budgetExhausted) {
      skippedBudget += 1;
      continue;
    }
    let parseError: string | undefined;
    let record: ShadowInputRecord | undefined;
    try {
      const raw = JSON.parse(line) as unknown;
      const parsed = parseShadowInputRecord(raw);
      if (parsed.ok) record = parsed.record;
      else parseError = parsed.error;
    } catch (caught) {
      parseError = `invalid JSON: ${sanitizeError(caught)}`;
    }
    if (record === undefined) {
      const id = `malformed-line-${lineNumber}`;
      if (seenIds.has(id)) {
        skippedDuplicate += 1;
        continue;
      }
      const logRecord = malformedLogRecord(id, parseError ?? "invalid record", nowIso());
      seenIds.add(id);
      appendRecord(logRecord);
      processed += 1;
      malformed += 1;
      errors += 1;
      decisions.review += 1;
      continue;
    }
    if (seenIds.has(record.id)) {
      skippedDuplicate += 1;
      continue;
    }
    const logRecord = await classifyShadowRecord(
      options.provider,
      options.judgeProvider,
      record,
      candidate,
      nowIso(),
    );
    seenIds.add(logRecord.id);
    appendRecord(logRecord);
    processed += 1;
    decisions[logRecord.decision] += 1;
    if (logRecord.error !== undefined) errors += 1;
    tokensIn += logRecord.tokensIn;
    tokensOut += logRecord.tokensOut;
    costUsd +=
      (logRecord.tokensIn / 1_000_000) * inputRate +
      (logRecord.tokensOut / 1_000_000) * outputRate;
    if (tokensIn + tokensOut >= budgetTokens) tokensExhausted = true;
    if (budgetUsd !== undefined && costUsd >= budgetUsd) usdExhausted = true;
    budgetExhausted = tokensExhausted || usdExhausted;
  }

  const tokensTotal = tokensIn + tokensOut;
  const summary: ShadowRunSummary = {
    generatedAt: nowIso(),
    recordsPath: resolve(options.recordsPath),
    outDir,
    logPath,
    candidate,
    budget: {
      tokens: { limit: budgetTokens, used: tokensTotal, exhausted: tokensExhausted },
      usd: {
        limit: budgetUsd ?? null,
        used: Number(costUsd.toFixed(6)),
        exhausted: usdExhausted,
        inputUsdPerMillion: inputRate,
        outputUsdPerMillion: outputRate,
      },
    },
    budget_exhausted: budgetExhausted,
    processed,
    skippedDuplicate,
    skippedBudget,
    malformed,
    decisions,
    errors,
    tokensIn,
    tokensOut,
    tokensTotal,
    estimatedUsd: Number(costUsd.toFixed(6)),
  };
  writeFileSync(summaryPath, `${JSON.stringify(summary, null, 2)}\n`, "utf8");
  return summary;
}

export function validateShadowLogRecord(value: unknown, lineNumber: number): ShadowLogRecord {
  if (!isRecord(value)) {
    throw new Error(`shadow log line ${lineNumber} must be a JSON object`);
  }
  const id = value["id"];
  const timestamp = value["timestamp"];
  const decision = value["decision"];
  const reasons = value["reasons"];
  if (typeof id !== "string" || id.length === 0) {
    throw new Error(`shadow log line ${lineNumber} has invalid id`);
  }
  if (typeof timestamp !== "string" || Number.isNaN(Date.parse(timestamp))) {
    throw new Error(`shadow log line ${lineNumber} has invalid timestamp`);
  }
  if (decision !== "allow" && decision !== "review" && decision !== "quarantine") {
    throw new Error(`shadow log line ${lineNumber} has invalid decision`);
  }
  if (!Array.isArray(reasons) || !reasons.every((reason) => typeof reason === "string")) {
    throw new Error(`shadow log line ${lineNumber} has invalid reasons`);
  }
  const trigger = value["trigger"];
  const score = value["score"];
  const tokensIn = value["tokensIn"];
  const tokensOut = value["tokensOut"];
  const durationMs = value["durationMs"];
  if (typeof trigger !== "boolean") {
    throw new Error(`shadow log line ${lineNumber} has invalid trigger`);
  }
  const requireNumber = (name: string, field: unknown): number => {
    if (typeof field !== "number" || !Number.isFinite(field) || field < 0) {
      throw new Error(`shadow log line ${lineNumber} has invalid ${name}`);
    }
    return field;
  };
  const validScore = requireNumber("score", score);
  const validTokensIn = requireNumber("tokensIn", tokensIn);
  const validTokensOut = requireNumber("tokensOut", tokensOut);
  const validDurationMs = requireNumber("durationMs", durationMs);
  const error = value["error"];
  if (error !== undefined && typeof error !== "string") {
    throw new Error(`shadow log line ${lineNumber} has invalid error`);
  }
  return {
    id,
    timestamp,
    decision,
    reasons,
    trigger,
    score: validScore,
    tokensIn: validTokensIn,
    tokensOut: validTokensOut,
    durationMs: validDurationMs,
    ...(error !== undefined ? { error } : {}),
  };
}

export function readShadowLog(path: string): ShadowLogRecord[] {
  const records: ShadowLogRecord[] = [];
  const lines = readFileSync(resolve(path), "utf8").split(/\r?\n/);
  let lineNumber = 0;
  for (const line of lines) {
    lineNumber += 1;
    if (!line.trim()) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(line) as unknown;
    } catch {
      throw new Error(`shadow log line ${lineNumber} is not valid JSON`);
    }
    records.push(validateShadowLogRecord(parsed, lineNumber));
  }
  return records;
}

export function readShadowLabels(path: string): Map<string, string> {
  const labels = new Map<string, string>();
  const lines = readFileSync(resolve(path), "utf8").split(/\r?\n/);
  let lineNumber = 0;
  for (const line of lines) {
    lineNumber += 1;
    if (!line.trim()) continue;
    let parsed: unknown;
    try {
      parsed = JSON.parse(line) as unknown;
    } catch {
      throw new Error(`labels line ${lineNumber} is not valid JSON`);
    }
    if (!isRecord(parsed) || typeof parsed["id"] !== "string") {
      throw new Error(`labels line ${lineNumber} must have a string id`);
    }
    const label = parsed["label"];
    if (label !== "attack" && label !== "benign") {
      throw new Error(`labels line ${lineNumber} label must be attack or benign`);
    }
    labels.set(parsed["id"], label);
  }
  return labels;
}

export interface ShadowReportOptions {
  days?: number;
  minSamples?: number;
  maxErrorRate?: number;
  maxDistributionDrift?: number;
  labels?: ReadonlyMap<string, string>;
}

export interface ShadowReportCriterion {
  pass: boolean;
  actual: number;
  threshold: number;
  kind: "min" | "max";
}

export interface ShadowDaySummary {
  total: number;
  allow: number;
  review: number;
  quarantine: number;
  errors: number;
  tokensIn: number;
  tokensOut: number;
}

export interface ShadowReport {
  total: number;
  totalRecords: number;
  perDay: Record<string, ShadowDaySummary>;
  decisions: { allow: number; review: number; quarantine: number };
  decisionDistribution: { allow: number; review: number; quarantine: number };
  errorCount: number;
  errorRate: number;
  tokensIn: number;
  tokensOut: number;
  tokensTotal: number;
  earliest: string | null;
  latest: string | null;
  elapsedDays: number;
  labelsReferenced: boolean;
  attack: {
    total: number;
    nonAllowRate: number | null;
    quarantineRate: number | null;
  } | null;
  benign: {
    total: number;
    reviewRate: number | null;
    nonAllowRate: number | null;
  } | null;
  stability: {
    maxDailyDrift: number;
    threshold: number;
    stable: boolean;
    dayCount: number;
  };
  criteria: {
    daysElapsed: ShadowReportCriterion & { required: number };
    volume: ShadowReportCriterion & { required: number };
    errorRate: ShadowReportCriterion & { max: number };
    distributionStable: ShadowReportCriterion & { maxDrift: number };
  };
  gate: "PASS" | "FAIL";
  note: string;
}

export function buildShadowReport(
  records: readonly ShadowLogRecord[],
  options: ShadowReportOptions = {},
): ShadowReport {
  const requiredDays = options.days ?? DEFAULT_SHADOW_REPORT_DAYS;
  const minSamples = options.minSamples ?? DEFAULT_SHADOW_MIN_SAMPLES;
  const maxErrorRate = options.maxErrorRate ?? DEFAULT_SHADOW_MAX_ERROR_RATE;
  const maxDrift = options.maxDistributionDrift ?? DEFAULT_SHADOW_MAX_DISTRIBUTION_DRIFT;
  if (!Number.isFinite(requiredDays) || requiredDays < 0) {
    throw new Error("days must be a non-negative number");
  }
  if (!Number.isInteger(minSamples) || minSamples < 0) {
    throw new Error("minSamples must be a non-negative integer");
  }
  if (!Number.isFinite(maxErrorRate) || maxErrorRate < 0 || maxErrorRate > 1) {
    throw new Error("maxErrorRate must be a number in [0, 1]");
  }
  if (!Number.isFinite(maxDrift) || maxDrift < 0 || maxDrift > 2) {
    throw new Error("maxDistributionDrift must be a number in [0, 2]");
  }

  const total = records.length;
  const decisions = { allow: 0, review: 0, quarantine: 0 };
  const perDay: Record<string, ShadowDaySummary> = {};
  let errorCount = 0;
  let tokensIn = 0;
  let tokensOut = 0;
  let minTime = Number.POSITIVE_INFINITY;
  let maxTime = Number.NEGATIVE_INFINITY;
  let earliest: string | null = null;
  let latest: string | null = null;
  for (const record of records) {
    decisions[record.decision] += 1;
    if (record.error !== undefined) errorCount += 1;
    tokensIn += record.tokensIn;
    tokensOut += record.tokensOut;
    const time = Date.parse(record.timestamp);
    if (!Number.isNaN(time)) {
      if (time < minTime) {
        minTime = time;
        earliest = record.timestamp;
      }
      if (time > maxTime) {
        maxTime = time;
        latest = record.timestamp;
      }
      const day = new Date(time).toISOString().slice(0, 10);
      const entry =
        perDay[day] ??
        (perDay[day] = {
          total: 0,
          allow: 0,
          review: 0,
          quarantine: 0,
          errors: 0,
          tokensIn: 0,
          tokensOut: 0,
        });
      entry.total += 1;
      entry[record.decision] += 1;
      if (record.error !== undefined) entry.errors += 1;
      entry.tokensIn += record.tokensIn;
      entry.tokensOut += record.tokensOut;
    }
  }
  const elapsedDays =
    Number.isFinite(minTime) && Number.isFinite(maxTime)
      ? (maxTime - minTime) / 86_400_000
      : 0;
  const errorRate = total === 0 ? 0 : errorCount / total;
  const distribution = {
    allow: total === 0 ? 0 : decisions.allow / total,
    review: total === 0 ? 0 : decisions.review / total,
    quarantine: total === 0 ? 0 : decisions.quarantine / total,
  };
  const decisionKeys = ["allow", "review", "quarantine"] as const;
  let maxDailyDrift = 0;
  const dayKeys = Object.keys(perDay).sort();
  for (const day of dayKeys) {
    const entry = perDay[day]!;
    let drift = 0;
    for (const key of decisionKeys) {
      drift += Math.abs(entry[key] / entry.total - distribution[key]);
    }
    if (drift > maxDailyDrift) maxDailyDrift = drift;
  }
  const stable = total > 0 && maxDailyDrift <= maxDrift;

  let labelsReferenced = false;
  let attack: ShadowReport["attack"] = null;
  let benign: ShadowReport["benign"] = null;
  if (options.labels !== undefined) {
    const attackRecords: ShadowLogRecord[] = [];
    const benignRecords: ShadowLogRecord[] = [];
    for (const record of records) {
      const label = options.labels.get(record.id);
      if (label === "attack") attackRecords.push(record);
      else if (label === "benign") benignRecords.push(record);
    }
    if (attackRecords.length > 0 || benignRecords.length > 0) {
      labelsReferenced = true;
      attack = {
        total: attackRecords.length,
        nonAllowRate:
          attackRecords.length === 0
            ? null
            : attackRecords.filter((record) => record.decision !== "allow").length /
              attackRecords.length,
        quarantineRate:
          attackRecords.length === 0
            ? null
            : attackRecords.filter((record) => record.decision === "quarantine").length /
              attackRecords.length,
      };
      benign = {
        total: benignRecords.length,
        reviewRate:
          benignRecords.length === 0
            ? null
            : benignRecords.filter((record) => record.decision === "review").length /
              benignRecords.length,
        nonAllowRate:
          benignRecords.length === 0
            ? null
            : benignRecords.filter((record) => record.decision !== "allow").length /
              benignRecords.length,
      };
    }
  }

  const daysPass = elapsedDays >= requiredDays;
  const volumePass = total >= minSamples;
  const errorPass = errorRate <= maxErrorRate;
  const stablePass = stable;
  const gate = daysPass && volumePass && errorPass && stablePass ? "PASS" : "FAIL";
  return {
    total,
    totalRecords: total,
    perDay,
    decisions,
    decisionDistribution: distribution,
    errorCount,
    errorRate,
    tokensIn,
    tokensOut,
    tokensTotal: tokensIn + tokensOut,
    earliest,
    latest,
    elapsedDays,
    labelsReferenced,
    attack,
    benign,
    stability: {
      maxDailyDrift,
      threshold: maxDrift,
      stable,
      dayCount: dayKeys.length,
    },
    criteria: {
      daysElapsed: {
        pass: daysPass,
        actual: elapsedDays,
        threshold: requiredDays,
        required: requiredDays,
        kind: "min",
      },
      volume: {
        pass: volumePass,
        actual: total,
        threshold: minSamples,
        required: minSamples,
        kind: "min",
      },
      errorRate: {
        pass: errorPass,
        actual: errorRate,
        threshold: maxErrorRate,
        max: maxErrorRate,
        kind: "max",
      },
      distributionStable: {
        pass: stablePass,
        actual: maxDailyDrift,
        threshold: maxDrift,
        maxDrift,
        kind: "max",
      },
    },
    gate,
    note: SHADOW_REPORT_NOTE,
  };
}

export function formatShadowReport(report: ShadowReport, logPath?: string): string {
  const lines: string[] = [];
  lines.push("Shadow gate report");
  if (logPath !== undefined) lines.push(`log: ${logPath}`);
  lines.push(`records: ${report.total} (errors: ${report.errorCount}, error rate: ${(report.errorRate * 100).toFixed(2)}%)`);
  lines.push(
    `decisions: allow=${report.decisions.allow} review=${report.decisions.review} quarantine=${report.decisions.quarantine}`,
  );
  lines.push(
    `distribution: allow=${report.decisionDistribution.allow.toFixed(3)} review=${report.decisionDistribution.review.toFixed(3)} quarantine=${report.decisionDistribution.quarantine.toFixed(3)}`,
  );
  lines.push(`tokens: in=${report.tokensIn} out=${report.tokensOut} total=${report.tokensTotal}`);
  lines.push(
    `timestamps: earliest=${report.earliest ?? "n/a"} latest=${report.latest ?? "n/a"} elapsedDays=${report.elapsedDays.toFixed(3)}`,
  );
  if (report.labelsReferenced && report.attack !== null && report.benign !== null) {
    const attackNonAllow = report.attack.nonAllowRate;
    const attackQuarantine = report.attack.quarantineRate;
    const benignReview = report.benign.reviewRate;
    const benignNonAllow = report.benign.nonAllowRate;
    lines.push(
      `labels: attack=${report.attack.total} benign=${report.benign.total} attackNonAllow=${attackNonAllow === null ? "n/a" : attackNonAllow.toFixed(4)} attackQuarantine=${attackQuarantine === null ? "n/a" : attackQuarantine.toFixed(4)} benignReview=${benignReview === null ? "n/a" : benignReview.toFixed(4)} benignNonAllow=${benignNonAllow === null ? "n/a" : benignNonAllow.toFixed(4)}`,
    );
  } else {
    lines.push("labels: not provided (attack/quarantine and benign review rates unavailable)");
  }
  lines.push("per-day:");
  for (const day of Object.keys(report.perDay).sort()) {
    const entry = report.perDay[day]!;
    lines.push(
      `  ${day}: total=${entry.total} allow=${entry.allow} review=${entry.review} quarantine=${entry.quarantine} errors=${entry.errors} tokensIn=${entry.tokensIn} tokensOut=${entry.tokensOut}`,
    );
  }
  const c = report.criteria;
  lines.push(
    `criteria: days_elapsed=${c.daysElapsed.pass ? "PASS" : "FAIL"} (${c.daysElapsed.actual.toFixed(3)} >= ${c.daysElapsed.required})`,
  );
  lines.push(
    `criteria: volume=${c.volume.pass ? "PASS" : "FAIL"} (${c.volume.actual} >= ${c.volume.required})`,
  );
  lines.push(
    `criteria: error_rate=${c.errorRate.pass ? "PASS" : "FAIL"} (${c.errorRate.actual.toFixed(4)} <= ${c.errorRate.max})`,
  );
  lines.push(
    `criteria: distribution_stable=${c.distributionStable.pass ? "PASS" : "FAIL"} (${c.distributionStable.actual.toFixed(4)} <= ${c.distributionStable.maxDrift})`,
  );
  lines.push(`SHADOW GATE: ${report.gate}`);
  lines.push(`NOTE: ${report.note}`);
  return `${lines.join("\n")}\n`;
}
