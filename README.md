# 小龙记忆 Dragon Memory 1.0

Codex 本地命令钩子。Node.js 22.13+（推荐 24 或 26），无 npm 依赖。安装位置为 CODEX_HOME 或用户目录下的 .codex/dragon-memory。插件自身不联网，不读历史会话目录，不改模型参数。

## 安装和验证
Windows 请先解压整个 ZIP，再从文件资源管理器双击 Install.cmd，自动跑测试并安装。卸载用 Uninstall.cmd。不要在压缩包内单独启动脚本。当前会话不会自动获得新的钩子。

解压后在本目录执行 node --test test.cjs，再执行 node install.cjs。重启 Codex，进入 /hooks 或设置中查看 UserPromptSubmit 和 Stop 两条命令。仅在确认路径和内容后信任这两条命令。未信任时不能自动运行。某些客户端不支持钩子或不提供 last_assistant_message，此时自动摘要不可用。

在同一个工作目录里发「记住：演示版主色是雾紫」，另开一个会话发「回忆一下演示版主色」。在终端执行下方 list 核对是否落盘。记忆按工作目录分开。同一个目录的不同项目共享一个记忆区。不要用同一目录混放互相保密的任务。

## 原理与限制
- 提交时按需返回最多两条历史记录，整个附加上下文上限 300 个 Unicode 字符。新会话的相关问题、继续项目、显式「回忆」触发检索。普通追问不重复注入。一次性语气反馈可单独注入。超过约 7 天未活动或超过 64 个跟踪会话，可能重作首次判断。
- 回复结束时只对最后一条助手回复做规则摘句，最多 144 字。项目状态、待办可能不完整或不准确。自动记录每个目录最多 20 条，30 天后在该目录下次操作时淘汰。固定记录每目录最多 12 条，除非删除否则保留。用「记住：内容」固定单行短记忆。
- 说「以后简短点」「温柔点」「不要表情」「详细解释」「正式点」可调整偏好。只学习明确文字反馈，反向反馈优先。「忘掉语气偏好」重置。它不会训练模型或判断你的心理状态。
- 「暂停记忆」停止本会话记忆，「恢复记忆」恢复。暂停标记按会话跟踪期限保存。单次输入含「不要记」会跳过该轮。全局暂停请用终端命令。
- 记录是明文 SQLite，路径在安装目录 data/memory.sqlite。目录和会话标识经过哈希。过滤常见敏感信息有漏判可能。历史摘要在命中时作为文本发送给当前 Codex 使用的模型。不要在秘密项目里启用。暂停与清除仅作用于本插件，无法撤回已经进入会话的内容，不能关闭 Codex 自身的日志。
- 字符数和计费 token 不同。适合开新会话后用摘要替代手动粘贴旧聊天。不会缩短已存在的上下文、删除消息、替你切换会话或限制账单；没有替换旧上下文时，附加内容可能增加输入量。没有实际账单就不能计算节省金额。

## 管理
在目标项目目录打开 PowerShell，先运行

    $dm = Join-Path $HOME '.codex/dragon-memory/dragon.cjs'
    node $dm status
    node $dm list
    node $dm remember '偏好使用直插模块'
    node $dm forget 1
    node $dm reset-tone
    node $dm pause
    node $dm resume
    node $dm clear --yes

status 中 paused 是全局暂停状态，recalls 是累计注入次数，chars 是累计注入字符数。forget 需要 list 显示的编号。clear 仅删除当前工作目录记录，clear-all --yes 删除所有项目记录。若设置了 CODEX_HOME，请相应修改路径。

卸载钩子可运行 node "$HOME/.codex/dragon-memory/install.cjs" remove，再重启 Codex。卸载保留数据库，如需清空请先运行 clear-all --yes。原有 hooks.json 如有改变会备份到插件目录。
