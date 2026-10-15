import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { safePromptUrl } from "./types";

export function MarkdownContent({ markdown }: { markdown: string }) {
  return <div className="command-center-markdown crm-prompt-markdown"><Markdown
    remarkPlugins={[remarkGfm]} skipHtml urlTransform={safePromptUrl}
    components={{
      img: ({ alt }) => <span>[Image: {alt || "not loaded"}]</span>,
      a: ({ href, children }) => href ? <a href={href} target={href.startsWith("#") ? undefined : "_blank"} rel="noopener noreferrer">{children}</a> : <span>{children}</span>,
    }}
  >{markdown}</Markdown></div>;
}
