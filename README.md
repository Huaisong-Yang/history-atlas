# History Atlas

**在线访问：[History Atlas · GitHub Pages](https://huaisong-yang.github.io/history-atlas/)**

打开 `index.html` 即可使用。无需安装依赖、启动服务器或联网；也可将整个目录部署到静态网站托管服务。

默认进入[世界历史](https://huaisong-yang.github.io/history-atlas/)，也可以打开[中国历史](https://huaisong-yang.github.io/history-atlas/?atlas=china)或[日本历史](https://huaisong-yang.github.io/history-atlas/?atlas=japan)专题。

- 时间轴按**历史节点**排列，不是等距年份。拖动滑块、点击时期标签或使用前后按钮可跳转。
- 自动播放支持四档速度；拖动时间轴或选中地图区域时暂停。
- 地图和图例皆可选中，显示对应的政权或文化说明。
- 可以切换现代国界、省级区划或都道府县参照。在地图上滚动鼠标滚轮以指针为中心缩放，放大后可拖动；聚焦地图后可用方向键平移，`+` / `-` 缩放，`0` 恢复全图。
- 圆点是所选节点的都城、治所或政治中心，点击圆点或名称可在地图上查看现代地名，详情栏也会显示。没有固定或有把握定位的中心时，详情会给出说明。

## 数据与边界

世界史 24 个节点，中国史 35 个节点，日本史 23 个节点。各期展示部分代表性政权、文化活动区和重点事件，不是逐年或全政权档案。历史疆域大多是按经纬度手工绘制的教学示意；斜纹用于文化分布、活动或影响范围，未着色不代表没有政权。

地图资料：Natural Earth 1:50m 为东亚陆地底图，1:110m 为全球陆地图与现代国界参照；中国现代省级参照来自[阿里云 DataV](https://geo.datav.aliyun.com/areas_v3/bound/100000_full.json)；日本现代都道府县参照来自日本国土地理院「地球地図日本」，经 [Data of Japan](https://github.com/dataofjapan/land) 转换后简化。参照线不表达古代边界，局部海岸和外岛可能因底图精度不同而不完全吻合。

三个专题的节点分别保存在 `world.js`、`history.js` 和 `japan.js`。手绘轮廓使用 `经度,纬度` 点串，多个轮廓以 `|` 分隔。中国史的都城及今址见 `capitals.js`，世界史和日本史的今址随各主题数据保存。
