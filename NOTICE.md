# Notices and third-party credits

Orbitlab — Copyright 2026 Royin (ROYIN001).

Orbitlab is a personal educational project by a Thai Air Force cadet studying at a military
space academy, built from public sources. It is not a product of the Royal Thai Air Force or of
any academy, and no service or academy name or emblem is used without written permission.

## The project's own work

**All rights reserved** ([LICENSE](LICENSE)). The website may be used free of charge to learn and to
teach; copying, changing, republishing or selling the project's own work needs written permission.
Versions published before this change stay under the licences they were released with: Apache
License 2.0 for the code, CC BY 4.0 for the lessons, worksheets and documentation. The project's own
work is:

- **Code** — everything under `src/`, `scripts/` and `tests/`, the build configuration and the
  workflows, except the parts listed below as ported or copied from others.
- **Lesson texts, worksheets and documentation** — the lessons' briefs, criteria, hints and
  debriefs, the placement test's questions, the worksheets and their answer keys (including where
  they are written inside source files, under `src/lessons/` and `src/worksheets/`), `README.md`
  and everything under `docs/`.
- **The app's own pictures** — the Orbitlab mark (a delta in the Thai flag's stripes with an orbit
  across it, drawn in `index.html`) and the icons and favicon made from it (`public/icons/`,
  `npm run icons`), the landing page's screenshots (`public/home/`) and the link preview
  (`public/social/preview.jpg`), taken from the app itself with `npm run shots` — are the project's
  own work. The line icons beside the mark in `index.html` follow Lucide (below, "Interface icons"). The Earth imagery that appears in the
  screenshots is credited below.

- **The Soyuz Anatomy pages** (`public/anatomy/*.html`) — interactive 3-D models of Soyuz-2.1a
  with the Soyuz MS or the Progress MS-26 and of Soyuz-2.1b with Fregat, each with its Thai guide
  and its own viewer — are the owner's own work, made apart from this repository and brought in
  unchanged (2026-10-28). The exterior meshes beside them (`public/anatomy/*.exterior.bin`) are
  made from them by `scripts/anatomy-meshes.mjs`. Each page lists the public sources its shapes and
  colours follow (TsENKI/Roscosmos, NASA, RKTs Progress, KBKhA and others) in its own Sources
  section; none of those sources is reproduced in it, and its two pictures are renderings of the
  model itself. Each page also carries, compressed, the source of its own build (its source
  archive), including a vendored "Anatomy" drawing kit; that kit's terms are its maker's and are
  not restated here.

- **The Structure section's Soyuz-2.1b/Fregat files** (`public/structure/`) are made from the
  Soyuz-2.1b Anatomy page above by `scripts/structure-meshes.mjs`, with the page's own code: its
  parts, their ids, its Thai guide, facts, notes and source list, as the page has them. The
  educational satellite EduSat-3U (`src/structure/edusat.ts`) is the project's own concept; the
  public figures it uses are cited where they are used.

How to cite the project: [CITATION.cff](CITATION.cff).

Everything below is someone else's work, with its own terms. Where this file says
"terms: see source", the licence is not stated here because it was not confirmed; the source's own
terms apply. The data sources are named for credit and for checking; none of them endorses Orbitlab.

## Software shipped in the app

