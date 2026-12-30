import { describe, expect, it } from "vitest";
import { ipaSyllabusItems } from "@/data/ipaSyllabus";
import { EXAM_FIELDS_2027, ipaCategories2027, isAddedFor2027 } from "@/data/ipaSyllabus2027";
import { getAllTopics } from "@/lib/content";
import { category2027Of, examSchemeFor, isTopicInScheme } from "@/lib/examScheme";

const topicIds = getAllTopics().map((topic) => topic.id);

describe("examSchemeFor", () => {
  it.each([
    ["2027-03-31", "2026-12-30", "current"],
    ["2027-04-01", "2026-12-30", "2027"],
    // 試験日を過ぎた人は、受けた（受けるはずだった）試験のまま。
    ["2027-03-10", "2027-05-01", "current"],
    // 試験日が無い人は今日で決める。
    [undefined, "2027-03-31", "current"],
    [null, "2027-04-01", "2027"],
    ["", "2027-04-01", "2027"],
  ])("試験日 %s・今日 %s → %s", (examDate, today, expected) => {
    expect(examSchemeFor(examDate, today)).toBe(expected);
  });
});

describe("ipaCategories2027", () => {
  it("中分類1〜30を順番どおりに1回ずつ持つ", () => {
    expect(ipaCategories2027.map((c) => c.number)).toEqual(Array.from({ length: 30 }, (_, i) => i + 1));
  });

  it("出題数は合わせて100問", () => {
    expect(Object.values(EXAM_FIELDS_2027).reduce((sum, f) => sum + f.questionCount, 0)).toBe(100);
  });

  // テーマを足した・消したときに、新試験での扱いを決め忘れないようにする。
  it("すべてのテーマを、ちょうど1つの中分類に割り当てる", () => {
    expect(ipaCategories2027.flatMap((c) => c.topicIds).sort()).toEqual([...topicIds].sort());
  });

  it("関連テーマは実在し、主なテーマと重ならない", () => {
    for (const c of ipaCategories2027) {
      for (const id of c.relatedTopicIds) {
        expect(topicIds, `${c.number} ${id}`).toContain(id);
        expect(c.topicIds, `${c.number} ${id}`).not.toContain(id);
      }
    }
  });

  it("対象外・不足の区分が、分野とテーマの有無に合っている", () => {
    for (const c of ipaCategories2027) {
      expect(c.field === null, `${c.number}`).toBe(c.coverage === "out-of-scope");
      expect(c.minorCategories.length === 0, `${c.number}`).toBe(c.coverage === "out-of-scope");
      if (c.coverage !== "out-of-scope") {
        expect(c.topicIds.length === 0, `${c.number}`).toBe(c.coverage === "missing");
      }
    }
  });

  // 試験要綱 Ver.2.1.0 p.15 の表で、ITパスポートの対象に入っていない中分類。
  it("対象外は中分類20・21・22・26だけ", () => {
    expect(ipaCategories2027.filter((c) => c.field === null).map((c) => c.number)).toEqual([20, 21, 22, 26]);
  });
});

describe("新試験のために追加したものの目印", () => {
  // 現行シラバスの対応表に載らないテーマは、新試験のために足したもの。目印の付け忘れと、付け間違いを見つける。
  it("現行シラバスに載るテーマには付けず、載らないテーマには必ず付ける", () => {
    const current = new Set<string>(ipaSyllabusItems.flatMap((item) => [...item.topicIds]));
    for (const id of topicIds) {
      expect(isAddedFor2027(id), id).toBe(!current.has(id));
    }
  });
});

describe("isTopicInScheme", () => {
  it("新試験のために追加したテーマは、現行試験では外す", () => {
    expect(isTopicInScheme("ip27-mindset", "current")).toBe(false);
    expect(isTopicInScheme("ip27-mindset", "2027")).toBe(true);
  });

  it("開発・アルゴリズムは新試験だけ対象外にする", () => {
    expect(isTopicInScheme("tech-algorithm-flowchart", "current")).toBe(true);
    expect(isTopicInScheme("tech-algorithm-flowchart", "2027")).toBe(false);
    expect(isTopicInScheme("tech-security-cia", "2027")).toBe(true);
  });

  it("対応を決めていないテーマは外さない", () => {
    expect(category2027Of("not-mapped")).toBeUndefined();
    expect(isTopicInScheme("not-mapped", "2027")).toBe(true);
  });
});
