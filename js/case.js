// Точка входа кейса: поведение страницы + клиентские переходы без перезагрузки.
import { startRouter } from "./router.js";
import { initCase } from "./case-page.js";

startRouter(initCase, "case");
