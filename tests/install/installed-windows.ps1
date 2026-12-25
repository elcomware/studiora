param(
  [Parameter(Mandatory = $true)][string] $Binary,
  [Parameter(Mandatory = $true)][string] $Project,
  # Where to keep pictures of the synthetic project; none when empty.
  [string] $Screens = ''
)
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName UIAutomationClient,UIAutomationTypes
$scope = [System.Windows.Automation.TreeScope]::Descendants
$trueCondition = [System.Windows.Automation.Condition]::TrueCondition
$keyboard = New-Object -ComObject WScript.Shell
$proof = 'Installed Windows Studiora heading saved and reopened'
$absolute = (Resolve-Path -LiteralPath $Binary).Path

function Wait-Until([string] $Label, [scriptblock] $Test, [int] $Seconds = 35) {
  $deadline = [DateTime]::UtcNow.AddSeconds($Seconds)
  do {
    try {
      $result = & $Test
      if ($result) { return $result }
    } catch [System.Windows.Automation.ElementNotAvailableException] {
      # WebView may replace a just-rendered accessibility object.
    }
    Start-Sleep -Milliseconds 200
  } while ([DateTime]::UtcNow -lt $deadline)
  throw "Timed out waiting for $Label"
}

function Window($App) {
  Wait-Until 'the installed Studiora native window' {
    $App.Refresh()
    if ($App.HasExited) { throw "Installed process exited early ($($App.ExitCode))" }
    if ($App.MainWindowHandle -ne [IntPtr]::Zero) {
      return [System.Windows.Automation.AutomationElement]::FromHandle($App.MainWindowHandle)
    }
  }
}

function Find-Control($Window, [string] $Name, [string] $Type = '', [switch] $Prefix) {
  Wait-Until $Name {
    foreach ($element in $Window.FindAll($scope, $trueCondition)) {
      $label = $element.Current.Name
      $kind = $element.Current.ControlType.ProgrammaticName
      $matches = ($label -eq $Name) -or ($Prefix -and $label -and $label.StartsWith($Name))
      if ($matches -and (!$Type -or $kind -eq "ControlType.$Type") -and
          $element.Current.IsEnabled -and !$element.Current.IsOffscreen) {
        return $element
      }
    }
  }
}

function Invoke-Control($Control) {
  $invoke = $Control.GetCurrentPattern([System.Windows.Automation.InvokePattern]::Pattern)
  $invoke.Invoke()
}

function Read-Text($Control) {
  $pattern = $null
  if ($Control.TryGetCurrentPattern([System.Windows.Automation.ValuePattern]::Pattern, [ref]$pattern)) {
    return $pattern.Current.Value
  }
  if ($Control.TryGetCurrentPattern([System.Windows.Automation.TextPattern]::Pattern, [ref]$pattern)) {
    return $pattern.DocumentRange.GetText(-1).Trim()
  }
  throw 'Installed WebView2 editor exposes no readable value or text pattern'
}

