# Desklive 0.3 preview

A live, procedural wallpaper for the primary Windows display. Nearby icons and widgets share sand or a cloud. Drop a folder in open water to grow an island. The WebGL 2 surface and Canvas artwork are generated locally without downloads.

## Get started

1. Download **Desklive-win-x64.zip** from [Releases](https://github.com/maboox/desklive/releases). Exit any previous version using its tray menu. Extract the entire new ZIP to its own folder and run **Desklive.exe**. This unsigned preview needs Windows x64, Explorer, Microsoft Edge WebView2 Runtime and WebGL 2.
2. Double-click the tray icon or select **Widgets & appearance**. The editor uses generic folder markers to show actual icon positions. Choose a scene, add widgets, drag them in the preview, and select **Apply to desktop**. Cancel discards unsaved changes.
3. Right-click the tray icon to switch themes, choose a shoreline, pause, limit to 30 FPS or exit. The app does not change Windows startup, move files, or permanently set the system wallpaper.

## Scenes

| Scene | Motion and style |
| --- | --- |
| Beach | Plumeria has refracted light, flowers, submerged rocks and foliage. Jade ink has green washes, outlined stones and broken foam. Both feature wind, palms, gulls and paddlers. Choose left coast, right coast or islands only. |
| Meadow | Breeze across the grass, a running girl with a kite, a cat, drifting clouds and shadows |
| Ocean | Blue swells, whales, a rocking sailboat, gulls and clouds around files |

## Widgets

Add up to twelve digital clocks, analog dials, calendars or short notes. Change shape, size, background, opacity, text colour and the size of the surrounding beach or cloud. Choose 12 or 24 hours, seconds, Gregorian or Persian date where applicable. Clocks use system time even while motion is paused. Settings, including notes, are saved in plain text in %LOCALAPPDATA%/Desklive/scene-v3.json. Avoid sensitive notes. Widgets are shared across the three scenes and edited in the preview so Explorer keeps receiving normal clicks.

## Browser demo

Download **Desklive.html** from the release and open it in a WebGL 2 browser. Drag sample folders, double-click empty space to add one, and focus a folder before pressing Delete to remove it. Select **Widgets & style** to customize. Keys 1–3 switch scenes, H hides the controls and sample icons, and Space pauses animation. The demo uses separate browser storage when available. Run Desklive.exe --preview for windowed demo mode. Unsupported shell layouts also fall back to a demo.

## Limits and verification

- Only visible icon rectangles are requested from Windows UI Automation. File names and contents are not collected. The WebView2 profile is under %LOCALAPPDATA%/Desklive.
- The Explorer background layer uses undocumented WorkerW behavior. Restart after display changes or Explorer restarts. Rendering targets 60 FPS, lowers resolution on sustained slow frames and pauses when the display is covered. Actual performance depends on hardware.
- [GitHub Actions](https://github.com/maboox/desklive/actions) runs geometry tests, Chromium WebGL and editor tests, then publishes and checks the self-contained Windows x64 package. Successful main builds create a preview release. Windows Explorer interaction, smoothness and hardware performance require a real desktop.
