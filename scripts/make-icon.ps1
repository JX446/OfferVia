Add-Type -AssemblyName System.Drawing

$outDir = Join-Path $PSScriptRoot "..\build\icons"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null

function New-RoundedPath([float]$x, [float]$y, [float]$w, [float]$h, [float]$r) {
  $p = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $p.AddArc($x, $y, $d, $d, 180, 90)
  $p.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $p.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $p.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $p.CloseFigure()
  return $p
}

function C([string]$hex, [int]$alpha = 255) {
  $c = [System.Drawing.ColorTranslator]::FromHtml($hex)
  return [System.Drawing.Color]::FromArgb($alpha, $c.R, $c.G, $c.B)
}

$S = 512
$bmp = New-Object System.Drawing.Bitmap($S, $S, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
$g = [System.Drawing.Graphics]::FromImage($bmp)
$g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
$g.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
$g.Clear([System.Drawing.Color]::Transparent)

# --- Background: rounded square with diagonal gradient ---
$radius = [float]($S * 0.225)
$bgPath = New-RoundedPath 0 0 $S $S $radius
$bgBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
  (New-Object System.Drawing.Point(0, 0)),
  (New-Object System.Drawing.Point($S, $S)),
  (C '#202838'),
  (C '#080a0e')
)
$g.FillPath($bgBrush, $bgPath)

# soft top-left glow
$glowPath = New-Object System.Drawing.Drawing2D.GraphicsPath
$glowPath.AddEllipse(-140, -180, 520, 520)
$glowBrush = New-Object System.Drawing.Drawing2D.PathGradientBrush($glowPath)
$glowBrush.CenterColor = (C '#4fffb0' 26)
$glowBrush.SurroundColors = @((C '#4fffb0' 0))
$g.FillPath($glowBrush, $glowPath)

# --- V mark ---
$vPath = New-Object System.Drawing.Drawing2D.GraphicsPath
$vPath.AddLine(150, 186, 256, 330)
$vPath.AddLine(256, 330, 362, 186)

# halo layers
$halo = New-Object System.Drawing.Pen((C '#4fffb0' 18), 92)
$halo.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$halo.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$halo.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
$g.DrawPath($halo, $vPath)

$mid = New-Object System.Drawing.Pen((C '#4fffb0' 40), 60)
$mid.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$mid.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$mid.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
$g.DrawPath($mid, $vPath)

# solid stroke with gradient
$vBrush = New-Object System.Drawing.Drawing2D.LinearGradientBrush(
  (New-Object System.Drawing.Point(150, 186)),
  (New-Object System.Drawing.Point(362, 330)),
  (C '#8affd0'),
  (C '#22d3a0')
)
$stroke = New-Object System.Drawing.Pen($vBrush, 40)
$stroke.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
$stroke.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
$stroke.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
$g.DrawPath($stroke, $vPath)

# thin inner border on the tile
$borderPen = New-Object System.Drawing.Pen((C '#4fffb0' 46), 3)
$g.DrawPath($borderPen, $bgPath)

$g.Dispose()

# --- export sizes ---
$sizes = @(512, 256, 128, 64, 48, 32, 24, 16)
foreach ($size in $sizes) {
  $dst = New-Object System.Drawing.Bitmap($size, $size, [System.Drawing.Imaging.PixelFormat]::Format32bppArgb)
  $gg = [System.Drawing.Graphics]::FromImage($dst)
  $gg.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $gg.PixelOffsetMode = [System.Drawing.Drawing2D.PixelOffsetMode]::HighQuality
  $gg.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::HighQuality
  $gg.Clear([System.Drawing.Color]::Transparent)
  $gg.DrawImage($bmp, 0, 0, $size, $size)
  $gg.Dispose()
  $dst.Save((Join-Path $outDir "icon-$size.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $dst.Dispose()
}

$bmp.Dispose()
Write-Output "icons written to $outDir"
