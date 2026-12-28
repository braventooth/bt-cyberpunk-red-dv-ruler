export function createFrameScheduler(callback, requestFrame = globalThis.requestAnimationFrame, cancelFrame = globalThis.cancelAnimationFrame) {
	let frame = null;
	let generation = 0;

	return {
		schedule() {
			generation += 1;
			if (frame !== null) return;

			frame = requestFrame(() => {
				frame = null;
				callback(generation);
			});
		},
		cancel() {
			generation += 1;
			if (frame !== null) {
				cancelFrame(frame);
				frame = null;
			}
		},
		isCurrent(candidate) {
			return candidate === generation;
		},
	};
}
