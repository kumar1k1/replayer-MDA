#!/bin/sh
# сети по набору: ответы, размеры, руки, привычки. sh tools/post2/v2_pre_nets.sh <набор>
cd "$(dirname "$0")/../../pipeline/rec/пост2/v2" && NT=11 ./v2prenet.exe ответы преф_отв_ст.bin преф_$1 преф_$1_f.bin && NT=11 ./v2presize.exe ответы размер.bin преф_$1 преф_$1_z.bin && SV=0 GR=2 NT=11 ./v2prehand2.exe ответы рука_1.bin преф_$1 преф_$1_р169.bin && cd ../../../.. && node --max-old-space-size=8000 tools/post2/v2_pre_habit.cjs признаки $1
