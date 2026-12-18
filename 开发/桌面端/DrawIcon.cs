using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;

// 原创图标。用 256 单位坐标绘制，较小尺寸减少细节并加粗线条。
internal static class DrawIcon
{
    static Color Hex(string color) { return ColorTranslator.FromHtml("#" + color); }
    static PointF[] Points(params int[] xy)
    {
        PointF[] result = new PointF[xy.Length / 2];
        for (int i = 0; i < result.Length; i++) result[i] = new PointF(xy[2*i], xy[2*i+1]);
        return result;
    }
    static void Solid(Graphics g, string color, params int[] xy)
    {
        using (SolidBrush b = new SolidBrush(Hex(color))) g.FillPolygon(b, Points(xy));
    }
    static void Stroke(Graphics g, string color, float width, params int[] xy)
    {
        using (Pen p = new Pen(Hex(color), width))
        {
            p.LineJoin = LineJoin.Miter;
            g.DrawLines(p, Points(xy));
        }
    }
    static byte[] Draw(int size)
    {
        bool small = size <= 32;
        const int super = 3;
        using (Bitmap canvas = new Bitmap(size*super, size*super, PixelFormat.Format32bppArgb))
        using (Graphics g = Graphics.FromImage(canvas))
        {
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.ScaleTransform(size * super / 256f, size * super / 256f);
            PointF[] plaque = Points(39,5, 217,5, 251,39, 251,217, 217,251, 39,251, 5,217, 5,39);
            using (LinearGradientBrush bg = new LinearGradientBrush(new Point(58,5), new Point(190,251),
                   Hex("0B3638"), Hex("030A12"))) g.FillPolygon(bg, plaque);
            if (!small)
            {
                using (Pen p = new Pen(Hex("8B7044"), 3)) g.DrawPolygon(p, plaque);
                foreach (int sign in new int[] { -1, 1 })
                {
                    int x = 128 + 100 * sign;
                    Stroke(g, "C9A369", 4, x,83, x,48, x-20*sign,28, x-55*sign,28);
                    Stroke(g, "8B7044", 4, x,173, x,208, x-20*sign,228, x-55*sign,228);
                }
            }
            Solid(g, "04191C", 128,18, 238,128, 128,238, 18,128);
            Stroke(g, "36D6B2", small ? 12:6, 27,137, 18,128, 128,18, 238,128, 128,238, 27,137);
            if (!small)
            {
                Stroke(g,"175D58",3, 49,115, 128,36, 207,115);
                Stroke(g,"175D58",3, 73,165, 128,220, 183,165);
            }
            // 台阶与门楣
            Solid(g,"B0753A", 47,169, 47,147, 68,147, 68,124, 89,124, 89,95, 167,95,
                  167,124, 188,124, 188,147, 209,147, 209,169);
            Solid(g,"FFD68F", 47,169, 47,147, 68,147, 68,124, 89,124, 89,95, 128,95, 128,169);
            Solid(g,"F4BB70", 78,88, 178,88, 165,105, 91,105);
            Solid(g,"FFF1C5", 78,88, 178,88, 172,95, 84,95);
            Solid(g,"071A1E", 100,176, 110,115, 146,115, 156,176);
            Solid(g,"26C7A2", 101,191, 117,137, 139,137, 155,191);
            Solid(g,"ACFFE4", 117,137, 139,137, 142,146, 114,146);
            if (!small)
            {
                Stroke(g,"105451",5, 110,155, 146,155);
                Stroke(g,"105451",5, 104,170, 152,170);
                Stroke(g,"105451",5, 100,185, 156,185);
                Stroke(g,"8F582F",3, 68,127, 108,127);
                Stroke(g,"8F582F",3, 148,127, 188,127);
                Stroke(g,"8F582F",3, 47,150, 104,150);
                Stroke(g,"8F582F",3, 152,150, 209,150);
            }
            Solid(g,"E9FFF0", 128,44, 146,62, 128,80, 110,62);
            Solid(g,"46DEB6", 128,44, 146,62, 128,80);
            using (Bitmap image = new Bitmap(size, size, PixelFormat.Format32bppArgb))
            using (Graphics down = Graphics.FromImage(image))
            using (MemoryStream png = new MemoryStream())
            {
                down.InterpolationMode = InterpolationMode.HighQualityBicubic;
                down.PixelOffsetMode = PixelOffsetMode.HighQuality;
                down.DrawImage(canvas, new Rectangle(0, 0, size, size));
                image.Save(png, ImageFormat.Png);
                return png.ToArray();
            }
        }
    }
    static void Main(string[] args)
    {
        int[] sizes = { 16,20,24,32,40,48,64,96,128,256 };
        byte[][] images = Array.ConvertAll<int, byte[]>(sizes, Draw);
        using (BinaryWriter writer = new BinaryWriter(File.Create(args[0])))
        {
            writer.Write((short)0);
            writer.Write((short)1);
            writer.Write((short)sizes.Length);
            int offset = 6 + sizes.Length * 16;
            for (int i = 0; i < sizes.Length; ++i)
            {
                writer.Write((byte)(sizes[i]%256));
                writer.Write((byte)(sizes[i]%256));
                writer.Write((short)0);
                writer.Write((short)1);
                writer.Write((short)32);
                writer.Write(images[i].Length);
                writer.Write(offset);
                offset += images[i].Length;
            }
            foreach (byte[] png in images) writer.Write(png);
        }
        if (args.Length > 1) File.WriteAllBytes(args[1], images[images.Length-1]);
    }
}
