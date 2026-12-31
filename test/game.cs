// A stand-in game: a small window that draws real Direct3D frames, about 60 a second, on Windows' software renderer.
using System; using System.Diagnostics; using System.Runtime.InteropServices; using System.Threading; using System.Windows.Forms;
static class P {
  [StructLayout(LayoutKind.Sequential)] struct Desc { public uint W, H, Num, Den, Format, Scan, Scale, Count, Quality, Usage, Buffers; public IntPtr Window; public int Windowed; public uint Effect, Flags; }
  [DllImport("d3d11.dll")] static extern int D3D11CreateDeviceAndSwapChain(IntPtr adapter, int driver, IntPtr software, uint flags, IntPtr levels, uint nLevels, uint sdk, ref Desc d, out IntPtr swap, out IntPtr device, out int level, out IntPtr context);
  [UnmanagedFunctionPointer(CallingConvention.StdCall)] delegate int Present(IntPtr self, uint sync, uint flags);
  [STAThread] static void Main() {
    var clock = Stopwatch.StartNew(); var f = new Form { Text = "Hades test", Width = 480, Height = 320, TopMost = true }; f.Show(); Application.DoEvents();
    var d = new Desc { W = 480, H = 320, Num = 60, Den = 1, Format = 87, Count = 1, Usage = 0x20, Buffers = 2, Window = f.Handle, Windowed = 1, Effect = 3 }; IntPtr swap, dev, ctx; int lv;
    int hr = D3D11CreateDeviceAndSwapChain(IntPtr.Zero, 5, IntPtr.Zero, 0x20, IntPtr.Zero, 0, 7, ref d, out swap, out dev, out lv, out ctx);
    if (hr != 0) { f.Text = "No Direct3D " + hr.ToString("x"); while (clock.ElapsedMilliseconds < 80000) { Application.DoEvents(); Thread.Sleep(50); } return; }
    var show = (Present)Marshal.GetDelegateForFunctionPointer(Marshal.ReadIntPtr(Marshal.ReadIntPtr(swap), 8 * IntPtr.Size), typeof(Present));
    long n = 0; int last = 1; while (clock.ElapsedMilliseconds < 80000 && !f.IsDisposed) { int r = show(swap, 0, 0); if (r != last || n % 60 == 0) { last = r; f.Text = "present " + r.ToString("x") + " n " + n; } Application.DoEvents(); n++; while (clock.ElapsedMilliseconds < n * 1000 / 60) Thread.Sleep(1); }
  }
}
