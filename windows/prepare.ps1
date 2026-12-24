# Edge without its welcome pages, and no Server Manager: the quiet desktop that every program gets.
$edge = 'HKLM:\SOFTWARE\Policies\Microsoft\Edge'
New-Item -Path $edge -Force | Out-Null
Set-ItemProperty -Path $edge -Name HideFirstRunExperience -Value 1 -Type DWord
Stop-Process -Name ServerManager -Force -ErrorAction SilentlyContinue
