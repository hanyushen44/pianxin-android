# 偏心一下（Pianxin）

一个安卓小实验。小杏偶尔捎来一句邀请，比如喝口水、散会儿步，或者做一件你之前提过的小事。可以不聊天、不填资料，也可以随时关通知。

- 安卓 8.0 起；通知默认关闭。系统权限允许时，白天可能来信，每天最多三封。
- 普通功能可离线使用。可选的模型聊天由手机直连所选服务；你点发送时，本条和少量前文会交给该服务处理。
- 小杏只摘记明确说过的少量兴趣或限制，保存在手机上。它不保存整段聊天，不自动上传本机长期记忆，也不跨设备同步。
- 这是实验项目。构建与本地规则已测试，真实模型兼容和不同手机上的锁屏来信仍需实机验证。

## 从源码构建

准备 Python 3.9+、JDK 17、Android SDK Platform 35 和 Android SDK Build Tools 35.0.0。可以用 Android Studio 的 SDK Manager 安装；不需要旧 APK、开发者账号、云服务器或原作者的私钥。

    python build_community.py --sdk "/path/to/Android/Sdk"

产物位于 build/Pianxin-community-debug.apk。脚本会在输出目录本地生成一把调试签名，不能用于正式发布。此 APK 与此前的内测包签名不同，不能覆盖安装；请用干净的 Android 设备、模拟器或独立测试环境测试，不要为了安装它卸载有数据的原版。可用 --unsigned 只生成未签名 APK。

## 验证方式

    node tests/memory.test.js
    node tests/recommender.test.js

在 Windows 的 PowerShell 7 下，可额外运行 tests/native-policy.ps1 和 tests/selector-release.ps1。浏览器测试使用虚构消息和模拟接口，不会调用付费模型。

## 文件说明

- app/：原生 Android 代码、界面、资源和当前小杏插画。
- tests/：在不提供真实用户资料的情况下验证规则。
- build_community.py：独立调试构建入口，原内测签名流水线不分发。
- PRIVACY.md：数据留存、发送和删除说明。
- ASSETS.md：素材来源及独立授权说明。

代码和本仓库自有随附素材按 [MIT 许可证](LICENSE) 开放，详见 [素材说明](ASSETS.md)。欢迎通过 Issues 报告问题；项目目前为实验版本，不承诺持续维护。
