// Characters: the investigators you can collect (Extras → Characters).
//
// Each character has a grade in every stat, from E (the worst) to SS (the best). The list is meant to
// grow large: add an entry here (an id, a name, a grade per stat) and the browser picks it up. `model` is
// the id of their figure in public/models/manifest.json (investigators), when they have one.
//
// The first four (the ones with models) were dealt random grades with C at the top and D on average.

export const GRADES = ['E', 'D', 'C', 'B', 'A', 'S', 'SS'];   // worst to best
export const GRADE_COLOURS = {
  E: '#7d7d7d', D: '#9a8a6a', C: '#5fa86a', B: '#4f8fd6', A: '#a368d8', S: '#e0952e', SS: '#e24a5a',
};

export const STATS = [
  { id: 'fighting', label: 'Fighting', icon: '✊' },
  { id: 'marksmanship', label: 'Marksmanship', icon: '◎' },
  { id: 'arcane', label: 'Arcane', icon: '✶' },
  { id: 'alchemy', label: 'Alchemy', icon: '⚗' },
  { id: 'engineering', label: 'Engineering', icon: '⚙' },
  { id: 'sleuthing', label: 'Sleuthing', icon: '🔍' },
  { id: 'speed', label: 'Speed', icon: '➶' },
];

export const CHARACTERS = [
  { id: 'mikey', name: 'Mikey', model: 'mikey',
    stats: { fighting: 'C', marksmanship: 'D', arcane: 'E', alchemy: 'D', engineering: 'E', sleuthing: 'D', speed: 'C' } },
  { id: 'dylan', name: 'Dylan', model: 'dylan',
    stats: { fighting: 'D', marksmanship: 'C', arcane: 'E', alchemy: 'D', engineering: 'C', sleuthing: 'D', speed: 'E' } },
  { id: 'monica', name: 'Monica', model: 'monica',
    stats: { fighting: 'E', marksmanship: 'D', arcane: 'C', alchemy: 'D', engineering: 'E', sleuthing: 'C', speed: 'D' } },
  { id: 'susan', name: 'Susan', model: 'susan',
    stats: { fighting: 'D', marksmanship: 'E', arcane: 'D', alchemy: 'C', engineering: 'D', sleuthing: 'D', speed: 'E' } },
];

// A grade as a number (E 0 ... SS 6), and back.
export const gradeValue = (g) => GRADES.indexOf(g);
export const gradeOf = (v) => GRADES[Math.max(0, Math.min(GRADES.length - 1, Math.round(v)))];
// A character's overall grade: the average of their stats, rounded to the nearest grade.
export const overallValue = (c) => STATS.reduce((s, st) => s + gradeValue(c.stats[st.id]), 0) / STATS.length;
export const overallGrade = (c) => gradeOf(overallValue(c));
// Their best stat(s).
export const bestStats = (c) => {
  const top = Math.max(...STATS.map((st) => gradeValue(c.stats[st.id])));
  return STATS.filter((st) => gradeValue(c.stats[st.id]) === top);
};
