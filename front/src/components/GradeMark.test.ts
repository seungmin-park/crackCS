import { mount } from "@vue/test-utils";
import { describe, expect, it } from "vitest";

import GradeMark from "./GradeMark.vue";

describe("채점 표시", () => {
  it.each([
    ["CORRECT", "circle"],
    ["PARTIALLY_CORRECT", "triangle"],
    ["INCORRECT", "slash"],
  ] as const)("%s 판정을 색이 아닌 서로 다른 모양 %s로 그린다", (verdict, shape) => {
    const wrapper = mount(GradeMark, { props: { status: "EVALUATED", verdict } });

    expect(wrapper.get("svg").attributes("data-mark")).toBe(shape);
  });

  it.each([
    ["EVALUATING", null],
    ["FAILED", null],
    ["NEEDS_REVIEW", "NEEDS_REVIEW"],
    ["EVALUATED", null],
  ] as const)("%s 상태에서 판정이 %s이면 채점된 것처럼 표시하지 않는다", (status, verdict) => {
    const wrapper = mount(GradeMark, { props: { status, verdict } });

    expect(wrapper.find("svg").exists()).toBe(false);
  });

  it("판정 글자가 따로 있으므로 화면 낭독기에는 그림을 숨긴다", () => {
    const wrapper = mount(GradeMark, { props: { status: "EVALUATED", verdict: "CORRECT" } });

    expect(wrapper.get("svg").attributes("aria-hidden")).toBe("true");
  });
});
