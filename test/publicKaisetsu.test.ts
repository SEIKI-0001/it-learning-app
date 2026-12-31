import { describe, expect, it } from "vitest";
import { TOPIC_WORD_LINKS } from "@/data/topicWordLinks";
import { getAllFullTopics } from "@/lib/topicLibrary";
import { getAllKakomonQuestions } from "@/lib/publicPages/kakomon";
import {
  getKaisetsuTopic,
  getKaisetsuTopics,
  getKaisetsuTopicsByField,
  getKakomonForTopic,
  getRelatedKakomonForTopic,
  getTopicsForWord,
  getWordsForTopic,
  kaisetsuDescription,
  kaisetsuPath,
  KAISETSU_COMPARISONS,
  kaisetsuTitle,
  relatedTermHref,
  KAISETSU_FIELD_ORDER,
} from "@/lib/publicPages/kaisetsu";

describe("public topic explanation pages (/kaisetsu)", () => {
  it("publishes every topic once, grouped by field and category", () => {
    const topics = getKaisetsuTopics();
    expect(topics.length).toBe(getAllFullTopics().length);
    expect(new Set(topics.map((t) => kaisetsuPath(t.id))).size).toBe(topics.length);

    const grouped = KAISETSU_FIELD_ORDER.flatMap((f) => getKaisetsuTopicsByField(f).flatMap((g) => g.topics));
    expect(grouped.map((t) => t.id).sort()).toEqual(topics.map((t) => t.id).sort());
  });

  it("resolves only known topic ids", () => {
    expect(getKaisetsuTopic("strat-swot")?.title).toBe("SWOT分析");
    expect(getKaisetsuTopic("no-such-topic")).toBeNull();
  });

  it("links every public past-exam question to exactly one topic page", () => {
    const linked = getKaisetsuTopics().flatMap((t) => getKakomonForTopic(t.id));
    const all = getAllKakomonQuestions();
    expect(linked.length).toBe(all.length);
    expect(new Set(linked.map((q) => q.view.id))).toEqual(new Set(all.map((q) => q.view.id)));
  });

  it("links acronyms and topics in both directions", () => {
    for (const t of getKaisetsuTopics()) {
      const words = getWordsForTopic(t.id);
      expect(words.map((w) => w.id)).toEqual([...(TOPIC_WORD_LINKS[t.id] ?? [])]);
      for (const w of words) expect(getTopicsForWord(w.id).map((x) => x.id)).toContain(t.id);
    }
  });

  it("builds a searchable title and description", () => {
    const swot = getKaisetsuTopic("strat-swot")!;
    expect(kaisetsuTitle(swot)).toBe("SWOT分析とは？わかりやすく解説【ITパスポート】");
    expect(kaisetsuDescription(swot)).toContain("ストラテジ系「SWOT分析」");
  });

  it("fills the past-question section only for topics with no primary questions", () => {
    let filled = 0;
    for (const t of getKaisetsuTopics()) {
      const related = getRelatedKakomonForTopic(t.id);
      if (getKakomonForTopic(t.id).length > 0) expect(related).toEqual([]);
      if (related.length > 0) filled += 1;
      expect(related.length).toBeLessThanOrEqual(10);
    }
    expect(filled).toBeGreaterThan(0);
    // テーマ名の略語（SWOT）が選択肢に出る問題を拾う
    const swot = getRelatedKakomonForTopic("strat-swot");
    expect(swot.length).toBeGreaterThan(0);
    for (const q of swot) {
      expect([q.view.prompt, ...q.view.choices.map((c) => c.text)].join("\n")).toMatch(/SWOT/);
    }
  });

  it("links related terms to acronym pages or other topics, never to itself", () => {
    expect(relatedTermHref("PPM", "strat-ppm")).toBe("/words/ppm");
    expect(relatedTermHref("金のなる木", "strat-ppm")).toBeNull();
    for (const t of getKaisetsuTopics()) {
      for (const term of t.relatedTerms ?? []) {
        expect(relatedTermHref(term, t.id)).not.toBe(kaisetsuPath(t.id));
      }
    }
  });

  it("titles comparison topics as 「AとBの違い」 only when the body explains every term", () => {
    expect(kaisetsuTitle(getKaisetsuTopic("tech-http-https")!)).toBe(
      "HTTPとHTTPSの違いとは？わかりやすく解説【ITパスポート】",
    );
    expect(kaisetsuTitle(getKaisetsuTopic("tech-cloud-models")!)).toBe(
      "SaaS・PaaS・IaaSの違いとは？わかりやすく解説【ITパスポート】",
    );
    expect(kaisetsuDescription(getKaisetsuTopic("tech-lan-wan")!).startsWith("LANとWANの違いを")).toBe(true);
    for (const [id, terms] of Object.entries(KAISETSU_COMPARISONS)) {
      const t = getKaisetsuTopic(id);
      expect(t, id).not.toBeNull();
      const body = JSON.stringify([t!.summary, t!.conceptCard, t!.explanation, t!.examPoint, t!.commonMistakes]);
      for (const term of terms) expect(body, `${id}: ${term}`).toContain(term);
    }
  });
});
