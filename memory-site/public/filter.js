// First check of visitors' words. Runs in the browser and again on the server.
// Whatever passes still waits for a person to approve it.
const BAD = /\b(f+u+c+k\w*|sh[i1]t\w*|c[u]nt\w*|b[i1]tch\w*|assh[o0]le\w*|n[i1]gg\w*|f[a4]gg?[o0]t\w*|r[e3]tard\w*|whore\w*|slut\w*|kys|rot in hell|burn in hell|heil|nazi\w*|casino|viagra|crypto|bitcoin|porn\w*)\b/i;
export const MAX = 400;
export const norm = s => s.normalize("NFD").replace(/\p{M}/gu, "").replace(/[’']/g, "").toLowerCase();
export function checkName(name) { // whose window a visitor asks for
  const t = name.trim();
  return !/\p{L}{2}/u.test(t) || t.length < 3 ? "Write a name." : t.length > 60 ? "Keep the name under 60 characters." : check(t);
}
export function check(text, name = "") {
  const t = text.trim(), all = `${name} ${t}`;
  if (t.length < 3) return "Write at least a few words.";
  if (t.length > MAX) return `Keep it under ${MAX} characters.`;
  if (name.trim().length > 40) return "Keep the name under 40 characters.";
  if (/https?:|www\.|\b[\w-]+\.(com|net|org|ru|io|xyz|info|me|co|shop|top)\b/i.test(all)) return "Remove the link. Links are not allowed here.";
  if (/\S+@\S+|@\w{2,}|(?:\d[\s().-]*){8,}/.test(all)) return "Remove contact details: emails, phone numbers and handles.";
  if (BAD.test(all)) return "Some of these words are not allowed here. Please rephrase.";
  if (/(.)\1{6,}/u.test(t)) return "Remove the repeated characters.";
  const letters = t.replace(/[^\p{L}]/gu, "");
  if (letters.length > 20 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()) return "Please turn off caps lock.";
  return "";
}
