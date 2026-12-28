# Desklive 0.5 preview

A live, procedural wallpaper for the primary Windows display. Nearby icons and widgets share sand or a cloud. Drop a folder in open water to grow an island. The WebGL 2 surface and Canvas artwork are generated locally without downloads.

## Get started

1. Download **Desklive-win-x64.zip** from [Releases](https://github.com/maboox/desklive/releases). Exit any previous version using its tray menu. Extract the entire new ZIP to its own folder and run **Desklive.exe**. This unsigned preview needs Windows x64, Explorer, Microsoft Edge WebView2 Runtime and WebGL 2.
2. Double-click the tray icon or select **Open Desklive Studio**. The editor uses generic folder markers to show actual icon positions. Choose a scene, add widgets, drag them in the preview, and select **Apply to desktop**. Cancel discards unsaved changes.
3. Right-click the tray icon to switch themes, choose a shoreline, pause, limit to 30 FPS or exit. At first launch, both scheduled changes and launch at sign-in are off.

## Scenes

| Scene | Motion and style |
| --- | --- |
| Beach · Tide pool | Close-up shallows, rocks, frangipani, drifting pink petals, fish and shore crabs under overhanging branches |
| Beach · Archipelago | Palm islands, gulls, a sailing sloop and a smaller motorboat leaving wakes along their tracks |
| Meadow | Trees and shrubs, grass, wildflowers and drifting leaves. Click to send a gust through the vegetation. |
| Ocean | Blue swells, whales, sailboats, small click wakes and drifting clouds |
| Forest | A footpath through swaying evergreens, falling leaves, icon clearings and fireflies |
| Old Map | Parchment, coasts around widgets, mountains, settlements, smoke and sailing ships |

**Beach view** selects the camera. **Beach water** selects Plumeria or Jade Ink independently. **Beach layout** selects the side with a stretch of sand or a group of small islands. Islands only keeps just the ones built around icons and widgets. All combinations share the same saved widgets. Existing settings carry forward. The sliders under **Scene details** belong to that view. Adjusting moving clouds leaves icon clouds in place. Tree and flower controls refer to groups.

Click water in the demo or on the desktop to disturb the surface. Clicks add to a shared height field. Wavefronts interact, slow near shore and decay over several seconds. The solver sleeps when idle. Boats, fish and whales use a navigable water grid with extra clearance for their body, the tides and rocks. Paths are recalculated when geometry changes. A crowded desktop with no room to move may have fewer animals or boats.

## Widgets

Add up to twelve widgets. Drag or use the nine position buttons. The center button sets both coordinates to 50%. Choose a design before adjusting its fonts, weight, text alignment, size and colors. Each widget has its own settings. The clock and dial styles include Minimal, Classic, Glass, Notebook and four original adventure, magic, superhero and fantasy designs.

- Pick a digital or analog clock, world time, Persian or Gregorian date, daily or yearly progress or an event countdown.
- Double-click a sticky note in Studio to edit up to 480 characters. Choose Apply to keep the text. Widgets stay below desktop icons so Explorer still receives clicks.
- Enter a direct HTTPS RSS or Atom URL and select **Load headlines** or Apply. Desklive contacts that address at launch and every 15 minutes. It displays up to 15 titles in rotation. The feed provider sees your request. Redirects and feeds over 1 MiB are unsupported. Browser previews also require the provider to allow CORS.
- Widget text, feed URLs and preferences are stored as plain text in %LOCALAPPDATA%/Desklive/scene-v3.json. Avoid sensitive data.

## Settings

Enable **Change scene daily** for a five-scene rotation at local midnight, catching up on the next launch. An open editor defers the switch. Enable **Launch at sign-in** to register the current executable in the Windows account's Run key. Apply to confirm. Turn it off before moving or deleting the portable folder. The browser demo cannot change Windows startup.

## Browser demo

Download **Desklive.html** from the release and open it in a WebGL 2 browser. Drag sample folders, double-click empty space to add one, and focus a folder before pressing Delete to remove it. Select **Widgets & style** to customize. Keys 1–5 switch scenes, H hides the controls and sample icons, and Space pauses animation. The demo uses separate browser storage when available. Run Desklive.exe --preview for windowed demo mode. Unsupported shell layouts also fall back to a demo.

## Limits and verification

- Only visible icon rectangles are requested from Windows UI Automation. File names and contents are not collected. The WebView2 profile is under %LOCALAPPDATA%/Desklive.
- The Explorer background layer uses undocumented WorkerW behavior. Restart after display changes or Explorer restarts. Rendering targets 60 FPS, lowers resolution on sustained slow frames and pauses when the display is covered. Actual performance depends on hardware.
- [GitHub Actions](https://github.com/maboox/desklive/actions) runs geometry tests, Chromium WebGL and editor tests, then publishes and checks the self-contained Windows x64 package. Successful main builds create a preview release. Windows Explorer interaction, smoothness and hardware performance require a real desktop.
