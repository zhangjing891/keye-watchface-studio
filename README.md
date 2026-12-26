# 刻野 · 表盘工坊 1.4.0

用 Windows 电脑给自己的佳明圆屏手表设计表盘。选好想看的数据和画风，一次生成两款，拖动读数就能改位置。这个工具由个人独立开发，与 Garmin 无隶属关系。

**[免费下载 Windows x64 便携版（约 39 MB）](https://github.com/zhangjing891/keye-watchface-studio/releases/download/v1.4.0/KeyeStudio-1.4.0-Windows-x64.zip)**　·　[发行说明与校验值](https://github.com/zhangjing891/keye-watchface-studio/releases/tag/v1.4.0)　·　[快速上手](docs/快速上手.txt)

**使用范围**　刻野 · 表盘工坊的源码已公开，软件可免费下载、免费使用。项目目前未采用开源许可证，暂未授权再发布本项目的源码、程序或修改版。欢迎分享本仓库或发行页链接。第三方组件和字体按各自的许可使用。

## 第一次做表盘

1. **打开工具。** 下载上面的 Windows 便携版，解压整个文件夹。想先试试，可以用 Edge 或 Chrome 打开 `图解指南.html`，点击「离线试排」。完整编辑器是 `KeyeStudio.exe`。直接使用无需下载 Source code。
2. **选数据与画风。** 选手表型号，点「按数量设计」。从 45 个指标里选 0–12 项，时间和日期另算。给 A、B 两款选择不同画风或排布，再点「生成两款」。
3. **挪到顺眼为止。** 直接拖动单项，或在「数据排布」里旋转整圈。按 Ctrl+S 保存两款设计，之后可以再改。也能导出预览图和 Connect IQ 工程。

想试试下图上排中间的海浪表盘？在「灵感设计」里选「本地模式」，输入下面这句话，再点「生成两款」。

> 浮世逐浪，6 项数据，气温、风速、降水、步数、心率、电量，环绕，三点钟开始，逆时针，间隔 34 度

也可以直接打开原稿。解压 Windows 便携版后，在编辑器里按 Ctrl+O，打开「艺术案例」中的「06-整圈与斜弧-浮世逐浪.keye」，切到 B 款。

![两组表盘预览。上排是六项读数的三种旋转方式，下排是十项读数的偏心与环绕排布。图中均为演示数据。](docs/watchface-layouts.png)

## 需要准备什么

- **在电脑上设计、预览和导出**，无需写代码、连接手表或填写 API 密钥。桌面版依赖 .NET Framework 4.8 和 Microsoft Edge WebView2 Runtime。程序尚未使用 Windows Authenticode 签名。
- **想让 AI 帮忙拟方案**，可以在「灵感设计」中接入 OpenAI，模型会在已有模板中给出可调整的参数。使用自己的密钥，API 可能另行计费。本地模式不调用外部模型。
- **要编译并装到手表**，还需 [Garmin Connect IQ SDK](https://developer.garmin.com/connect-iq/sdk/)、对应机型包和 Java 17。50 个圆屏预览配置只用于试排，实际支持情况取决于机型和所选功能。预览使用示例读数，颜色、传感器数据和续航以实表为准。

## 从源码构建桌面版

开发环境为 Windows x64、.NET Framework 4.8 及其 Developer Pack、带 Roslyn 的 .NET SDK 7 或以上版本、Microsoft Edge WebView2 Runtime。

在源码根目录的 PowerShell 执行

```powershell
.\build.ps1
.\build\KeyeStudio.exe
```

构建脚本首先查找本地 WebView2 依赖，首次缺失时从 NuGet 下载 Microsoft.Web.WebView2 1.0.4402.50 并比对锁定的 SHA-256。离线使用已解压、可信的同版本 NuGet 包时，可执行 `.\build.ps1 -WebView2Path 'D:\deps\webview2'`。这个目录下应有 `lib\net462` 和 `runtimes\win-x64\native`。无需 Node.js 或前端构建器。

桌面版 EXE 内嵌字体、网页、图片及 WebView2 SDK 组件。启动时将本机加载器释放到当前用户的本地应用数据目录并核对哈希。官方便携版随附第三方许可文件。本项目没有配置 Windows Authenticode 证书。

## 功能与文件

- `native/Program.cs` 初始化 WinForms 和 WebView2，提供受限的本地资源与消息接口。启动参数可为一个本地 .keye 文件。
- `web/model.js` 管理方案和版本兼容、关键词规则、负荷评分与手填用电记录。`devices.js` 是 50 个圆屏预览配置，实际编译需安装对应的机型包。
- `web/app.js`、`ui.js` 和 `style.css` 负责编辑、撤销、局部重做、双方案、照片取景、文件和模型设置。
- `web/art.js` 与 `render.js` 实现背景、字形栅格化、屏幕近似与图片导出。表壳仅用于预览和分享。
- `web/panels.js` 定义多数据样式、45 个可选指标和几何位置。新增一种指标时同时更新标签、示例、真实数据来源、所需权限、提示词和测试。`panel-art.js` 区分静态背景、图标和演示值。`panel-mc.js` 按需生成手表端读数、历史曲线、指针和第二时区。
- `web/planner.js` 和 `planner.css` 提供案例库与 0–12 项数据编排。`web/studio-faces.js` 统一管理自适应几何、文字要求和去重。`web/studio-art.js` 绘制六款艺术风格和两款高密度样式。时钟与可选日期独立于数量，固定曲线、指针与第二时区保留在经典仪表中。
- `web/composition.js` 计算五种排布的坐标，验证圆形边界、外环、时钟、日期、署名和读数间距。主预览和 `web/arrange-editor.js` 共用拖放与交换逻辑。新建时展示七项读数的月弧与环绕，加载已有草稿时尊重原配置。
- `web/connectiq.js` 将当前方案转换为 Monkey C 源码、资源与清单。实表使用系统时间、活动历史、天气缓存等，缺少数据时留空或显示双横线。曲线最多 24 个样本。第二时区是固定的 UTC 偏移。
- `native/Storage.cs` 负责导入导出、工程文件白名单及 Chat Completions 请求。`Toolchain.cs` 查找编译器、Java、机型资料并签名、运行模拟器。`WatchLink.cs` 和 `PortableWatch.cs` 支持盘符、Windows 便携设备和 MTP 传输。

## OpenAI 与自由排版

打开「灵感设计」的引擎菜单选择 OpenAI。预设使用 [GPT-6.3 Astra](https://developers.openai.com/api/docs/models/gpt-6.3-astra)，模型 ID 为 `gpt-6.3-astra`。生成接口为 `https://api.openai.com/v1/chat/completions`。使用 [OpenAI 项目密钥](https://platform.openai.com/api-keys)，API 与 ChatGPT 分开计费。「检查模型」只在主动点击后读取 `GET /v1/models/{model}` 的元数据，不验证生成权限或可用额度。模型在已有模板中给出可编辑设计参数，渲染、按数量设计和换一组始终在本机运行。真实 API 生成和模型可见性检查均需自行配置密钥，测试不需要密钥。

案例库包含 10 组对照。新版 .keye 沿用 v1 结构，以 panel 区分可变和固定排版。旧工程可在新版本打开。早期自适应文件缺少 `arrange` 时保持方阵。支持 `grid / orbit / bow / sweep / stars` 五种排布。可选的 `place` 与 `fields` 等长，元素为 null 或 [x, y] 归一化中心点。保存时保留四位小数。改变数量或重新安排时清除手动位置，字号、署名、日期等引入冲突时只释放受影响的坐标。旧程序不能保留新增排布。日出日落使用 Garmin 天气缓存里的观测站位置，按设备时区显示。仅这两项请求 Positioning 权限。传感器历史项按需请求 SensorHistory。手表端不主动启动定位或血氧测量。

环绕位置以表盘上方为 0°，顺时针计算第一项的方位。可选 `orbit` 对象保存 `start`、`ccw` 和 `step`。起点按整数度回绕，`ccw` 为 true 时各项逆时针排列，`step` 为 0 时按整圈等分，省略时使用原有分布。2–11 项可调整间距。不同数量使用不同间距下限，12 项固定 30°。更改环绕参数会释放手动位置，可在应用前撤回。其他布局的 `flipX` 仅调整横向位置，文字、时间和图案保持正向。重新保存到旧版本会丢失新字段。

## 离线试排

可选用 Node.js 18 或更新版本运行 `node docs/trial.cjs`，生成 `out/刻野-先试排.html`，不需要 npm 包。用新版 Edge 或 Chrome 打开，选数量、指标、画风、机型和排布。三组案例分别对照斜弧和整圈、手动双弧和星簇、左右偏心。点击案例会替换 A 和 B，保留选择的机型，支持撤回。可在表盘上拖动外圈、摆放单项、互换和用方向键微调，最后点击「保存两款设计 .keye」。浏览器不自动保存。文件可在工坊用 Ctrl+O 打开。试排页与桌面版直接共用 web 目录下的模型、字体、插画和渲染代码，所有素材、字体许可内嵌在 HTML 中。

## 编译手表端

1. 从 [Garmin 开发者网站](https://developer.garmin.com/connect-iq/sdk/) 安装 SDK Manager。下载 Windows Connect IQ SDK，在 Devices 中安装目标机型和模拟器资源。验证环境使用 SDK 9.3.1 和 Java 17 x64。
2. 在应用右上角打开「安装到手表」。若未自动识别，选择 SDK 根目录或 bin，以及 Java 的 bin\java.exe。也可配置 CIQ_HOME 和 JAVA_HOME。
3. 「导出工程」无需 SDK。工程内有 manifest.xml、monkey.jungle、源码、资源、字体许可及英文 README。独立使用 monkeyc 时需自备签名密钥，目标 ID 必须与清单相符。
4. 点击「启动模拟器」运行调试构建，或「生成 PRG」另存发布构建。相同 .keye 设计的 A、B 方案各有固定 ID。设备直传另建独立 ID，避免替换原方案。只有用户确认且复核机型、设备身份和目标目录后才执行新增，再回读比对。发生传输错误先检查设备文件，避免重复新增。

## 数据与隐私

- 草稿保存在本机 WebView2 资料目录，.keye 可以包含压缩后的照片及手填电量。导出时请检查是否包含私人图片。源码不含用户资料、手表机型包、Java、Garmin SDK 或开发密钥。
- 工具路径保存在 `%LOCALAPPDATA%\KeyeDialStudio\tools.json`。首次签名以当前 Windows 用户的 DPAPI 保护专用密钥，保存在 `Signing\developer-key.dpapi`。编译期间在临时目录短暂解密，编译后清理。不要分发个人数据目录或测试输出。
- 本地模式按规则生成。外部模型只返回受限设计参数。联网请求将提示词与设计参数发送到指定地址。连接使用 HTTPS，本机回环可用 HTTP，禁止自动重定向。密钥仅在本次运行中使用。参考图默认不发送，需逐次对选用图片明确授权。真实服务可用性和计费取决于提供商。
- 耗电分数是按背景、读取项目和刷新的启发式比较值。手动记录按「起始电量与结束电量之差 × 24 ÷ 小时数」给出整表每天减少的百分点。

## 回归测试

请使用空的本地测试目录。测试程序只由 `-Test` 构建，不能代替可分发应用。以下操作不执行 USB 写入。普通界面测试在打开设备页时可能读取连接状态。

```powershell
.\build.ps1 -Test
$tool = '.\build\Keye.Tests.exe'
$caseDir = Join-Path $PWD 'qa'
New-Item -ItemType Directory -Path $caseDir -Force | Out-Null
& $tool $caseDir --quick
& $tool $caseDir --extended
& $tool $caseDir --panels
& $tool $caseDir --atelier
& $tool $caseDir --arrangements
& $tool $caseDir --rotation
& $tool $caseDir --visual-proof
& $tool $caseDir --showcase
& $tool $caseDir --studio-export
& $tool $caseDir
& $tool --native $caseDir
```

- `--quick` 测试 WebView2 启动、字体与内嵌素材。`--extended` 另测 13,608 组基础几何、729 组数据组合、图片往返和本机模拟 API。测试服务仅监听本机回环地址。
- `--panels` 测试 2,916 组多数据几何、指标切换、时区与代码生成，生成新的三组配对案例与六份编译输入。再次运行会为示例分配新的项目 ID。
- `--visual-proof` 在 fenix7pro、fr965 与 fr255s 三个尺寸上，比较 216 个自适应表盘的预览标签与导出背景。 `--showcase` 另导出三组可编辑排布对照和一份双弧手动布局的测试工程。
- `--rotation` 通过真实 WebView2 鼠标事件验证外圈拖动、Shift 整点吸附、间距滑块、参数保留、应用与取消、双方案同步、提示词和左右对调。可选执行 `node tests/orbit.cjs --all` 遍历 9 种设备尺寸和 360 个起点、两种方向及各档间距。
- `--arrangements` 通过 WebView2 测试切换、同步、取消、鼠标拖拽和点击、键盘定位、照片取景、恢复、舍入与导出一致性，并检查四种新增排布的 269,568 组几何。测试输入仅发送到单独测试程序的 WebView。
- `--atelier` 测试案例库、自选数量、双方案、保存和 67,392 组自适应几何。`--studio-export` 导出七组 .keye、十四个独立工程、图片和额外测试输入。配套的 `& $tool --native $caseDir --art-examples` 使用本机签名密钥生成十四份 fenix7pro 试装 PRG。测试专用的 `--art-debug` 加入帧完成日志，仅用于 Connect IQ Simulator。
- 完成上述步骤并安装机型包后，执行 `& $tool --native $caseDir --matrix`，覆盖 fenix7pro、fenix6、fr255s、fr965。执行 `& $tool --native $caseDir --examples` 将用当前 Windows 账户的应用签名密钥编译本轮六个案例。仅对本机测试自己生成的输入执行编译。
- 图形测试需要 Windows 交互桌面与 WebView2。模拟器测试不等同于实物试戴。实际屏幕、传感器、天气和耗电仍须上表确认。

## 许可与素材

七款字体随附各自 SIL Open Font License 文本，见 `web/fonts/*-OFL.txt`。Microsoft WebView2 SDK 许可见 `docs/WebView2-LICENSE.txt`。请保留对应的版权及许可声明。预览表壳的生成说明见 `docs/asset-prompt.md`。四幅插画的生成说明和提示词见 `docs/illustrations.md`，原始 PNG 在 `web/illustrations/`。仓库不包含 Garmin 的 SDK 或手表机型包。
