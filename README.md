# 瓦尔神庙助手

《流放之路 2》非官方 Windows 辅助工具。根据神庙面板截图识别盘面和手牌，可选铁匠、女王或通货，按手牌和已核对的纹章给出放牌顺序和落点。

**[下载 Windows 安装包](https://github.com/d839742063-ui/vaal-temple-planner/releases/latest/download/VaalTemplePlanner-Setup.exe)** · [发布记录](https://github.com/d839742063-ui/vaal-temple-planner/releases) · [使用说明](使用说明.md)

## 快速开始

1. 关闭旧助手，运行安装包。建议先在「存档」导出 JSON。
2. 从开始菜单打开「瓦尔神庙助手」，选玩法。铁匠可选中轴供电或九头蛇，女王可选秘藏连排或秘藏分组，通货直接用通货蛇庙。看到「截图键 F9」后，切回游戏，打开完整的神庙面板并展开右侧纹章栏。
3. 移开鼠标，按一次 F9。按左侧手牌从上往下数，跟着推荐步骤里的连线在游戏中手动放牌。
4. 橙色问号需要校对。如果推荐位置在游戏中没有亮起，点「第一步放不了，换个方案」。
5. 点「纹章」核对种类和房型。送房会排进放牌顺序，升阶、保护和红剑献祭另列目标格。实际消耗或拆房前请先核对游戏预览。

换手牌后重新截图，一张图可切换不同搭法试算。直接看推荐无需读档。点「同步到主界面」后才会记录盘面、手牌和选中的搭法。

同步后，主界面的金色箭头从手牌提示卡指向目标格。点盘面数字或右侧步骤可预览，回到首步逐张确认。通货蛇庙会给下一段主链留路，再把合适的余牌接到中间，九头蛇优先补短支链。每步可查看断路、降阶或供电风险，瓦解后请重新截图。

通货蛇庙的红色「!」标记需留意的链尾，绿色「缓」标记独立缓冲。需要用红剑时，红线指向临时拆口。先在游戏内核对「拆」和「升」，仅在操作成功后记录。助手会保留剩余牌号并继续排牌。

点「搭法图解」查看三类玩法的 33 段示意图和讲解摘要。可跳转[一般民众甲的三种搭法](https://www.bilibili.com/video/BV1fACeznELt/)及[Milkybk 的九头蛇与女王路线](https://www.bilibili.com/video/BV1cgJW6pENL/)对应时间。现有盘面会保留，视频中的旧版收益和随机结果仅供参考。

程序在本机识别和计算，不上传截图、手牌或存档，不读取游戏内存，也不模拟点击。推荐基于可见信息和有限步数的搜索，游戏内实际可放位置优先。适配情况受布局、缩放和版本影响。桌面版优先使用 Edge 或 Chrome，备用网页版支持粘贴、拖入和手动录入。

## 更新

从 1.4.0 开始，安装版启动时在后台检查 GitHub 正式版。成功检查后 6 小时内不会再次自动检查。新版下载后会在下次启动时安装并重启。开始菜单的「瓦尔神庙助手 → 检查更新」可以立即检查或关闭自动更新。旧版本需要先手动安装一次。

客户端校验发布清单的 RSA 签名，再核对安装包大小、SHA-256 和版本。更新检查失败不影响离线规划。更新签名用于助手内部校验，安装包没有 Windows Authenticode 证书。

## 从源码构建

使用 Windows、PowerShell 7、Node.js 和 .NET Framework 4.x 编译器。安装包脚本会在本地准备 NSIS 并校验下载的压缩包。以下命令从仓库根目录运行。

```powershell
Set-Location -LiteralPath .\开发
node build.cjs
node verify.cjs
node queen-test.cjs
node video-plan-test.cjs
node chain-test.cjs
node currency-test.cjs
pwsh -NoProfile -File .\桌面端\打包.ps1 -SmokeTest
pwsh -NoProfile -File .\桌面端\打包.ps1
pwsh -NoProfile -File .\桌面端\测试启动.ps1
pwsh -NoProfile -File .\安装包构建\生成安装包.ps1
```

网页、桌面程序和安装包生成在仓库根目录。识别用的数值特征已经包含在源码中。部分开发测试需要本地截图样本、Playwright、Edge 或 sharp，原始样本和个人数据不随仓库发布。

## 正式版发布

维护者在原签名账户中更新三段版本号，构建安装包后执行下列命令。将版本号换成待发布的版本。

```powershell
$version = '1.8.0'
pwsh -NoProfile -File .\发布\签名.ps1 -Installer "..\瓦尔神庙助手-$version-安装包.exe" -OutDir ".\发布\v$version"
pwsh -NoProfile -File .\桌面端\测试更新.ps1 -ReleaseDir ".\发布\v$version"
```

在与源码一致的 Git 标签 `v版本号` 下创建 GitHub Release 草稿，上传 `VaalTemplePlanner-Setup.exe` 和 `update.txt`，核对后发布为最新正式版。发布后给测试命令添加 `-Online` 可验证实际下载链路，测试会拦截安装操作。

私钥只在原签名账户本地保存，仓库只包含验签公钥。独立发行需要更换更新地址和密钥，原客户端不会接受其他签名。
