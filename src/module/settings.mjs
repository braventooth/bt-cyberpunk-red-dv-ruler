import { CFG } from "./config.mjs";

export function registerSettings() {
	game.settings.register(CFG.id, "colorScale", {
		name: "CPR.DV.Settings.ColorScale",
		hint: "CPR.DV.Settings.ColorScaleHint",
		scope: "client",
		config: true,
		type: String,
		choices: {
			banded: "CPR.DV.Settings.ColorScaleBanded",
			continuous: "CPR.DV.Settings.ColorScaleContinuous",
		},
		default: "banded",
	});

}
