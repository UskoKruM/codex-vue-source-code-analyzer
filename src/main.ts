import { createApp } from "vue";
import { createRouter, createWebHistory } from "vue-router";
import ui from "@nuxt/ui/vue-plugin";
import "animate.css";
import "@/assets/main.css";
import App from "@/App.vue";

const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    routes: [{ path: "/:pathMatch(.*)*", component: { render: () => null } }]
});

createApp(App).use(router).use(ui).mount("#app");
