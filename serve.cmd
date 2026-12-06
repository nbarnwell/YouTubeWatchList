@echo off
rem Serves this folder at http://localhost:8765/ so YouTube embeds work.
rem Keep using the same port: browser local storage is per origin (host + port).
start "" http://localhost:8765/
python -m http.server 8765 --bind 127.0.0.1 --directory "%~dp0."
