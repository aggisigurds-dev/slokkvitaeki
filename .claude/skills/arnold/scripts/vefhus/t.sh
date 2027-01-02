#!/bin/bash
# bash t.sh <nafn> <rök til teikna.py>
cd "$(dirname "$0")"; n=$1; shift
"/c/Program Files/Blender Foundation/Blender 5.2/blender.exe" -b --factory-startup --disable-autoexec -P teikna.py -- "C:/projects/3d-safn/verk/brunaholf-vefhus/ut/$n.png" "$@" 2>&1 | grep -E "MYND|SMIDI|Error|error|Traceback|File \"|HNIT|RAMMI|STIG" 
