import { test } from "bun:test";
import assert from "node:assert/strict";
import {
	clientToScenePoint,
	measureSceneDistance,
	sceneDistanceUnit,
	snapScenePoint,
	sceneToClientPoint,
} from "../src/module/scene-measurement.mjs";

test("pointer conversion uses renderer screen size rather than backing-store dimensions", () => {
	const rect = { left: 100, top: 50, width: 500, height: 250 };
	const screen = { width: 1000, height: 500 };
	const worldTransform = {
		applyInverse: (point) => ({ x: point.x - 20, y: point.y - 30 }),
		apply: (point) => ({ x: point.x + 20, y: point.y + 30 }),
	};

	const point = clientToScenePoint(350, 175, rect, screen, worldTransform);
	assert.deepEqual(point, { x: 480, y: 220 });
	assert.deepEqual(
		sceneToClientPoint(point, rect, screen, worldTransform),
		{ x: 350, y: 175 },
	);
});

test("stored scene points reproject when the canvas zoom or pan transform changes", () => {
	const point = { x: 100, y: 80 };
	const rect = { left: 10, top: 20, width: 800, height: 600 };
	const screen = { width: 800, height: 600 };
	const initial = sceneToClientPoint(point, rect, screen, {
		apply: (value) => value,
	});
	const zoomedAndPanned = sceneToClientPoint(point, rect, screen, {
		apply: (value) => ({ x: value.x * 2 + 40, y: value.y * 2 - 30 }),
	});

	assert.notDeepEqual(zoomedAndPanned, initial);
	assert.deepEqual(zoomedAndPanned, { x: 250, y: 150 });
});

test("measurement delegates to the active scene grid and uses its distance units", () => {
	const origin = { x: 10, y: 20 };
	const destination = { x: 210, y: 20 };
	const grid = {
		units: "m",
		measurePath: (points) => {
			assert.deepEqual(points, [origin, destination]);
			return { distance: 6 };
		},
	};

	assert.equal(measureSceneDistance(grid, origin, destination), 6);
	assert.equal(sceneDistanceUnit(grid, { grid: { units: "ft" } }), "m");
	assert.equal(sceneDistanceUnit({}, { grid: { units: "ft" } }), "ft");
});

test("snapping uses the active grid's center and spacing", () => {
	const point = { x: 63, y: 121 };
	const createGrid = (size) => ({
		getSnappedPoint: (candidate, behavior) => {
			assert.deepEqual(candidate, point);
			assert.equal(behavior.mode, "center");
			return {
				x: Math.floor(candidate.x / size) * size + size / 2,
				y: Math.floor(candidate.y / size) * size + size / 2,
			};
		},
	});

	assert.deepEqual(snapScenePoint(createGrid(50), point, "center"), { x: 75, y: 125 });
	assert.deepEqual(snapScenePoint(createGrid(100), point, "center"), { x: 50, y: 150 });
});

test("measurement reports a missing or invalid scene-grid result", () => {
	assert.throws(
		() => measureSceneDistance({}, { x: 0, y: 0 }, { x: 1, y: 1 }),
		/The active Foundry scene grid does not provide path measurement/,
	);
	assert.throws(
		() => measureSceneDistance({ measurePath: () => ({ distance: NaN }) }, { x: 0, y: 0 }, { x: 1, y: 1 }),
		/The active Foundry scene grid returned an invalid measurement/,
	);
	assert.throws(
		() => snapScenePoint({}, { x: 0, y: 0 }, "center"),
		/The active Foundry scene grid does not provide point snapping/,
	);
});
