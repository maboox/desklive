# Desklive · 0.2 preview

An original, procedural live wallpaper prototype for the primary Windows display. Drop a desktop icon in the lagoon to grow an island. Nearby icons share a beach. The scene uses WebGL 2 for the coastline, foam, sea floor, sun and water, and Canvas 2D for the palms, boat, fish and birds. All artwork is drawn at runtime.

## Six adaptive scenes

Choose **Theme** in the Windows tray menu. The selection is saved in %LOCALAPPDATA%/Desklive/theme.txt. In the interactive demo, use the top-right menu or keys 1–6.

| Key | Theme | Details |
| --- | --- | --- |
| 1 | Cayo | Palm crowns sway in gusts over soft shadows. Twin breakers roll up the beach as a sailboat rocks. |
| 2 | Lotus | Koi, lily pads, water rings and a mossy bank |
| 3 | Alpine | Snowy firs, drifting snow, glacier ice and a cabin chimney |
| 4 | Hana | Cherry blossoms, falling petals, meadow trails and a picnic |
| 5 | Zephyr | Hot air balloons and wind sweeping across sand dunes |
| 6 | Orbit | A glowing nebula with planets, moons and a shooting star |

The Windows host defaults to **Islands around icons only**. Turn it off in the tray to keep a permanent coastline at the left. Both modes respond to icon movement. In the demo the bottom layout selector resets the sample folders to a coastal or corner layout.

## Try it without building

Open [src/Beach/index.html](src/Beach/index.html) from a downloaded source folder in an accelerated browser. The demo uses simulated folders. Drag a folder and release, double-click empty space to add one, or press Delete with a folder focused. Click the water for a ripple. H hides or shows the folders, Space pauses or resumes. Reload to reset.

## Get the Windows app

Builds run on GitHub Actions only. A push to main or master, a pull request, or a manual run starts [Desklive Windows](https://github.com/maboox/desklive/actions/workflows/windows.yml).

1. Open [Releases](https://github.com/maboox/desklive/releases). Download **Desklive-win-x64.zip** from the newest preview and extract the entire ZIP. **Desklive.html** runs separately as a browser demo.
2. Run **Desklive.exe** from that folder. The portable package includes .NET. It requires Windows x64, Microsoft Edge WebView2 Runtime, Explorer and hardware-accelerated WebGL 2. This prototype is unsigned.
3. Right-click Desklive in the system tray for pause, 30 FPS, preview, refresh or exit. Exit removes the overlay. No startup or permanent wallpaper change is made.
4. Use **Desklive.exe --preview** for a window with simulated folders instead. An unsupported shell layout also opens a preview window.

The app reads the on-screen bounding boxes of desktop list items using Windows UI Automation. It sends normalized rectangles to the local page. It does not request file names or file contents. A left click over the desktop can generate a water ripple. The WebView2 profile is stored under %LOCALAPPDATA%/Desklive. The scene has no external assets, analytics or remote services.

## Prototype limits and verification

- The wallpaper is for the primary monitor. Restart after display changes or Explorer restarts. The background layer uses undocumented WorkerW behavior that can vary between Windows updates. Desktop organizers are outside this prototype.
- The 60 FPS target is hardware dependent. The water resolution scales down on sustained slow frames. A maximized or full-screen foreground window covering the display pauses animation.
- The beach job validates geometry and exercises WebGL, simulated folders and host messages in Chromium. It cycles through every theme. The Windows job publishes a self-contained x64 package and checks its contents and executable entry point. Successful main builds publish a preview to Releases.
- CI cannot verify the interactive Explorer desktop. After a successful build, check that icons stay selectable, dragging a folder into open water forms dry sand under it, deleting the shortcut restores the water, maximizing and restoring a window pauses and resumes motion, and tray Exit restores the previous desktop.
