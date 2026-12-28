<p align="center"><img src="docs/assets/logo.svg" alt="" width="80" height="80"></p>
<h1 align="center">TravelAnnotation</h1>
<p align="center">
  <a href="https://github.com/jin-yiwei/TravelAnnotation/releases"><img alt="Release" src="https://img.shields.io/github/v/release/jin-yiwei/TravelAnnotation"></a>
  <a href="https://github.com/jin-yiwei/TravelAnnotation/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/jin-yiwei/TravelAnnotation/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/license-MIT-16766b"></a>
</p>
<p align="center">Draw a trip on a map and export the animation as an MP4, right in your browser.</p>
<p align="center"><a href="README.en.md">English</a> · <a href="README.md">简体中文</a></p>
<p align="center"><strong><a href="https://jin-yiwei.github.io/TravelAnnotation/">Open the editor</a> · <a href="https://github.com/jin-yiwei/TravelAnnotation/releases/latest/download/TravelAnnotation.html">Download HTML</a></strong></p>

<p align="center"><img src="docs/assets/route.gif" width="600" alt="Beijing → Qingdao → Shanghai"><br><em>Beijing → Qingdao → Shanghai</em></p>

- Use desktop Chrome or Edge. Click to add stops, drag a line to bend it and right-click a bend to remove it. Use Shift + wheel for fine zoom.
- Choose terrain, street or offline maps. Keep the camera fixed or follow the route.
- Style each stop, choose a brush and add an optional vehicle or your own icon.
- Export silent H.264 MP4 in 16:9, 9:16 or 4:3 up to 4K, depending on your encoder.
- Export before closing. Projects are not saved. Online layers request tiles for your viewport. The interface is in Chinese.

## Build locally

Python 3.9+

```sh
git clone https://github.com/jin-yiwei/TravelAnnotation.git
cd TravelAnnotation
python scripts/build.py
```

`dist/TravelAnnotation.html`

## Contributing

See the [contribution guidelines](CONTRIBUTING.md).

## Credits and license

> **Map data**<br>
> [OpenFreeMap](https://openfreemap.org/) · [OpenMapTiles](https://openmaptiles.org/) · [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [Mapzen Terrain](https://registry.opendata.aws/terrain-tiles/) · [Natural Earth](https://www.naturalearthdata.com/) · [GeoNames](https://www.geonames.org/)
>
> **Libraries**<br>
> [MapLibre](https://maplibre.org/) · [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) · [fflate](https://github.com/101arrowz/fflate)
>
> **License**<br>
> Original code and built-in icons use the [MIT License](LICENSE). See [NOTICE.md](NOTICE.md) for third-party terms.
