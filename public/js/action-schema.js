/* Zajednička shema radnji koje AI smije predložiti (aplikacija, vanjski AI preko Markdowna i MCP poslužitelj).
   Bez ovisnosti o pregledniku: uvozi je i Cloudflare Worker (functions/api/mcp.js). */
export const VKINDS = ["vaccine", "flea", "deworm", "collar", "visit", "med", "surgery", "test", "doc"];
export const RKINDS = ["feed", "walk", "train", "vet", "med", "groom", "custom"];
export const ACTION_TYPES = ["note", "reminder", "health", "medication", "weight", "profile", "focus"];
export const PROFILE_KEYS = ["allergies", "conditions", "vet", "chip", "passport", "insurance", "color"];
export const SECTIONS = ["profile", "training", "health", "food", "walks", "journal", "reminders"];

const date = {type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "YYYY-MM-DD"};
const time = {type: "string", pattern: "^\\d{1,2}:\\d{2}$", description: "HH:MM (24 h)"};
/* JSON Schema jedne radnje (za MCP alat propose_actions) */
export const ACTION_SCHEMA = {
  type: "object",
  required: ["type"],
  properties: {
    type: {type: "string", enum: ACTION_TYPES, description: "note = journal note; reminder = app notification + calendar; health = vet record (vaccination, parasite treatment, check-up, test result, document); medication = course of treatment with reminders; weight; profile = allergies, conditions, vet, microchip…; focus = training skills for this week"},
    date, due: Object.assign({}, date, {description: "Next due / valid until (health)"}), from: Object.assign({}, date, {description: "First day (reminder, medication)"}), until: Object.assign({}, date, {description: "Last day (reminder, medication)"}),
    time, times: {type: "array", items: time, maxItems: 6, description: "Times of day (medication)"},
    days: {type: "array", items: {type: "integer", minimum: 0, maximum: 6}, description: "Weekdays, 0 = Monday; omit for every day"},
    title: {type: "string", maxLength: 120}, text: {type: "string", maxLength: 2000, description: "Journal note text"},
    kind: {type: "string", description: `health: ${VKINDS.join("|")}; reminder: ${RKINDS.join("|")}`},
    dose: {type: "string", maxLength: 120}, product: {type: "string", maxLength: 120}, batch: {type: "string", maxLength: 60}, clinic: {type: "string", maxLength: 120},
    notes: {type: "string", maxLength: 1000}, note: {type: "string", maxLength: 300},
    kg: {type: "number", minimum: 0.3, maximum: 150}, bcs: {type: "integer", minimum: 1, maximum: 9},
    skills: {type: "array", items: {type: "string"}, maxItems: 4, description: "Skill ids (focus) from get_dog_data training section"},
    allergies: {type: "string"}, conditions: {type: "string"}, vet: {type: "string"}, chip: {type: "string"}, passport: {type: "string"}, insurance: {type: "string"}, color: {type: "string"}
  }
};
/* gruba provjera na poslužitelju (aplikacija svaku radnju ponovno detaljno provjeri prije pregleda) */
export function roughCheck(actions) {
  if (!Array.isArray(actions)) return {ok: [], bad: 0};
  const ok = actions.filter(a => a && typeof a === "object" && ACTION_TYPES.includes(a.type)).slice(0, 40);
  return {ok, bad: actions.length - ok.length};
}
