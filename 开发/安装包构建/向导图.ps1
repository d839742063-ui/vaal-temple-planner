$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.Drawing
$bitmap=[Drawing.Bitmap]::new(328,628,[Drawing.Imaging.PixelFormat]::Format24bppRgb)
$g=[Drawing.Graphics]::FromImage($bitmap)
$logo=[Drawing.Image]::FromFile((Join-Path $PSScriptRoot '..\桌面端\Temple.png'))
$pen=[Drawing.Pen]::new([Drawing.Color]::FromArgb(54,121,115),1.5)
$brush=[Drawing.Drawing2D.LinearGradientBrush]::new([Drawing.Rectangle]::new(0,0,328,628),[Drawing.Color]::FromArgb(11,26,30),[Drawing.Color]::FromArgb(20,62,61),70.0)
try {
    $g.SmoothingMode='AntiAlias'
    $g.InterpolationMode='HighQualityBicubic'
    $g.FillRectangle($brush,0,0,328,628)
    foreach($i in 0..2) {
        $r=104+10*$i
        $pen.Color=[Drawing.Color]::FromArgb((105-$i*30),110,211,191)
        $g.DrawEllipse($pen,164-$r,181-$r,2*$r,2*$r)
    }
    $g.DrawImage($logo,89,106,150,150)
    foreach($a in 0..8) {
        foreach($b in 0..8) {
            $x=164+36*($a-$b)
            $y=350+30*($a+$b)
            $pen.Color=[Drawing.Color]::FromArgb(74,114,186,172)
            $pen.Width=1.8
            if(($a -eq 4 -and $b -in 0..5) -or ($a -in 2..4 -and $b -eq 5)){
                $pen.Color=[Drawing.Color]::FromArgb(215,238,188,110)
                $pen.Width=3
                $g.FillEllipse([Drawing.Brushes]::Wheat,$x-5,$y-5,10,10)
            }
            $g.DrawPolygon($pen,[Drawing.Point[]]@([Drawing.Point]::new($x,$y-26),[Drawing.Point]::new($x+31,$y),[Drawing.Point]::new($x,$y+26),[Drawing.Point]::new($x-31,$y)))
        }
    }
    $bitmap.Save((Join-Path $PSScriptRoot '向导.bmp'),[Drawing.Imaging.ImageFormat]::Bmp)
} finally {
    $pen.Dispose()
    $logo.Dispose()
    $brush.Dispose()
    $g.Dispose()
    $bitmap.Dispose()
}
