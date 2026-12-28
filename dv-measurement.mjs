import { CFG } from "./src/module/config.mjs";
import { registerSettings } from "./src/module/settings.mjs";
import {
	applyWeaponIcons,
	refreshSceneControl,
	registerSceneControl,
} from "./src/module/scene-controls.mjs";
import { DVRangeRuler } from "./src/module/ruler.mjs";

const ruler = new DVRangeRuler();

Hooks.once("init", () => {
	registerSettings();
	CONFIG.DV_RULER = CFG;

	Hooks.on("renderSceneControls", (_app, html) => {
		ruler.syncControlState();
		applyWeaponIcons(_app?.element ?? html);
	});

	Hooks.on("getSceneControlButtons", (controls) => {
		registerSceneControl(ruler, controls);
	});

	const refresh = () => queueMicrotask(() => refreshSceneControl(ruler));
	Hooks.on("controlToken", refresh);
	Hooks.on("releaseToken", refresh);
});

Hooks.once("ready", () => {
	ruler.activate();
	refreshSceneControl(ruler);
	Hooks.on("canvasPan", () => ruler.refresh());

	const mod = game.modules.get(CFG.id);
	console.log(
		`%c${CFG.title}%c | %c${mod?.version ?? CFG.version}%c | READY`,
		CFG.COLORS.title,
		CFG.COLORS.unset,
		CFG.COLORS.label,
		CFG.COLORS.unset,
	);
});
