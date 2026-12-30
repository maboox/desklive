using System;
using System.Collections.Generic;
using System.Drawing;
using System.Linq;
using System.Runtime.InteropServices;
using System.Windows.Automation;

namespace Desklive;

// Explorer exposes no documented wallpaper HWND contract. Only attach to a
// separate background WorkerW. Never reparent the icon view or hide a shell window.
internal static class Shell
{
    internal readonly record struct Desktop(nint Background, nint List, bool Raised);
    private delegate bool EnumProc(nint window, nint state);
    [StructLayout(LayoutKind.Sequential)] private struct Rect { public int Left, Top, Right, Bottom; }
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern nint FindWindow(string cls, string? title);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] private static extern nint FindWindowEx(nint parent, nint after, string cls, string? title);
    [DllImport("user32.dll")] private static extern bool EnumWindows(EnumProc proc, nint state);
    [DllImport("user32.dll")] private static extern nint SendMessageTimeoutW(nint hwnd, uint msg, nint w, nint l, uint flags, uint ms, out nint result);
    [DllImport("user32.dll")] private static extern int GetWindowLongW(nint hwnd, int index);
    [DllImport("user32.dll")] private static extern int SetWindowLongW(nint hwnd, int index, int value);
    [DllImport("user32.dll", SetLastError = true)] private static extern nint SetParent(nint child, nint parent);
    [DllImport("user32.dll")] private static extern bool SetWindowPos(nint hwnd, nint after, int x, int y, int width, int height, uint flags);
    [DllImport("user32.dll")] private static extern bool SetLayeredWindowAttributes(nint hwnd, uint key, byte alpha, uint flags);
    [DllImport("user32.dll")] private static extern bool ScreenToClient(nint hwnd, ref Point point);
    [DllImport("user32.dll")] private static extern bool IsWindowVisible(nint hwnd);
    [DllImport("user32.dll")] internal static extern bool IsWindow(nint hwnd);
    [DllImport("user32.dll")] private static extern nint GetForegroundWindow();
    [DllImport("user32.dll")] private static extern bool GetWindowRect(nint hwnd, out Rect rect);
    [DllImport("user32.dll")] private static extern bool IsZoomed(nint hwnd);
    [DllImport("user32.dll")] private static extern bool IsIconic(nint hwnd);
    [DllImport("user32.dll")] private static extern short GetAsyncKeyState(int key);
    [DllImport("user32.dll")] private static extern nint WindowFromPoint(Point pt);

    private static nint Child(nint parent, string cls) => parent == 0 ? 0 : FindWindowEx(parent, 0, cls, null);

    internal static Desktop WaitForDesktop(int timeout, bool login)
    {
        var until=Environment.TickCount64+timeout;
        var last=default(Desktop);
        do
        {
            if(FindWindow("Progman",null)!=0)
            {
                var current=Locate();
                if(current.Background!=0 && current.List!=0 && (!login || current==last))
                    return current;
                last=current;
            }
            System.Threading.Thread.Sleep(400);
        }while(Environment.TickCount64<until);
        return last;
    }

    internal static Desktop Locate()
    {
        nint root = FindWindow("Progman", null);
        if (root == 0) return default;
        bool raised = (GetWindowLongW(root, -20) & 0x00200000) != 0;
        SendMessageTimeoutW(root, 0x052C, 0xD, 1, 2, 1000, out _);
        if (raised)
        {
            nint view = Child(root, "SHELLDLL_DefView");
            nint wall = Child(root, "WorkerW");
            if (view != 0 && wall != 0) return new(wall, Child(view, "SysListView32"), true);
        }
        Desktop result = default;
        bool Visit(nint hwnd, nint _)
        {
            nint view = Child(hwnd, "SHELLDLL_DefView");
            if (view == 0) return true;
            nint wall = FindWindowEx(0, hwnd, "WorkerW", null);
            if (wall == 0 || Child(wall, "SHELLDLL_DefView") != 0) return true;
            result = new(wall, Child(view, "SysListView32"), false);
            return false;
        }
        EnumWindows(Visit, 0);
        if (result.Background == 0 && !raised)
        {
            SendMessageTimeoutW(root, 0x052C, 0, 0, 2, 1000, out _);
            EnumWindows(Visit, 0);
        }
        return result;
    }

    internal static bool Attach(nint hwnd, Desktop desktop, Rectangle bounds)
    {
        if (desktop.Background == 0 || desktop.List == 0) return false;
        int originalStyle = GetWindowLongW(hwnd, -16), originalEx = GetWindowLongW(hwnd, -20);
        SetWindowLongW(hwnd, -16, (originalStyle & 0x7fffffff) | 0x40000000);
        if (desktop.Raised)
        {
            SetWindowLongW(hwnd, -20, originalEx | 0x80000);
            SetLayeredWindowAttributes(hwnd, 0, 255, 2);
        }
        var previous = SetParent(hwnd, desktop.Background);
        if (previous == 0 && Marshal.GetLastWin32Error() != 0)
        {
            SetWindowLongW(hwnd, -16, originalStyle);
            SetWindowLongW(hwnd, -20, originalEx);
            return false;
        }
        Point p = bounds.Location;
        if (!ScreenToClient(desktop.Background, ref p) ||
            !SetWindowPos(hwnd, 0, p.X, p.Y, bounds.Width, bounds.Height, 0x0030))
            throw new InvalidOperationException("Could not position the wallpaper. Use preview mode.");
        return true;
    }

    internal static bool Covered(Rectangle bounds, nint host)
    {
        var foreground = GetForegroundWindow();
        if (foreground == 0 || foreground == host || IsIconic(foreground) ||
            foreground == FindWindow("Progman", null) || Child(foreground, "SHELLDLL_DefView") != 0 ||
            !GetWindowRect(foreground, out var r)) return false;
        var rect = Rectangle.FromLTRB(r.Left,r.Top,r.Right,r.Bottom);
        var visible = Rectangle.Intersect(rect, bounds);
        if (visible.Width < bounds.Width-2 || visible.Height < bounds.Height*.86) return false;
        return IsZoomed(foreground) || visible.Height >= bounds.Height-2;
    }

    internal static bool LeftOnDesktop(Point pt, nint list, out bool down)
    {
        down = GetAsyncKeyState(1) < 0;
        return WindowFromPoint(pt) == list;
    }

    // Runs on an MTA worker thread. Cache only geometry and never request an
    // automation element name, file path, image, or file contents.
    internal static System.Windows.Rect[] ReadPositions(nint list)
    {
        if (!IsWindowVisible(list)) return [];
        var root = AutomationElement.FromHandle(list);
        var request = new CacheRequest { AutomationElementMode = AutomationElementMode.None, TreeScope = TreeScope.Element };
        request.Add(AutomationElement.BoundingRectangleProperty);
        AutomationElementCollection nodes;
        using (request.Activate())
            nodes = root.FindAll(TreeScope.Children, new PropertyCondition(AutomationElement.ControlTypeProperty,ControlType.ListItem));
        return nodes.Cast<AutomationElement>().Select(node=>node.Cached.BoundingRectangle).ToArray();
    }

    internal static double[][] Normalize(System.Windows.Rect[] positions,Rectangle bounds)
    {
        var result=new List<double[]>();
        foreach(var r in positions)
        {
            if (r.IsEmpty || r.Width <= 0 || r.Height <= 0 || r.Right <= bounds.Left || r.Bottom <= bounds.Top ||
                r.Left >= bounds.Right || r.Top >= bounds.Bottom) continue;
            result.Add([(r.Left-bounds.Left)/bounds.Width, (r.Top-bounds.Top)/bounds.Height,
                        r.Width/bounds.Width, r.Height/bounds.Height]);
        }
        return result.OrderBy(p=>p[1]).ThenBy(p=>p[0]).ToArray();
    }
}
