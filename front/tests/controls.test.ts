// @vitest-environment node
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";

const sourceDirectory = new URL("../src/", import.meta.url);
const templates = readdirSync(sourceDirectory, { recursive: true, encoding: "utf8" })
  .filter((path) => path.endsWith(".vue"))
  .map((path) => {
    const source = readFileSync(new URL(path, sourceDirectory), "utf8");
    return { path, template: source.slice(source.indexOf("<template>")) };
  });
// 여백·높이·눌림 상태는 _controls.scss의 종류별 규칙이 정한다. 화면이 따로 정하지 않는다.
const buttonKinds = [
  "primary-button", "secondary-button", "row-button", "segment-button",
  "header-text-button", "theme-trigger", "theme-option", "navigation-toggle",
];

describe("조작 요소의 공통 규칙", () => {
  it("모든 버튼은 정해진 종류 중 정확히 하나에 속한다", () => {
    const unclassified = templates.flatMap(({ path, template }) =>
      [...template.matchAll(/<button\b(?:"[^"]*"|[^>"])*>/g)]
        .filter(([tag]) => {
          const classes = tag.match(/\sclass="([^"]*)"/)?.[1]?.split(/\s+/) ?? [];
          return buttonKinds.filter((kind) => classes.includes(kind)).length !== 1;
        })
        .map(([tag]) => `${path}: ${tag.replace(/\s+/g, " ")}`));

    expect(unclassified).toEqual([]);
  });

  it("모든 드롭다운은 무엇을 고르는지 알 수 있는 이름을 가진다", () => {
    const unnamed = templates.flatMap(({ path, template }) =>
      [...template.matchAll(/<select\b(?:"[^"]*"|[^>"])*>/g)]
        .filter((match) => {
          const before = template.slice(0, match.index);
          const insideLabel = before.lastIndexOf("<label") > before.lastIndexOf("</label>");
          return !insideLabel && !/\s:?aria-label=/.test(match[0]);
        })
        .map(([tag]) => `${path}: ${tag.replace(/\s+/g, " ")}`));

    expect(unnamed).toEqual([]);
  });
});
