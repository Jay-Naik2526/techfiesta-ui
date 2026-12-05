import { useSyncExternalStore } from "react";
import { sanitize } from "./avatar.js";

/* Sign-in for the front end only. Accounts live in this browser's localStorage, so it is a stand-in for the real backend:
   every function here is async and returns { ok, error, field } so swapping in real API calls later changes this file only.
   Passwords are salted and hashed (SHA-256) before being stored; that is a placeholder, not real account security. */
const USERS = "tf-users", SESSION = "tf-session", PASSES = "tf-passes";
const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k) || "null") ?? d; } catch { return d; } };
const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage off: the session lasts for this visit only */ } };

let users = read(USERS, []);
let sessionId = read(SESSION, null);
let snapshot = users.find((u) => u.id === sessionId) || null;
const subs = new Set();
const publish = () => { snapshot = users.find((u) => u.id === sessionId) || null; subs.forEach((f) => f()); };
const publicUser = ({ pw, salt, ...u }) => u;
let view = snapshot && publicUser(snapshot);
const refresh = () => { publish(); view = snapshot && publicUser(snapshot); subs.forEach((f) => f()); };

export const useAuth = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => view);
export const getUser = () => view;

async function hash(pw, salt) {
  const data = new TextEncoder().encode(salt + pw);
  if (globalThis.crypto?.subtle) return [...new Uint8Array(await crypto.subtle.digest("SHA-256", data))].map((b) => b.toString(16).padStart(2, "0")).join("");
  let h = 2166136261; for (const b of data) { h ^= b; h = Math.imul(h, 16777619); } return String(h >>> 0);   // plain-http fallback
}
const newSalt = () => Array.from(crypto.getRandomValues(new Uint8Array(8)), (b) => b.toString(16).padStart(2, "0")).join("");

/* ─── validation shared by sign up and profile ─── */
export const campusOf = (u) => (u.campus === "Other" ? u.campusOther || "Other" : u.campus);
export function validateProfile(v) {
  const e = {};
  if (v.name.trim().length < 2) e.name = "Your full name, please.";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.email.trim())) e.email = "That email doesn’t look right.";
  if (!/^[6-9]\d{9}$/.test(v.phone.replace(/\D/g, "").slice(-10))) e.phone = "A 10-digit Indian mobile number.";
  if (!/^\d{8,12}$/.test(v.sap.trim())) e.sap = "Your SAP ID: 8 to 12 digits, numbers only.";
  if (!v.campus) e.campus = "Which campus are you from?";
  if (v.campus === "Other" && v.campusOther.trim().length < 2) e.campusOther = "Tell us which campus or college.";
  if (!v.year) e.year = "Pick your year.";
  return e;
}
export const validatePassword = (pw) => (pw.length < 8 ? "At least 8 characters." : null);

const clean = (v) => ({ name: v.name.trim(), email: v.email.trim().toLowerCase(), phone: v.phone.replace(/\D/g, "").slice(-10), sap: v.sap.trim(), campus: v.campus, campusOther: v.campus === "Other" ? v.campusOther.trim() : "", program: (v.program || "").trim(), year: v.year });
const taken = (v, selfId) => {
  const c = clean(v);
  if (users.some((u) => u.id !== selfId && u.email === c.email)) return { field: "email", error: "An account with this email already exists." };
  if (users.some((u) => u.id !== selfId && u.sap === c.sap)) return { field: "sap", error: "That SAP ID already has an account." };
  return null;
};

/* ─── actions ─── */
export async function signUp(v, password) {
  const t = taken(v); if (t) return { ok: false, ...t };
  const salt = newSalt();
  const user = { id: "u" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), ...clean(v), salt, pw: await hash(password, salt), createdAt: Date.now() };
  users = [...users, user]; sessionId = user.id; write(USERS, users); write(SESSION, sessionId); refresh();
  return { ok: true };
}

export async function logIn(id, password) {
  const key = id.trim().toLowerCase();
  const u = users.find((x) => x.email === key || x.sap === key);
  if (!u || (await hash(password, u.salt)) !== u.pw) return { ok: false, field: "password", error: "That email, SAP ID or password isn’t right." };
  sessionId = u.id; write(SESSION, sessionId); refresh();
  return { ok: true };
}

export function logOut() { sessionId = null; write(SESSION, null); refresh(); }

export async function updateProfile(v) {
  const me = users.find((u) => u.id === sessionId); if (!me) return { ok: false, error: "Not signed in." };
  const t = taken(v, me.id); if (t) return { ok: false, ...t };
  users = users.map((u) => (u.id === me.id ? { ...u, ...clean(v) } : u)); write(USERS, users); refresh();
  return { ok: true };
}

export function updateAvatar(cfg) {
  const me = users.find((u) => u.id === sessionId); if (!me) return { ok: false, error: "Not signed in." };
  const avatar = sanitize(cfg);
  users = users.map((u) => (u.id === me.id ? { ...u, avatar } : u)); write(USERS, users); refresh();
  return { ok: true };
}

export async function changePassword(current, next) {
  const me = users.find((u) => u.id === sessionId); if (!me) return { ok: false, error: "Not signed in." };
  if ((await hash(current, me.salt)) !== me.pw) return { ok: false, field: "current", error: "That isn’t your current password." };
  const salt = newSalt(); const pw = await hash(next, salt);
  users = users.map((u) => (u.id === me.id ? { ...u, salt, pw } : u)); write(USERS, users); refresh();
  return { ok: true };
}

/* registration passes, kept per account */
export const getPasses = (userId) => read(PASSES, {})[userId] || [];
export function addPass(userId, pass) { const all = read(PASSES, {}); all[userId] = [pass, ...(all[userId] || [])]; write(PASSES, all); }

/* only follow ?next= to a path inside this site */
export const safeNext = (params, fallback = "/events") => { const n = params.get("next") || ""; return n.startsWith("/") && !n.startsWith("//") ? n : fallback; };
