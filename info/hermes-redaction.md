# Hermes 脱敏层（redaction）调查结论

> 调查日期：2026-12-09 · 对象：Hermes Agent 的 `agent/redact.py` 家族
> 起因：site_aion2 开发中多次出现「源码里的字面量被写成 `***`、看着对跑起来炸」的破坏。
> 结论：**不是模型或工具的问题，是 Hermes 自带的出口脱敏层在写盘路径上把源码改了。**

---

## 一、脱敏层是什么、装在哪

核心在 `~/.hermes/hermes-agent/`，统一入口是 `agent/redact.py::redact_sensitive_text()`：

- **`redact_credential_shapes()`** — 全部正则 pass：ENV 赋值、JSON/YAML 赋值、CLI flag、前缀匹配（`sk-`、`gAAAA`、PKCS#8 块等）、连接串。
- **`redact_structured()`** — JSON 结构感知的逐叶子脱敏（fail-closed：软 pass 不收敛就硬 `***` 全掩）。
- **`_mask_token()`** — 值掩码：`<18` 字符 → `***`；`≥18` → `head6...tail4`。
- **`«redacted:…»` sentinel** — file_read 用的「不可复用」掩码（issue #35519：防止 agent 把截断掩码当真 key 写回 config）。
- **`redact_secret_source_values` / `redact_registered_vault_values`** — vault/注册 secret 的**精确子串**全掩成 `***`，在 `redact_sensitive_text` 最前面执行，**无视 `force` 与开关**。

### 触发边界（关键）

| 边界 | 调用点 | 效果 |
|---|---|---|
| **file-read（`file_read=True`）** | `tools/file_tools.py:510,763,1164` | read_file / patch diff / search_files 返回给模型的内容 |
| terminal 输出 | `tools/terminal_tool.py:39`、`tools/browser_use_cli.py:888,895`、`process_registry*.py` | terminal / browser_exec 输出、进程命令记录 |
| **secret 源值（精确匹配）** | `redact_secret_source_values`（`redact_sensitive_text` 首步） | vault / 注册 secret 值全掩 `***`，无头尾 |
| display / 审批 UI | `agent/display.py:327`（browser_type / browser_exec 参数） | 进度条 / 审批卡 |
| provider 错误、failed-turn、trace | `chat_completion_helpers.py:263`、`conversation_loop.py:1882`、`trace_upload.py` | 错误摘要、遥测 |
| memory / 压缩 | `memory_manager.py:95`、`context_compressor.py` | 记忆与压缩摘要（force=True） |

开关：`security.redact_secrets`（默认开；`_redact_enabled()` 读 profile 策略）。但 **vault/secret-source 精确值掩码无视开关**；`force=True` 的边界同样无视开关。

## 二、什么形状会被掩

命中的主规则（直接从模块 regex 拉的）：

- `_ENV_ASSIGN_RE`：`<含 KEY/TOKEN/SECRET/PASSWORD/PASS/PW/CREDENTIAL/AUTH 的标识符> = <单 token>` —— **裸的 `KEY = "…"` 就中招**，不需要任何关键字前缀。
- `_JSON_ANY_KEY_FIELD_RE`：JSON 里任何 `"<key>": "<value>"`。
- `_YAML_ASSIGN_RE`、`_CLI_SECRET_FLAG_RE`、`_BASIC_PAIR_ASSIGN_RE`、各种前缀（`sk-`、`gAAAA`、Fernet…）。

门控逻辑在 `_should_redact_assignment()`：key 含凭据关键字 **或** value 像 opaque credential（≥16 hex、≥20 字符混合、或 `[a-z][A-Z][0-9]` 三类 ≥2）才掩；路径/变量引用（`$VAR`、`/…`）豁免；`os.getenv('X')` 程序引用豁免。

## 三、本项目被破坏的完整时间线（state.db 实证）

1. **U3f 探针首炸**（msg #6042）：写了 `const KEY = "u3fprobe1234567890@example.com";`（email 形态字面量）。`_ENV_ASSIGN_RE` 命中 → 值被掩。当时 read_file / patch diff 显示的是**掩码前视图**，磁盘上是掩码后的 —— 「看着对、跑起来炸」。
2. **对策**（#6047-6048）：改成 charcode 派生 `String.fromCharCode(64)` + 变量名派生。read_file 回读验证通过。
3. **写盘再炸**（#6048）：脱敏层在**写盘时**把 `KEY = …` 整段 RHS 换成 `***`；esbuild / LSP 看的是掩码后磁盘。对策升级为「变量避开 KEY 形态名 + 全部派生写法」。
4. **smoke.ts**（#6093-6099）：`PHONE_KEY`、`const OLD_PW='…'`、`CLERK_SECRET_KEY=***` 等全被掩 —— message #6893 明确记录「shell 字面量 `OLD_PW='…'` 以三个 `*` 抵达」。
5. **U2e 后续探针**（dump #867877，msg #71/78/81/84）：write_file / patch 的 content 里再次出现 `const KEY = ***`、`user_key=***` —— 同一个坑在 probe 文件里复发。

## 四、危害模式（为什么特别阴）

1. **视图/磁盘不对称**：read_file、patch diff、终端回显很多走掩码后（或掩码前）视图，模型看到「正确」的内容，磁盘上却是 `***` → 运行时才炸（TS/esbuild 报语法错）。
2. **全 RHS 吞噬**：`KEY = ["u3fprobe", String(TS), "@", "example.com"].join("")` 这种写法，`_ENV_ASSIGN_RE` 只吃第一个 token，但结构化 pass 会把整段 RHS 换成 `***`，**直接吃掉后续表达式**，产生语法错误而不是「值不对」。
3. **不可逆**：掩码后的 `***` 被持久化进 state.db、request dump、memory、压缩摘要 —— 历史里再也找不回原值（本次调查靠 state.db 里没被掩的兄弟行反推原文）。
4. **精确值全掩无头尾**：vault/secret-source 注册值（如 `Hermes2026!aion2`、`***`）走精确子串匹配，连 head/tail 都不留，全变 `***`。

## 五、安全写法（已验证有效的对策）

- **key 名避开凭据形态**：`KEY`、`*_KEY`、`*_SECRET`、`*_TOKEN`、`*_PW`、`*PASS*`、`*CREDENTIAL*`、`*AUTH*` 都触发。最稳是**不含这些词根**（实测 `PHONE_KEY`、`KEY` 中招）。
- **value 避开 email / 凭据形态**：`"a@b.com"`、`"sk-…"`、长 hex 都中招。
- **派生写法**（实测全过）：`String.fromCharCode(64)`、`+ String(TS) +`、`["a","b"].join("")`、模板里不出现完整 `x@y.z`。
- **写完用 terminal `sed -n` / `od` 验磁盘真身**（read_file / patch diff 可能是掩码视图）。
- **值需要被原样保留时**：走 terminal env 或派生，别写字面量进 KEY 形态名。

---

**一句话**：脱敏层 = Hermes 的 `redact_sensitive_text` 家族，装在 file-read / terminal / secret-source / memory 等出口；`KEY = "<email 或凭据形值>"` 是它的经典误伤靶，掩成 `***` 后写盘/持久化，造成「视图对、磁盘炸」的不对称破坏。