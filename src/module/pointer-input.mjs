export function captureCanvasPointerDown(event, canvasView, active, onStart) {
	if (!active || event.button !== 0 || !canvasView?.contains(event.target)) return false;

	onStart(event);
	event.preventDefault();
	event.stopPropagation();
	event.stopImmediatePropagation();
	return true;
}

export function captureCanvasPointerUp(event, dragging, onEnd) {
	if (!dragging) return false;

	onEnd(event);
	event.preventDefault();
	event.stopPropagation();
	event.stopImmediatePropagation();
	return true;
}
