#!/bin/bash
cd "$(dirname "$0")"; "/c/Program Files/Blender Foundation/Blender 5.2/blender.exe" -b --factory-startup --disable-autoexec -P rodun.py -- x --runa "$@" 2>&1 | grep -E --line-buffered "RAMMI|Traceback|  File|rror:|NAL" | grep -v CUEW
