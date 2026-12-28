# Scheduled-Brightness

Applet made for Linux Cinnamon desktop environments that provides brightness-adjust slider, and a schedulable day/night brightness override.

<p align="center">
    <img src="public/1.png" width=100%>
</p>

## Table of Contents

- [About](#about)
- [Installation](#installation)
    - [File Structure](#file-structure)
- [Features](#features)
    - [Brightness Slider](#brightness-slider)
    - [Day/Night Configuration](#daynight-configuration)
- [Tech Stack](#tech-stack)

## About

Scheduled Brightness is a custom-made applet for Linux Cinnamon desktop environments that provides a brightness-adjust slider, and a schedulable day/night brightness override.

This was created to address an issue encountered in Linux Mint of adjusting brightness based on the time of day. Navigating to the power management settings to adjust the brightness seemed inconvenient, and the existing applets either only controlled the spectrum of colors displayed (but not the brightness), or competed with native night-mode display settings.

The applet is lightweight, and doesn't compete with other display programs. It checks the day/night schedule configuration to set a brightness as a reminder to be conscious of your device's blue-light.

<img src="public/2.png" width="100%">

## Installation

The following steps can be taken to install Brightness Scheduler in Linux OS with Cinnamon desktop:

1. Download and extract the repository.
2. Open the extracted repository folder in terminal
3. Run `mkdir -p ~/.local/share/cinnamon/applets/scheduled-brightness@custom && cp -r src/. ~/.local/share/cinnamon/applets/scheduled-brightness@custom` to create a new applet folder and copy the src contents over to the new applet folder location.
4. Open 'Applets' from Linux menu and locate 'Scheduled Brightness' from 'Manage' tab.
5. Click the applet, and click the '+' icon to add the applet to your taskbar.
6. Click the applet icon to open the brightness slider, and click **Configure Schedule** to open the day/night configuration menu.

### File Structure

```text
scheduled-brightness@custom/
├── applet.js              # Main applet logic, popup menu UI, D-Bus calls, and schedule loop
├── metadata.json          # Applet UUID, name, description, and icon metadata
├── settings-schema.json   # Native Cinnamon settings UI definitions (timechoosers and scales)
```

## Features

### Brightness Slider

The applet provides a quick-access slider to adjust screen brightness. It achieves this with Cinnamon's built-in SettingsDaemon and Gio DBusProxy. This allows a user to override the configured scheduled brightness conveniently without disabling the configuration.

### Day/Night Configuration

1. Left-click the brightness icon on your panel and select **Configure Schedule** (or right-click the icon and select **Configure...**).
2. Toggle **Enable scheduled brightness changes** on or off.
3. Set your **Daytime start** time and **Daytime brightness (%)**.
4. Set your **Nighttime start** time and **Nighttime brightness (%)**.

<p align="center">
    <img src="public/3.png" width=75%>
</p>

## Tech Stack

- **JavaScript** - Used to build the core logic and behavior of the Cinnamon applet.

### Enjoy!

[Back to Top](#table-of-contents)
