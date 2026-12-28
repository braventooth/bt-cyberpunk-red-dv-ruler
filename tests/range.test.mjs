import test from "node:test";
import assert from "node:assert/strict";
import {
	dvColor,
	formatDvOverlayRows,
	formatWeaponDvLines,
	getDvFromTable,
	getWeaponDvResults,
	normalizeDvTableName,
} from "../src/module/range.mjs";

test("Cyberpunk RED table lookup uses inclusive range bounds", () => {
	const table = { "0_6": "15", "7_12": "13", "13_25": "15" };
	assert.equal(getDvFromTable(table, 6), 15);
	assert.equal(getDvFromTable(table, 7), 13);
	assert.equal(getDvFromTable(table, 13), 15);
	assert.equal(getDvFromTable(table, 26), null);
});

test("Cyberpunk RED Rolltable results normalize into range keys", () => {
	const table = {
		results: [
			{ type: "text", range: [0, 6], text: "DV 15" },
			{ type: "text", range: [7, 12], text: "13" },
		],
	};
	assert.equal(getDvFromTable(table, 4), 15);
	assert.equal(getDvFromTable(table, 10), 13);
});

test("weapon DV results resolve each weapon's own table for the measured distance", async () => {
	const weapons = [
		{ title: "Solo — Pistol", dvTable: "Pistol" },
		{ title: "Solo — Rifle", dvTable: "Rifle" },
	];
	const tables = {
		Pistol: { "0_6": 13 },
		Rifle: { "0_6": 16 },
	};

	const results = await getWeaponDvResults(weapons, 4, async (name) => tables[name]);

	assert.deepEqual(results, [
		{ weapon: weapons[0], dv: 13 },
		{ weapon: weapons[1], dv: 16 },
	]);
});

test("all-weapons overlay formats one labeled DV line per weapon", () => {
	const results = [
		{ weapon: { name: "Assault Rifle" }, dv: 16 },
		{ weapon: { name: "Shotgun" }, dv: 17 },
		{ weapon: { name: "Grenade Launcher" }, dv: null },
	];
	assert.deepEqual(formatWeaponDvLines(results, "DV unavailable"), [
		{ text: "Assault Rifle - DV 16", dv: 16 },
		{ text: "Shotgun - DV 17", dv: 17 },
		{ text: "Grenade Launcher - DV unavailable", dv: null },
	]);
	assert.deepEqual(formatDvOverlayRows("7.4", "m", results, "DV unavailable"), [
		{ text: "Distance: 7.4 m", dv: null },
		{ text: "Assault Rifle - DV 16", dv: 16 },
		{ text: "Shotgun - DV 17", dv: 17 },
		{ text: "Grenade Launcher - DV unavailable", dv: null },
	]);
});

test("DV table names match despite a leading DV prefix and punctuation", () => {
	assert.equal(normalizeDvTableName("DV Grenade Launcher"), normalizeDvTableName("Grenade-Launcher"));
});

test("DV color scale returns green, yellow, and red states", () => {
	assert.equal(dvColor(10), "#46cc71");
	assert.equal(dvColor(18), "#f1c40f");
	assert.equal(dvColor(30), "#e74c3c");
});
