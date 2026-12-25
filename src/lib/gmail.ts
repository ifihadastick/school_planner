import { draftsFromParsedEmail, parseSchoolEmail } from "@/lib/openrouter/parse";
import { loadOpenRouterSettings } from "@/lib/openrouter-settings";
import { loadGmailSettings } from "@/lib/gmail-settings";
import { toPlainText } from "@/lib/plain";
import { hasReadMail, ingestMail, rememberReadMail } from "@/lib/store";

const SCOPE = "https://www.googleapis.com/auth/gmail.readonly";
const TOKEN_KEY = "school-planner-gmail-token";
const STATE_KEY = "school-planner-gmail-state";
const PENDING_KEY = "school-planner-gmail-pending";

type GmailHeader = { name?: string; value?: string };
type GmailPart = {
  mimeType?: string;
  body?: { data?: string };
  parts?: GmailPart[];
  headers?: GmailHeader[];
};

let cachedToken: { value: string; until: number } | null = null;

function decodeBase64Url(data: string) {
  const normalized = data.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}

function textFromPart(part: GmailPart | undefined): string {
  if (!part) return "";
  if (part.mimeType === "text/plain" && part.body?.data) return toPlainText(decodeBase64Url(part.body.data));
  if (part.parts?.length) {
    const plain = part.parts.map((child) => textFromPart(child)).find((value) => value.trim());
    if (plain) return plain;
    const html = part.parts.find((child) => child.mimeType === "text/html" && child.body?.data);
    if (html?.body?.data) return toPlainText(decodeBase64Url(html.body.data));
  }
  if (part.mimeType === "text/html" && part.body?.data) return toPlainText(decodeBase64Url(part.body.data));
  return "";
}

function header(headers: GmailHeader[] | undefined, name: string) {
  return headers?.find((entry) => entry.name?.toLowerCase() === name)?.value ?? "";
}

async function gmailError(response: Response) {
  try {
    const body = (await response.json()) as { error?: { message?: string } };
    return new Error(body.error?.message || `Gmail returned ${response.status}`);
  } catch {
    return new Error(`Gmail returned ${response.status}`);
  }
}

async function gmailGet<T>(token: string, path: string) {
  const response = await fetch(`https://gmail.googleapis.com/gmail/v1/users/me/${path}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (response.status === 401) {
    clearGmailToken();
    throw new Error("Gmail access expired. Check mail again to reconnect.");
  }
  if (!response.ok) throw await gmailError(response);
  return (await response.json()) as T;
}

export function gmailRedirectUri() {
  const path = window.location.pathname.replace(/\/(calendar|filtered|settings)\/?$/, "/");
  const root = path.endsWith("/") ? path : `${path}/`;
  return `${window.location.origin}${root}`;
}

function readStoredToken() {
  if (cachedToken && cachedToken.until > Date.now()) return cachedToken.value;
  try {
    const raw = window.sessionStorage.getItem(TOKEN_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { value?: string; until?: number };
    if (!parsed.value || !parsed.until || parsed.until <= Date.now()) {
      window.sessionStorage.removeItem(TOKEN_KEY);
      return null;
    }
    cachedToken = { value: parsed.value, until: parsed.until };
    return parsed.value;
  } catch {
    window.sessionStorage.removeItem(TOKEN_KEY);
    return null;
  }
}

function storeToken(value: string, expiresIn: number) {
  cachedToken = { value, until: Date.now() + Math.max(60, expiresIn - 60) * 1000 };
  window.sessionStorage.setItem(TOKEN_KEY, JSON.stringify(cachedToken));
}

function clearGmailToken() {
  cachedToken = null;
  window.sessionStorage.removeItem(TOKEN_KEY);
}

function clearAuthFromUrl() {
  const url = new URL(window.location.href);
  url.hash = "";
  url.searchParams.delete("error");
  url.searchParams.delete("state");
  window.history.replaceState(null, "", `${url.pathname}${url.search}`);
}

export function takeGmailRedirect() {
  const hash = new URLSearchParams(window.location.hash.startsWith("#") ? window.location.hash.slice(1) : "");
  const query = new URLSearchParams(window.location.search);
  const error = hash.get("error") || query.get("error");
  const token = hash.get("access_token");
  const state = hash.get("state") || query.get("state");
  if (!error && !token) return null;

  const expected = window.sessionStorage.getItem(STATE_KEY);
  const expiresIn = Number(hash.get("expires_in") || "3600");
  clearAuthFromUrl();
  window.sessionStorage.removeItem(STATE_KEY);

  if (error) {
    window.sessionStorage.removeItem(PENDING_KEY);
    return { error: error === "access_denied" ? "Gmail access was cancelled." : "Could not connect Gmail." };
  }
  if (!token || !expected || state !== expected) {
    window.sessionStorage.removeItem(PENDING_KEY);
    return { error: "Google sign-in did not finish. Check mail again." };
  }

  storeToken(token, Number.isFinite(expiresIn) ? expiresIn : 3600);
  return { token };
}

export function hasPendingGmailCheck() {
  return window.sessionStorage.getItem(PENDING_KEY) === "1";
}

export function clearPendingGmailCheck() {
  window.sessionStorage.removeItem(PENDING_KEY);
}

export function requestGmailToken(clientId: string) {
  const stored = readStoredToken();
  if (stored) return Promise.resolve(stored);

  const state = crypto.randomUUID();
  window.sessionStorage.setItem(STATE_KEY, state);
  window.sessionStorage.setItem(PENDING_KEY, "1");
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: gmailRedirectUri(),
    response_type: "token",
    scope: SCOPE,
    include_granted_scopes: "true",
    state,
  });
  window.location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`);
  return new Promise<string>(() => {});
}

