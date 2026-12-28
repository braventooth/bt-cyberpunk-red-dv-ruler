import { test } from "bun:test";
import assert from "node:assert/strict";
import { captureCanvasPointerDown, captureCanvasPointerUp } from "../src/module/pointer-input.mjs";

function makePointerEvent(target, button = 0) {
	const calls = [];
	return {
		target,
		button,
		calls,
		preventDefault: () => calls.push("preventDefault"),
		stopPropagation: () => calls.push("stopPropagation"),
		stopImmediatePropagation: () => calls.push("stopImmediatePropagation"),
	};
}

test("active DV ruler consumes canvas pointer-down before Foundry tools see it", () => {
	const target = {};
	const view = { contains: (candidate) => candidate === target };
	const event = makePointerEvent(target);
	let started = false;

	assert.equal(captureCanvasPointerDown(event, view, true, () => { started = true; }), true);
	assert.equal(started, true);
	assert.deepEqual(event.calls, [
		"preventDefault",
		"stopPropagation",
		"stopImmediatePropagation",
	]);
});

test("DV ruler leaves inactive and non-canvas pointer-down events untouched", () => {
	const target = {};
	const view = { contains: () => false };
	const inactiveEvent = makePointerEvent(target);
	const outsideEvent = makePointerEvent(target);

	assert.equal(captureCanvasPointerDown(inactiveEvent, view, false, () => assert.fail()), false);
	assert.equal(captureCanvasPointerDown(outsideEvent, view, true, () => assert.fail()), false);
	assert.deepEqual(inactiveEvent.calls, []);
	assert.deepEqual(outsideEvent.calls, []);
});

test("active DV ruler consumes pointer-up to prevent duplicate canvas click handling", () => {
	const target = {};
	const view = { contains: (candidate) => candidate === target };
	const event = makePointerEvent(target);
	let ended = false;

	assert.equal(captureCanvasPointerUp(event, true, () => { ended = true; }), true);
	assert.equal(ended, true);
	assert.deepEqual(event.calls, [
		"preventDefault",
		"stopPropagation",
		"stopImmediatePropagation",
	]);
});
