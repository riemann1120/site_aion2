Safari 自带的 AutoFill / iCloud Keychain 功能在作怪，不是 React 或 Next.js 框架本身的问题。

为什么会出现这个小人图标？
Safari 会根据以下线索判断某个输入框是不是「用户名 / 联系人 / 凭证」相关字段，然后自动加上那个小人（Contacts AutoFill）或钥匙图标（Credentials AutoFill）：

id 或 name 里包含敏感关键词（如 user、name、email、login、username、pass、password 等）
placeholder、旁边的 label 文字里有类似关键词
输入框类型是 email、password，或者附近有 password 类型的输入框
表单结构看起来像登录/注册对话框（尤其是 modal/dialog 里）

单纯有 id 属性本身不会触发，但如果你的 id 取名比较「像用户信息」（比如 userName、emailInput、loginId），就很容易被识别。对话框场景下 Safari 判断会更激进。
解决方法（推荐组合使用）
1. 用 CSS 直接隐藏图标（最稳、最常用）
在全局样式或对应组件里加：
CSS/* 隐藏小人图标 + 钥匙图标 */
input::-webkit-contacts-auto-fill-button,
input::-webkit-credentials-auto-fill-button {
  visibility: hidden !important;
  display: none !important;
  pointer-events: none;
  position: absolute;
  right: 0;
}

/* 有时需要把装饰容器一起隐藏 */
/* ⚠ 坑（site_aion2 实测 2026-12-09）：WebKit 里该伪元素承载输入框的内部编辑器/装饰容器，
   display:none 会连内容区一起压扁（Safari 敲字不显、输入框看着压扁；Chromium 不实现该伪元素故不显）。
   → 除非另有需要，只隐藏上面两条图标规则即可。 */
input::-webkit-textfield-decoration-container {
  display: none;
}
这个方法对绝大多数情况有效，不影响真正的自动填充功能（只是视觉上隐藏图标）。
2. 控制 autocomplete 属性
TSX// 普通输入框（推荐）
<input
  type="text"
  id="xxx"
  name="xxx"
  autoComplete="off"          // 有时被忽略
  // 或者更强一点的写法：
  autoComplete="new-password" // 即使不是密码框，Safari 也经常会尊重
/>

// 如果是邮箱
<input type="email" autoComplete="email" />  // 或 "off" / "new-password"
autocomplete="off" 现在经常被浏览器忽略，new-password 反而有时更有效（即使字段不是密码）。
3. 避免敏感命名（从根源减少触发）
尽量不要用这些命名：

❌ userName / username / user_id / loginName
❌ email / userEmail
❌ password / pass / pwd

可以改成更中性的：

account / accountId
contact / mailAddress
credential / secretKey
或者直接用业务相关的名字（orderCode、deviceName 等）

4. 其他辅助手段（按需使用）

输入框放在真正的 `<form>` 里（而不是裸的 div）。
临时加 readOnly，聚焦时再去掉：

TSXconst [readOnly, setReadOnly] = useState(true);

<input
  readOnly={readOnly}
  onFocus={() => setReadOnly(false)}
  // ...
/>

注意：readOnly 拦不住 Safari 的**解析**（启发式只看 DOM）——关闭态弹窗若只是 opacity-0 驻留，输入框仍会触发 AutoFill；要彻底关掉，关闭态把内容**卸载出 DOM**（开弹窗再挂载），值放组件 state 即可不丢。

总结建议

| 方法 | 效果 | 推荐度 |
| --- | --- | --- |
| CSS 隐藏伪元素 | 直接去掉图标 | ★★★★★ |
| autoComplete="new-password" | 减少触发 | ★★★★ |
| 避免敏感 id/name | 从根源降低概率 | ★★★★ |
| autoComplete="off" | 经常被忽略 | ★★ |

方法效果推荐度CSS 隐藏伪元素直接去掉图标★★★★★autoComplete="new-password"减少触发★★★★避免敏感 id/name从根源降低概率★★★★autoComplete="off"经常被忽略★★
优先用 CSS 隐藏 + 合理设置 autoComplete，基本就能解决。