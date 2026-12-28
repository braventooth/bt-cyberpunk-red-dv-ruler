import { CFG } from "./config.mjs";
import { getActorWeapons } from "./range.mjs";

const EMPTY_TOOL = "select-weapon";
const ALL_WEAPONS_TOOL = "all-weapons";
const weaponImages = new Map();

function weaponToolName(token, weapon) {
	return `weapon-${token.id}-${weapon.id}`;
}

function getControlledWeapons(controlledTokens) {
	const weapons = controlledTokens.flatMap((token) =>
		getActorWeapons(token.actor)
			.filter((weapon) => weapon.system?.dvTable)
			.map((weapon) => ({
				key: weaponToolName(token, weapon),
				name: weapon.name,
				title: `${token.name} — ${weapon.name}`,
				dvTable: weapon.system.dvTable,
				image: weapon.img,
			})),
	);
	weaponImages.clear();
	for (const weapon of weapons) {
		if (weapon.image) weaponImages.set(weapon.key, weapon.image);
	}
	return weapons;
}

function allWeaponsSelection(weapons) {
	return {
		key: ALL_WEAPONS_TOOL,
		title: game.i18n.localize("CPR.DV.Tool.AllWeapons"),
		weapons,
	};
}

export function buildRulerControl(ruler, controlledTokens, selectedWeaponKey = null) {
	const weapons = getControlledWeapons(controlledTokens);

	const tools = Object.fromEntries(weapons.map((weapon, index) => [
		weapon.key,
		{
			name: weapon.key,
			title: weapon.title,
			icon: "fa-solid fa-crosshairs",
			image: weapon.image,
			order: index,
			active: weapon.key === selectedWeaponKey,
			visible: true,
			onChange: (_event, active) => {
				if (active) ruler.setSelectedWeapon(weapon);
			},
		},
	]));

	if (weapons.length) {
		tools[ALL_WEAPONS_TOOL] = {
			name: ALL_WEAPONS_TOOL,
			title: game.i18n.localize("CPR.DV.Tool.AllWeapons"),
			icon: "fa-solid fa-layer-group",
			order: -1,
			active: selectedWeaponKey === ALL_WEAPONS_TOOL,
			visible: true,
			onChange: (_event, active) => {
				if (active) ruler.setSelectedWeapon(allWeaponsSelection(weapons));
			},
		};
	}

	tools[EMPTY_TOOL] = {
		name: EMPTY_TOOL,
		title: game.i18n.localize("CPR.DV.Tool.SelectActor"),
		icon: "fa-solid fa-user-cross",
		order: weapons.length + 1,
		active: !selectedWeaponKey || (
			selectedWeaponKey !== ALL_WEAPONS_TOOL
			&& !weapons.some((weapon) => weapon.key === selectedWeaponKey)
		),
		visible: true,
		onChange: (_event, active) => {
			if (active) ruler.setSelectedWeapon(null);
		},
	};

	return {
		name: CFG.id,
		title: "CPR.DV.Tool.Title",
		icon: "fa-solid fa-ruler-combined",
		order: 99,
		activeTool: selectedWeaponKey && tools[selectedWeaponKey] ? selectedWeaponKey : EMPTY_TOOL,
		visible: true,
		tools,
		onChange: (_event, active) => {
			ruler.setActive(Boolean(active && ruler.selectedWeapon));
		},
	};
}

export function applyWeaponIcons(html, controls = ui.controls?.controls) {
	const root = html?.element ?? html?.[0] ?? html;
	if (!root?.querySelectorAll) return;

	const tools = controls?.[CFG.id]?.tools;

	for (const button of root.querySelectorAll("[data-tool]")) {
		const toolName = button.dataset?.tool ?? button.getAttribute("data-tool");
		const imagePath = weaponImages.get(toolName) ?? tools?.[toolName]?.image;
		if (!imagePath) continue;

		const currentImage = button.querySelector(".dv-ruler-tool-image");
		if (currentImage) {
			if (currentImage.getAttribute("src") !== imagePath) currentImage.src = imagePath;
			button.classList.add("dv-ruler-image-control");
			button.replaceChildren(currentImage);
			continue;
		}
		const image = document.createElement("img");
		image.className = "dv-ruler-tool-image";
		image.src = imagePath;
		image.alt = "";
		image.draggable = false;
		image.addEventListener("error", () => {
			console.warn(`${CFG.title} | Weapon icon could not be loaded: ${imagePath}`);
			const fallback = document.createElement("i");
			fallback.className = "fa-solid fa-crosshairs";
			button.classList.remove("dv-ruler-image-control");
			button.replaceChildren(fallback);
		}, { once: true });
		button.classList.add("dv-ruler-image-control");
		button.replaceChildren(image);
	}
}

export function registerSceneControl(ruler, controls) {
	if (!controls || Array.isArray(controls)) return;

	const tokens = canvas.tokens?.controlled ?? [];
	const group = buildRulerControl(ruler, tokens, ruler.selectedWeapon?.key);
	controls[CFG.id] = group;
}

export function refreshSceneControl(ruler) {
	const tokens = canvas.tokens?.controlled ?? [];
	const weapons = getControlledWeapons(tokens);
	const activeKeys = new Set(weapons.map((weapon) => weapon.key));

	if (ruler.selectedWeapon?.key === ALL_WEAPONS_TOOL) {
		if (weapons.length) ruler.setSelectedWeapon(allWeaponsSelection(weapons));
		else ruler.setSelectedWeapon(null);
	} else if (ruler.selectedWeapon && !activeKeys.has(ruler.selectedWeapon.key)) {
		ruler.setSelectedWeapon(null);
	}

	const controls = ui.controls?.controls;
	if (controls) registerSceneControl(ruler, controls);
	const controlsApp = ui.controls;
	const render = controlsApp?.render({ force: true });
	if (render && typeof render.then === "function") {
		render.then((app) => applyWeaponIcons(app?.element ?? controlsApp.element));
	} else {
		applyWeaponIcons(controlsApp?.element);
	}
}