| What | Used for | Licence | Source |
| --- | --- | --- | --- |
| three.js 0.186.0 | 3-D rendering; the only runtime dependency, bundled into the build | MIT | <https://threejs.org/>, <https://github.com/mrdoob/three.js> |
| ERFA 2.0.1.5 (liberfa), read from the pyerfa 2.0.1.5 source archive | `src/astro/base/time.ts` follows `dat.c` (the leap-second and drift tables of TAI − UTC, copied); its two-term TDB − TT is held to ERFA `dtdb` in its tests; `src/astro/base/geodesy.ts` is held to `gc2gd` and `gd2gc` in its tests; `src/astro/base/frames.ts` is ported from `pnm00b.c`, `pn00b.c`, `pn00.c`, `nut00b.c`, `pr00.c`, `obl80.c`, `bp00.c`, `bi00.c`, `numat.c`, `gst00b.c`, `gmst00.c`, `era00.c`, `ee00b.c`, `ee00.c`, `eect00.c` with `fal03.c`, `falp03.c`, `faf03.c`, `fad03.c`, `faom03.c`, `fave03.c`, `fae03.c`, `fapa03.c`, `gmst82.c`, `pom00.c`, `c2teqx.c` and the rotation helpers `ir.c`, `rx.c`, `ry.c`, `rz.c`, `rxr.c`, `tr.c`, `rxp.c`, `anp.c`, `src/astro/base/nutation-2000b.ts` holds the series tables of `nut00b.c` and `eect00.c` (copied); `src/astro/base/sun-moon.ts` is ported from `moon98.c`, `plan94.c` and the helpers `s2pv.c`, `pfw06.c`, `obl06.c`, `ir.c`, `rz.c`, `rx.c`, `rxpv.c`, `rxp.c`, `anpm.c`, and `src/astro/base/sun-moon-tables.ts` holds the series tables of `moon98.c` and the Earth–Moon barycentre's rows of `plan94.c` (copied); `src/astro/tools/calendar.ts` follows `jd2cal.c`, `cal2jd.c`, `d2tf.c`, `d2dtf.c` and `dtf2d.c` operation for operation | BSD-3-Clause | <https://github.com/liberfa/erfa>, <https://pypi.org/project/pyerfa/> |
| SciPy 1.18.1, read from its wheel as text | `src/astro/propagate/dop853.ts` copies the coefficients of the Dormand–Prince pair of order 8 and of its dense output from `scipy/integrate/_ivp/dop853_coefficients.py` (SHA-256 `3ab62f5b41eee97eec3a1dfb154e7c80d9200bbeca56961c95ec2ffc04463001`), which reproduces Hairer, Nørsett and Wanner's `dop853.f`, and assembles the step, the error norm and the dense output as `scipy/integrate/_ivp/rk.py` does (`rk_step`, `DOP853`, `Dop853DenseOutput`) | BSD-3-Clause | <https://scipy.org/>, <https://github.com/scipy/scipy> |
| V8 in Node.js 22.23.3, derived from fdlibm | The portable elementary functions for lesson rechecks in `src/numerics/` are TypeScript ports of the corresponding functions in `ieee754.cc`. | Sun permission notice and V8 BSD-3-Clause, reproduced below | [Source](https://github.com/nodejs/node/blob/v22.23.3/deps/v8/src/base/ieee754.cc), [V8 licence](https://github.com/nodejs/node/blob/v22.23.3/deps/v8/LICENSE) |

The development tools (Vite, TypeScript, Vitest, Playwright) build and test the app and are not
shipped in it; each carries its own licence in `node_modules/`.

The V8 licence and the original permission notice follow.

```
The following is adapted from fdlibm (http://www.netlib.org/fdlibm).

====================================================
Copyright (C) 1993 by Sun Microsystems, Inc. All rights reserved.

Developed at SunSoft, a Sun Microsystems, Inc. business.
Permission to use, copy, modify, and distribute this
software is freely granted, provided that this notice
is preserved.
====================================================

The original source code covered by the above license above has been
modified significantly by Google Inc.
Copyright 2016 the V8 project authors. All rights reserved.

Copyright 2014, the V8 project authors. All rights reserved.
Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions are
met:

    * Redistributions of source code must retain the above copyright
      notice, this list of conditions and the following disclaimer.
    * Redistributions in binary form must reproduce the above
      copyright notice, this list of conditions and the following
      disclaimer in the documentation and/or other materials provided
      with the distribution.
    * Neither the name of Google Inc. nor the names of its
      contributors may be used to endorse or promote products derived
      from this software without specific prior written permission.

THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS
"AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT
LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR
A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT
OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

ERFA is derived, with permission, from the International Astronomical Union's "Standards of
Fundamental Astronomy" library. If you wish to acknowledge the SOFA heritage, acknowledge that
this is a library derived from SOFA, not SOFA itself. Its licence (`liberfa/erfa/LICENSE` in the
pyerfa 2.0.1.5 archive), for the parts of it that `src/astro/base/time.ts` follows, that `src/astro/base/frames.ts`, `src/astro/base/nutation-2000b.ts` and `src/astro/base/sun-moon.ts` are ported from, that `src/astro/tools/calendar.ts` follows, and that `src/astro/base/sun-moon-tables.ts` copies its tables from (the ERFA sources named in the table above):

> Copyright (C) 2013-2021, NumFOCUS Foundation. All rights reserved.
>
> Redistribution and use in source and binary forms, with or without modification, are permitted
> provided that the following conditions are met:
>
> 1. Redistributions of source code must retain the above copyright notice, this list of
>    conditions and the following disclaimer.
> 2. Redistributions in binary form must reproduce the above copyright notice, this list of
>    conditions and the following disclaimer in the documentation and/or other materials provided
>    with the distribution.
> 3. Neither the name of the Standards Of Fundamental Astronomy Board, the International
>    Astronomical Union nor the names of its contributors may be used to endorse or promote
>    products derived from this software without specific prior written permission.
>
> THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR
> IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY
> AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR
> CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR
> CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
> SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
> THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR
> OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE
> POSSIBILITY OF SUCH DAMAGE.

SciPy's licence (`LICENSE.txt` in the SciPy 1.18.1 wheel), for the coefficients that
`src/astro/propagate/dop853.ts` copies and the arithmetic it follows (the SciPy files named in the table above):

> Copyright (c) 2001-2002 Enthought, Inc. 2003, SciPy Developers.
> All rights reserved.
>
> Redistribution and use in source and binary forms, with or without modification, are permitted
> provided that the following conditions are met:
>
> 1. Redistributions of source code must retain the above copyright notice, this list of
>    conditions and the following disclaimer.
> 2. Redistributions in binary form must reproduce the above copyright notice, this list of
>    conditions and the following disclaimer in the documentation and/or other materials provided
>    with the distribution.
> 3. Neither the name of the copyright holder nor the names of its contributors may be used to
>    endorse or promote products derived from this software without specific prior written
>    permission.
>
> THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR
> IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY
> AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR
> CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR
> CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR
> SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
> THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR
> OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE
> POSSIBILITY OF SUCH DAMAGE.

## Media shipped in the app

### Earth textures — `public/textures/`

`earth_atmos_2048.jpg`, `earth_normal_2048.jpg`, `earth_specular_2048.jpg`: the planet textures
from the three.js examples (<https://github.com/mrdoob/three.js/tree/dev/examples/textures/planets>),
derivatives of NASA's Blue Marble imagery (<https://visibleearth.nasa.gov/>). Terms: see source.

`earth_atmos_4096.jpg`: NASA Visible Earth, *Blue Marble: Land Surface, Ocean Color and Sea Ice*
(`land_ocean_ice_8192.png`, <https://visibleearth.nasa.gov/images/57730>), reduced to 4096 × 2048
and colour-matched to `earth_atmos_2048.jpg`. `earth_clouds_4096.jpg`: NASA Visible Earth, *Blue
Marble: Clouds* (`cloud_combined_8192.tif`, <https://visibleearth.nasa.gov/images/57747>), reduced
to 4096 × 2048 and its density curve matched to the three.js cloud map it replaces.
`earth_lights_4096.jpg`: the Earth night map by Solar System Scope
(<https://www.solarsystemscope.com/textures/>), licensed under
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/), taken from the three.js examples
(`earth_night_4096.jpg`, credited there to Solar System Scope, "resized and merged") and changed
here: colour-matched to the 2048 night map it replaces. Pictures and clips that show the Earth's
night side need this credit too. NASA imagery is not protected by copyright in the United States
(NASA Images and Media Usage Guidelines); NASA is credited as the source.

Used for the Earth in every 3-D view (the 4096 maps) and the 2-D ground-track maps (the 2048
colour map), and in the screenshots made from them.

### Launch audio — `public/audio/soyuz-ms-27-nasa.mp3`

NASA TV coverage of the launch of Soyuz MS-27 (NASA astronaut Jonny Kim, Roscosmos cosmonauts
Sergey Ryzhikov and Alexey Zubritsky), Baikonur Cosmodrome, 8 April 2025: 600 s from T-60 s to
T+540 s, mono, 48 kbit/s. Played by the Watch level in step with the Soyuz launch
(`src/audio/soundtrack.ts`). Source: NASA Image and Video Library, video
iss073m260980444_NASA_Astronaut_Jonny_Kim_Soyuz_MS-27_Launch_250408 (<https://images.nasa.gov>).
NASA material is not protected by copyright in the United States (NASA Images and Media Usage
Guidelines); the broadcast carries the
Roscosmos launch-control loop under NASA's commentary. Details: `public/audio/CREDITS.txt`.

The other launches play the simulator's own synthesised sound (`src/audio/engine-sound.ts`), or a
recording the user adds, which stays in that browser and is not part of the project.

### Launch-vehicle photographs — `public/lessons/vehicles/`

Shown by the placement test and the printed worksheets (`src/lessons/assessment/photos.ts`), each
with its author and licence. All from Wikimedia Commons, resized to at most 560 × 720 pixels; a
resized copy stays under its original licence (for CC BY-SA, the same licence). Details:
`public/lessons/vehicles/CREDITS.txt`.

| File | Original | Author | Licence |
| --- | --- | --- | --- |
| `soyuz21a.jpg` | [Expedition 50 Soyuz Rollout (NHQ201611140038).jpg](https://commons.wikimedia.org/wiki/File:Expedition_50_Soyuz_Rollout_(NHQ201611140038).jpg) | NASA/Victor Zelentsov | Public domain |
| `falcon9.jpg` | [NHQ202210010026 orig.jpg](https://commons.wikimedia.org/wiki/File:NHQ202210010026_orig.jpg) | NASA/Joel Kowsky | Public domain |
| `falconheavy.jpg` | [Falcon Heavy cropped.jpg](https://commons.wikimedia.org/wiki/File:Falcon_Heavy_cropped.jpg) | SpaceX | [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/deed.en) |
| `starship.jpg` | [Starship full stack with Jeep.jpg](https://commons.wikimedia.org/wiki/File:Starship_full_stack_with_Jeep.jpg) | Hotel Pika | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) |
| `electron.jpg` | [Rocket Lab PREFIRE and Ice Launch (KSC-20240605-PH-RKL01 0004).jpg](https://commons.wikimedia.org/wiki/File:Rocket_Lab_PREFIRE_and_Ice_Launch_(KSC-20240605-PH-RKL01_0004).jpg) | NASA Kennedy Space Center / Rocket Lab | Public domain |
| `atlasv551.jpg` | [Atlas V 551 with New Horizons on Launch Pad 41.jpg](https://commons.wikimedia.org/wiki/File:Atlas_V_551_with_New_Horizons_on_Launch_Pad_41.jpg) | NASA | Public domain |
| `vulcan.jpg` | [Vulcan Centaur rollout (Peregrine) (cropped).jpg](https://commons.wikimedia.org/wiki/File:Vulcan_Centaur_rollout_(Peregrine)_(cropped).jpg) | NASA/Ben Smegelsky | Public domain |
| `longmarch5.jpg` | [Long March 5 rolling out at WSLS.jpg](https://commons.wikimedia.org/wiki/File:Long_March_5_rolling_out_at_WSLS.jpg) | Xiaojun Wang, China Academy of Launch Vehicle Technology | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) |
| `angaraa5.jpg` | [Launch of Angara-A5 from Plesetsk Cosmodrome (2021-12-28) 2.jpg](https://commons.wikimedia.org/wiki/File:Launch_of_Angara-A5_from_Plesetsk_Cosmodrome_(2021-12-28)_2.jpg) | Russian Ministry of Defense | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0) |
| `longmarch2d.jpg` | [Long March 2D launching VRSS-1.jpg](https://commons.wikimedia.org/wiki/File:Long_March_2D_launching_VRSS-1.jpg) | Cristóbal Alvarado Minic | [CC BY 2.0](https://creativecommons.org/licenses/by/2.0) |
| `protonm.jpg` | [On the launch pad.jpg](https://commons.wikimedia.org/wiki/File:On_the_launch_pad.jpg) | alexpgp | [CC BY-SA 2.0](https://creativecommons.org/licenses/by-sa/2.0) |

### Web fonts (online mode only, not shipped)

In online mode the interface asks Google Fonts for IBM Plex Sans Thai, IBM Plex Sans (Cyrillic)
and IBM Plex Mono (`src/ui/web-fonts.ts`); offline, the default, it does not. The fonts are not bundled. They are
served under the SIL Open Font License 1.1 (<https://fonts.google.com/>).

### Interface icons — `index.html`

The line icons in `index.html`'s `#logo-sprite` (`#i-launch` … `#i-lessons`, drawn in the top
bar, and `#i-chapters`, drawn in the playback row's event-jump opener) follow Lucide
(<https://lucide.dev>, <https://github.com/lucide-icons/lucide>): `#i-launch` (rocket), `#i-build`
(wrench), `#i-campaign` (flag), `#i-lessons` (book-open), `#i-chapters` (list-video) and `#i-chev`
(chevron-down) are its paths unchanged, and the others — among them `#i-structure`
(three stacked blocks, the Structure & Assembly section's tab) — are drawn after it in the same
style. Lucide is under the ISC License, and its Feather portions under the MIT License
(<https://github.com/feathericons/feather/blob/main/LICENSE>):

> ISC License
>
> Copyright (c) for portions of Lucide are held by Cole Bemis 2013-2022 as part of Feather (MIT).
> All other copyright (c) for Lucide are held by Lucide Contributors 2022.
>
> Permission to use, copy, modify, and/or distribute this software for any purpose with or without
> fee is hereby granted, provided that the above copyright notice and this permission notice
> appear in all copies.
>
> THE SOFTWARE IS PROVIDED "AS IS" AND THE AUTHOR DISCLAIMS ALL WARRANTIES WITH REGARD TO THIS
> SOFTWARE INCLUDING ALL IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS. IN NO EVENT SHALL THE
> AUTHOR BE LIABLE FOR ANY SPECIAL, DIRECT, INDIRECT, OR CONSEQUENTIAL DAMAGES OR ANY DAMAGES
> WHATSOEVER RESULTING FROM LOSS OF USE, DATA OR PROFITS, WHETHER IN AN ACTION OF CONTRACT,
> NEGLIGENCE OR OTHER TORTIOUS ACTION, ARISING OUT OF OR IN CONNECTION WITH THE USE OR PERFORMANCE
> OF THIS SOFTWARE.

## Data shipped in the app

| What | Where in Orbitlab | Terms | Source |
| --- | --- | --- | --- |
| Satellite element sets (GP data, TLE/OMM) | `public/data/satellites.json`; fetched online by `src/provider/satellites.ts`, at most once in two hours; the Orbit section's real satellites, passes, overflights, close approaches | Terms: see source | CelesTrak, <https://celestrak.org/NORAD/elements/> |
| How much each object's element sets scattered over a month: three factors by catalogue number, no element sets | `public/data/set-scatter.json`, made by `scripts/refresh-scatter.ts` from the catalogues of the site's own earlier builds | Worked out in this project from CelesTrak's GP data; for those, terms: see source | CelesTrak, <https://celestrak.org/NORAD/elements/> |
| Space weather: F10.7 flux, Kp/Ap, the solar-cycle record and forecast | `public/data/space-weather.json`; fetched online by `src/provider/space-weather.ts`; the orbit-lifetime and re-entry analysis | US Government (NOAA) data; terms: see source | NOAA Space Weather Prediction Center, <https://www.swpc.noaa.gov/> |
| Daily F10.7 and Ap since 1954 | `src/data/solar-daily.json`, made by `tests/fixtures/space-weather/make_solar_daily.py` | CC BY 4.0. Cite: Matzka, J., Bronkalla, O., Tornow, K., Elger, K. and Stolle, C. (2021), *Geomagnetic Kp index*, V. 1.0, GFZ Data Services, doi:10.5880/Kp.0001. The flux is the Dominion Radio Astrophysical Observatory's (Tapping 2013, doi:10.1002/swe.20064). The sunspot numbers in the same file (CC BY-NC 4.0) are not used. | GFZ Potsdam, <https://kp.gfz.de/>, <https://doi.org/10.5880/Kp.0001> |
| The months that began solar cycles 19 to 25 (seven dates, the minima of the smoothed sunspot number) | `src/orbit/solar-activity.ts`, the Sun beyond NOAA's forecast in the orbit-lifetime analysis | Facts only; terms: see source | SILSO, Royal Observatory of Belgium, <https://www.sidc.be/SILSO/cyclesminmax> |
| OE-5 Sun and Moon position corrections | `src/orbit/oe5-offsets.json`, generated by `tests/fixtures/astro/sun-moon/make_oe5_offsets.py` | Geometric position differences from the ERFA series in metres, computed from JPL DE421. The kernel stays outside the repository. | NASA/JPL, <https://ssd.jpl.nasa.gov/planets/eph_export.html> |
| Earth orientation: UT1 − UTC and polar motion (Bulletin A, finals2000A) | `public/data/earth-orientation.json`; fetched online by `src/provider/earth-orientation.ts` | Terms: see source | IERS Earth Orientation Center, <https://datacenter.iers.org/> |
| NRLMSISE-00 atmosphere: the model and its coefficients | `src/astro/propagate/msis.ts`, `src/astro/propagate/msis-data.ts` (a port of the C release of 2004-12-27 by Dominik Brodowski) | Public domain: U.S. Government material, not subject to copyright in the United States (17 U.S.C. 403); NRL's notice says "the source code is in the public domain and not licensed or under copyright"; Brodowski's C release is placed in the public domain. No endorsement by or affiliation with the Naval Research Laboratory is implied. | M. Picone, A. Hedin and D. Drob, Naval Research Laboratory |
| Re-entry dates, masses and sizes of objects (Long March 5B core stages, NAPA-2, the re-entry cases) | `src/data/cz5b.ts`, `src/data/napa2.ts`, the re-entry lessons and worksheets | CC BY 4.0. Cite: McDowell, J., *General Catalog of Artificial Space Objects* | GCAT, <https://planet4589.org/space/gcat/> |
| Thailand's satellites (THEOS, THEOS-2, NAPA-1, NAPA-2, Thaicom) | `src/data/thai-satellites.ts`, each fact with its source | Facts only, each linked; terms: see source | eoPortal, Airbus, ISISPACE, Thaicom, Arianespace, Gunter's Space Page, Bangkok Post, Shephard, SatTrackCam Leiden, Wikipedia, the CelesTrak SATCAT |

## Published figures the model is built on and checked against

Vehicle, engine, site and satellite figures are facts taken from public documents, rounded and
recorded with their sources in `src/data/` and `docs/`. No manual, press kit or paper is bundled.
Terms: see each source.

- **Launch vehicles** (masses, thrust, specific impulse, timelines): SpaceX (Falcon 9, Falcon
  Heavy, <https://www.spacex.com/vehicles/falcon-9/>); Rocket Lab (Electron,
  <https://www.rocketlabusa.com/launch/electron/>, press kits and Payload User's Guide); ESA and
  Avio (Vega-C, <https://www.esa.int/Enabling_Support/Space_Transportation/Vega>); Arianespace
  (Ariane 64 launch kit, Soyuz CSG User's Manual); United Launch Alliance (Atlas V, Vulcan);
  International Launch Services (Proton-M); JAXA (H3 and H-IIA,
  <https://global.jaxa.jp/projects/rockets/h3/>); CGWIC (Long March user manuals,
  <http://www.cgwic.com/LaunchServices/LaunchVehicle/LM.html>); Roscosmos and RKTs Progress
  (Soyuz-2, <https://www.samspace.ru/products/launch_vehicles/rn_soyuz_2/>); ISRO (PSLV,
  <https://www.isro.gov.in/PSLV.html>); secondary sources as `docs/VALIDATION.md` and
  `docs/SIXDOF-VEHICLE-DATA.md` name them (Spaceflight Now, RussianSpaceWeb, Wikipedia).
- **Physics references**: US Standard Atmosphere 1976 (NASA-TM-X-74335,
  <https://ntrs.nasa.gov/citations/19770009539>); NASA Glenn, rocket thrust and the ideal rocket
  equation (<https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/rocket-thrust-equation/>);
  NASA, flight equations and reference frames (<https://ntrs.nasa.gov/citations/20160002944>);
  NASA, dynamics of variable-mass systems (<https://ntrs.nasa.gov/citations/19980210404>);
  ECSS-E-ST-10-04C (space environment).
- **Astrodynamics**: D. A. Vallado, *Fundamentals of Astrodynamics and Applications*, its worked
  examples and test vectors (<https://celestrak.org/software/vallado-sw.php>); H. D. Curtis,
  *Orbital Mechanics for Engineering Students*, worked examples; Vallado, Crawford, Hujsak and
  Kelso, "Revisiting Spacetrack Report #3", AIAA 2006-6753, whose reference implementation
  `src/orbit/sgp4.ts` follows (<https://celestrak.org/publications/AIAA/2006-6753/>).
- **Earth observation and missions**: eoPortal (<https://www.eoportal.org/>), USGS (Landsat,
  <https://www.usgs.gov/landsat-missions>), ESA (Sentinel missions), NASA — instrument swaths,
  fields of view, revisit periods and local times.
- **Studies cited for estimates**: Flohrer et al. 2008, Levit & Marshall 2011 and Kelso 2007
  (element-set accuracy); Klinkrad 2013 (re-entry windows); Shepperd, AMOS 2023 (the Iridium 33 –
  Cosmos 2251 conjunction); Alfano 2009 (test conjunctions); Kelso, AAS 09-368.

## Test fixtures (in the repository, not shipped in the app)

| What | Where | Terms | Source |
| --- | --- | --- | --- |
| SGP4 verification cases `SGP4-VER.TLE` and `tcppver.out` (AIAA 2006-6753) | `tests/fixtures/sgp4/` | As distributed with the `sgp4` package 2.27 (MIT licence) | <https://pypi.org/project/sgp4/>, <https://celestrak.org/publications/AIAA/2006-6753/> |
| The ISS element set in CelesTrak's six formats | `tests/fixtures/gp/` | Terms: see source | CelesTrak, <https://celestrak.org/NORAD/documentation/gp-data-formats.php> |
| Passes computed by Skyfield 1.55 with JPL DE421 | `tests/fixtures/passes/` | Skyfield: MIT licence; the fixture is its output | <https://rhodesmill.org/skyfield/> |
| NRLMSISE-00 reference points from NRL's Fortran via pymsis 0.13.0 | `tests/fixtures/msis/` | pymsis: MIT licence; NRLMSISE-00 as above | <https://github.com/SWxTREC/pymsis> |
| NASA CARA test conjunctions (the numbers only) | `tests/fixtures/conjunction/` | CARA Analysis Tools: NASA Open Source Agreement | <https://github.com/nasa/CARA_Analysis_Tools> |
| Re-entries of 1985–2004 with NORAD's element sets | `tests/fixtures/reentry/` | Re-entry dates: GCAT, CC BY 4.0. Element sets: J. McDowell's archive of historical element sets, only sets of NORAD origin before 2004, distributed without restriction; bundled with the owner's approval of 2026-09-27 | <https://planet4589.org/space/gcat/>, <https://planet4589.org/space/ele.html> |
| Seven spheres: element sets, masses and sizes, re-entries | `tests/fixtures/space-weather/spheres.json` | Element sets: CelesTrak, terms: see source; masses and sizes: Gunter's Space Page, Wikipedia, NASA ILRS documents, terms: see source; re-entries: GCAT, CC BY 4.0 | See `tests/fixtures/space-weather/README.md` |
| Rocket stages re-entered 2023–2025 | `tests/fixtures/reentry/stages.json` | GCAT, CC BY 4.0; CelesTrak's first element sets, terms: see source | See `tests/fixtures/space-weather/README.md` |
| EGM2008 gravity model (tide free), the coefficients to degree and order 20 | `tests/fixtures/astro/gravity/EGM2008-to-20.gfc` (the head of `EGM2008.gfc` and its lines of degree 20 or less, unchanged); the source modules `src/astro/base/egm2008-20.ts` (the table) and `src/astro/base/gravity.ts` (the evaluation) | See "EGM2008" below | See "EGM2008" below |

### EGM2008

The Earth Gravitational Model 2008: Pavlis, N.K., S.A. Holmes, S.C. Kenyon, and J.K. Factor, *An
Earth Gravitational Model to Degree 2160: EGM2008*, presented at the 2008 General Assembly of the
European Geosciences Union, Vienna, Austria, April 13-18, 2008 (as the file's header gives it), for
the U.S. National Geospatial-Intelligence Agency. Published in two places:

- ICGEM, <https://icgem.gfz.de>, the "Static Models" table, entry EGM2008, file `EGM2008.gfc`.
  No ICGEM page read (the table, the home page, the imprint, the FAQ) names a licence for the
  model file itself. The imprint's "Copyright" paragraph says: texts and photos on the GFZ website
  are protected by copyright; copying or printing these files is only permitted for private use;
  all other forms of use, such as the reproduction, modification or use of graphics, audio
  documents, video sequences and texts on the websites and in other electronic or printed
  publications, for non-commercial or commercial purposes, even if not expressly marked as
  copyright-protected, are not permitted without the prior written consent of the copyright
  holder; content published under special licences is identified as such and may be used in
  accordance with the terms of that licence. It then says that some of the data on the portal
  originates from other sources, and that whoever wishes to use it should contact the owner of the
  data for the terms of use or see the respective terms of use on their websites. Whether that
  paragraph reaches the model file, whose header ICGEM formatted, is not settled here; it was put
  to the repository's owner, together with the agency's terms, before this work was published
  (see the end of this entry). The
  home page asks that the service be cited as Ince, E. S., Barthelmes, F., Reißland, S., Elger,
  K., Förste, C., Flechtner, F., Schuh, H. (2019): ICGEM – 15 years of successful collection and
  distribution of global gravitational models, associated services and future plans. Earth System
  Science Data, 11, pp. 647-674, doi:10.5194/essd-11-647-2019.
- The agency's page as the file's header names it, `http://earth-info.nima.mil/GandG/`. It could
  not be reached on 2026-11-27 or on 2026-11-28: earth-info.nima.mil has no DNS record, and
  earth-info.nga.mil was unreachable (connection reset, or 503). The page of the model itself is
  therefore still unread. The agency's main site was read on 2026-11-28. Its page "Privacy
  Policy", <https://www.nga.mil/resources/Privacy_Policy.html>, says: "This website is provided
  as a public service by NGA's Office of Corporate Communications. Information presented on this
  website is considered public information and may be distributed or copied unless otherwise
  specified. Use of appropriate byline/photo/image credits is requested." That sentence is about
  www.nga.mil; whether the model's own page specifies otherwise is not known here. On 2026-11-28
  the repository's owner ruled that this work be published on that reading, with the model's own
  page still unread (`docs/DECISIONS.md`, "Decided 2026-11-28"). If that page is later found to say
  otherwise, the excerpt and the table are what would have to change.
