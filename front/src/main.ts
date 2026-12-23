import "normalize.css";
import "bootstrap/dist/css/bootstrap-utilities.css";
import "@/styles/main.scss";

import {createApp} from "vue";

import App from "@/App.vue";
import { connectAuthenticationLifecycle } from "@/authLifecycle";
import router from "@/router";

// iOS Safari는 터치 리스너가 있어야 링크와 버튼의 :active(누름 표시)를 그린다.
document.addEventListener("touchstart", () => {}, { passive: true });

connectAuthenticationLifecycle(router);
createApp(App).use(router).mount("#app");
