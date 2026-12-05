# The v4 mockups

The two files beside this one are the source of truth for the v15 look:
layout, colours, glass, buttons, motion and interaction.

They live here so the build can be read against them. They are NOT
served: `astro/` is a source directory, nothing under it is copied to
`next/`, and only `astro/public/` is published. Nothing links to them.

Text on the live pages comes from `src/data/*.yaml` as it always has.
The mockups' own words are placeholders except the new homepage lines
listed in the v15 brief, which were added to `home.yaml` and are read
from there.
