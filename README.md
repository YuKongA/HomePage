# HomePage

[www.yukonga.top](https://www.yukonga.top) — YuKongA 的个人主页。

<p>
  <img src=".github/preview-light.webp" alt="HomePage daytime preview" width="32.5%" />
  <img src=".github/preview-dusk.webp" alt="HomePage dusk preview" width="32.5%" />
  <img src=".github/preview-dark.webp" alt="HomePage night preview" width="32.5%" />
</p>

## 功能与结构

- **页面（`src/`）**：Vue 3 + Vite 8，支持中英双语切换、随时间变化的明暗主题与自定义强调色。
- **灯塔场景（`src/components/lighthouse/`）**：Three.js 实时渲染的体素海湾与灯塔，支持时间调节、24 小时循环与灯光控制。
- **统计接口（`api/stats.js`）**：Vercel Serverless Function，拉取 GitHub 仓库 Stars 与提交数。

## 开发

需要 Node.js `>= 20.19` 或 `>= 22.12`。

```bash
npm install
npm run dev
npm run build
```

运行测试：

```bash
node --test src/components/lighthouse/quality.test.js
```

## 部署

导入至 Vercel 即可。可选环境变量：

| 变量 | 用途 | 权限 |
| --- | --- | --- |
| `GITHUB_TOKEN` / `GH_TOKEN` | 查询 GitHub Stars 与提交数 | Fine-grained PAT，`Public Repositories (read-only)` |

## License

代码采用 [MIT](LICENSE) 许可，`public/` 下的第三方资源遵循各自许可（[字体](public/fonts/Ark-Pixel-LICENSE.txt)、[项目图标](public/projects/LICENSE)、[应用图标](public/apps/LICENSE)）。
