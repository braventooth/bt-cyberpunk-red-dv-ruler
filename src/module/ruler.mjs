import { CFG } from "./config.mjs";
import { createFrameScheduler } from "./frame-scheduler.mjs";
import {
	dvColor,
	formatDvOverlayRows,
	getWeaponDvResults,
	normalizeDvTable,
	normalizeDvTableName,
} from "./range.mjs";
import { captureCanvasPointerDown, captureCanvasPointerUp } from "./pointer-input.mjs";
import {
	clientToScenePoint,
	measureSceneDistance,
	sceneDistanceUnit,
	snapScenePoint,
	sceneToClientPoint,
} from "./scene-measurement.mjs";

function setAttributeIfChanged(element, name, value) {
	const text = String(value);
	if (element.getAttribute(name) !== text) element.setAttribute(name, text);
}

export class DVRangeRuler {
	#active = false;
	#dragging = false;
	#selectedWeapon = null;
	#origin = null;
	#destination = null;
	#svg = null;
	#tableCache = new Map();
	#tablesLoading = null;
	#missingDvTableNames = new Set();
	#rendering = false;
	#renderPending = false;
	#renderScheduler = createFrameScheduler((generation) => {
		if (this.#rendering) {
			this.#renderPending = true;
			return;
		}
		this.#rendering = true;
		void this.#render(generation)
			.catch((error) => {
				console.error(`${CFG.title} | Failed to render ruler.`, error);
			})
			.finally(() => {
				this.#rendering = false;
				if (this.#renderPending) {
					this.#renderPending = false;
					this.#renderScheduler.schedule();
				}
			});
	});

	activate() {
		this.#createOverlay();
		this.#bindEvents();
		window.addEventListener("resize", () => this.refresh());
	}

	get selectedWeapon() {
		return this.#selectedWeapon;
	}

	setSelectedWeapon(weapon) {
		this.#selectedWeapon = weapon;
		this.setActive(Boolean(weapon));
		if (this.#origin && this.#destination) this.#renderScheduler.schedule();
	}

	syncControlState() {
		const activeControl = ui.controls?.control;
		if (activeControl && activeControl.name !== CFG.id) this.setActive(false);
	}

	refresh() {
		if (this.#origin && this.#destination) this.#renderScheduler.schedule();
	}

	setActive(active) {
		this.#active = Boolean(active);
		if (!active) this.#cancel();
		document.body.classList.toggle("dv-ruler-active", this.#active);
	}

	#createOverlay() {
		this.#svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
		this.#svg.classList.add("dv-ruler-overlay");
		this.#svg.innerHTML = `
			<defs>
				<marker id="dv-ruler-arrowhead" markerWidth="10" markerHeight="10" refX="9" refY="5" orient="auto" markerUnits="userSpaceOnUse">
					<path class="dv-ruler-arrowhead" d="M 0 0 L 10 5 L 0 10 Z"></path>
				</marker>
			</defs>
			<g class="dv-ruler-line-group" visibility="hidden">
				<line class="dv-ruler-line" marker-end="url(#dv-ruler-arrowhead)"></line>
				<circle class="dv-ruler-origin" r="5"></circle>
				<rect class="dv-ruler-label-bg" rx="5"></rect>
				<text class="dv-ruler-label" text-anchor="middle"></text>
			</g>
		`;
		document.body.appendChild(this.#svg);

	}

	#bindEvents() {
		window.addEventListener("pointerdown", (event) => {
			this.syncControlState();
			captureCanvasPointerDown(event, canvas.app?.view, this.#active, (pointerEvent) => {
				this.#origin = this.#clientToScene(pointerEvent.clientX, pointerEvent.clientY);
				this.#destination = this.#origin;
				this.#dragging = true;
			});
		}, true);

		document.addEventListener("pointermove", (event) => {
			if (!this.#dragging) return;
			this.#destination = this.#clientToScene(event.clientX, event.clientY);
			this.#renderScheduler.schedule();
		});

		window.addEventListener("pointerup", (event) => {
			captureCanvasPointerUp(event, this.#dragging, (pointerEvent) => {
				this.#destination = this.#clientToScene(pointerEvent.clientX, pointerEvent.clientY);
				this.#renderScheduler.schedule();
				this.#dragging = false;
			});
		}, true);

		document.addEventListener("keydown", (event) => {
			if (event.key === "Escape") this.#cancel();
		});
	}

	#cancel() {
		this.#renderScheduler.cancel();
		this.#renderPending = false;
		this.#dragging = false;
		this.#origin = null;
		this.#destination = null;
		this.#hideOverlay();
	}

	#clientToScene(clientX, clientY) {
		const { rect, screen, worldTransform } = this.#coordinateContext();
		const point = clientToScenePoint(clientX, clientY, rect, screen, worldTransform);
		return snapScenePoint(canvas.grid, point, CONST.GRID_SNAPPING_MODES.CENTER);
	}

	#sceneToClient(point) {
		const { rect, screen, worldTransform } = this.#coordinateContext();
		return sceneToClientPoint(point, rect, screen, worldTransform);
	}

	#coordinateContext() {
		const view = canvas.app?.view;
		const screen = canvas.app?.renderer?.screen ?? canvas.app?.screen;
		const worldTransform = canvas.stage?.worldTransform;
		if (!view || !screen || !worldTransform) {
			throw new Error(`${CFG.title} | Foundry canvas coordinates are not available.`);
		}
		return { rect: view.getBoundingClientRect(), screen, worldTransform };
	}

	#measureDistance(origin, destination) {
		return measureSceneDistance(canvas.grid, origin, destination);
	}

	async #loadSystemDvTables() {
		if (this.#tablesLoading) return this.#tablesLoading;
		this.#tablesLoading = (async () => {
			const compendiumId =
				game.settings.get(game.system.id, "dvRollTableCompendium")
				?? "cyberpunk-red-core.internal_dv-tables";
			const pack = game.packs.get(compendiumId);
			if (!pack) {
				console.error(`${CFG.title} | Cyberpunk RED DV compendium not found: ${compendiumId}`);
				return;
			}
			const tables = await pack.getDocuments();
			for (const table of tables) {
				this.#tableCache.set(normalizeDvTableName(table.name), normalizeDvTable(table));
			}
		})();
		await this.#tablesLoading;
	}

	async #getWeaponTable(name) {
		if (!name) return null;
		await this.#loadSystemDvTables();
		const table = this.#tableCache.get(normalizeDvTableName(name)) ?? null;
		if (!table && !this.#missingDvTableNames.has(name)) {
			this.#missingDvTableNames.add(name);
			console.warn(
				`${CFG.title} | No Cyberpunk RED DV table matched "${name}". Available tables: ${[...this.#tableCache.keys()].join(", ")}`,
			);
		}
		return table;
	}

	async #render(generation) {
		if (!this.#origin || !this.#destination) return;

		const origin = this.#sceneToClient(this.#origin);
		const destination = this.#sceneToClient(this.#destination);
		const distance = this.#measureDistance(this.#origin, this.#destination);
		const selectedWeapon = this.#selectedWeapon;
		const selectedWeapons = selectedWeapon
			? (Array.isArray(selectedWeapon.weapons) ? selectedWeapon.weapons : [selectedWeapon])
			: [];
		const weaponResults = await getWeaponDvResults(
			selectedWeapons,
			distance,
			(tableName) => this.#getWeaponTable(tableName),
		);
		if (!this.#renderScheduler.isCurrent(generation)) return;
		const knownDvs = weaponResults
			.map((result) => result.dv)
			.filter((dv) => dv != null);
		const highestDv = knownDvs.length ? Math.max(...knownDvs) : null;
		const color = dvColor(highestDv, game.settings.get(CFG.id, "colorScale"));
		const unit = sceneDistanceUnit(canvas.grid, canvas.scene);
		const distanceText = `${Math.round(distance * 10) / 10}`;
		const overlayRows = formatDvOverlayRows(
			distanceText,
			unit || "m",
			weaponResults,
			game.i18n.localize("CPR.DV.Panel.DvUnavailable"),
		);

		const group = this.#svg.querySelector(".dv-ruler-line-group");
		const line = this.#svg.querySelector(".dv-ruler-line");
		const originDot = this.#svg.querySelector(".dv-ruler-origin");
		const arrowhead = this.#svg.querySelector(".dv-ruler-arrowhead");
		const labelText = this.#svg.querySelector(".dv-ruler-label");
		const labelBg = this.#svg.querySelector(".dv-ruler-label-bg");
		group.setAttribute("visibility", "visible");
		line.setAttribute("x1", origin.x);
		line.setAttribute("y1", origin.y);
		line.setAttribute("x2", destination.x);
		line.setAttribute("y2", destination.y);
		line.setAttribute("stroke", color);
		originDot.setAttribute("cx", origin.x);
		originDot.setAttribute("cy", origin.y);
		originDot.setAttribute("fill", color);
		arrowhead.setAttribute("fill", color);

		const midpointX = (origin.x + destination.x) / 2;
		const midpointY = (origin.y + destination.y) / 2;
		const lineHeight = 18;
		const firstBaseline = midpointY - 10 - (overlayRows.length - 1) * lineHeight;
		const tspans = [...labelText.children];
		while (tspans.length < overlayRows.length) {
			const tspan = document.createElementNS("http://www.w3.org/2000/svg", "tspan");
			labelText.appendChild(tspan);
			tspans.push(tspan);
		}
		while (tspans.length > overlayRows.length) {
			tspans.pop().remove();
		}
		for (const [index, row] of overlayRows.entries()) {
			const tspan = tspans[index];
			setAttributeIfChanged(tspan, "x", midpointX);
			setAttributeIfChanged(tspan, "y", firstBaseline + index * lineHeight);
			setAttributeIfChanged(tspan, "fill", dvColor(row.dv, game.settings.get(CFG.id, "colorScale")));
			if (tspan.textContent !== row.text) tspan.textContent = row.text;
		}

		const width = Math.max(92, ...overlayRows.map((row) => row.text.length * 8));
		const backgroundHeight = 24 + (overlayRows.length - 1) * lineHeight;
		labelBg.setAttribute("x", midpointX - width / 2);
		labelBg.setAttribute("y", firstBaseline - 19);
		labelBg.setAttribute("width", width);
		labelBg.setAttribute("height", backgroundHeight);

	}

	#hideOverlay() {
		if (!this.#svg) return;
		this.#svg.querySelector(".dv-ruler-line-group")?.setAttribute("visibility", "hidden");
	}
}
