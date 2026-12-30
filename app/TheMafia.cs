// The Mafia 윈도우 앱: 게임 화면(GitHub Pages)을 전용 창에서 엽니다. 서버와 규칙은 웹 버전과 같습니다.
// 만들기: npm run app  (윈도우에 들어 있는 C# 컴파일러를 씀)
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Reflection;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

[assembly: AssemblyTitle("The Mafia")]
[assembly: AssemblyProduct("The Mafia")]
[assembly: AssemblyVersion("1.0.0.0")]

static class Program
{
    public const string Home = "https://korean568.github.io/TM/";
    public static readonly string Data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "The Mafia");

    [STAThread]
    static void Main(string[] args)
    {
        AppDomain.CurrentDomain.AssemblyResolve += delegate(object s, ResolveEventArgs e)
        {
            byte[] b = Read(new AssemblyName(e.Name).Name + ".dll");
            return b == null ? null : Assembly.Load(b);
        };
        SetProcessDPIAware();
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        Run(args.Length > 0 ? args[0] : null);
    }

    // 부품을 불러온 다음에 창을 만들어야 해서 따로 둠
    static void Run(string shot) { Application.Run(new GameWindow(shot)); }

    public static byte[] Read(string name)
    {
        using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream(name))
        {
            if (s == null) return null;
            byte[] b = new byte[s.Length];
            int n = 0;
            while (n < b.Length) n += s.Read(b, n, b.Length - n);
            return b;
        }
    }

    [System.Runtime.InteropServices.DllImport("user32.dll")]
    static extern bool SetProcessDPIAware();
}

class GameWindow : Form
{
    readonly WebView2 view = new WebView2();
    readonly string shot; // 시험용: 화면을 이 파일로 저장하고 끝남
    bool full;

    public GameWindow(string shot)
    {
        this.shot = shot;
        Text = "The Mafia";
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor = Color.FromArgb(24, 26, 38);
        StartPosition = FormStartPosition.CenterScreen;
        ClientSize = new Size(1280, 760);
        MinimumSize = new Size(480, 360);
        if (shot == null) WindowState = FormWindowState.Maximized;
        view.Dock = DockStyle.Fill;
        view.DefaultBackgroundColor = BackColor;
        view.KeyDown += delegate(object s, KeyEventArgs e) { if (e.KeyCode == Keys.F11) { e.Handled = true; Fullscreen(!full); } };
        Controls.Add(view);
        Load += async delegate { await Open(); };
    }

    async Task Open()
    {
        try
        {
            Directory.CreateDirectory(Program.Data);
            string loader = Path.Combine(Program.Data, "WebView2Loader.dll");
            try { File.WriteAllBytes(loader, Program.Read("WebView2Loader.dll")); } catch (IOException) { } // 앱이 이미 켜져 있으면 그대로 씀
            CoreWebView2Environment.SetLoaderDllFolderPath(Program.Data);
            CoreWebView2Environment env = await CoreWebView2Environment.CreateAsync(null, Path.Combine(Program.Data, "data"));
            await view.EnsureCoreWebView2Async(env);
        }
        catch (Exception)
        {
            // 윈도우에 Edge WebView2가 없으면 평소 쓰는 브라우저로 엶
            Process.Start(Program.Home);
            Close();
            return;
        }
        CoreWebView2 web = view.CoreWebView2;
        web.Settings.AreDefaultContextMenusEnabled = false;
        web.Settings.AreDevToolsEnabled = false;
        web.Settings.IsStatusBarEnabled = false;
        web.Settings.IsZoomControlEnabled = false;
        web.Settings.IsPasswordAutosaveEnabled = false;
        web.NewWindowRequested += delegate(object s, CoreWebView2NewWindowRequestedEventArgs e)
        {
            e.Handled = true;
            if (e.Uri.StartsWith("https://", StringComparison.OrdinalIgnoreCase)) Process.Start(e.Uri);
        };
        web.NavigationCompleted += async delegate(object s, CoreWebView2NavigationCompletedEventArgs e)
        {
            if (!e.IsSuccess && e.HttpStatusCode == 0 && e.WebErrorStatus != CoreWebView2WebErrorStatus.OperationCanceled) { web.NavigateToString(Offline); return; }
            if (shot == null) return;
            await Task.Delay(6000);
            using (FileStream f = File.Create(shot)) await web.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png, f);
            Close();
        };
        web.Navigate(Program.Home);
        view.Focus();
    }

    void Fullscreen(bool on)
    {
        full = on;
        WindowState = FormWindowState.Normal; // 최대화된 채로는 작업 표시줄이 가려지지 않음
        FormBorderStyle = on ? FormBorderStyle.None : FormBorderStyle.Sizable;
        WindowState = FormWindowState.Maximized;
    }

    const string Offline = "<!doctype html><meta charset=utf-8><body style='margin:0;height:100vh;display:grid;place-content:center;gap:18px;text-align:center;background:#181a26;color:#fff;font:20px sans-serif'><div>Can't connect. Check your internet connection.</div><a href='" + Program.Home + "' style='color:#ffd43b'>Try again</a>";
}
