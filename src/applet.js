const Applet = imports.ui.applet;
const PopupMenu = imports.ui.popupMenu;
const Settings = imports.ui.settings;
const Mainloop = imports.mainloop;
const Gio = imports.gi.Gio;
const GLib = imports.gi.GLib;
const St = imports.gi.St;
const Util = imports.misc.util;
const Clutter = imports.gi.Clutter;

const MIN_BRIGHTNESS = 5;
const MAX_BRIGHTNESS = 100;

class ScheduledBrightnessApplet extends Applet.IconApplet {
    _init(metadata, orientation, panel_height, instance_id) {
        super._init(orientation, panel_height, instance_id);
        this.actor.add_style_class_name("scheduled-brightness-applet");
        this.actor.connect("style-changed", () => {
            for (let pseudo of ["active", "checked", "highlight", "focus"]) {
                if (this.actor.has_style_pseudo_class(pseudo)) {
                    this.actor.remove_style_pseudo_class(pseudo);
                }
            }
        });

        this.set_applet_icon_symbolic_name("display-brightness-symbolic");
        this.set_applet_tooltip("Scheduled Brightness");
        this.setAllowedLayout(Applet.AllowedLayout.BOTH);

        this._powerProxy = new Gio.DBusProxy.new_for_bus_sync(
            Gio.BusType.SESSION,
            Gio.DBusProxyFlags.NONE,
            null,
            "org.cinnamon.SettingsDaemon.Power",
            "/org/cinnamon/SettingsDaemon/Power",
            "org.cinnamon.SettingsDaemon.Power.Screen",
            null,
        );

        // Bind settings from settings-schema.json
        this.settings = new Settings.AppletSettings(this, metadata.uuid, instance_id);
        this.settings.bind("schedule-enabled", "scheduleEnabled", () =>
            this._onScheduleSettingChanged(),
        );
        this.settings.bind("day-time", "dayTime");
        this.settings.bind("day-brightness", "dayBrightness");
        this.settings.bind("night-time", "nightTime");
        this.settings.bind("night-brightness", "nightBrightness");

        this.menu = new Applet.AppletPopupMenu(this, orientation);
        this._menuManager.addMenu(this.menu);

        this._currentBrightness = this._getCurrentBrightness();
        this._buildMenu(this._currentBrightness);

        this.actor.connect("scroll-event", (actor, event) => this._onScrollEvent(event));

        // Start 60-second loop to check the schedule
        this._lastAppliedPhase = null;
        this._checkSchedule();
        this._timerId = Mainloop.timeout_add_seconds(60, () => {
            this._checkSchedule();
            return true;
        });
    }

    _buildMenu(initialBrightness) {
        this._brightnessLabel = new PopupMenu.PopupMenuItem(`Brightness: ${initialBrightness}%`, {
            reactive: false,
        });
        this.menu.addMenuItem(this._brightnessLabel);

        this._slider = new PopupMenu.PopupSliderMenuItem(initialBrightness / 100);
        this._slider.connect("value-changed", (slider, value) => {
            let percent = Math.round(value * 100);
            this._applyBrightness(percent);
        });
        this.menu.addMenuItem(this._slider);
        this.menu.addMenuItem(new PopupMenu.PopupSeparatorMenuItem());

        this._scheduleSwitch = new PopupMenu.PopupSwitchMenuItem(
            "Auto Adjust on Schedule",
            this.scheduleEnabled,
        );
        this._scheduleSwitch.connect("toggled", (item, state) => {
            this.scheduleEnabled = state;
            if (state) this._checkSchedule(true);
        });

        this.menu.addMenuItem(this._scheduleSwitch);
        this._applet_context_menu.connect("open-state-changed", (menu, isOpen) => {
            if (isOpen) {
                this.menu.close();
                this._menuManager.removeMenu(this.menu);
            } else {
                this._menuManager.addMenu(this.menu);
            }
        });

        let configItem = new PopupMenu.PopupIconMenuItem(
            "Configure Schedule",
            "xsi-preferences",
            imports.gi.St.IconType.SYMBOLIC,
        );
        configItem.connect("activate", () => this.configureApplet());
        this.menu.addMenuItem(configItem);
    }

