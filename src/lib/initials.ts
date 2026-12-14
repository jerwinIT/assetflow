// Up to two initials for a person's avatar circle (Task 7.3): first letter of the first and last
// words, uppercased. A single word gives one letter; an empty name gives "?". The full name is
// always shown beside the initials, so they are decorative.
export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = Array.from(words[0])[0];
  const last = words.length > 1 ? Array.from(words[words.length - 1])[0] : "";
  return (first + last).toLocaleUpperCase();
}
