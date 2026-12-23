import { enableAutoUnmount, mount } from "@vue/test-utils";
import { computed, ref } from "vue";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const member = ref<{ nickname: string; role: "USER" | "ADMIN" } | null>(null);
const restoreAuthentication = vi.fn();
const logout = vi.fn();
const routerPush = vi.fn();
const currentRoute = ref({ path: "/", fullPath: "/" });

vi.mock("@/composables/useAuth", () => ({
  useAuth: () => ({
    currentMember: computed(() => member.value),
    restoreAuthentication,
    logout,
  }),
}));
vi.mock("vue-router", async (importOriginal) => {
  const original = await importOriginal<typeof import("vue-router")>();
  return { ...original, useRouter: () => ({ push: routerPush, currentRoute }) };
});

import App from "@/App.vue";

enableAutoUnmount(afterEach);

describe("화면 테마", () => {
  let media: EventTarget & { matches: boolean };
  const mountApp = () => mount(App, { global: { stubs: { RouterLink: { template: "<a><slot /></a>" }, RouterView: true } } });

  beforeEach(() => {
    const saved = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => saved.get(key) ?? null,
      setItem: (key: string, value: string) => saved.set(key, value),
      clear: () => saved.clear(),
    });
    media = Object.assign(new EventTarget(), { matches: false });
    vi.stubGlobal("matchMedia", () => media);
  });

  afterEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.theme;
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it("처음에는 시스템의 다크 설정을 따른다", () => {
    media.matches = true;
    const wrapper = mountApp();
    expect(wrapper.find('button[aria-haspopup="menu"]').exists()).toBe(true);
    expect(document.documentElement.dataset.theme).toBe("dark");
  });

  it("선택한 다크 모드를 적용하고 다음 방문을 위해 저장한다", async () => {
    const wrapper = mountApp();
    await wrapper.get('button[aria-haspopup="menu"]').trigger("click");
    await wrapper.get('[data-theme-choice="dark"]').trigger("click");
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("crackcs-theme")).toBe("dark");
  });

  it("시스템이 다크여도 저장한 화이트 모드를 복구한다", () => {
    localStorage.setItem("crackcs-theme", "light");
    media.matches = true;
    const wrapper = mountApp();
    expect(wrapper.find('button[aria-haspopup="menu"]').exists()).toBe(true);
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("시스템 설정을 선택한 동안 운영체제 변경을 반영한다", async () => {
    const wrapper = mountApp();
    expect(wrapper.find('button[aria-haspopup="menu"]').exists()).toBe(true);
    media.matches = true;
    media.dispatchEvent(new Event("change"));
    expect(document.documentElement.dataset.theme).toBe("dark");
    await wrapper.get('button[aria-haspopup="menu"]').trigger("click");
    await wrapper.get('[data-theme-choice="light"]').trigger("click");
    media.dispatchEvent(new Event("change"));
    expect(document.documentElement.dataset.theme).toBe("light");
  });

  it("저장이 차단되어도 화면 테마는 전환된다", async () => {
    vi.spyOn(localStorage, "getItem").mockImplementation(() => { throw new Error("blocked"); });
    vi.spyOn(localStorage, "setItem").mockImplementation(() => { throw new Error("blocked"); });
    const wrapper = mountApp();
    await wrapper.get('button[aria-haspopup="menu"]').trigger("click");
    await wrapper.get('[data-theme-choice="dark"]').trigger("click");
    expect(document.documentElement.dataset.theme).toBe("dark");
  });
});

