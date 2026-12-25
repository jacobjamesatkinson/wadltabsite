type School = { id: string; name: string; shortName: string };

const squash = (text: string) =>
  text
    .normalize("NFKD")
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]/g, "");

/** The file name without its extension or words such as "logo" and "final". */
function fileLabel(fileName: string) {
  return squash(
    fileName
      .replace(/\.[^.]+$/, "")
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .split(/[\s_\-.()]+/)
      .filter((word) => !/^(logo|crest|badge|emblem|icon|final|copy|\d+)$/i.test(word))
      .join(" ")
  );
}

/**
 * The institution a logo file is named after, by short name or full name. Returns null
 * unless exactly one fits, so the admin picks rather than getting a wrong guess.
 */
export function matchLogoFile(fileName: string, schools: School[]): string | null {
  const label = fileLabel(fileName);
  if (!label) return null;
  const only = (found: School[]) => (found.length === 1 ? found[0]!.id : null);

  const exact = schools.filter((s) => squash(s.shortName) === label || squash(s.name) === label);
  if (exact.length > 0) return only(exact);
  // "perth-modern.png" for "Perth Modern School".
  if (label.length < 5) return null;
  return only(
    schools.filter((s) => squash(s.name).startsWith(label) || label.startsWith(squash(s.name)))
  );
}
