// Точка входа главной: поведение страницы + клиентские переходы без перезагрузки.
import { startRouter } from "./router.js";
import { initHome } from "./home.js";

startRouter(initHome, "home");
