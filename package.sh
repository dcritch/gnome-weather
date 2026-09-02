#!/bin/bash

set -e
rm -f gnome-weather.zip
zip -r -xconfig.ini.example -xinstall.sh -xuninstall.sh -xpackage.sh gnome-weather.zip *
