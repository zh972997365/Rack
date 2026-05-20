# RackManager — 数据中心机柜管理系统

基于 **Go + SQLite + Vanilla JS** 的轻量级数据中心机柜管理工具，支持机房、机柜、服务器、IP 地址的完整 CRUD 与可视化 rack 视图。

## 技术栈

| 层     | 技术 |
|--------|------|
| 后端   | Go 1.21+, [Gin](https://github.com/gin-gonic/gin), [GORM](https://gorm.io), [SQLite](https://github.com/glebarez/sqlite) |
| 前端   | 原生 JavaScript, [FontAwesome 6](https://fontawesome.com), [Inter](https://fonts.google.com/specimen/Inter) |
| 设计   | Notion/Linear 风格 — Indigo 主题, 毛玻璃弹框, 99px 圆角按钮 |

## 快速开始

```bash
git clone <repo-url>
cd Rack
go run main.go
```

打开浏览器访问 `http://localhost:8080`。  
SQLite 数据库 `rack.db` 会在首次启动时自动创建。

## 功能概览

### 机房管理
- 创建/编辑/删除机房
- 统计仪表盘：机房总数、机柜总数、服务器总数、IP 地址数

### 机柜管理
- 按机房筛选，Tab 式快速切换
- 机柜方向设置（从下到上 / 从上到下）
- 利用率进度条（已用 U 数 / 总 U 数）
- 总 U 数自定义（默认 42U）

### Rack 视图
- 可视化机柜面板，U 位逐格渲染
- 服务器以 3D 色块展示，显示名称和占用 U 数
- **多 U 设备**自动合并展示（2U / 4U），点击任意 U 位查看详情
- 支持键盘方向（上小下大 / 上大下小）
- 状态指示灯（在用·绿 / 闲置·灰 / 维修·红）
- 图例说明

### 服务器管理
- 创建服务器：名称、U 位、占用 U 数、状态、颜色、资产编号、型号、用途
- 拖拽移动 U 位
- 编辑/删除服务器
- 侧面板快速查看详情
- 全量页面查看完整信息

### IP 地址管理
- 为服务器添加/删除 IP 地址
- 支持子网掩码、网卡名称、用途标签
- 每个服务器的 IP 列表独立管理

### 全局搜索
- 搜索服务器名称、资产编号、IP 地址
- 自定义删除确认弹框（非浏览器原生 confirm）

## API 接口

| 方法 | 路径 | 描述 |
|------|------|------|
| `GET` | `/api/rooms` | 机房列表 |
| `POST` | `/api/rooms` | 创建机房 |
| `PUT` | `/api/rooms/:id` | 更新机房 |
| `DELETE` | `/api/rooms/:id` | 删除机房 |
| `GET` | `/api/cabinets?room_id=` | 机柜列表 |
| `POST` | `/api/cabinets` | 创建机柜 |
| `PUT` | `/api/cabinets/:id` | 更新机柜 |
| `DELETE` | `/api/cabinets/:id` | 删除机柜 |
| `GET` | `/api/servers?cabinet_id=` | 服务器列表 |
| `POST` | `/api/servers` | 创建服务器 |
| `PUT` | `/api/servers/:id` | 更新服务器 |
| `DELETE` | `/api/servers/:id` | 删除服务器 |
| `PUT` | `/api/servers/:id/move` | 移动服务器 U 位 |
| `GET` | `/api/ip-addresses?server_id=` | IP 地址列表 |
| `POST` | `/api/ip-addresses` | 添加 IP |
| `PUT` | `/api/ip-addresses/:id` | 更新 IP |
| `DELETE` | `/api/ip-addresses/:id` | 删除 IP |
| `GET` | `/api/search?q=` | 全局搜索 |
| `GET` | `/api/rack/:cabinet_id` | 获取机柜槽位数据 |

## 项目结构

```
Rack/
├── main.go                    # 入口：启动服务、嵌入静态文件
├── internal/
│   ├── models/models.go       # 数据模型 (Room/Cabinet/Server/IPAddress/RackSlot)
│   ├── database/database.go   # SQLite 初始化、DB 全局变量
│   ├── handlers/
│   │   ├── rooms.go           # 机房 CRUD
│   │   ├── cabinets.go        # 机柜 CRUD
│   │   ├── servers.go         # 服务器 CRUD + U 位冲突检测
│   │   ├── ips.go             # IP 地址 CRUD
│   │   ├── rack.go            # Rack 视图（槽位组装、方向翻转）
│   │   └── search.go          # 全局搜索
│   ├── middleware/cors.go     # CORS 中间件
│   └── server/router.go      # 路由注册
├── static/
│   ├── index.html             # SPA 入口
│   ├── style.css              # 完整设计系统
│   ├── app.js                 # 前端路由、CRUD、渲染逻辑
│   └── rack.svg               # 应用图标 / favicon
├── go.mod / go.sum
└── rack.db                    # SQLite 数据库（自动生成）
```

## 开发

```bash
go run main.go                       # 启动服务
# 或
go build -o rack.exe . && ./rack.exe  # 编译为可执行文件
```

前端为静态文件，修改后直接刷新浏览器即可。

## License

MIT
