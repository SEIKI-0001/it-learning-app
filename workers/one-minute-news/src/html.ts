// HTMLの組み立て。値は必ず html`` を通し、読者の入力が混ざってもタグにならないようにする。

export class Html {
  constructor(readonly value: string) {}
}

export const escapeHtml = (value: unknown) =>
  String(value ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!,
  );

type Part = Html | string | number | false | null | undefined | readonly Part[];

function render(part: Part): string {
  if (part instanceof Html) return part.value;
  if (Array.isArray(part)) return part.map(render).join("");
  if (part === false || part === null || part === undefined) return "";
  return escapeHtml(part);
}

export const html = (strings: TemplateStringsArray, ...parts: Part[]) =>
  new Html(strings.reduce((out, s, i) => out + s + (i < parts.length ? render(parts[i]) : ""), ""));

/** 自分で組み立てた、入力を含まない文字列だけに使う。 */
export const raw = (value: string) => new Html(value);
