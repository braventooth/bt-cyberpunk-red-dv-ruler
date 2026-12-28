import { test } from "bun:test";
import assert from "node:assert/strict";
import {
	applyWeaponIcons,
	buildRulerControl,
	refreshSceneControl,
	registerSceneControl,
} from "../src/module/scene-controls.mjs";

globalThis.game = {
	i18n: {
		localize: (key) => key,
	},
};

function makeToken(id, name, weapons) {
	return {
		id,
		name,
		actor: {
			items: weapons.map((weaponId) => ({
				id: weaponId,
				name: weaponId,
				type: "weapon",
				img: `icons/${weaponId.toLowerCase()}.svg`,
				system: { dvTable: `DV ${weaponId}` },
			})),
		},
	};
}

test("ruler gets a dedicated visible control with one tool per controlled weapon", () => {
	const ruler = { setSelectedWeapon() {} };
	const control = buildRulerControl(ruler, [
		makeToken("token1", "Solo", ["Pistol", "Rifle"]),
		makeToken("token2", "Netrunner", ["SMG"]),
	]);
	const weaponTools = Object.values(control.tools).filter((tool) => tool.name.startsWith("weapon-"));

	assert.equal(control.name, "bt-cyberpunk-red-dv-ruler");
	assert.equal(control.visible, true);
	assert.equal(weaponTools.length, 3);
	assert.deepEqual(weaponTools.map((tool) => tool.title), [
		"Solo — Pistol",
		"Solo — Rifle",
		"Netrunner — SMG",
	]);
	assert.equal(weaponTools[0].image, "icons/pistol.svg");
});

test("weapon tool selects its own DV table", () => {
	let selected = null;
	const control = buildRulerControl(
		{
			setSelectedWeapon: (weapon) => { selected = weapon; },
			setActive() {},
		},
		[makeToken("token1", "Solo", ["Pistol"])],
	);
	const weaponTool = Object.values(control.tools).find((tool) => tool.name.startsWith("weapon-"));

	weaponTool.onChange(new Event("click"), true);

	assert.equal(selected.title, "Solo — Pistol");
	assert.equal(selected.dvTable, "DV Pistol");
});

test("all-weapons tool selects every controlled weapon with a DV table", () => {
	let selected = null;
	const control = buildRulerControl(
		{ setSelectedWeapon: (selection) => { selected = selection; } },
		[
			makeToken("token1", "Solo", ["Pistol", "Rifle"]),
			makeToken("token2", "Netrunner", ["SMG"]),
		],
	);

	control.tools["all-weapons"].onChange(new Event("click"), true);

	assert.equal(selected.key, "all-weapons");
	assert.equal(selected.title, "CPR.DV.Tool.AllWeapons");
	assert.deepEqual(selected.weapons.map((weapon) => weapon.title), [
		"Solo — Pistol",
		"Solo — Rifle",
		"Netrunner — SMG",
	]);
	assert.deepEqual(selected.weapons.map((weapon) => weapon.name), ["Pistol", "Rifle", "SMG"]);
});

test("all-weapons selection refreshes when controlled tokens change", () => {
	globalThis.canvas = {
		tokens: {
			controlled: [makeToken("token2", "Netrunner", ["SMG"])],
		},
	};
	globalThis.ui = {
		controls: {
			controls: {},
			render() {},
		},
	};
	let selected = {
		key: "all-weapons",
		title: "CPR.DV.Tool.AllWeapons",
		weapons: [makeToken("token1", "Solo", ["Pistol"])],
	};
	const ruler = {
		get selectedWeapon() { return selected; },
		setSelectedWeapon: (weapon) => { selected = weapon; },
	};

	refreshSceneControl(ruler);

	assert.deepEqual(selected.weapons.map((weapon) => weapon.title), ["Netrunner — SMG"]);
});

