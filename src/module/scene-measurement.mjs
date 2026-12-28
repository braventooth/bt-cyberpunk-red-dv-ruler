export function clientToScenePoint(clientX, clientY, rect, screen, worldTransform) {
	if (!(rect.width > 0) || !(rect.height > 0) || !(screen.width > 0) || !(screen.height > 0)) {
		throw new Error("The Foundry canvas has invalid screen dimensions.");
	}
	const screenPoint = {
		x: (clientX - rect.left) * screen.width / rect.width,
		y: (clientY - rect.top) * screen.height / rect.height,
	};
	return worldTransform?.applyInverse(screenPoint) ?? screenPoint;
}

export function sceneToClientPoint(point, rect, screen, worldTransform) {
	if (!(rect.width > 0) || !(rect.height > 0) || !(screen.width > 0) || !(screen.height > 0)) {
		throw new Error("The Foundry canvas has invalid screen dimensions.");
	}
	const screenPoint = worldTransform?.apply(point) ?? point;
	return {
		x: rect.left + screenPoint.x * rect.width / screen.width,
		y: rect.top + screenPoint.y * rect.height / screen.height,
	};
}

export function snapScenePoint(grid, point, centerMode) {
	if (typeof grid?.getSnappedPoint !== "function") {
		throw new Error("The active Foundry scene grid does not provide point snapping.");
	}

	const snapped = grid.getSnappedPoint(point, { mode: centerMode });
	if (!Number.isFinite(snapped?.x) || !Number.isFinite(snapped?.y)) {
		throw new Error("The active Foundry scene grid returned an invalid snapped point.");
	}
	return snapped;
}

export function measureSceneDistance(grid, origin, destination) {
	if (typeof grid?.measurePath !== "function") {
		throw new Error("The active Foundry scene grid does not provide path measurement.");
	}

	const result = grid.measurePath([origin, destination], {});
	if (!Number.isFinite(result?.distance)) {
		throw new Error("The active Foundry scene grid returned an invalid measurement.");
	}
	return result.distance;
}

export function sceneDistanceUnit(grid, scene) {
	return grid?.units || scene?.grid?.units || "";
}
