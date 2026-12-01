<p align="center">
  <img src="./frontend/public/icon.svg" alt="Subtitle UI 图标" width="160" height="160" />
</p>

# subtitle-ui

基于 Go + Next.js 开发的字幕文件管理 Web 应用，搭配 Jellyfin 风格的媒体库使用。面向中文用户的字幕工作流：从侧车 NFO 读取影片信息，支持站内 SubHD 搜索/下载（或一键打开字幕库 / SubHD 网页），安全上传或替换字幕（自动 `.bak` 备份），SRT 转 ASS，语言标签规范化，并可选集成 Sonarr 与 Jellyfin。

English version: [`README.md`](./README.md)

## 功能概览

- **影院海报墙与悬浮分页** — 分别扫描 `movies/` 与 `tv/` 根目录，提供全宽 2:3 海报墙、毛玻璃字幕状态角标、底部悬浮分页胶囊以及多维度排序筛选。
- **全工作区详情视图** — 电影与剧集均采用海报模糊影院 Hero 详情页；剧集页提供固定季控制条、单集双栏工作区以及同级整季批量匹配视图。
- **SubHD 与压缩包工作流** — 默认开启站内 SubHD 搜索/下载（支持电视剧季包 prepare/install），一键外链字幕库 / SubHD 网页，支持 `.zip` / `.7z` / `.rar` 服务端解压与整季自动匹配。
- **字幕操作与规范化** — 上传、替换（先备份）、删除、在线预览、时间轴偏移（SRT/VTT/ASS/SSA）、可定制模板的 SRT 转 ASS，以及单集/整季语言标签规范化。
- **Sonarr 与 Jellyfin（可选）** — Sonarr 缺集对照与 `EpisodeSearch`；Jellyfin 字幕变更通知、内嵌字幕轨检测以及 stream-ticket 播放预览（progressive / HLS）。
- **概览、设置与 MCP** — 独立概览页（统计卡、目录告警明细、内嵌操作日志）、6 分类左右分栏设置页、定时增量扫描，以及可选内嵌的 Streamable MCP（`/mcp`）供 AI agent 调用。
- **主题与多语言** — 浅色 / 深色 / OLED 纯黑 / 跟随系统（顶栏一键切换），支持简体中文与英文。

## 快速部署（Docker Compose）

```yaml
services:
  postgres:
    image: postgres:16-alpine
    environment:
      POSTGRES_USER: subtitle
      POSTGRES_PASSWORD: subtitle
      POSTGRES_DB: subtitle_ui
    volumes:
      - postgres-data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U subtitle -d subtitle_ui"]
      interval: 3s
      timeout: 3s
      retries: 20
    restart: unless-stopped

  subtitle-ui:
    image: ghcr.io/john5du/subtitle-ui:latest
    container_name: subtitle-ui
    depends_on:
      postgres:
        condition: service_healthy
    ports:
      - "9307:9307"
    environment:
      MOVIE_MEDIA_ROOT: /data/media/movies
      TV_MEDIA_ROOT: /data/media/tv
      APP_ENV: production
      DATABASE_URL: postgres://subtitle:subtitle@postgres:5432/subtitle_ui?sslmode=disable
      ADMIN_TOKEN: replace-me
      STREAM_TICKET_SECRET: replace-me-too
      UI_DIST: /app/frontend/out
    volumes:
      - /path/to/movies:/data/media/movies
      - /path/to/tv:/data/media/tv
    restart: unless-stopped

volumes:
  postgres-data:
```

启动后访问 `http://localhost:9307` 并使用 `ADMIN_TOKEN` 登录。媒体目录挂载必须可写（字幕文件会原地创建/替换），对外或共享部署前请修改示例密码和令牌。

## 媒体库目录结构

每个被扫描的视频需要可用的侧车 NFO；电视剧也可以使用从分集目录向上找到的 `tvshow.nfo`。`<title>`、`<originaltitle>`、`<year>`、`<imdb_id>`、`<tmdbid>` 任一非空即视为可用。标题为空时回退为视频文件名，不要求 year。没有可用 NFO 的视频会被跳过。海报可选。

```text
media/
  movies/
    The Midnight Compass (2023)/
      The Midnight Compass.mkv
      The Midnight Compass.nfo   # 或 movie.nfo
      poster.png                 # 可选
  tv/
    Chronicle of Lanterns/
      tvshow.nfo                 # 推荐
      poster.png                 # 可选
      Season 1/
        Chronicle of Lanterns S01E01.mkv
        Chronicle of Lanterns S01E01.nfo
```

- **识别的视频格式**：`.mp4 .mkv .avi .mov .wmv .flv .m4v .mpeg .mpg`
- **识别的字幕格式**：`.srt .ass .ssa .vtt .sub`
- **海报**（`.jpg` `.png` `.bmp`）：电影在视频旁按 `poster`、`movie`、`folder`、`<base>-poster`、`<base>`、`cover` 查找；电视剧在剧根目录按 `poster`、`folder`、`fanart` 查找。

## 文档导航

| 文档 | 内容说明 |
|------|----------|
| [`docs/configuration.md`](./docs/configuration.md) | 全部环境变量与 SubHD / Sonarr / Jellyfin / MCP 配置说明 |
| [`docs/api.md`](./docs/api.md) | 后端 REST API 端点清单与内嵌 Streamable MCP 工具说明 |
| [`docs/development.md`](./docs/development.md) | macOS 本地开发一键脚本、手动 Docker 运行与自动发版流程 |
| [`docs/frontend-ui.md`](./docs/frontend-ui.md) | 前端布局、导航、海报墙与全工作区详情规范 |
| [`docs/frontend-dialogs.md`](./docs/frontend-dialogs.md) | 弹窗尺寸体系、结构与帮助气泡约定 |
| [`docs/frontend-style-guide.md`](./docs/frontend-style-guide.md) | v2.0 界面风格设计指南与主题令牌 |
| [`AGENTS.md`](./AGENTS.md) | 项目架构与面向开发代理的细节说明 |

## 注意事项

- 替换与删除操作会先自动备份原字幕文件再写入。
- 上传支持字幕文件与压缩包（`.zip`、`.7z`、`.rar`）。列举与解压在服务端完成，压缩包内只安装 `.srt`、`.ass`、`.ssa`、`.vtt`、`.sub`。
- SRT 转 ASS 支持 `auto`、`utf-8`、`utf-16le`、`utf-16be`、`gb18030`、`big5` 源编码。
- 本项目面向个人/自托管媒体库场景，尚未达到生产级安全硬化。