    configureApplet() {
        let targetTitle = "Scheduled Brightness";
        let existingWindow = global
            .get_window_actors()
            .map((actor) => actor.get_meta_window())
            .find((win) => win && win.get_title() && win.get_title().includes(targetTitle));
        if (existingWindow) {
            existingWindow.activate(global.get_current_time());
        } else {
            super.configureApplet();
        }
    }

    on_applet_clicked(event) {
        if (!this.menu.isOpen) {
            let current = this._getCurrentBrightness();
            this._slider.setValue(current / 100);
            this._brightnessLabel.label.set_text(`Brightness: ${current}%`);
        }
        this.menu.toggle();
    }

    _onScrollEvent(event) {
        let direction = event.get_scroll_direction();
        let step = 2;
        let delta = 0;

        if (direction === Clutter.ScrollDirection.UP) {
            delta = step;
        } else if (direction === Clutter.ScrollDirection.DOWN) {
            delta = -step;
        } else if (direction === Clutter.ScrollDirection.SMOOTH) {
            let [, dy] = event.get_scroll_delta();
            if (dy < 0) delta = +step;
            else if (dy > 0) delta = -step;
        }
        if (delta !== 0) {
            let next = Math.max(
                MIN_BRIGHTNESS,
                Math.min(MAX_BRIGHTNESS, this._currentBrightness + delta),
            );
            this._applyBrightness(next);
        }

        return Clutter.EVENT_STOP;
    }

    _onScheduleSettingChanged() {
        if (this._scheduleSwitch) {
            this._scheduleSwitch.setToggleState(this.scheduleEnabled);
        }
    }

    _checkSchedule(force = false) {
        if (!this.scheduleEnabled) return;

        let now = new Date();
        let currentMins = now.getHours() * 60 + now.getMinutes();
        let dayMins = this.dayTime.h * 60 + this.dayTime.m;
        let nightMins = this.nightTime.h * 60 + this.nightTime.m;

        let isDay =
            dayMins < nightMins
                ? currentMins >= dayMins && currentMins < nightMins
                : currentMins >= dayMins || currentMins < nightMins;

        let phase = isDay ? "day" : "night";
        if (force || phase !== this._lastAppliedPhase) {
            this._lastAppliedPhase = phase;
            let target = isDay ? this.dayBrightness : this.nightBrightness;
            this._slider.setValue(target / 100);
            this._applyBrightness(target);
        }
    }

    _getCurrentBrightness() {
        try {
            let result = this._powerProxy.call_sync(
                "GetPercentage",
                null,
                Gio.DBusCallFlags.NONE,
                -1,
                null,
            );
            let [percent] = result.deep_unpack();
            return percent;
        } catch (e) {
            global.logError(`[scheduled-brightness@custom] Failed to read brightness: ${e}`);
            return 80;
        }
    }

    _applyBrightness(targetPercent) {
        let safePercent = Math.max(MIN_BRIGHTNESS, Math.min(MAX_BRIGHTNESS, targetPercent));

        try {
            this._powerProxy.call_sync(
                "SetPercentage",
                new GLib.Variant("(u)", [safePercent]),
                Gio.DBusCallFlags.NONE,
                -1,
                null,
            );

            let roundedPercentBrightness = Math.round(this._getCurrentBrightness());
            this._currentBrightness = roundedPercentBrightness;

            this._slider.setValue(roundedPercentBrightness / 100);
            this._brightnessLabel.label.set_text(`Brightness: ${roundedPercentBrightness}%`);
            this.set_applet_tooltip(`Brightness: ${roundedPercentBrightness}%`);
        } catch (e) {
            global.logError(`[scheduled-brightness@custom] Failed to set brightness: ${e}`);
        }
    }

    on_applet_removed_from_panel(deleteConfig) {
        // Clean up background timer when applet is removed or reloaded.
        if (this._timerId) {
            Mainloop.source_remove(this._timerId);
            this._timerId = null;
        }
        this.settings.finalize();
    }
}

function main(metadata, orientation, panel_height, instance_id) {
    return new ScheduledBrightnessApplet(metadata, orientation, panel_height, instance_id);
}
