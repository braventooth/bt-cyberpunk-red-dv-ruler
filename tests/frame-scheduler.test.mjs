import { test } from "bun:test";
import assert from "node:assert/strict";
import { createFrameScheduler } from "../src/module/frame-scheduler.mjs";

function fakeFrames() {
	let nextId = 0;
	const callbacks = new Map();
	return {
		request(callback) {
			const id = ++nextId;
			callbacks.set(id, callback);
			return id;
		},
		cancel(id) {
			callbacks.delete(id);
		},
		flush() {
			const pending = [...callbacks.values()];
			callbacks.clear();
			for (const callback of pending) callback();
		},
	};
}

test("frame scheduler coalesces calls and reports the latest generation", () => {
	const frames = fakeFrames();
	const rendered = [];
	const scheduler = createFrameScheduler(
		(generation) => rendered.push(generation),
		(callback) => frames.request(callback),
		(id) => frames.cancel(id),
	);

	scheduler.schedule();
	scheduler.schedule();
	scheduler.schedule();
	frames.flush();

	assert.deepEqual(rendered, [3]);
	assert.equal(scheduler.isCurrent(rendered[0]), true);
});

test("frame scheduler cancellation invalidates pending and in-flight renders", () => {
	const frames = fakeFrames();
	const rendered = [];
	const scheduler = createFrameScheduler(
		(generation) => rendered.push(generation),
		(callback) => frames.request(callback),
		(id) => frames.cancel(id),
	);

	scheduler.schedule();
	scheduler.cancel();
	frames.flush();

	assert.deepEqual(rendered, []);
	assert.equal(scheduler.isCurrent(1), false);
});
