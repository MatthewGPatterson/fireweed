# Map files

- `bc.json`: the keyless base map (water, rivers, highways, borders, places and peaks around BC), clipped and
  simplified from [Natural Earth](https://www.naturalearthdata.com) 1:10m, which is in the public domain. Rebuild it
  with `scripts/basemap/build_basemap.py`. It is GeoJSON, named `.json` so that hosts compress it (861 KB, 242 KB
  gzipped). It reaches south to northern California, with only the main features south of BC.
- `fonts/`: map label glyphs for Noto Sans Regular, Medium and Italic (Latin ranges), from
  [protomaps/basemaps-assets](https://github.com/protomaps/basemaps-assets). Noto Sans is under the SIL Open Font
  License 1.1.

With a Protomaps key (`VITE_PROTOMAPS_KEY`), the map draws the Protomaps basemap instead and loads its glyphs and
sprites from Protomaps.
