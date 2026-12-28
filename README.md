<p align="center"><img src="docs/assets/logo.svg" alt="" width="80" height="80"></p>
<h1 align="center">TravelAnnotation</h1>
<p align="center">
  <a href="https://github.com/jin-yiwei/TravelAnnotation/releases"><img alt="Release" src="https://img.shields.io/github/v/release/jin-yiwei/TravelAnnotation"></a>
  <a href="https://github.com/jin-yiwei/TravelAnnotation/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/jin-yiwei/TravelAnnotation/actions/workflows/ci.yml/badge.svg?branch=main"></a>
  <a href="LICENSE"><img alt="MIT" src="https://img.shields.io/badge/license-MIT-16766b"></a>
</p>
<p align="center">在地图上画出旅程，用浏览器直接导出 MP4 轨迹动画。</p>
<p align="center"><a href="README.en.md">English</a> · <a href="README.md">简体中文</a></p>
<p align="center"><strong><a href="https://jin-yiwei.github.io/TravelAnnotation/">在线使用</a> · <a href="https://github.com/jin-yiwei/TravelAnnotation/releases/latest/download/TravelAnnotation.html">下载单文件 HTML</a></strong></p>

<p align="center"><img src="docs/assets/route.gif" width="600" alt="Beijing → Qingdao → Shanghai"><br><em>北京 → 青岛 → 上海</em></p>

- 推荐桌面版 Chrome 或 Edge。点击地图添加站点，拖动线条调整弧度，右键删除拐点。按住 Shift 滚动可微调缩放。
- 可选山川、道路或离线底图，支持固定镜头和跟随镜头。
- 自定义站点和笔刷，可添加交通工具、导入图标或仅显示路线。
- 导出无声 H.264 MP4，支持 16:9、9:16 和 4:3，最高 4K，取决于设备编码能力。
- 项目不自动保存，请在关闭前导出。在线图层会按当前视野请求地图数据。

## 本地构建

Python 3.9+

```sh
git clone https://github.com/jin-yiwei/TravelAnnotation.git
cd TravelAnnotation
python scripts/build.py
```

`dist/TravelAnnotation.html`

## 参与贡献

欢迎参与开发，详见[贡献指南](CONTRIBUTING.md)。

## 致谢与许可

> **地图数据**<br>
> [OpenFreeMap](https://openfreemap.org/) · [OpenMapTiles](https://openmaptiles.org/) · [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright) · [Mapzen Terrain](https://registry.opendata.aws/terrain-tiles/) · [Natural Earth](https://www.naturalearthdata.com/) · [GeoNames](https://www.geonames.org/)
>
> **开源组件**<br>
> [MapLibre](https://maplibre.org/) · [mp4-muxer](https://github.com/Vanilagy/mp4-muxer) · [fflate](https://github.com/101arrowz/fflate)
>
> **许可**<br>
> 自研代码及内置图标采用 [MIT 协议](LICENSE)，第三方许可见 [NOTICE.md](NOTICE.md)。