export async function checkLabeledMail(
  clientId: string,
  labelName: string,
  onProgress?: (done: number, total: number) => void,
) {
  const openrouter = loadOpenRouterSettings();
  if (!openrouter.apiKey) throw new Error("Add an OpenRouter API key in Settings before checking mail.");
  const token = await requestGmailToken(clientId);
  const labels = await gmailGet<{ labels?: { id?: string; name?: string }[] }>(token, "labels");
  const label = labels.labels?.find((entry) => entry.name?.toLowerCase() === labelName.toLowerCase());
  if (!label?.id) {
    throw new Error(`Create a Gmail label named ${labelName}, then filter school mail onto it.`);
  }

  const batchSize = loadGmailSettings().batchSize;
  const pending: string[] = [];
  let skipped = 0;
  let pageToken = "";
  let more = false;

  function alreadyRead(id: string) {
    if (!hasReadMail(id, id)) return false;
    rememberReadMail(id);
    return true;
  }

  do {
    const query = new URLSearchParams({
      labelIds: label.id,
      maxResults: "100",
      q: "newer_than:21d",
    });
    if (pageToken) query.set("pageToken", pageToken);
    const listed = await gmailGet<{ messages?: { id?: string }[]; nextPageToken?: string }>(
      token,
      `messages?${query.toString()}`,
    );
    const ids = (listed.messages ?? []).map((message) => message.id).filter((id): id is string => Boolean(id));
    for (const [index, id] of ids.entries()) {
      if (alreadyRead(id)) {
        skipped += 1;
        continue;
      }
      pending.push(id);
      if (pending.length >= batchSize) {
        const restUnseen = ids.slice(index + 1).some((later) => !hasReadMail(later, later));
        more = restUnseen || Boolean(listed.nextPageToken);
        break;
      }
    }
    pageToken = pending.length >= batchSize ? "" : (listed.nextPageToken ?? "");
  } while (pageToken);

  let added = 0;
  let discarded = 0;

  for (const [index, id] of pending.entries()) {
    if (alreadyRead(id)) {
      skipped += 1;
      continue;
    }
    onProgress?.(index + 1, pending.length);
    const message = await gmailGet<{ id?: string; internalDate?: string; payload?: GmailPart }>(
      token,
      `messages/${encodeURIComponent(id)}?format=full`,
    );
    const sent = message.internalDate ? new Date(Number(message.internalDate)) : null;
    const sentOn =
      sent && !Number.isNaN(sent.getTime())
        ? new Intl.DateTimeFormat("en-CA", {
            timeZone: "America/Chicago",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
          }).format(sent)
        : null;
    const mail = {
      subject: header(message.payload?.headers, "subject") || "(no subject)",
      from: header(message.payload?.headers, "from"),
      body: textFromPart(message.payload).slice(0, 8000),
      sentOn,
    };
    if (alreadyRead(id)) {
      skipped += 1;
      continue;
    }
    const parsed = await parseSchoolEmail(
      `Subject: ${mail.subject}\nFrom: ${mail.from}\nDate: ${mail.sentOn ?? ""}\n\n${mail.body}`,
      openrouter.apiKey,
      openrouter.model,
    );
    const result = ingestMail(id, mail, id, draftsFromParsedEmail(parsed));
    added += result.added;
    discarded += result.discarded;
  }

  clearPendingGmailCheck();
  return {
    added,
    discarded,
    skipped,
    scanned: pending.length,
    more,
  };
}
