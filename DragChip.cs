// DragChip.cs is part of YTDrop. Copyright (C) 2026 Brendan Fernandes.
// YTDrop is free software, licensed under the GNU Affero General Public License v3
// or later. See LICENSE.txt. It comes WITHOUT ANY WARRANTY.

// DragChip - tiny always-on-top "drag handle" window for the YTDrop Max for Live device.
//
// Max can't start an OS file drag by itself, so the device asks this helper to pop a
// small chip under the mouse. You press the chip and drag it into Live's arrangement,
// session view, Simpler, anywhere that accepts a file from Explorer.
//
// Protocol (stdin, one command per line):
//   show <full path>   position the chip at the cursor and show it
//   hide               hide it
//   quit               exit
// Or run once with the path as the only argument: DragChip.exe "C:\path\file.wav"
//
// Built automatically by ytdrop.js with the csc.exe that ships in every Windows
// .NET Framework 4.x install:
//   csc /target:winexe /out:DragChip.exe /r:System.Windows.Forms.dll /r:System.Drawing.dll DragChip.cs

using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Windows.Forms;

class Chip : Form
{
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();

    static readonly string LogPath = Path.Combine(Path.GetTempPath(), "DragChip.log");
    public static void Log(string s)
    {
        try { File.AppendAllText(LogPath, DateTime.Now.ToString("HH:mm:ss.fff") + "  " + s + "\r\n"); } catch { }
    }

    string file = "";
    bool oneShot;
    bool dragging;
    Label label;
    System.Windows.Forms.Timer hideTimer;

    Chip(bool oneShot)
    {
        this.oneShot = oneShot;
        FormBorderStyle = FormBorderStyle.None;
        StartPosition = FormStartPosition.Manual;
        TopMost = true;
        ShowInTaskbar = false;
        float scale = 1f;
        using (Graphics g = CreateGraphics()) scale = g.DpiX / 96f;
        Size = new Size((int)(460 * scale), (int)(40 * scale));
        Padding = new Padding(3); // leaves room for the border painted by the form
        BackColor = Color.FromArgb(38, 38, 42);
        ForeColor = Color.FromArgb(240, 240, 240);
        Cursor = Cursors.SizeAll;
        KeyPreview = true;

        label = new Label();
        label.Dock = DockStyle.Fill;
        label.TextAlign = ContentAlignment.MiddleLeft;
        label.Padding = new Padding(10, 0, 10, 0);
        label.Font = new Font("Segoe UI", 10f, FontStyle.Bold);
        label.AutoEllipsis = true;
        label.UseMnemonic = false;
        label.Cursor = Cursors.SizeAll;
        label.MouseDown += OnMouseDown;
        MouseDown += OnMouseDown;
        Controls.Add(label);

        hideTimer = new System.Windows.Forms.Timer();
        hideTimer.Interval = 25000;
        hideTimer.Tick += delegate { HideChip(); };

        KeyDown += delegate (object s, KeyEventArgs e) { if (e.KeyCode == Keys.Escape) { Log("escape"); HideChip(); } };
        Deactivate += delegate { Log("deactivate (dragging=" + dragging + ")"); if (!dragging) HideChip(); };
        Resize += delegate { ApplyRoundedRegion(); };
        ApplyRoundedRegion();
    }

    void ApplyRoundedRegion()
    {
        int r = 10;
        GraphicsPath p = new GraphicsPath();
        p.AddArc(0, 0, r, r, 180, 90);
        p.AddArc(Width - r, 0, r, r, 270, 90);
        p.AddArc(Width - r, Height - r, r, r, 0, 90);
        p.AddArc(0, Height - r, r, r, 90, 90);
        p.CloseFigure();
        Region = new Region(p);
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        base.OnPaint(e);
        using (Pen pen = new Pen(Color.FromArgb(255, 165, 0), 3))
            e.Graphics.DrawRectangle(pen, 1, 1, Width - 3, Height - 3);
    }

    // Keep the chip from stealing focus when it appears; the user is mid-workflow in Live.
    protected override bool ShowWithoutActivation { get { return true; } }

    void OnMouseDown(object sender, MouseEventArgs e)
    {
        if (e.Button != MouseButtons.Left || file.Length == 0 || !File.Exists(file)) return;
        hideTimer.Stop();
        dragging = true;
        Log("drag start: " + file);
        try
        {
            DataObject data = new DataObject();
            data.SetData(DataFormats.FileDrop, new string[] { file });
            DragDropEffects fx = DoDragDrop(data, DragDropEffects.Copy | DragDropEffects.Link | DragDropEffects.Move);
            Log("drag end: " + fx);
        }
        catch (Exception ex) { Log("drag error: " + ex); }
        finally
        {
            dragging = false;
            HideChip();
        }
    }

    public void ShowChip(string path)
    {
        file = path;
        label.Text = "\u2261  " + Path.GetFileName(path) + "   \u2190 drag into Live";
        Point c = Cursor.Position;
        Rectangle screen = Screen.FromPoint(c).WorkingArea;
        int x = Math.Max(screen.Left, Math.Min(c.X - 28, screen.Right - Width));
        int y = Math.Max(screen.Top, Math.Min(c.Y - Height / 2, screen.Bottom - Height));
        Location = new Point(x, y);
        Show();
        TopMost = true;
        hideTimer.Stop();
        hideTimer.Start();
        Log("show at " + Location + " cursor " + c + " visible=" + Visible + " bounds=" + Bounds);
    }

    public void HideChip()
    {
        Log("hide (oneShot=" + oneShot + ")");
        hideTimer.Stop();
        if (oneShot) { Close(); return; }
        Hide();
    }

    [STAThread]
    static void Main(string[] args)
    {
        Log("start args=" + string.Join(" | ", args));
        try { SetProcessDPIAware(); } catch { }
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Application.ThreadException += delegate (object s, ThreadExceptionEventArgs e) { Log("thread exception: " + e.Exception); };
        AppDomain.CurrentDomain.UnhandledException += delegate (object s, UnhandledExceptionEventArgs e) { Log("unhandled: " + e.ExceptionObject); };

        if (args.Length > 0)
        {
            Chip once = new Chip(true);
            once.Load += delegate { once.ShowChip(args[0]); };
            Application.Run(once);
            return;
        }

        Chip chip = new Chip(false);
        IntPtr h = chip.Handle; // force creation so BeginInvoke works before first Show
        ApplicationContext ctx = new ApplicationContext();

        Thread reader = new Thread(delegate ()
        {
            try
            {
                StreamReader sr = new StreamReader(Console.OpenStandardInput(), new UTF8Encoding(false));
                string line;
                while ((line = sr.ReadLine()) != null)
                {
                    line = line.Trim();
                    if (line.Length == 0) continue;
                    string cmd = line, arg = "";
                    int sp = line.IndexOf(' ');
                    if (sp > 0) { cmd = line.Substring(0, sp); arg = line.Substring(sp + 1).Trim().Trim('"'); }
                    string c = cmd.ToLowerInvariant();
                    if (c == "show" && arg.Length > 0) chip.BeginInvoke((MethodInvoker)delegate { chip.ShowChip(arg); });
                    else if (c == "hide") chip.BeginInvoke((MethodInvoker)delegate { chip.HideChip(); });
                    else if (c == "quit") break;
                }
            }
            catch { }
            try { chip.BeginInvoke((MethodInvoker)delegate { ctx.ExitThread(); }); } catch { }
        });
        reader.IsBackground = true;
        reader.Start();

        Application.Run(ctx);
    }
}
