import { useEffect, useMemo, useRef } from "react";
import {
  MDXEditor, type MDXEditorMethods, BlockTypeSelect, BoldItalicUnderlineToggles,
  CodeToggle, CreateLink, InsertCodeBlock, InsertTable, ListsToggle, UndoRedo,
  codeBlockPlugin, headingsPlugin, linkDialogPlugin, linkPlugin, listsPlugin,
  quotePlugin, tablePlugin, thematicBreakPlugin, toolbarPlugin,
} from "@mdxeditor/editor";
import "@mdxeditor/editor/style.css";
import "./editor.css";
import { safePromptUrl } from "./types";
import { Textarea, useFieldControlProps } from "@dev-mainsequence/command-center-sdk/controls";
import { FormField } from "../../FormField";

export default function RichMarkdownEditor({ value, disabled, labelId, descriptionId, onChange, onUnsupported }: {
  value: string; disabled: boolean; labelId: string; descriptionId: string;
  onChange: (markdown: string) => void; onUnsupported: () => void;
}) {
  const root = useRef<HTMLDivElement>(null);
  const editor = useRef<MDXEditorMethods>(null);
  const control = useFieldControlProps({ disabled });
  const plugins = useMemo(() => [
    headingsPlugin(), listsPlugin(), quotePlugin(), thematicBreakPlugin(), tablePlugin(),
    linkPlugin({ validateUrl: url => !!safePromptUrl(url), disableAutoLink: true }),
    // Editing never follows a URL. Safe links are available in the saved reader.
    linkDialogPlugin({ onClickLinkCallback: () => {}, onReadOnlyClickLinkCallback: event => event.preventDefault() }),
    codeBlockPlugin({ codeBlockEditorDescriptors: [{ priority: 0, match: () => true, Editor: CodeBlock }] }),
    toolbarPlugin({ toolbarContents: () => <><UndoRedo /><BlockTypeSelect />
      <BoldItalicUnderlineToggles options={["Bold", "Italic"]} /><CodeToggle />
      <ListsToggle /><CreateLink /><InsertTable /><InsertCodeBlock /></> }),
  ], []);
  useEffect(() => {
    const container = root.current;
    if (!container) return;
    const wireLabel = () => {
      const input = container.querySelector('[contenteditable], [role="textbox"]');
      if (input && control.id) input.id = control.id;
      input?.setAttribute("aria-labelledby", labelId);
      input?.setAttribute("aria-describedby", [control["aria-describedby"], descriptionId].filter(Boolean).join(" "));
      input?.setAttribute("aria-multiline", "true");
      input?.setAttribute("aria-required", "true");
    };
    wireLabel();
    // Lexical mounts its input after the realm/plug-ins initialize.
    const observer = new MutationObserver(wireLabel);
    observer.observe(container, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [labelId, descriptionId, disabled, control.id, control["aria-describedby"]]);
  return <div ref={root} inert={disabled}><MDXEditor ref={editor} className="crm-prompt-rich-editor"
    contentEditableClassName="command-center-markdown crm-prompt-editable" markdown={value}
    readOnly={disabled} trim={false} suppressHtmlProcessing plugins={plugins}
    onChange={(markdown, initialNormalization) => { if (!initialNormalization) onChange(markdown); }}
    onError={onUnsupported} placeholder="Summarize the company and list three useful discovery questions."
  /></div>;
}

// A simple text-only code editor: no embedded live-code preview or executable MDX.
import { useCodeBlockEditorContext, type CodeBlockEditorProps } from "@mdxeditor/editor";
function CodeBlock({ code, language }: CodeBlockEditorProps) {
  const { setCode } = useCodeBlockEditorContext();
  return <FormField help="Use the block to show literal code or a configuration example." label={`Code block${language ? ` (${language})` : ""}`}><Textarea placeholder="# Add a code or configuration example" value={code} rows={6} onChange={event => setCode(event.target.value)} /></FormField>;
}
