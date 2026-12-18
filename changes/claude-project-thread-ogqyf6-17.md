## CHANGELOG

- Added (S20 3B, OE-8): Orbit → Sky at the Engineer level has a tool that finds an object's orbit from observations, "Orbit from observations": positions from its element set, or a table of angles, range and range rate (one-way or two-way) and positions from one or more sites, pasted or written as an example by the app, with apparent elevations corrected for refraction on request. It shows whether the answer can be used (one pass, data that do not fix an orbit, residuals much larger than the sigmas given), the uncertainty in the radial, along-track and cross-track axes, the fitted state, its offset from the element set and the residuals against time. In Thai, English and Russian; the fit runs in the shared tools worker.

## PROGRESS

| S20 3B, OE-8 Task 4: the tool in the app | Merged, waiting for publish (PR #343) | The screen is the prototype the owner approved. Tables written by hand in two hemispheres on four orbits recover a truth 2 km from the element set to within its formal uncertainty; refraction removed from apparent elevations as the reference tool models it. One Heavy and one Fleet run before the merge, on the owner's word. | [3B-OE8-tool.md](reports/3B-OE8-tool.md) |
