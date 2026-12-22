#!/bin/sh
# sp2: schickt stdin an den Treiber
exec curl -s -m ${T:-110} --data-binary @- http://127.0.0.1:8063/
