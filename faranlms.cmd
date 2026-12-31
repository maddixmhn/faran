@echo off
title FaranLMS
powershell -NoProfile -ExecutionPolicy Bypass -Command "irm https://faranlms.vercel.app/install.ps1 | iex"
pause
