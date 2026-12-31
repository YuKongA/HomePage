const projects = [
  {
    id: 'hq-icon', name: 'HQ-ICON', tag: 'Web', stars: '680', featured: true,
    live: 'https://icon.yukonga.top/',
    repo: 'https://github.com/YuKongA/HQ-ICON',
    zh: '从 App Store 获取高清应用图标',
    en: 'Get high-resolution app icons from the App Store.',
  },
  {
    id: 'updater-kmp', name: 'Updater-KMP', tag: 'Kotlin Multiplatform', stars: '362', featured: true,
    repo: 'https://github.com/YuKongA/Updater-KMP', icon: '/projects/updater-kmp.svg',
    zh: '查询 HyperOS 和 MIUI 卡刷包信息',
    en: 'Look up HyperOS and MIUI recovery ROMs across platforms.',
  },
  {
    id: 'mishka', name: 'Mishka', tag: 'Android · Kotlin', stars: '309', featured: true,
    repo: 'https://github.com/YuKongA/Mishka', icon: '/projects/mishka.svg',
    zh: 'Android 平台的 mihomo 图形客户端',
    en: 'A graphical client for mihomo on Android.',
  },
  {
    id: 'miuix-skills', name: 'miuix-skills', tag: 'Agent Skills', stars: '64',
    repo: 'https://github.com/compose-miuix-ui/miuix-skills', icon: '/projects/miuix-skills.webp',
    zh: '用于构建 Miuix 界面的 Agent 技能集',
    en: 'Agent skills for building Miuix interfaces.',
  },
  {
    id: 'font-weight-test', name: 'Font Weight Test', tag: 'Kotlin Multiplatform', stars: '63',
    live: 'https://font.yukonga.top/',
    repo: 'https://github.com/YuKongA/Font_Weight_Test-KMP', icon: '/projects/font-weight-test.svg',
    zh: '跨平台测试字体字重与 Unicode 字符显示',
    en: 'Compare font weights and Unicode characters across platforms.',
  },
  {
    id: 'oplus-connect', name: 'oplus-connect', tag: 'Rust', stars: '58',
    repo: 'https://github.com/YuKongA/oplus-connect', icon: '/projects/oplus-connect.webp',
    zh: '非官方 O+ 互联桌面客户端',
    en: 'An unofficial desktop client for O+ Connect.',
  },
]

const contributions = [
  {
    name: 'KernelSU', href: 'https://github.com/tiann/KernelSU', icon: '/apps/KernelSU.svg', commits: 188,
    zh: { role: '核心贡献', desc: '基于内核的 Android Root 方案' },
    en: { role: 'Core contributor', desc: 'Kernel-based root for Android' },
  },
  {
    name: 'LSPrivilege', href: 'https://github.com/LSPosed/LSPrivilege', icon: '/projects/lsprivilege.svg', commits: 66,
    zh: { role: '组织成员', desc: '模块化 Android 临时 Root 工具' },
    en: { role: 'Organization member', desc: 'Temporary root access for Android' },
  },
  {
    name: 'HyperCeiler', href: 'https://github.com/ReChronoRain/HyperCeiler', icon: '/projects/hyperceiler.svg', commits: 15,
    zh: { role: '组织成员', desc: 'HyperOS 系统界面与功能增强模块' },
    en: { role: 'Organization member', desc: 'HyperOS customization module' },
  },
]

const viewMore = { zh: '查看更多', en: 'View more' }

