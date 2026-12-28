export function normalizeDvTable(table) {
	if (!table || typeof table !== "object") return {};
	if (table.table && typeof table.table === "object") {
		return Object.fromEntries(
			Object.entries(table.table).map(([range, dv]) => [range, parseDv(dv)]),
		);
	}
	if (!table.results) {
		return Object.fromEntries(
			Object.entries(table).map(([range, dv]) => [range, parseDv(dv)]),
		);
	}

	const normalized = {};
	for (const result of table.results ?? []) {
		if (!result.range || result.text == null) continue;
		const [minimum, maximum] = result.range;
		const dv = parseDv(result.text);
		if (Number.isFinite(dv)) normalized[`${minimum}_${maximum}`] = dv;
	}
	return normalized;
}

function parseDv(value) {
	if (Number.isFinite(Number(value))) return Number(value);
	const match = String(value).match(/\b\d+\b/);
	return match ? Number(match[0]) : Number.NaN;
}

export function normalizeDvTableName(name) {
	return String(name ?? "")
		.normalize("NFD")
		.replace(/[\u0300-\u036f]/g, "")
		.toLowerCase()
		.replace(/^dv[\s:._-]*/, "")
		.replace(/[^a-z0-9]/g, "");
}

export function getDvFromTable(table, distance) {
	const normalized = normalizeDvTable(table);
	for (const [range, dv] of Object.entries(normalized)) {
		const [start, end] = range.split("_").map(Number);
		if (Number(distance) >= start && Number(distance) <= end) {
			const value = parseDv(dv);
			return Number.isFinite(value) ? value : null;
		}
	}
	return null;
}

export async function getWeaponDvResults(weapons, distance, getTable) {
	return Promise.all(weapons.map(async (weapon) => ({
		weapon,
		dv: getDvFromTable(await getTable(weapon.dvTable), distance),
	})));
}

export function formatWeaponDvLines(results, unavailableLabel) {
	return results.map(({ weapon, dv }) => ({
		text: `${weapon.name ?? weapon.title} - ${dv == null ? unavailableLabel : `DV ${dv}`}`,
		dv,
	}));
}

export function formatDvOverlayRows(distance, unit, results, unavailableLabel) {
	return [
		{ text: `Distance: ${distance} ${unit}`, dv: null },
		...formatWeaponDvLines(results, unavailableLabel),
	];
}

export function dvColor(dv, mode = "banded") {
	if (dv == null) return "#8a939d";
	const clamped = Math.max(8, Math.min(30, Number(dv) || 15));

	if (mode === "continuous") {
		const ratio = (clamped - 8) / 22;
		const stops = [
			[46, 204, 113],
			[241, 196, 15],
			[231, 76, 60],
		];
		const scaled = ratio * (stops.length - 1);
		const index = Math.min(stops.length - 2, Math.floor(scaled));
		const local = scaled - index;
		const rgb = stops[index].map((value, channel) =>
			Math.round(value + (stops[index + 1][channel] - value) * local),
		);
		return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
	}

	if (clamped <= 13) return "#46cc71";
	if (clamped <= 16) return "#b7d84b";
	if (clamped <= 20) return "#f1c40f";
	if (clamped <= 25) return "#e67e22";
	return "#e74c3c";
}

function normalizeKey(key) {
	return String(key).toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function getActorWeapons(actor) {
	if (!actor?.items) return [];
	return actor.items.filter((item) => {
		if (item.type === "weapon") return true;
		const normalized = normalizeKey(item.type);
		return normalized.includes("weapon");
	});
}