# SendKeys releases Ctrl so fast that WebView2 can read a plain "a".
Add-Type -Namespace Studiora -Name Keys -MemberDefinition @'
[DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, uint flags, UIntPtr extra);
[DllImport("user32.dll")] public static extern void mouse_event(uint flags, uint x, uint y, uint data, UIntPtr extra);
[DllImport("user32.dll")] public static extern bool SetCursorPos(int x, int y);
[DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
[DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr window, out uint process);
'@
function Select-All {
  $ctrl = 0x11; $a = 0x41; $up = 2
  foreach ($event in @(@($ctrl, 0), @($a, 0), @($a, $up), @($ctrl, $up))) {
    [Studiora.Keys]::keybd_event($event[0], 0, $event[1], [UIntPtr]::Zero)
    Start-Sleep -Milliseconds 60
  }
}

# A person clicks a field. On the runner's small screen part of the window can
# lie outside it, and then only the accessibility focus is left.
function Click-Field($Control) {
  Add-Type -AssemblyName System.Windows.Forms
  $box = $Control.Current.BoundingRectangle
  $x = [int]($box.X + $box.Width / 2); $y = [int]($box.Y + $box.Height / 2)
  $screen = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
  if ($screen.Contains($x, $y)) {
    $null = [Studiora.Keys]::SetCursorPos($x, $y)
    Start-Sleep -Milliseconds 60
    foreach ($flag in 2, 4) { [Studiora.Keys]::mouse_event($flag, 0, 0, 0, [UIntPtr]::Zero); Start-Sleep -Milliseconds 60 }
  } else { Write-Output "Field centre $x,$y lies outside $screen" }
}

function Foreground-Process {
  $id = [uint32]0
  $null = [Studiora.Keys]::GetWindowThreadProcessId([Studiora.Keys]::GetForegroundWindow(), [ref]$id)
  $found = Get-Process -Id $id -ErrorAction SilentlyContinue
  "$($found.ProcessName) '$($found.MainWindowTitle)'"
}

function Enter-Text($App, $Control, [string] $Value) {
  $before = Read-Text $Control
  for ($try = 1; $try -le 3; $try++) {
    if (!$keyboard.AppActivate($App.Id)) { throw 'No interactive Windows desktop for native keyboard input' }
    Click-Field $Control
    $Control.SetFocus()
    # WebView2 moves focus asynchronously, and activating the window can move it
    # once more. Keys sent before it settles go elsewhere.
    $null = Wait-Until 'settled keyboard focus in the field' {
      if (!$Control.Current.HasKeyboardFocus) { return $false }
      Start-Sleep -Milliseconds 400
      $Control.Current.HasKeyboardFocus
    } 10
    Select-All
    $keyboard.SendKeys($Value, $true)
    $deadline = [DateTime]::UtcNow.AddSeconds(6)
    do {
      $seen = Read-Text $Control
      if ($seen -ceq $Value) { return }
      Start-Sleep -Milliseconds 200
    } while ([DateTime]::UtcNow -lt $deadline)
    # Only keys that never reached the field are worth sending again. Part of
    # the text would mean Studiora lost some of it.
    if ($seen -cne $before) { break }
    Write-Output "No key reached the field on try $try; in front: $(Foreground-Process)"
  }
  throw "Typed '$Value' but the field holds '$seen'"
}

function Save-Screen([string] $Name) {
  if (!$Screens) { return }
  Add-Type -AssemblyName System.Drawing,System.Windows.Forms
  $area = [System.Windows.Forms.SystemInformation]::VirtualScreen
  $picture = New-Object System.Drawing.Bitmap $area.Width, $area.Height
  $graphics = [System.Drawing.Graphics]::FromImage($picture)
  $graphics.CopyFromScreen($area.Location, [System.Drawing.Point]::Empty, $area.Size)
  $picture.Save((Join-Path $Screens "$Name.png"))
  $graphics.Dispose(); $picture.Dispose()
}

function Open-Studiora($App) {
  $root = Window $App
  if ($App.Path -ne $absolute) { throw "Unexpected Studio process path: $($App.Path)" }
  Invoke-Control (Find-Control $root 'My projects' 'Button')
  Invoke-Control (Find-Control $root 'Studiora Native Bakery' 'Button' -Prefix)
  Invoke-Control (Find-Control $root 'Open Studio' 'Button')
  $null = Find-Control $root 'Find an element' 'Edit'
  return $root
}

function Wait-WindowState($Root, [string] $State) {
  $null = Wait-Until "a window that is $State" {
    $Root.GetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern).Current.WindowVisualState -eq $State
  } 10
}

function Mouse-Button([int] $Flag) {
  [Studiora.Keys]::mouse_event($Flag, 0, 0, 0, [UIntPtr]::Zero)
  Start-Sleep -Milliseconds 60
}

# Studiora draws the window bar itself: its buttons, a double-click and a drag
# must do what the Windows title bar did.
function Test-WindowBar($App, $Root) {
  Add-Type -AssemblyName System.Windows.Forms
  $null = $keyboard.AppActivate($App.Id)
  $pattern = $Root.GetCurrentPattern([System.Windows.Automation.WindowPattern]::Pattern)
  # A window larger than the screen starts maximised. Real clicks, because a
  # title-bar area laid over a button would swallow them.
  if ($pattern.Current.WindowVisualState -eq 'Maximized') {
    Click-Field (Find-Control $Root 'Restore window' 'Button')
    Wait-WindowState $Root 'Normal'
    Start-Sleep -Milliseconds 800
  }
  $screen = [System.Windows.Forms.Screen]::PrimaryScreen.WorkingArea
  $box = $Root.Current.BoundingRectangle
  if ($box.Y -lt $screen.Y - 8) { throw "The window bar starts above the screen: $box in $screen" }
  Click-Field (Find-Control $Root 'Maximise window' 'Button')
  Wait-WindowState $Root 'Maximized'
  Start-Sleep -Milliseconds 800
  Save-Screen 'windows-maximised'
  Click-Field (Find-Control $Root 'Restore window' 'Button')
  Wait-WindowState $Root 'Normal'
  Start-Sleep -Milliseconds 800

  $before = $Root.Current.BoundingRectangle
  $x = [int]($before.X + $before.Width / 2); $y = [int]($before.Y + 20)
  $null = [Studiora.Keys]::SetCursorPos($x, $y); Start-Sleep -Milliseconds 300
  Mouse-Button 2
  foreach ($step in 1..8) { $null = [Studiora.Keys]::SetCursorPos($x + 5 * $step, $y + 3 * $step); Start-Sleep -Milliseconds 60 }
  Mouse-Button 4
  try {
    $null = Wait-Until 'a window that follows a drag of its bar' {
      $now = $Root.Current.BoundingRectangle
      ([Math]::Abs($now.X - $before.X - 40) -le 8) -and ([Math]::Abs($now.Y - $before.Y - 24) -le 8) -and ($now.Width -eq $before.Width)
    } 10
  } catch { throw "$_ From $x,$y in $before the window went to $($Root.Current.BoundingRectangle); screen $screen; in front: $(Foreground-Process)" }

  foreach ($state in 'Maximized', 'Normal') {
    Start-Sleep -Milliseconds 1200
    $box = $Root.Current.BoundingRectangle
    $null = [Studiora.Keys]::SetCursorPos([int]($box.X + $box.Width / 2), [int]($box.Y + 24)); Start-Sleep -Milliseconds 200
    foreach ($flag in 2, 4, 2, 4) { Mouse-Button $flag }
    Wait-WindowState $Root $state
  }
  Write-Output 'The window bar maximised, restored and moved the real window, by button, drag and double-click.'
}

