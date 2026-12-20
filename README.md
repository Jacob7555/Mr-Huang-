# 仙涌小学 · 四年级上册英语学习机（PEP 新版 · 3D 禅顺自驾大富翁版）

跨平台、国内直连、支持 100% 离线使用的 PEP 人教版四年级上册英语学习机，现已升级为 **3D 旋转转盘广佛禅顺自驾大富翁**、**622 道扩充题库**、**每日 15–20 分钟任务追踪**、**中式课堂升降调语音**、**AI + 离线双模口语评测**与 **微信打卡海报**。

## 核心亮点

1. **3D 广佛禅顺自驾英语大富翁（`大富翁` 板块）**
   - **每日学习目标严格门禁**：必须先完成当天 15–20 分钟四项学习任务（听读、口语、单词、题库）才会正式解锁进入 3D 大富翁。
   - **Three.js 3D 旋转转盘 + 角色专属 3D 跳跃动作**：16 格立体环状转盘、中央 3D 岭南凉亭与年桔树实景岛、立体翻转 3D 骰子，以及 8 位 Nano Banana 3D 角色各自专属的跳跃物理动作（奶龙软弹 Q 弹跳、熊猫 360° 翻跟头、哪吒风火轮 720° 旋风跃、八仙驾云飘浮、猪猪侠超人冲刺、熊大熊二摇摆跳、牛来金牛踏步、仙涌小兔双连兔蹦）。
   - **平衡 Tier List 角色养成 + 严禁中途换人**：B 级开局可用（仙涌小兔、萌熊猫），A 级闯关解锁（熊大熊二、猪猪侠、奶龙），S 级成就解锁（牛来、八仙），SSR 级巅峰成就解锁（哪吒）；每站开局后锁定当前角色，必须通关本站 5 题套题后才能更换伙伴。
   - **自北向南 17 站广佛禅顺自驾路线（0 km → 128 km）**：完整串联合并佛山禅城区全部 4 镇街（张槎街道、祖庙街道、石湾镇街道、南庄镇）+ 顺德区全部 10 镇街（乐从镇、陈村镇·仙涌桔乡、北滘镇、伦教街道、龙江镇、勒流街道、大良街道、容桂街道、杏坛镇、均安镇）+ 叠滘舞狮龙舟、佛山地铁、广州南站。
   - **10 项成就殿堂 + 4 款桔子币增益道具商店**：双皮奶双倍币卡（2×）、遥控幸运骰（自选 1–6 点）、醒狮护盾卡（大考保底 +1 题）、岭南锦囊提示（提示字母/排除错项）。
   - **17 首自制地图主题 BGM（纯离线 WebAudio 合成）**：每站专属旋律，音量硬性限幅 0%–35%（默认 12%），朗读或口语评测时自动平滑降音。
2. **622 道全册扩充题库**：听力专项 167 题 + 笔试专项 271 题 + 阅读专项 184 题 + 智能错题本。
3. **每日 15–20 分钟任务悬浮进度**：每个界面固定可见，实时追踪学习时长、任务完成率并一键直达下一步。
4. **多重防闪退保障**：内置 React `ErrorBoundary` 安全恢复保护、损坏存储自动清洗恢复、以及 1,500 次连续掷骰压力测试验证。

## 多端安装包获取（Android APK / Windows EXE / Apple 生态）

### 1. 云端零环境自动编译真正的 `.apk` 与 `.exe`（最推荐）
仓库已内置 `.github/workflows/build-apk-exe.yml`：
1. 将本项目推送到 GitHub。
2. 在 GitHub 仓库进入 **Actions → Build Android APK & Windows EXE → Run workflow**。
3. 约 2–3 分钟后在页面底部 **Artifacts** 即可直接下载：
   - `xianchong-english-4a-android-apk`（真实 Android `.apk` 安装包）
   - `xianchong-english-4a-windows-exe`（真实 Windows NSIS 安装版 `.exe` + 便携免安装 `.exe`）

### 2. Apple 苹果生态（iPhone / iPad / macOS）
- **iPhone / iPad 描述文件**：在应用内点击「客户端/源码 → iOS苹果 → 下载 `.mobileconfig`」，在 Safari 下载后前往「设置 → 已下载描述文件」安装即可生成全屏桌面图标；或直接用 Safari「添加到主屏幕」。
- **macOS**：Safari 菜单栏「文件 → 添加到程序坞」，或在 `electron/` 目录运行 `npm install && npm run dist:mac` 生成 `.dmg`。

### 3. 本地开发环境运行与打包
```bash
# 安装依赖并启动开发服务
npm install
npm run dev

# 运行全部单元测试与大富翁 1,500 次压力测试
npx tsx --test src/utils/*.test.ts

# 构建前端静态离线包
npm run build
```

- **本地编译 Windows `.exe`**：先运行 `npm run build`，再进入 `electron/` 执行 `npm install && npm run dist:win`，安装包产出在 `release/` 目录。
- **本地编译 Android `.apk`**：先运行 `npm run build`，再执行：
  ```bash
  npm install --no-save @capacitor/core @capacitor/cli @capacitor/android
  npx cap add android
  npx cap sync android
  cd android && ./gradlew assembleDebug
  ```