describe("애플리케이션 헤더", () => {
  it("모바일 메뉴를 연 채 넓은 화면으로 바꾸면 메뉴와 스크롤 잠금을 해제한다", async () => {
    const media = Object.assign(new EventTarget(), { matches: true });
    vi.stubGlobal("matchMedia", () => media);
    const wrapper = mount(App, { global: { stubs: {
      RouterLink: { props: ["to"], template: '<a :href="to"><slot /></a>' }, RouterView: true,
    } } });
    const toggle = wrapper.get('button[aria-controls="primary-navigation"]');
    const originalOverflow = document.body.style.overflow;
    try {
      await toggle.trigger("click");
      expect(document.body.style.overflow).toBe("hidden");

      media.matches = false;
      media.dispatchEvent(new Event("change"));
      await wrapper.vm.$nextTick();

      expect(toggle.attributes("aria-expanded")).toBe("false");
      expect(document.body.style.overflow).toBe(originalOverflow);
    } finally {
      wrapper.unmount();
      vi.unstubAllGlobals();
    }
  });

  it("비로그인 사용자가 브랜드를 누르면 공개 소개 화면으로 돌아간다", () => {
    const wrapper = mount(App, { global: { stubs: {
      RouterLink: { props: ["to"], template: '<a :href="to"><slot /></a>' }, RouterView: true,
    } } });

    expect(wrapper.get(".brand").attributes("href")).toBe("/about");
  });

  it("모바일 메뉴를 열고 Escape로 닫으면 열기 버튼으로 포커스를 돌린다", async () => {
    const wrapper = mount(App, { attachTo: document.body, global: { stubs: {
      RouterLink: { props: ["to"], template: '<a :href="to" @click.prevent><slot /></a>' }, RouterView: true,
    } } });
    const toggle = wrapper.get('button[aria-controls="primary-navigation"]');

    await toggle.trigger("click");

    expect(toggle.attributes("aria-expanded")).toBe("true");
    expect(wrapper.get("#primary-navigation").text()).toContain("서비스 소개");
    await wrapper.trigger("keydown", { key: "Escape" });
    expect(toggle.attributes("aria-expanded")).toBe("false");
    expect(document.activeElement).toBe(toggle.element);
  });

  it("메뉴에서 화면을 선택하면 모바일 메뉴를 닫는다", async () => {
    const wrapper = mount(App, { global: { stubs: {
      RouterLink: { props: ["to"], template: '<a :href="to" @click.prevent><slot /></a>' }, RouterView: true,
    } } });
    const toggle = wrapper.get('button[aria-controls="primary-navigation"]');

    await toggle.trigger("click");
    await wrapper.get('nav a[href="/login"]').trigger("click");

    expect(toggle.attributes("aria-expanded")).toBe("false");
  });

  it("학습자에게는 접는 메뉴 대신 항상 보이는 탭을 제공한다", () => {
    member.value = { nickname: "학습자", role: "USER" };
    const wrapper = mount(App, { global: { stubs: {
      RouterLink: { props: ["to"], template: '<a :href="to"><slot /></a>' }, RouterView: true,
    } } });

    expect(wrapper.find('button[aria-controls="primary-navigation"]').exists()).toBe(false);
    expect(wrapper.findAll(".tab-links a").map((link) => link.text())).toEqual([
      "학습 홈", "문제집", "지식 지도", "답변 이력",
    ]);
  });

  it.each([
    ["/", "학습 홈"],
    ["/questions/12", "문제집"],
    ["/answers/7", "답변 이력"],
  ])("%s 화면에서 %s 탭을 현재 위치로 알린다", (path, label) => {
    member.value = { nickname: "학습자", role: "USER" };
    currentRoute.value = { path, fullPath: path };
    const wrapper = mount(App, { global: { stubs: {
      RouterLink: { props: ["to"], template: '<a :href="to"><slot /></a>' }, RouterView: true,
    } } });

    expect(wrapper.findAll('[aria-current="page"]').map((link) => link.text())).toEqual([label]);
  });

  it("USER가 학습 홈과 문제집 및 지식 지도로 이동할 수 있다", () => {
    member.value = { nickname: "학습자", role: "USER" };
    const wrapper = mount(App, { global: { stubs: {
      RouterLink: { props: ["to"], template: '<a :href="to"><slot /></a>' }, RouterView: true,
    } } });
    expect(wrapper.get('nav a[href="/"]').text()).toBe("학습 홈");
    expect(wrapper.get("nav").attributes("aria-label")).toBe("주요 메뉴");
    expect(wrapper.get('nav a[href="/questions"]').text()).toBe("문제집");
    expect(wrapper.get('nav a[href="/knowledge-map"]').text()).toBe("지식 지도");
  });
  beforeEach(() => {
    member.value = null;
    currentRoute.value = { path: "/", fullPath: "/" };
    restoreAuthentication.mockReset();
    restoreAuthentication.mockResolvedValue(undefined);
    logout.mockReset();
    routerPush.mockReset();
  });

  it("USER에게는 관리자 링크를 표시하지 않는다", () => {
    member.value = { nickname: "일반 회원", role: "USER" };

    const wrapper = mount(App, {
      global: {
        stubs: {
          RouterLink: { template: "<a><slot /></a>" },
          RouterView: true,
        },
      },
    });

    expect(wrapper.text()).toContain("일반 회원");
    expect(wrapper.text()).not.toContain("관리");
  });

  it("ADMIN에게 관리자 링크를 로그아웃 바로 왼쪽에 표시한다", () => {
    member.value = { nickname: "관리자", role: "ADMIN" };

    const wrapper = mount(App, {
      global: {
        stubs: {
          RouterLink: { template: "<a><slot /></a>" },
          RouterView: true,
        },
      },
    });

    expect(wrapper.findAll("nav > *").map((element) => element.text())).toEqual([
      "관리자",
      "관리",
      "로그아웃",
    ]);
  });

  it("로그아웃 네트워크 실패를 표시하고 로그인 화면으로 이동하지 않는다", async () => {
    member.value = { nickname: "학습자", role: "USER" };
    logout.mockRejectedValue(new Error("network down"));
    const wrapper = mount(App, { global: { stubs: {
      RouterLink: { template: "<a><slot /></a>" }, RouterView: true,
    } } });

    await wrapper.get("nav button").trigger("click");
    await vi.waitFor(() => expect(wrapper.get("[role='alert']").text()).toContain("로그아웃"));

    expect(routerPush).not.toHaveBeenCalled();
  });

  it("로그아웃 처리 중 버튼을 비활성화한다", async () => {
    member.value = { nickname: "학습자", role: "USER" };
    let resolveLogout!: () => void;
    logout.mockReturnValue(new Promise<void>((resolve) => { resolveLogout = resolve; }));
    const wrapper = mount(App, { global: { stubs: {
      RouterLink: { template: "<a><slot /></a>" }, RouterView: true,
    } } });

    await wrapper.get("nav button").trigger("click");

    expect(wrapper.get("nav button").attributes("disabled")).toBeDefined();
    resolveLogout();
    await vi.waitFor(() => expect(routerPush).toHaveBeenCalledWith("/login"));
  });
});
