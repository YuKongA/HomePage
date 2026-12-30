# HomePage

[www.yukonga.top](https://www.yukonga.top) — YuKongA 的个人主页

<p>
  <img src=".github/preview-light.webp" alt="HomePage daytime preview" width="32.5%" />
  <img src=".github/preview-dusk.webp" alt="HomePage dusk preview" width="32.5%" />
  <img src=".github/preview-dark.webp" alt="HomePage night preview" width="32.5%" />
</p>

## 架构

- **前端（`src/`）**：Vue 3 + Vite 8（内置 Lightning CSS），使用 [miuix-vue](https://github.com/YuKongA/miuix-vue) 构建界面，Three.js（WebGL2）渲染随本地时间 24 小时变化的灯塔场景（不支持 WebGL2 时回退至 `public/bay/` 静态图）。
- **数据（`api/stats.js`）**：Vercel Serverless Function，按小时边缘缓存 GitHub Stars 与提交数；前端先渲染 `src/data/content.js` 中的静态默认值，接口返回后静默更新。

## 开发

需要 Node.js `>= 20.19` 或 `>= 22.12`（Vite 8 要求）。

```bash
npm install
npm run dev
npm run build
```

本地 `npm run dev` 不启动 Vercel Function，页面会自动使用静态数据。

## 部署

直接导入到 Vercel 即可，无需额外配置。

可选环境变量：

| 变量 | 说明 | 最小权限 |
| --- | --- | --- |
| `GITHUB_TOKEN` | 用单次 GraphQL 批量查询 Stars 并使用账号独立 5,000 次/小时限额；未配置时降级为匿名 REST（共享 IP 60 次/小时） | Fine-grained PAT，`Public Repositories (read-only)`，不勾选其他权限 |

## License

[MIT](LICENSE)