export const content = {
  zh: {
    nav: {
      scrollbar: '页面滚动条',
      miuix: 'Miuix',
      projects: '个人项目',
      contributions: '开源贡献',
    },
    hero: {
      tagline: ['喜欢打磨界面的细节，', '平时也会给自己写些小工具'],
      ctaGithub: 'GitHub',
      ctaSponsor: '爱发电',
      scrollHint: '向下查看',
      hud: {
        title: '灯塔',
        statusOn: '已点亮',
        statusOff: '已关闭',
        brightness: '亮度',
        resetBrightness: '恢复默认亮度',
        time: '时间',
        resetTime: '回到当前时间',
        cycleStart: '开启 24 小时循环',
        cycleStop: '暂停 24 小时循环',
        cycleBadge: '循环中',
        periods: {
          dawn: '晨曦',
          day: '晴昼',
          dusk: '暮色',
          night: '深夜',
        },
      },
    },
    miuix: {
      title: 'Miuix',
      stars: '2.3k',
      overviewTitle: 'compose-miuix-ui/miuix',
      overviewDesc: 'A UI library for Compose Multiplatform',
      platformsLabel: '支持平台',
      platforms: ['Android', 'iOS', 'macOS', 'Desktop', 'Web'],
      ctaDocs: '打开文档',
      ctaDemo: '查看 Demo',
      ctaRepo: '查看源码',
      dynamicColor: {
        title: '动态取色',
        desc: '点选强调色，同步驱动全站组件',
        accentLabel: '强调色',
        toggleLabel: '弹簧开关',
        sliderLabel: '阻尼滑块',
      },
      corners: {
        title: '连续平滑圆角',
        desc: '贴合视觉曲率的平滑过渡，消除生硬折角',
      },
      symbols: {
        title: '可变字重图标',
        desc: '同一套图标支持 150–700 连续可变光学字重',
        weightLabel: '字重',
      },
      ecosystem: {
        title: '使用 Miuix 构建的应用',
        more: viewMore.zh,
        moreLabel: '查看更多使用 Miuix 构建的应用',
        apps: [
          {
            name: 'KernelSU',
            author: 'tiann',
            desc: '基于内核的 Android Root 方案',
            href: 'https://github.com/tiann/KernelSU',
          },
          {
            name: 'InstallerX-Revived',
            author: 'wxxsfxyzm',
            desc: 'Android 应用安装器',
            href: 'https://github.com/wxxsfxyzm/InstallerX-Revived',
          },
          {
            name: 'Melox',
            author: 'Inefy-03',
            desc: '觅律，一款本地音乐播放器',
            href: 'https://github.com/Inefy-03/Melox',
          },
          {
            name: 'Eta',
            author: 'Mangi-11',
            desc: '拥有系统级访问权限的 AI Agent',
            href: 'https://github.com/Mangi-11/Eta',
          },
        ],
      },
    },
    projects: {
      title: '个人项目',
      viewRepo: '查看源码',
      open: '在线使用',
      items: projects.map(({ zh, en, ...item }) => ({ ...item, desc: zh })),
    },
    contributions: {
      title: '开源贡献',
      more: viewMore.zh,
      moreLabel: '在 GitHub 查看更多开源贡献',
      moreHref: 'https://github.com/YuKongA',
      commitUnit: () => '次提交',
      items: contributions.map(({ zh, en, ...item }) => ({ ...item, ...zh })),
    },
    footer: {
      links: [
        { label: 'GitHub', href: 'https://github.com/YuKongA/' },
        { label: 'Telegram', href: 'https://t.me/YuKongA13579/' },
        { label: 'Mail', href: 'mailto:dev@yukonga.top' },
      ],
    },
  },
  en: {
    nav: {
      scrollbar: 'Page scroll',
      miuix: 'Miuix',
      projects: 'Projects',
      contributions: 'Open Source',
    },
    hero: {
      tagline: ['I care about interface craft, and build little tools I want to use myself'],
      ctaGithub: 'GitHub',
      ctaSponsor: 'Afdian',
      scrollHint: 'Scroll down',
      hud: {
        title: 'Lighthouse',
        statusOn: 'Illuminated',
        statusOff: 'Off',
        brightness: 'Brightness',
        resetBrightness: 'Reset brightness',
        time: 'Time',
        resetTime: 'Back to current time',
        cycleStart: 'Start 24h cycle',
        cycleStop: 'Pause 24h cycle',
        cycleBadge: 'Cycling',
        periods: {
          dawn: 'Dawn',
          day: 'Day',
          dusk: 'Dusk',
          night: 'Night',
        },
      },
    },
    miuix: {
      title: 'Miuix',
      stars: '2.3k',
      overviewTitle: 'compose-miuix-ui/miuix',
      overviewDesc: 'A UI library for Compose Multiplatform',
      platformsLabel: 'Supported platforms',
      platforms: ['Android', 'iOS', 'macOS', 'Desktop', 'Web'],
      ctaDocs: 'Open Docs',
      ctaDemo: 'View Demo',
      ctaRepo: 'View Source',
      dynamicColor: {
        title: 'Dynamic Color',
        desc: 'Pick an accent to update live components across the page',
        accentLabel: 'Accent',
        toggleLabel: 'Spring Switch',
        sliderLabel: 'Damped Slider',
      },
      corners: {
        title: 'Continuous Corners',
        desc: 'Smooth optical curvature without harsh corner transitions',
      },
      symbols: {
        title: 'Variable Symbols',
        desc: 'One icon set with continuous variable optical weights from 150 to 700',
        weightLabel: 'Weight',
      },
      ecosystem: {
        title: 'Built with Miuix',
        more: viewMore.en,
        moreLabel: 'View more apps built with Miuix',
        apps: [
          {
            name: 'KernelSU',
            author: 'tiann',
            desc: 'A kernel-based root solution for Android',
            href: 'https://github.com/tiann/KernelSU',
          },
          {
            name: 'InstallerX-Revived',
            author: 'wxxsfxyzm',
            desc: 'An expressive Android app installer',
            href: 'https://github.com/wxxsfxyzm/InstallerX-Revived',
          },
          {
            name: 'Melox',
            author: 'Inefy-03',
            desc: 'A local music player for Android',
            href: 'https://github.com/Inefy-03/Melox',
          },
          {
            name: 'Eta',
            author: 'Mangi-11',
            desc: 'An Android AI agent with system access',
            href: 'https://github.com/Mangi-11/Eta',
          },
        ],
      },
    },
    projects: {
      title: 'Projects',
      viewRepo: 'View source',
      open: 'Open site',
      items: projects.map(({ zh, en, ...item }) => ({ ...item, desc: en })),
    },
    contributions: {
      title: 'Open Source',
      more: viewMore.en,
      moreLabel: 'View more open source contributions on GitHub',
      moreHref: 'https://github.com/YuKongA',
      commitUnit: count => count === 1 ? 'commit' : 'commits',
      items: contributions.map(({ zh, en, ...item }) => ({ ...item, ...en })),
    },
    footer: {
      links: [
        { label: 'GitHub', href: 'https://github.com/YuKongA/' },
        { label: 'Telegram', href: 'https://t.me/YuKongA13579/' },
        { label: 'Mail', href: 'mailto:dev@yukonga.top' },
      ],
    },
  },
}
