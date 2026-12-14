$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$out = Join-Path ([IO.Path]::GetTempPath()) ("PxPolicy-" + [Guid]::NewGuid().ToString('N'))
[void](New-Item -ItemType Directory -Path $out)
$policy = Join-Path $root 'app\src\main\java\com\sakuratreat\app\ReminderPolicy.java'
$test = Join-Path $PSScriptRoot 'native-policy\ReminderPolicyTest.java'
& javac --release 8 -encoding UTF-8 -d $out $policy $test
if ($LASTEXITCODE -ne 0) { throw 'Policy compilation failed' }
& java -cp $out com.sakuratreat.app.ReminderPolicyTest
if ($LASTEXITCODE -ne 0) { throw 'Policy tests failed' }
