# HomePage

[www.yukonga.top](https://www.yukonga.top) — YuKongA 的个人主页。

<table>
  <tr>
    <th width="50%"><sub>晨曦</sub></th>
    <th width="50%"><sub>晴昼</sub></th>
  </tr>
  <tr>
    <td align="center"><img src=".github/preview-dawn.webp" alt="晨曦" /></td>
    <td align="center"><img src=".github/preview-light.webp" alt="晴昼" /></td>
  </tr>
  <tr>
    <th width="50%"><sub>暮色</sub></th>
    <th width="50%"><sub>深夜</sub></th>
  </tr>
  <tr>
    <td align="center"><img src=".github/preview-dusk.webp" alt="暮色" /></td>
    <td align="center"><img src=".github/preview-dark.webp" alt="深夜" /></td>
  </tr>
</table>

## 功能与结构

- **页面（`src/`）**：Vue 3 + Vite 8，支持中英双语、随时间变化的明暗主题与自定义强调色。
- **灯塔场景（`src/components/lighthouse/`）**：Three.js（WebGPU / WebGL 2）渲染的体素海湾与灯塔，支持亮度调节、时间拖动与 24 小时循环。
- **统计接口（`api/stats.js`）**：Vercel Serverless Function，拉取 GitHub Stars 与提交数；不可用时回退至静态数据。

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
| `GITHUB_TOKEN` / `GH_TOKEN` | 提升 GitHub API 限额，未配置时使用匿名请求 | Fine-grained PAT，`Public Repositories (read-only)` |

## License

代码采用 [MIT](LICENSE) 许可，`public/` 下的第三方资源遵循各自许可（[字体](public/fonts/Ark-Pixel-LICENSE.txt)、[项目图标](public/projects/LICENSE)、[应用图标](public/apps/LICENSE)）。