function Close-Studiora($App) {
  if (!$App.CloseMainWindow() -or !$App.WaitForExit(25000)) {
    throw 'Normal installed Windows close did not finish'
  }
  if ($App.ExitCode -ne 0) { throw "Native close exit code: $($App.ExitCode)" }
}

if ((Get-Process -Id $PID).SessionId -eq 0) { throw 'Windows runner has no interactive desktop session' }
$before = Get-Content -Raw -LiteralPath $Project | ConvertFrom-Json
$app = $null
try {
  $app = Start-Process -FilePath $absolute -PassThru
  $root = Open-Studiora $app
  Test-WindowBar $app $root
  Enter-Text $app (Find-Control $root 'Find an element' 'Edit') 'What we do'
  Invoke-Control (Find-Control $root 'Heading: What we do' 'Button')
  $editor = Find-Control $root 'Text' 'Edit'
  Enter-Text $app $editor $proof
  try {
    $null = Wait-Until 'the actual installed editor contains the full keyboard edit' {
      (Read-Text $editor) -eq $proof
    }
  } catch {
    # Say what arrived: nothing, part of the text, or text in the wrong place.
    $seen = try { Read-Text $editor } catch { "unreadable: $_" }
    throw "$_; the editor holds '$seen'"
  }
  Save-Screen 'windows-edited'
  Close-Studiora $app
  $raw = Get-Content -Raw -LiteralPath $Project
  $after = $raw | ConvertFrom-Json
  if ($after.revision -le $before.revision -or !$raw.Contains($proof)) {
    throw 'The installed Windows editor did not save the entire heading on disk'
  }

  $app = Start-Process -FilePath $absolute -PassThru
  $root = Open-Studiora $app
  Enter-Text $app (Find-Control $root 'Find an element' 'Edit') $proof
  Invoke-Control (Find-Control $root "Heading: $proof" 'Button')
  $editor = Find-Control $root 'Text' 'Edit'
  $null = Wait-Until 'the exact saved edit reopened in the installed WebView2 Inspector' {
    (Read-Text $editor) -eq $proof
  }
  # The second time, close with Studiora's own button.
  Click-Field (Find-Control $root 'Close window' 'Button')
  if (!$app.WaitForExit(25000)) { throw 'The window bar did not close the window' }
  if ($app.ExitCode -ne 0) { throw "Window bar close exit code: $($app.ExitCode)" }
  Write-Output 'Installed Windows Studiora saved the complete real WebView2 keyboard edit, closed normally, and reopened the same heading.'
} catch {
  Save-Screen 'windows-failure'
  if ($null -ne $app -and !$app.HasExited) {
    # What a screen reader sees, to tell a missing control from a hidden one.
    foreach ($element in (Window $app).FindAll($scope, $trueCondition)) {
      $now = $element.Current
      if ($now.Name) { Write-Output "$($now.ControlType.ProgrammaticName) '$($now.Name)' offscreen=$($now.IsOffscreen) enabled=$($now.IsEnabled)" }
      if ($now.Name -eq 'Find an element' -and $now.ControlType.ProgrammaticName -eq 'ControlType.Edit') { Write-Output "  holds '$(Read-Text $element)'" }
    }
  }
  throw
} finally {
  if ($null -ne $app -and !$app.HasExited -and $app.Path -eq $absolute) {
    Stop-Process -Id $app.Id -Force -ErrorAction SilentlyContinue
  }
}