test("weapon tool icon uses the weapon inventory image", () => {
	const icon = {
		replaceWith(replacement) {
			button.image = replacement;
		},
	};
	const button = {
		dataset: { tool: "weapon-token1-Pistol" },
		children: [icon],
		classList: new SetClassList(),
		querySelector: (selector) => selector === ".dv-ruler-tool-image" ? null : icon,
		replaceChildren(...children) {
			this.children = children;
			const [child] = children;
			this.image = child;
		},
	};
	const root = { querySelectorAll: () => [button] };
	const previousDocument = globalThis.document;
	globalThis.document = {
		createElement: (tagName) => ({
			tagName,
			setAttribute() {},
			getAttribute() { return this.src; },
			addEventListener() {},
			replaceWith(replacement) {
				button.image = replacement;
			},
		}),
	};

	try {
		buildRulerControl({ setSelectedWeapon() {} }, [makeToken("token1", "Solo", ["Pistol"])]);
		applyWeaponIcons({ element: root }, { "bt-cyberpunk-red-dv-ruler": { tools: {} } });
		assert.equal(button.image.tagName, "img");
		assert.equal(button.image.src, "icons/pistol.svg");
		assert.equal(button.image.className, "dv-ruler-tool-image");
		assert.equal(button.children.length, 1);
		assert.equal(button.classList.contains("dv-ruler-image-control"), true);
	} finally {
		globalThis.document = previousDocument;
	}
});

test("scene-control redraw applies inventory icons after Foundry renders", async () => {
	const button = {
		dataset: { tool: "weapon-token1-Pistol" },
		children: [{ tagName: "i" }],
		classList: new SetClassList(),
		querySelector: () => null,
		replaceChildren(...children) {
			this.children = children;
			this.image = children[0];
		},
	};
	const root = { querySelectorAll: () => [button] };
	const previousDocument = globalThis.document;
	globalThis.document = {
		createElement: () => ({
			addEventListener() {},
			getAttribute() { return this.src; },
			replaceWith(replacement) {
				button.image = replacement;
			},
		}),
	};
	globalThis.canvas = {
		tokens: { controlled: [makeToken("token1", "Solo", ["Pistol"])] },
	};
	globalThis.ui = {
		controls: {
			controls: {},
			render: () => Promise.resolve({ element: root }),
		},
	};

	try {
		refreshSceneControl({ selectedWeapon: null, setSelectedWeapon() {} });
		await Promise.resolve();
		assert.equal(button.image.src, "icons/pistol.svg");
	} finally {
		globalThis.document = previousDocument;
	}
});

function SetClassList() {
	const classes = new Set();
	return {
		add: (name) => classes.add(name),
		remove: (name) => classes.delete(name),
		contains: (name) => classes.has(name),
	};
}

test("switching away from the ruler control deactivates canvas measurement", () => {
	const states = [];
	const ruler = {
		selectedWeapon: { key: "weapon-token1-Pistol" },
		setActive: (active) => states.push(active),
	};
	const control = buildRulerControl(
		ruler,
		[makeToken("token1", "Solo", ["Pistol"])],
		"weapon-token1-Pistol",
	);

	control.onChange(new Event("control-change"), false);

	assert.deepEqual(states, [false]);
});

test("ruler control remains available when no token is controlled", () => {
	const control = buildRulerControl({ setSelectedWeapon() {} }, []);

	assert.equal(control.visible, true);
	assert.equal(control.activeTool, "select-weapon");
	assert.equal(control.tools["select-weapon"].title, "CPR.DV.Tool.SelectActor");
});

test("scene-control hook registers a separate visible control group", () => {
	globalThis.canvas = {
		tokens: {
			controlled: [makeToken("token1", "Solo", ["Pistol"])],
		},
	};
	const controls = {
		tokens: { name: "tokens", tools: {} },
	};

	registerSceneControl({ setSelectedWeapon() {}, selectedWeapon: null }, controls);

	assert.equal(controls["bt-cyberpunk-red-dv-ruler"].visible, true);
	assert.notEqual(controls.tokens, controls["bt-cyberpunk-red-dv-ruler"]);
	assert.equal(Object.values(controls["bt-cyberpunk-red-dv-ruler"].tools).filter((tool) => tool.name.startsWith("weapon-")).length, 1);
});
