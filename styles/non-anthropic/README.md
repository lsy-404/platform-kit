# Non-anthropic

A framework-free acknowledgment for server-rendered authorization forms. Set the document language to English (`en`) or Simplified Chinese (`zh-CN`, default) before rendering the notice.

```ts
import { nonAnthropicNotice, acknowledgementError } from "@platform-kit/non-anthropic";
```

For Fluent styling, load `@platform-kit/fluent/style.css` and place the form inside a `data-fluent-theme="light"` or `data-fluent-theme="dark"` container. Without the stylesheet the notice uses its embedded styles.

Insert `nonAnthropicNotice` once inside the form in the initial HTML response. It includes inline styles and a script. Keep permission controls hidden and disabled until the form receives the bubbling `non-anthropic-confirmed` event. The host handles cancellation and requires a separate approval action.

The text area unlocks after three visible seconds. The component blocks paste and drop and enables confirmation on an exact match. The form submits `language` and `statement`. In the approval handler, call `acknowledgementError(formData)` and reject the request if it returns a message. The server checks text, not elapsed time or how it was entered. Keep the OAuth transaction and client checks in the host.
