#!/bin/bash
cd /home/user/renders/shots
A="--farpasto --frentebajo --shot"
TX=-15 TY=47 TDZ=1.2 LENS=70 blender -b --python /home/user/scripts/render_photo.py -- 1600 1000 48 /home/user/renders/shots/casa.png 1 1.0 $A > log_casa.txt 2>&1
TX=55 TY=165 TDZ=0.3 LENS=80 blender -b --python /home/user/scripts/render_photo.py -- 1600 1000 48 /home/user/renders/shots/cafe.png 1 1.0 $A > log_cafe.txt 2>&1
TX=46 TY=120 TDZ=5 LENS=55 blender -b --python /home/user/scripts/render_photo.py -- 1600 1000 48 /home/user/renders/shots/loma.png 1 1.0 $A > log_loma.txt 2>&1
touch /home/user/renders/shots/done
