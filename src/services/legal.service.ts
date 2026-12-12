export interface LegalLineDiff {
  type: "unchanged" | "removed" | "added";
  text: string;
}

export interface ArticleChangeSummary {
  articleNumber: string;
  oldText: string;
  newText: string;
  changeKind: "added" | "removed" | "modified";
}

export function computeLineDiff(oldText: string, newText: string): LegalLineDiff[] {
  const oldLines = oldText.split(/\r?\n/).map((l) => l.trimEnd());
  const newLines = newText.split(/\r?\n/).map((l) => l.trimEnd());

  const diffs: LegalLineDiff[] = [];
  const maxLen = Math.max(oldLines.length, newLines.length);

  for (let i = 0; i < maxLen; i += 1) {
    const a = oldLines[i];
    const b = newLines[i];
    if (a === b && a !== undefined) {
      diffs.push({ type: "unchanged", text: a });
    } else {
      if (a !== undefined && a.length > 0) {
        diffs.push({ type: "removed", text: a });
      }
      if (b !== undefined && b.length > 0) {
        diffs.push({ type: "added", text: b });
      }
    }
  }

  return diffs;
}

export function extractArticlesFromLegalText(
  fullText: string
): Array<{ articleNumber: string; title: string; content: string }> {
  const lines = fullText.split(/\r?\n/);
  const articles: Array<{ articleNumber: string; title: string; content: string }> = [];

  let currentNum = "";
  let currentTitle = "";
  let buffer: string[] = [];

  const articleHeadingRegex = /^(\d+(?:-\d+)?)\s*-?\s*modda[.\s:]*(.*)$/i;

  for (const line of lines) {
    const trimmed = line.trim();
    const match = trimmed.match(articleHeadingRegex);
    if (match) {
      if (currentNum) {
        articles.push({
          articleNumber: `${currentNum}-modda`,
          title: currentTitle,
          content: buffer.join("\n").trim(),
        });
      }
      currentNum = match[1];
      currentTitle = (match[2] ?? "").trim();
      buffer = [trimmed];
    } else if (currentNum) {
      buffer.push(line);
    }
  }

  if (currentNum) {
    articles.push({
      articleNumber: `${currentNum}-modda`,
      title: currentTitle,
      content: buffer.join("\n").trim(),
    });
  }

  return articles;
}

export function compareLegalDocumentVersions(
  oldText: string,
  newText: string
): ArticleChangeSummary[] {
  const oldArticles = extractArticlesFromLegalText(oldText);
  const newArticles = extractArticlesFromLegalText(newText);

  const oldMap = new Map(oldArticles.map((a) => [a.articleNumber, a.content]));
  const newMap = new Map(newArticles.map((a) => [a.articleNumber, a.content]));

  const allKeys = Array.from(new Set([...oldMap.keys(), ...newMap.keys()]));
  const changes: ArticleChangeSummary[] = [];

  for (const key of allKeys) {
    const prev = oldMap.get(key);
    const next = newMap.get(key);
    if (prev === undefined && next !== undefined) {
      changes.push({
        articleNumber: key,
        oldText: "",
        newText: next,
        changeKind: "added",
      });
    } else if (prev !== undefined && next === undefined) {
      changes.push({
        articleNumber: key,
        oldText: prev,
        newText: "",
        changeKind: "removed",
      });
    } else if (prev !== undefined && next !== undefined && prev !== next) {
      changes.push({
        articleNumber: key,
        oldText: prev,
        newText: next,
        changeKind: "modified",
      });
    }
  }

  return changes;
}
