/** Opt-in local voice evidence. No paths or destinations are supplied by IPC. */
import { app } from 'electron';
import { createHash } from 'node:crypto';
import * as fs from 'node:fs';
import * as fsp from 'node:fs/promises';
import * as path from 'node:path';
import type { LocalCaptureOptions, LocalCaptureSnapshot, LocalCaptureEvent } from '../../types/voice';
import { forEachSequential } from '../../utils/forEachSequential';
import { ENGINE_IDENTITY_MISSING, validateEngineIdentity } from './runtimeIdentity';

export const CAPTURE_LIMITS = { audioBytes: 4 * 1024 * 1024, journalBytes: 16 * 1024 * 1024,
  eventBytes: 128 * 1024, events: 5000, records: 64 };
export const CAPTURE_MISSING = ['model.loaded_instance_identity', 'engine.native_binary_identity',
  'engine.effective_generation_defaults', 'code.runtime_fingerprints', 'renderer.delivery_ack', 'editor.effects'];
const UNEXPOSED_NATIVE_SETTINGS = ['engine.compute_backend', 'engine.thread_count', 'engine.sampling_strategy',
  'engine.beam_size', 'engine.temperature_schedule', 'engine.decoder_thresholds', 'engine.context_settings'];
export const isDetectedLanguage = (value: unknown): value is string => typeof value === 'string' && /^[a-z]{2,3}$/.test(value);
function compareCanonicalKeys(left: string, right: string): number {
  if (left === right) return 0;
  return left < right ? -1 : 1;
}
export function canonical(value: unknown): string {
  return JSON.stringify(value, (_key, item) => item && typeof item === 'object' && !Array.isArray(item)
    // The journal hash format uses UTF-16 code unit order across all locales.
    ? Object.fromEntries(Object.keys(item).toSorted(compareCanonicalKeys)
      .map((key) => [key, item[key]])) : item);
}
export const captureHash = (value: Buffer | string): string => 'sha256:' + createHash('sha256').update(value).digest('hex');
export function captureId(id: string): string {
  if (typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/.test(id)) throw new Error('Invalid local capture ID');
  return id;
}
async function directory(dir: string, create = false): Promise<void> {
  if (create) await fsp.mkdir(dir, { recursive: true, mode: 0o700 });
  const stat = await fsp.lstat(dir);
  if (!stat.isDirectory() || stat.isSymbolicLink() ||
      (process.platform !== 'win32' && (stat.mode & 0o077) !== 0)) throw new Error('Local capture storage is not private');
}
interface CaptureStat {
  isFile(): boolean; isSymbolicLink(): boolean; nlink: number; size: number; mode: number; ino: number; dev: number;
}
function assertPrivateFile(stat: CaptureStat, limit: number): void {
  if (!stat.isFile() || stat.isSymbolicLink() || stat.nlink !== 1 || stat.size > limit ||
      (process.platform !== 'win32' && (stat.mode & 0o077) !== 0)) throw new Error('Invalid local capture file');
}
function assertUnchangedFile(opened: CaptureStat, stat: CaptureStat): void {
  if (opened.ino !== stat.ino || opened.dev !== stat.dev || opened.nlink !== 1 || !opened.isFile()) throw new Error('Local capture file changed');
}
async function readPrivate(file: string, limit: number): Promise<Buffer> {
  const stat = await fsp.lstat(file);
  assertPrivateFile(stat, limit);
  const handle = await fsp.open(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
  try {
    assertUnchangedFile(await handle.stat(), stat);
    const bytes = Buffer.alloc(stat.size);
    async function fill(offset: number): Promise<void> {
      if (offset >= bytes.length) return;
      const { bytesRead } = await handle.read(bytes, offset, bytes.length - offset, offset);
      if (!bytesRead) throw new Error('Local capture file was truncated');
      await fill(offset + bytesRead);
    }
    await fill(0);
    return bytes;
  } finally { await handle.close(); }
}
async function syncDirectory(dir: string): Promise<void> {
  if (process.platform === 'win32') return;
  const handle = await fsp.open(dir, fs.constants.O_RDONLY | fs.constants.O_DIRECTORY | fs.constants.O_NOFOLLOW);
  try { await handle.sync(); } finally { await handle.close(); }
}
async function writePrivate(file: string, body: Buffer): Promise<void> {
  const handle = await fsp.open(file, 'wx', 0o600);
  try { await handle.writeFile(body); await handle.sync(); } finally { await handle.close(); }
  await syncDirectory(path.dirname(file));
}

export class CaptureWriter {
  private readonly events: LocalCaptureEvent[] = [];
  private bytes = 0;
  private inputBytes = 0;
  private readonly inputs: { hash: string; size: number }[] = [];
  private tail = Promise.resolve();
  failed = false;
  private closed = false;
  private closing?: Promise<void>;
  constructor(readonly options: LocalCaptureOptions, private readonly dir: string, private readonly finished: () => void) {}
  private queue<T>(operation: () => Promise<T>): Promise<T> {
    const next = this.tail.then(() => {
      if (this.failed || this.closed) throw new Error('Local capture is unconfirmed');
      return operation();
    });
    this.tail = next.then((): undefined => undefined, () => { this.failed = true; this.finished(); });
    return next;
  }
  private async append(eventType: string, payload: Record<string, unknown>): Promise<void> {
    const base = { sequence: this.events.length + 1, occurredAt: new Date().toISOString(), eventType, payload,
      previousHash: this.events.at(-1)?.contentHash ?? null };
    const event: LocalCaptureEvent = { ...base, contentHash: captureHash(canonical(base)) };
    const bytes = Buffer.from(canonical(event) + '\n');
    if (bytes.length > CAPTURE_LIMITS.eventBytes || this.bytes + bytes.length > CAPTURE_LIMITS.journalBytes || this.events.length >= CAPTURE_LIMITS.events) throw new Error('Local capture limit exceeded');
    const file = path.join(this.dir, 'events.jsonl');
    const handle = await fsp.open(file, fs.constants.O_WRONLY | fs.constants.O_APPEND | fs.constants.O_NOFOLLOW);
    try {
      const stat = await handle.stat();
      if (!stat.isFile() || stat.nlink !== 1 || stat.size !== this.bytes ||
          (process.platform !== 'win32' && (stat.mode & 0o077) !== 0)) throw new Error('Local capture journal changed');
      await handle.writeFile(bytes); await handle.sync();
      this.bytes += bytes.length; this.events.push(event);
    } finally { await handle.close(); }
  }
  event(type: string, payload: Record<string, unknown>): Promise<void> { return this.queue(() => this.append(type, payload)); }
  input(sequence: number, body: Buffer): Promise<boolean> {
    return this.queue(async () => {
      const hash = captureHash(body); const previous = this.inputs[sequence - 1];
      if (previous) {
        if (previous.hash !== hash || previous.size !== body.length) throw new Error('Local capture input conflict');
        return false;
      }
      if (!Number.isSafeInteger(sequence) || sequence !== this.inputs.length + 1 || sequence > 4096 ||
          !body.length || body.length > 256 * 1024 || this.inputBytes + body.length > CAPTURE_LIMITS.audioBytes) throw new Error('Local capture input limit or order exceeded');
      await writePrivate(path.join(this.dir, `input-${sequence}.bin`), body);
      await this.append('source.observed', { sequence, sha256: hash, size: body.length,
        totalBytes: this.inputBytes + body.length, delivery: 'captured_before_processing' });
      this.inputs.push({ hash, size: body.length }); this.inputBytes += body.length;
      return true;
    });
  }
  close(status: 'completed' | 'cancelled' | 'failed', reason: string): Promise<void> {
    if (this.closing !== undefined) return this.closing;
    this.closing = this.queue(async () => {
      if (this.events.some((event) => event.eventType === 'session.closed')) return;
      await this.append('session.closed', { status, reason }); this.closed = true; this.finished();
    });
    return this.closing;
  }
}

function hasValidJournalEventShape(event: LocalCaptureEvent): boolean {
  return typeof event.eventType === 'string' && Boolean(event.payload) && typeof event.payload === 'object' && !Array.isArray(event.payload) &&
    typeof event.occurredAt === 'string' && Number.isFinite(Date.parse(event.occurredAt));
}

function readJournal(raw: Buffer) {
  const lines = raw.toString('utf8').split('\n'); const torn = lines.pop() !== '';
  const events: LocalCaptureEvent[] = []; let previous: string | null = null;
  for (const line of lines) {
    if (Buffer.byteLength(line) > CAPTURE_LIMITS.eventBytes || events.length >= CAPTURE_LIMITS.events) throw new Error('Local capture event limit exceeded');
    const event = JSON.parse(line) as LocalCaptureEvent;
    const { contentHash, ...base } = event;
    if (!hasValidJournalEventShape(event) || event.sequence !== events.length + 1 || event.previousHash !== previous || captureHash(canonical(base)) !== contentHash) throw new Error('Local capture integrity differs');
    events.push(event); previous = contentHash;
  }
  return { events, torn };
}

async function readArtifacts(dir: string, events: LocalCaptureEvent[]) {
  const artifacts: LocalCaptureSnapshot['artifacts'] = {};
  let bytes = 0; let count = 0;
  const observed = events.filter(event => event.eventType === 'source.observed');
  await forEachSequential(observed, async (event) => {
    const value = event.payload;
    if (value.sequence !== ++count || count > 4096 || typeof value.size !== 'number' || value.size > 256 * 1024) throw new Error('Local capture input order differs');
    const body = await readPrivate(path.join(dir, `input-${count}.bin`), 256 * 1024);
    bytes += body.length;
    if (!body.length || body.length !== value.size || captureHash(body) !== value.sha256 || bytes !== value.totalBytes || bytes > CAPTURE_LIMITS.audioBytes) throw new Error('Local capture audio differs');
    artifacts[String(count)] = { sha256: value.sha256, size: body.length, base64: body.toString('base64') };
  });
  return artifacts;
}

interface CaptureCall {
  final: boolean;
  nativeRequested: boolean;
  detailRequested: boolean;
  completed?: string;
  modelInstanceId?: string;
  sent?: boolean;
}

function captureCallInputMatches(
  input: Record<string, unknown> | null | undefined,
  audio: Buffer,
  observed: Buffer[],
): boolean {
  if (input?.sha256 !== captureHash(audio)) return false;
  return input.bytes === audio.length && input.chunks === observed.length;
}

function checkCallStarted(calls: Map<number, CaptureCall>, value: Record<string, unknown>, observed: Buffer[]) {
  const input = value.input as Record<string, unknown> | null | undefined;
  const audio = Buffer.concat(observed);
  if (value.index !== calls.size + 1 || calls.size >= 128 || typeof value.final !== 'boolean' ||
      value.nativeRequested !== (audio.length > 0) || !captureCallInputMatches(input, audio, observed)) throw new Error('Local capture call input differs');
  const parameters = value.parameters as Record<string, unknown> | undefined;
  const detailRequested = parameters?.format === 'detail';
  if (parameters && Object.hasOwn(parameters, 'format') && (!detailRequested || !value.nativeRequested)) {
    throw new Error('Local capture result format differs');
  }
  calls.set(value.index as number, { final: value.final, nativeRequested: value.nativeRequested, detailRequested });
}

function completeCall(calls: Map<number, CaptureCall>, value: Record<string, unknown>): CaptureCall {
  const call = calls.get(value.index as number);
  if (!call || call.completed !== undefined || call.final !== value.final || typeof value.text !== 'string' ||
      Buffer.byteLength(value.text) > 16 * 1024) throw new Error('Local capture call result differs');
  call.completed = value.text;
  return call;
}

function checkDetectedLanguage(call: CaptureCall, value: Record<string, unknown>) {
  if (Object.hasOwn(value, 'detectedLanguage') !== call.detailRequested ||
      (call.detailRequested && (value.nativeInvoked !== true || (value.detectedLanguage !== null && !isDetectedLanguage(value.detectedLanguage))))) {
    throw new Error('Local capture detected language differs');
  }
}

function checkCallCompleted(calls: Map<number, CaptureCall>, value: Record<string, unknown>) {
  const call = completeCall(calls, value);
  checkDetectedLanguage(call, value);
  if (Object.hasOwn(value, 'modelInstanceId')) {
    if (!call.nativeRequested || value.nativeInvoked !== true) throw new Error('Local capture model identity has no native call');
    call.modelInstanceId = captureId(value.modelInstanceId as string);
  }
}

function checkOutputSent(calls: Map<number, CaptureCall>, value: Record<string, unknown>) {
  const call = calls.get(value.index as number);
  if (call?.completed === undefined || call.sent || call.final !== value.final ||
      value.textSha256 !== captureHash(call.completed)) throw new Error('Local capture output differs');
  call.sent = true;
}

function checkCalls(events: LocalCaptureEvent[], artifacts: LocalCaptureSnapshot['artifacts']) {
  const calls = new Map<number, CaptureCall>();
  const observed: Buffer[] = [];
  for (const event of events) {
    const value = event.payload;
    if (event.eventType === 'source.observed') {
      if (typeof value.sequence !== 'number') throw new Error('Local capture input order differs');
      observed.push(Buffer.from(artifacts[value.sequence].base64, 'base64'));
    }
    if (event.eventType === 'call.started') checkCallStarted(calls, value, observed);
    if (event.eventType === 'call.completed') checkCallCompleted(calls, value);
    if (event.eventType === 'output.sent') checkOutputSent(calls, value);
  }
  return calls;
}

function terminalStatus(events: LocalCaptureEvent[], calls: Map<number, CaptureCall>) {
  const closed = events.filter((event) => event.eventType === 'session.closed');
  if (closed.length > 1 || (closed.length && events.at(-1) !== closed[0])) throw new Error('Local capture terminal order differs');
  const status = closed[0]?.payload.status;
  if (status !== undefined && status !== 'completed' && status !== 'cancelled' && status !== 'failed') throw new Error('Invalid local capture state');
  if (status === 'completed' && ![...calls.values()].some((call) => call.final && call.sent)) throw new Error('Local capture final is unconfirmed');
  return { status: status as LocalCaptureSnapshot["status"] | undefined, closed: closed.length > 0 };
}

function resolveEngineMissing(events: LocalCaptureEvent[]): string[] {
  const identities = events.filter((event) => event.eventType === 'engine.observed');
  if (identities.length > 1 || (identities.length && identities[0].sequence !== 2)) throw new Error('Local capture engine identity order differs');
  if (identities.length) validateEngineIdentity(identities[0].payload);
  return identities.length ? [...CAPTURE_MISSING.filter((item) => item !== 'engine.native_binary_identity'), ...ENGINE_IDENTITY_MISSING] : [...CAPTURE_MISSING];
}

function appendNativeMissingEvidence(missing: string[], calls: Map<number, CaptureCall>): void {
  const nativeCalls = [...calls.values()].filter((call) => call.nativeRequested);
  if (nativeCalls.length && nativeCalls.every((call) => call.modelInstanceId !== undefined)) {
    missing.splice(missing.indexOf('model.loaded_instance_identity'), 1);
  }
  if (nativeCalls.some((call) => call.detailRequested)) missing.push(...UNEXPOSED_NATIVE_SETTINGS);
}

function appendUnfinishedCalls(missing: string[], events: LocalCaptureEvent[], calls: Map<number, CaptureCall>): void {
  const started = events.filter((event) => event.eventType === 'call.started');
  for (const event of started) {
    const index = event.payload.index;
    if (typeof index === 'number' && calls.get(index)?.completed === undefined) missing.push(`call.${index}.finish`);
  }
}

function missingEvidence(
  events: LocalCaptureEvent[], calls: Map<number, CaptureCall>, torn: boolean, closed: boolean,
): string[] {
  const missing = resolveEngineMissing(events);
  appendNativeMissingEvidence(missing, calls);
  if (torn) missing.push('capture.torn_tail');
  if (!closed) missing.push('capture.terminal_unconfirmed');
  appendUnfinishedCalls(missing, events, calls);
  return missing;
}

function assertLocalCaptureOpenAllowed(options: LocalCaptureOptions): void {
  if (options.consent !== 'granted' || options.purpose !== 'evaluation' || !['audio/wav', 'audio/webm', 'audio/webm;codecs=opus', 'audio/ogg', 'audio/ogg;codecs=opus'].includes(options.mediaType)) throw new Error('Local capture consent required');
  if (options.requestHash !== undefined && !/^sha256:[0-9a-f]{64}$/.test(options.requestHash)) throw new Error('Invalid capture request hash');
}

async function probeLocalCaptureDirectory(dir: string): Promise<void> {
  try { await fsp.lstat(dir); }
  catch (error) { if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error; }
}

async function assertLocalCaptureCapacity(root: string, id: string): Promise<void> {
  const names = await fsp.readdir(root);
  if (!names.includes(id) && names.filter((name) => /^[0-9a-f-]{36}$/.test(name)).length >= CAPTURE_LIMITS.records) throw new Error('Local capture storage is full');
}

export class LocalCaptureStore {
  private readonly live = new Set<string>();
  constructor(private readonly root: () => string) {}
  async open(options: LocalCaptureOptions, identity: Record<string, unknown>): Promise<{ claimed: boolean; writer?: CaptureWriter; status: LocalCaptureSnapshot['status'] }> {
    assertLocalCaptureOpenAllowed(options);
    const id = captureId(options.requestId);
    await directory(this.root(), true);
    const dir = path.join(this.root(), id);
    await probeLocalCaptureDirectory(dir);
    await assertLocalCaptureCapacity(this.root(), id);
    try { await fsp.mkdir(dir, { mode: 0o700 }); }
    catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      const capture = await this.read(id);
      if (canonical(capture.capture) !== canonical(options)) throw new Error('Local capture identity conflicts', { cause: error });
      return { claimed: false, status: capture.status };
    }
    await syncDirectory(this.root());
    await writePrivate(path.join(dir, 'events.jsonl'), Buffer.alloc(0));
    this.live.add(id);
    const writer = new CaptureWriter(options, dir, () => this.live.delete(id));
    await writer.event('session.accepted', { capture: options, identity, missing: CAPTURE_MISSING });
    return { claimed: true, writer, status: 'running' };
  }
  async lookup(requestId: string): Promise<LocalCaptureSnapshot | null> {
    const id = captureId(requestId);
    for (const dir of [this.root(), path.join(this.root(), id)]) {
      try {
        await directory(dir);
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
        throw error;
      }
    }
    return this.read(id);
  }
  async read(requestId: string): Promise<LocalCaptureSnapshot> {
    const id = captureId(requestId); await directory(this.root());
    const dir = path.join(this.root(), id); await directory(dir);
    const raw = await readPrivate(path.join(dir, 'events.jsonl'), CAPTURE_LIMITS.journalBytes);
    const { events, torn } = readJournal(raw);
    const capture = events[0]?.payload.capture as LocalCaptureOptions | undefined;
    if (events[0]?.eventType !== 'session.accepted' || capture?.requestId !== id || capture.consent !== 'granted' || capture.purpose !== 'evaluation') throw new Error('Local capture authorization is unconfirmed');
    const artifacts = await readArtifacts(dir, events);
    const calls = checkCalls(events, artifacts);
    const { status, closed } = terminalStatus(events, calls);
    const missing = missingEvidence(events, calls, torn, closed);
    const unfinishedStatus = this.live.has(id) ? 'running' : 'interrupted';
    const snapshot: LocalCaptureSnapshot = {
      schemaVersion: 'voice-local-capture/1', requestId: id, capture,
      status: torn ? 'interrupted' : status ?? unfinishedStatus,
      events, artifacts, missing,
    };
    snapshot.manifestHash = captureHash(canonical(snapshot));
    return snapshot;
  }
}
export const localCaptureStore = new LocalCaptureStore(() => path.join(app.getPath('userData'), 'evaluation', 'voice'));
